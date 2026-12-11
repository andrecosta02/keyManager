// Arquivo do cofre: a chave do cofre (aleatória) cifra os dados; a senha mestra e o
// Windows Hello apenas "embrulham" essa chave.
import fs from 'node:fs';
import path from 'node:path';
import { KDF, random, deriveFromPassword, seal, open } from './crypto.js';

const BACKUPS_KEPT = 30;

export class Vault {
  constructor(dir) {
    this.dir = dir;
    this.file = path.join(dir, 'vault.json');
    this.backupDir = path.join(dir, 'backups');
    fs.mkdirSync(this.backupDir, { recursive: true });
  }

  exists() {
    return fs.existsSync(this.file);
  }

  read() {
    return JSON.parse(fs.readFileSync(this.file, 'utf8'));
  }

  // Escrita atômica + um backup por dia (estado anterior à primeira alteração do dia).
  write(doc) {
    if (this.exists()) {
      const backup = path.join(this.backupDir, `vault-${new Date().toISOString().slice(0, 10)}.json`);
      if (!fs.existsSync(backup)) {
        fs.copyFileSync(this.file, backup);
        const old = fs.readdirSync(this.backupDir).sort().slice(0, -BACKUPS_KEPT);
        for (const f of old) fs.unlinkSync(path.join(this.backupDir, f));
      }
    }
    const tmp = `${this.file}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(doc), { mode: 0o600 });
    fs.renameSync(tmp, this.file);
  }

  async wrapWithPassword(vaultKey, password) {
    const salt = random(16);
    const kek = await deriveFromPassword(password, salt);
    return { salt: salt.toString('base64'), ...KDF, box: seal(kek, vaultKey, 'km-password') };
  }

  async create(password) {
    const vaultKey = random(32);
    const doc = {
      version: 1,
      password: await this.wrapWithPassword(vaultKey, password),
      prfSalt: random(32).toString('base64'),
      hello: [],
      data: seal(vaultKey, JSON.stringify({ groups: [], entries: [] }), 'km-data'),
    };
    if (this.exists()) throw new Error('Cofre já existe');
    this.write(doc);
    return vaultKey;
  }

  // Devolve a chave do cofre, ou null se a senha estiver errada.
  async unlockWithPassword(password) {
    const { password: p } = this.read();
    const kek = await deriveFromPassword(password, Buffer.from(p.salt, 'base64'), p);
    try {
      return open(kek, p.box, 'km-password');
    } catch {
      return null;
    }
  }

  data(vaultKey) {
    return JSON.parse(open(vaultKey, this.read().data, 'km-data').toString('utf8'));
  }

  saveData(vaultKey, data) {
    const doc = this.read();
    doc.data = seal(vaultKey, JSON.stringify(data), 'km-data');
    this.write(doc);
  }
}
