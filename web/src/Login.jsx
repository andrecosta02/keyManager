import React, { useState } from 'react';
import { post, helloLogin } from './api.js';
import { PasswordInput } from './ui.jsx';

export default function Login({ status, onDone }) {
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const setup = !status.initialized;

  const run = async (action) => {
    setBusy(true);
    setError('');
    try {
      await action();
      onDone();
    } catch (e) {
      setError(e.name === 'NotAllowedError' ? 'Windows Hello cancelado' : e.message);
    } finally {
      setBusy(false);
    }
  };

  const submit = (e) => {
    e.preventDefault();
    if (setup && password !== confirm) return setError('As senhas não conferem');
    run(() => post(setup ? '/setup' : '/login', { password }));
  };

  return (
    <main className="login">
      <form className="card" onSubmit={submit}>
        <img src="/favicon.svg" alt="" width="56" height="56" className="logo" />
        <h1>KeyManager</h1>
        {setup && (
          <p className="warn">
            Crie sua senha mestra (mínimo 12 caracteres; uma frase longa é ótima).
            <strong> Se esquecê-la, não há como recuperar o cofre.</strong>
          </p>
        )}
        {status.hello && (
          <>
            <button type="button" className="primary" disabled={busy} onClick={() => run(helloLogin)}>
              Entrar com Windows Hello
            </button>
            <span className="muted">ou</span>
          </>
        )}
        <label>Senha mestra
          <PasswordInput value={password} autoFocus required minLength={setup ? 12 : undefined}
            autoComplete="off" onChange={(e) => setPassword(e.target.value)} />
        </label>
        {setup && (
          <label>Repita a senha mestra
            <PasswordInput value={confirm} required autoComplete="off" onChange={(e) => setConfirm(e.target.value)} />
          </label>
        )}
        <button className={status.hello ? '' : 'primary'} disabled={busy}>
          {busy ? 'Aguarde…' : setup ? 'Criar cofre' : 'Entrar'}
        </button>
        {error && <p className="error" role="alert">{error}</p>}
      </form>
    </main>
  );
}
