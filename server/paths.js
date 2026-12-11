import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
export const port = Number(process.env.KM_PORT) || 4747;
// Fora da pasta do projeto, para o cofre não ir para o OneDrive nem para um repositório.
export const dataDir = process.env.KM_DATA_DIR
  || path.join(process.env.LOCALAPPDATA || os.homedir(), 'KeyManager');

fs.mkdirSync(dataDir, { recursive: true });

// Encerra quando o processo pai some (ex.: a tarefa foi parada no Agendador),
// senão o Node fica órfão segurando a porta.
export function exitWithParent(onExit = () => {}) {
  const parent = process.ppid;
  setInterval(() => {
    try {
      process.kill(parent, 0);
    } catch {
      onExit();
      process.exit(0);
    }
  }, 2_000).unref();
}

export const log = (message) =>
  fs.appendFileSync(path.join(dataDir, 'server.log'), `${new Date().toISOString()} ${message}\n`);
