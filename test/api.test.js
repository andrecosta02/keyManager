import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { createApp } from '../server/app.js';

const port = 4799;
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'km-test-'));
let server;
let cookie = '';

// http.request permite definir Host e Origin, o que o fetch não deixa.
function call(method, url, body, headers = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request({
      host: '127.0.0.1', port, method, path: url,
      headers: {
        host: `localhost:${port}`, origin: `http://localhost:${port}`, 'x-keymanager': '1',
        'content-type': 'application/json', cookie, ...headers,
      },
    }, (res) => {
      let raw = '';
      res.on('data', (d) => { raw += d; });
      res.on('end', () => {
        const set = res.headers['set-cookie']?.[0];
        if (set) cookie = set.split(';')[0];
        resolve({ status: res.statusCode, body: raw ? JSON.parse(raw) : null, raw });
      });
    });
    req.on('error', reject);
    req.end(body ? JSON.stringify(body) : undefined);
  });
}

before(() => new Promise((resolve) => {
  server = createApp({ dataDir, port }).listen(port, '127.0.0.1', resolve);
}));
after(() => {
  server.close();
  fs.rmSync(dataDir, { recursive: true, force: true });
});

const master = 'frase de teste bem longa';
const secret = 'S3gredo;de-teste';

test('rejeita senha mestra curta e cria o cofre', async () => {
  assert.equal((await call('POST', '/api/setup', { password: 'curta' })).status, 400);
  assert.equal((await call('POST', '/api/setup', { password: master })).status, 200);
  assert.equal((await call('POST', '/api/setup', { password: master })).status, 409);
});

test('bloqueia Host, Origin e requisições sem cabeçalho próprio', async () => {
  assert.equal((await call('GET', '/api/status', null, { host: 'evil.example' })).status, 403);
  assert.equal((await call('POST', '/api/lock', {}, { origin: 'http://evil.example' })).status, 403);
  assert.equal((await call('POST', '/api/lock', {}, { 'x-keymanager': '' })).status, 403);
});

test('grupos, subgrupos e senhas', async () => {
  const parent = (await call('POST', '/api/groups', { name: 'Trabalho' })).body;
  const child = (await call('POST', '/api/groups', { name: 'Servidores', parentId: parent.id })).body;
  assert.equal(child.parentId, parent.id);
  assert.equal((await call('PUT', `/api/groups/${parent.id}`, { name: 'x', parentId: child.id })).status, 400);

  await call('POST', '/api/entries', { description: 'VPN', username: 'ana', password: secret, groupId: child.id });
  const list = await call('GET', '/api/vault');
  assert.equal(list.body.entries.length, 1);
  assert.ok(!list.raw.includes(secret), 'a listagem não pode conter senhas');
  const { id } = list.body.entries[0];
  assert.equal((await call('POST', `/api/entries/${id}/reveal`, {})).body.password, secret);

  await call('PUT', `/api/entries/${id}`, { description: 'VPN 2', username: 'ana', password: '', groupId: child.id });
  assert.equal((await call('POST', `/api/entries/${id}/reveal`, {})).body.password, secret);
  assert.equal((await call('DELETE', `/api/groups/${child.id}`)).status, 409);
});

test('importação é tudo ou nada', async () => {
  assert.equal((await call('POST', '/api/import', { text: 'a;b;c\nlinha ruim' })).status, 400);
  assert.equal((await call('GET', '/api/vault')).body.entries.length, 1);
  assert.equal((await call('POST', '/api/import', { text: 'Email;ana@x.test;a;b' })).body.count, 1);
});

test('alertas de senha repetida, configuráveis', async () => {
  await call('POST', '/api/entries', { description: 'Banco', username: 'ana', password: secret });
  const flagged = (await call('GET', '/api/vault')).body.entries.filter((e) => e.alerts.reusedWith);
  assert.deepEqual(flagged.map((e) => e.alerts.reusedWith).sort(), [['Banco'], ['VPN 2']]);

  assert.equal((await call('PUT', '/api/settings', { reuseAlert: false, ageAlert: true, maxAgeDays: 5 })).status, 400);
  await call('PUT', '/api/settings', { reuseAlert: false, ageAlert: true, maxAgeDays: 30 });
  const list = (await call('GET', '/api/vault')).body;
  assert.equal(list.settings.reuseAlert, false);
  assert.ok(list.entries.every((e) => !e.alerts.reusedWith && !e.alerts.ageDays));

  const banco = list.entries.find((e) => e.description === 'Banco');
  await call('DELETE', `/api/entries/${banco.id}`);
  await call('PUT', '/api/settings', { reuseAlert: true, ageAlert: true, maxAgeDays: 365 });
});

test('nada em texto puro no disco', () => {
  const file = fs.readFileSync(path.join(dataDir, 'vault.json'), 'utf8');
  for (const value of [secret, master, 'VPN', 'Trabalho', 'ana@x.test']) assert.ok(!file.includes(value), value);
});

test('troca da senha mestra', async () => {
  const next = 'outra frase bem longa';
  assert.equal((await call('POST', '/api/master-password', { current: master, next })).status, 200);
  await call('POST', '/api/lock', {});
  assert.equal((await call('POST', '/api/login', { password: master })).status, 401);
  assert.equal((await call('POST', '/api/login', { password: next })).status, 200);
  assert.equal((await call('POST', '/api/master-password', { current: next, next: master })).status, 200);
});

test('bloqueio, login e limite de tentativas', async () => {
  await call('POST', '/api/lock', {});
  assert.equal((await call('GET', '/api/vault')).status, 401);
  assert.equal((await call('POST', '/api/login', { password: master })).status, 200);
  assert.equal((await call('GET', '/api/vault')).body.entries.length, 2);
  await call('POST', '/api/lock', {});
  for (let i = 0; i < 5; i += 1) assert.equal((await call('POST', '/api/login', { password: 'errada' })).status, 401);
  assert.equal((await call('POST', '/api/login', { password: master })).status, 429);
});
