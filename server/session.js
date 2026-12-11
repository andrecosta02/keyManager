// Uma única sessão em memória. A chave do cofre só existe aqui enquanto destravado.
import crypto from 'node:crypto';

const COOKIE = 'km_session';
const VERIFY_MS = 2 * 60_000; // depois de confirmar a identidade, ver/copiar fica liberado por 2 min

export class Session {
  constructor() {
    this.current = null;
    setInterval(() => this.expire(), 10_000).unref();
  }

  expire() {
    if (this.current && Date.now() - this.current.seen > this.current.idleMs) this.lock();
  }

  lock() {
    this.current?.key.fill(0);
    this.current = null;
  }

  // Aplica as configurações de bloqueio à sessão aberta.
  configure({ idleMinutes, lockOnWindowsLock }) {
    if (!this.current) return;
    this.current.idleMs = idleMinutes * 60_000;
    this.current.lockOnWindowsLock = lockOnWindowsLock;
  }

  verify() {
    if (this.current) this.current.verifiedUntil = Date.now() + VERIFY_MS;
  }

  isVerified() {
    return Boolean(this.current && this.current.verifiedUntil > Date.now());
  }

  // Chamado quando o Windows é bloqueado ou entra em suspensão.
  windowsLocked() {
    if (this.current?.lockOnWindowsLock) this.lock();
  }

  start(res, key, settings) {
    this.lock();
    const token = crypto.randomBytes(32).toString('base64url');
    this.current = { token: Buffer.from(token), key, seen: Date.now() };
    this.configure(settings);
    res.cookie(COOKIE, token, { httpOnly: true, sameSite: 'strict', path: '/' });
  }

  // Devolve a chave do cofre se o cookie for válido.
  key(req, { touch = true } = {}) {
    this.expire();
    const match = /(?:^|;\s*)km_session=([^;]+)/.exec(req.headers.cookie ?? '');
    if (!this.current || !match) return null;
    const given = Buffer.from(match[1]);
    if (given.length !== this.current.token.length || !crypto.timingSafeEqual(given, this.current.token)) return null;
    if (touch) this.current.seen = Date.now();
    return this.current.key;
  }
}
