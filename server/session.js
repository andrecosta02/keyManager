// Uma única sessão em memória. A chave do cofre só existe aqui enquanto destravado.
import crypto from 'node:crypto';

const COOKIE = 'km_session';

export class Session {
  constructor(idleMs) {
    this.idleMs = idleMs;
    this.current = null;
    setInterval(() => this.expire(), 10_000).unref();
  }

  expire() {
    if (this.current && Date.now() - this.current.seen > this.idleMs) this.lock();
  }

  lock() {
    this.current?.key.fill(0);
    this.current = null;
  }

  start(res, key) {
    this.lock();
    const token = crypto.randomBytes(32).toString('base64url');
    this.current = { token: Buffer.from(token), key, seen: Date.now() };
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
