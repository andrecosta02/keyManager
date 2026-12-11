import { startRegistration, startAuthentication } from '@simplewebauthn/browser';

let onLocked = () => {};
export const setOnLocked = (fn) => { onLocked = fn; };

export async function api(path, { method = 'GET', body } = {}) {
  const res = await fetch(`/api${path}`, {
    method,
    headers: { 'X-KeyManager': '1', ...(body && { 'Content-Type': 'application/json' }) },
    body: body && JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (data.locked) onLocked();
    throw Object.assign(new Error(data.error || 'Falha na comunicação com o servidor'), { needsVerify: data.needsVerify });
  }
  return data;
}

// Ver/copiar senhas pode exigir confirmar a identidade: pede (pela janela registrada
// em setOnVerify) e tenta de novo. Se a pessoa cancelar, o erro tem "cancelled".
let onVerify = () => Promise.reject(new Error('Confirmação indisponível'));
export const setOnVerify = (fn) => { onVerify = fn; };

export async function verified(action) {
  try {
    return await action();
  } catch (e) {
    if (!e.needsVerify) throw e;
    await onVerify();
    return action();
  }
}

export const post = (path, body = {}) => api(path, { method: 'POST', body });

const fromB64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const toB64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
const withPrf = (options, salt) => ({ ...options, extensions: { ...options.extensions, prf: { eval: { first: fromB64(salt) } } } });

// Separa a saída do PRF (segredo) do restante da resposta do WebAuthn.
function splitPrf(response) {
  const prf = response.clientExtensionResults?.prf;
  response.clientExtensionResults = {};
  return {
    response,
    prfOutput: prf?.results?.first ? toB64(prf.results.first) : null,
    prfEnabled: Boolean(prf?.enabled),
  };
}

const assert = async ({ options, prfSalt }) =>
  splitPrf(await startAuthentication({ optionsJSON: withPrf(options, prfSalt) }));

export async function helloLogin() {
  const { response, prfOutput } = await assert(await post('/hello/auth/options'));
  await post('/hello/auth/verify', { response, prfOutput });
}

export async function helloVerify() {
  const { response } = await assert(await post('/hello/verify/options'));
  await post('/hello/verify/verify', { response });
}

export async function helloRegister(password) {
  const { options, prfSalt } = await post('/hello/register/options', { password });
  const created = splitPrf(await startRegistration({ optionsJSON: withPrf(options, prfSalt) }));
  let result = await post('/hello/register/verify', created);
  if (result.needsAssertion) {
    // Segunda confirmação para obter a chave PRF; se falhar, o servidor usa DPAPI.
    const second = await assert(result).catch(() => ({}));
    result = await post('/hello/register/finish', second);
  }
  return result.mode;
}
