import path from 'node:path';
import { createApp } from './app.js';
import { watchSessionLock } from './windows.js';
import { root, port, dataDir, log, exitWithParent } from './paths.js';

if (process.env.KM_SUPERVISED) exitWithParent();

const consoleError = console.error;
console.error = (...args) => { consoleError(...args); log(args.join(' ')); };

const app = createApp({ dataDir, port, webDir: path.join(root, 'web', 'dist') });
if (process.platform === 'win32') {
  watchSessionLock(app.locals.onWindowsLock, (message) => console.error(message));
}

// Escuta só no próprio computador, em IPv4 e IPv6 (para nenhum outro programa ocupar o outro "localhost").
for (const host of ['127.0.0.1', '::1']) {
  app.listen(port, host)
    .on('listening', () => console.log(`KeyManager em http://localhost:${port} (${host})`))
    .on('error', (err) => {
      if (host === '::1' && ['EADDRNOTAVAIL', 'EAFNOSUPPORT'].includes(err.code)) return; // IPv6 desativado
      console.error(`Falha ao abrir ${host}:${port}: ${err.message}`);
      process.exit(1);
    });
}
