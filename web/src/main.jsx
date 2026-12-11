import React, { useCallback, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { api, setOnLocked } from './api.js';
import Login from './Login.jsx';
import VaultView from './VaultView.jsx';
import { applyTheme } from './theme.js';
import './styles.css';

applyTheme();

function App() {
  const [status, setStatus] = useState(null);
  const [error, setError] = useState('');

  const refresh = useCallback(() => {
    api('/status').then((s) => { setStatus(s); setError(''); }).catch((e) => setError(e.message));
  }, []);

  useEffect(() => {
    setOnLocked(refresh);
    refresh();
    // Percebe o bloqueio automático feito pelo servidor; ao voltar para a aba
    // (ex.: depois de desbloquear o Windows), confere na hora.
    const timer = setInterval(refresh, 15_000);
    const onVisible = () => document.visibilityState === 'visible' && refresh();
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [refresh]);

  if (error) return <p className="center">Servidor indisponível: {error}</p>;
  if (!status) return null;
  return status.unlocked
    ? <VaultView hello={status.hello} refreshStatus={refresh} />
    : <Login status={status} onDone={refresh} />;
}

createRoot(document.getElementById('root')).render(<App />);
