// Windows Hello (WebAuthn). Se o navegador suportar a extensão PRF, a própria biometria
// produz a chave que abre o cofre. Senão, a chave fica protegida por DPAPI e o servidor
// só a libera após validar a assinatura do Hello.
import express from 'express';
import {
  generateRegistrationOptions, verifyRegistrationResponse,
  generateAuthenticationOptions, verifyAuthenticationResponse,
} from '@simplewebauthn/server';
import { deriveFromPrf, seal, open } from './crypto.js';
import { dpapiProtect, dpapiUnprotect } from './windows.js';

const RP_ID = 'localhost';

export function helloRoutes({ vault, startSession, markVerified, origins, requireSession, limiter, wrap }) {
  const router = express.Router();
  const challenges = new Map(); // tipo -> { challenge, expires, ... }

  const remember = (type, challenge, extra = {}) =>
    challenges.set(type, { challenge, expires: Date.now() + 120_000, ...extra });
  const take = (type) => {
    const item = challenges.get(type);
    challenges.delete(type);
    if (!item || item.expires < Date.now()) throw Object.assign(new Error('Tempo esgotado, tente de novo'), { status: 400 });
    return item;
  };

  const authOptions = async (type, credentials, extra) => {
    const options = await generateAuthenticationOptions({
      rpID: RP_ID,
      userVerification: 'required',
      allowCredentials: credentials.map((c) => ({ id: c.id, transports: ['internal'] })),
    });
    remember(type, options.challenge, extra);
    return { options, prfSalt: vault.read().prfSalt };
  };

  const verifyAssertion = async (response, credential, challenge) => {
    const result = await verifyAuthenticationResponse({
      response,
      expectedChallenge: challenge,
      expectedOrigin: origins,
      expectedRPID: RP_ID,
      requireUserVerification: true,
      credential: {
        id: credential.id,
        publicKey: Buffer.from(credential.publicKey, 'base64'),
        counter: credential.counter,
      },
    });
    if (!result.verified) throw Object.assign(new Error('Windows Hello não confirmado'), { status: 401 });
    return result.authenticationInfo.newCounter;
  };

  const store = async (vaultKey, credential, prfOutput) => {
    const doc = vault.read();
    if (prfOutput) {
      const kek = deriveFromPrf(Buffer.from(prfOutput, 'base64'), Buffer.from(doc.prfSalt, 'base64'));
      credential.mode = 'prf';
      credential.box = seal(kek, vaultKey, `km-hello:${credential.id}`);
    } else {
      credential.mode = 'dpapi';
      credential.blob = await dpapiProtect(vaultKey);
    }
    const fresh = vault.read();
    fresh.hello = [credential]; // um notebook, um cadastro
    vault.write(fresh);
    return { ok: true, mode: credential.mode };
  };

  router.post('/register/options', requireSession, limiter, wrap(async (req, res) => {
    // Pede a senha mestra: uma sessão aberta e esquecida não pode cadastrar outra biometria.
    const key = await vault.unlockWithPassword(String(req.body.password ?? ''));
    if (!key) return limiter.fail(res, 'Senha mestra incorreta');
    limiter.reset();
    const options = await generateRegistrationOptions({
      rpName: 'KeyManager',
      rpID: RP_ID,
      userName: 'keymanager',
      userDisplayName: 'KeyManager',
      authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'preferred' },
    });
    remember('register', options.challenge);
    res.json({ options, prfSalt: vault.read().prfSalt });
  }));

  router.post('/register/verify', requireSession, wrap(async (req, res) => {
    const { challenge } = take('register');
    const { response, prfOutput, prfEnabled } = req.body;
    const result = await verifyRegistrationResponse({
      response, expectedChallenge: challenge, expectedOrigin: origins, expectedRPID: RP_ID, requireUserVerification: true,
    });
    if (!result.verified) return res.status(400).json({ error: 'Cadastro não confirmado' });
    const { id, publicKey, counter } = result.registrationInfo.credential;
    const credential = { id, publicKey: Buffer.from(publicKey).toString('base64'), counter };
    if (!prfOutput && prfEnabled) {
      // Alguns navegadores só entregam o PRF na autenticação: pede uma segunda confirmação.
      const next = await authOptions('activate', [credential], { credential });
      return res.json({ needsAssertion: true, ...next });
    }
    res.json(await store(req.vaultKey, credential, prfOutput));
  }));

  router.post('/register/finish', requireSession, wrap(async (req, res) => {
    const { challenge, credential } = take('activate');
    const { response, prfOutput } = req.body;
    if (response) credential.counter = await verifyAssertion(response, credential, challenge);
    res.json(await store(req.vaultKey, credential, response ? prfOutput : null));
  }));

  router.post('/auth/options', wrap(async (req, res) => {
    const { hello } = vault.read();
    if (!hello.length) return res.status(404).json({ error: 'Windows Hello não configurado' });
    res.json(await authOptions('auth', hello));
  }));

  router.post('/auth/verify', limiter, wrap(async (req, res) => {
    const { challenge } = take('auth');
    const { response, prfOutput } = req.body;
    const doc = vault.read();
    const credential = doc.hello.find((c) => c.id === response?.id);
    if (!credential) return limiter.fail(res, 'Credencial desconhecida');
    credential.counter = await verifyAssertion(response, credential, challenge);
    let key;
    if (credential.mode === 'prf') {
      if (!prfOutput) return res.status(400).json({ error: 'O navegador não devolveu a chave do Hello; use a senha mestra' });
      const kek = deriveFromPrf(Buffer.from(prfOutput, 'base64'), Buffer.from(doc.prfSalt, 'base64'));
      key = open(kek, credential.box, `km-hello:${credential.id}`);
    } else {
      key = await dpapiUnprotect(credential.blob);
    }
    vault.write(doc);
    startSession(res, key);
    res.json({ ok: true });
  }));

  // Confirma a identidade com o cofre já aberto (antes de ver/copiar senhas).
  router.post('/verify/options', requireSession, wrap(async (req, res) => {
    const { hello } = vault.read();
    if (!hello.length) return res.status(404).json({ error: 'Windows Hello não configurado' });
    res.json(await authOptions('verify', hello));
  }));

  router.post('/verify/verify', requireSession, limiter, wrap(async (req, res) => {
    const { challenge } = take('verify');
    const doc = vault.read();
    const credential = doc.hello.find((c) => c.id === req.body.response?.id);
    if (!credential) return limiter.fail(res, 'Credencial desconhecida');
    credential.counter = await verifyAssertion(req.body.response, credential, challenge);
    vault.write(doc);
    markVerified();
    res.json({ ok: true });
  }));

  router.delete('/', requireSession, wrap(async (req, res) => {
    const doc = vault.read();
    doc.hello = [];
    vault.write(doc);
    res.json({ ok: true });
  }));

  return router;
}
