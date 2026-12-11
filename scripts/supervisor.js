// Mantém o servidor no ar: se ele cair, sobe de novo (esperando mais a cada falha seguida).
import { spawn } from 'node:child_process';
import path from 'node:path';
import { root, log, exitWithParent } from '../server/paths.js';

const server = path.join(root, 'server', 'index.js');
let failures = 0;

exitWithParent(() => log('Tarefa parada; encerrando'));

function start() {
  const startedAt = Date.now();
  const child = spawn(process.execPath, [server], {
    cwd: root, stdio: 'inherit', windowsHide: true, env: { ...process.env, KM_SUPERVISED: '1' },
  });
  child.on('exit', (code) => {
    if (Date.now() - startedAt > 60_000) failures = 0;
    failures += 1;
    const wait = Math.min(5_000 * failures, 60_000);
    log(`Servidor saiu (código ${code}); reiniciando em ${wait / 1000}s`);
    setTimeout(start, wait);
  });
}

log('Supervisor iniciado');
start();
