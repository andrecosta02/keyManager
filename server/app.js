import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { Vault } from './vault.js';
import { Session } from './session.js';
import { helloRoutes } from './hello.js';
import { copySecret } from './windows.js';

const MIN_PASSWORD = 12;
const DAY = 86_400_000;
const DEFAULT_SETTINGS = { reuseAlert: true, ageAlert: true, maxAgeDays: 365 };
const wrap = (fn) => (req, res, next) => fn(req, res, next).catch(next);
const bad = (message, status = 400) => Object.assign(new Error(message), { status });

// Após 5 erros, bloqueia por 30s, 60s, 120s... (máx. 15 min).
function createLimiter() {
  let failures = 0;
  let blockedUntil = 0;
  const limiter = (req, res, next) => {
    const wait = Math.ceil((blockedUntil - Date.now()) / 1000);
    if (wait > 0) return res.status(429).json({ error: `Muitas tentativas. Aguarde ${wait}s.` });
    next();
  };
  limiter.fail = (res, error) => {
    failures += 1;
    if (failures >= 5) blockedUntil = Date.now() + Math.min(30_000 * 2 ** (failures - 5), 900_000);
    res.status(401).json({ error });
  };
  limiter.reset = () => { failures = 0; blockedUntil = 0; };
  return limiter;
}

const text = (value, name, { max = 500, required = false } = {}) => {
  const s = value == null ? '' : String(value);
  if (required && !s.trim()) throw bad(`Preencha o campo "${name}"`);
  if (s.length > max) throw bad(`Campo "${name}" longo demais`);
  return s;
};

export function createApp({ dataDir, port, webDir, idleMs = 5 * 60_000 }) {
  const app = express();
  const vault = new Vault(dataDir);
  const session = new Session(idleMs);
  const limiter = createLimiter();
  const origins = [`http://localhost:${port}`];
  const hosts = [`localhost:${port}`];

  app.disable('x-powered-by');
  app.use((req, res, next) => {
    // Host fixo barra DNS rebinding; Origin + cabeçalho próprio barram CSRF.
    if (!hosts.includes(req.headers.host)) return res.status(403).json({ error: `Acesse por ${origins[0]}` });
    if (req.method !== 'GET' && (req.headers['x-keymanager'] !== '1' || !origins.includes(req.headers.origin))) {
      return res.status(403).json({ error: 'Origem não permitida' });
    }
    res.set({
      'Content-Security-Policy': "default-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
      'Cache-Control': 'no-store',
    });
    next();
  });
  app.use(express.json({ limit: '1mb' }));

  const requireSession = (req, res, next) => {
    req.vaultKey = session.key(req);
    if (!req.vaultKey) return res.status(401).json({ error: 'Cofre bloqueado', locked: true });
    next();
  };

  app.get('/api/status', (req, res) => {
    const initialized = vault.exists();
    res.json({
      initialized,
      unlocked: Boolean(session.key(req, { touch: false })),
      hello: initialized ? vault.read().hello[0]?.mode ?? null : null,
    });
  });

  const newPassword = (value) => {
    const password = String(value ?? '');
    if (password.length < MIN_PASSWORD) throw bad(`A senha mestra precisa de pelo menos ${MIN_PASSWORD} caracteres`);
    return password;
  };

  app.post('/api/setup', wrap(async (req, res) => {
    if (vault.exists()) throw bad('Cofre já criado', 409);
    session.start(res, await vault.create(newPassword(req.body.password)));
    res.json({ ok: true });
  }));

  app.post('/api/login', limiter, wrap(async (req, res) => {
    const key = await vault.unlockWithPassword(String(req.body.password ?? ''));
    if (!key) return limiter.fail(res, 'Senha mestra incorreta');
    limiter.reset();
    session.start(res, key);
    res.json({ ok: true });
  }));

  app.post('/api/lock', requireSession, (req, res) => {
    session.lock();
    res.json({ ok: true });
  });

  app.post('/api/ping', requireSession, (req, res) => res.json({ ok: true }));

  app.post('/api/master-password', requireSession, limiter, wrap(async (req, res) => {
    const next = newPassword(req.body.next);
    if (!(await vault.unlockWithPassword(String(req.body.current ?? '')))) return limiter.fail(res, 'Senha atual incorreta');
    limiter.reset();
    const wrapped = await vault.wrapWithPassword(req.vaultKey, next);
    const doc = vault.read();
    doc.password = wrapped;
    vault.write(doc);
    res.json({ ok: true });
  }));

  app.use('/api/hello', helloRoutes({ vault, session, origins, requireSession, limiter, wrap }));

  // Aplica uma alteração nos dados (síncrono, então não há concorrência).
  const mutate = (req, fn) => {
    const data = vault.data(req.vaultKey);
    const result = fn(data);
    vault.saveData(req.vaultKey, data);
    return result;
  };
  const find = (list, id) => {
    const item = list.find((x) => x.id === id);
    if (!item) throw bad('Item não encontrado', 404);
    return item;
  };

  // A listagem nunca envia as senhas, só os alertas calculados a partir delas.
  app.get('/api/vault', requireSession, (req, res) => {
    const data = vault.data(req.vaultKey);
    const settings = { ...DEFAULT_SETTINGS, ...data.settings };
    const byPassword = new Map();
    for (const e of data.entries) byPassword.set(e.password, [...(byPassword.get(e.password) ?? []), e]);

    const entries = data.entries.map((entry) => {
      const { password, ...rest } = entry;
      const alerts = {};
      const same = byPassword.get(password).filter((other) => other !== entry);
      if (settings.reuseAlert && same.length) alerts.reusedWith = same.map((o) => o.description);
      const days = Math.floor((Date.now() - Date.parse(entry.passwordChangedAt ?? entry.updatedAt)) / DAY);
      if (settings.ageAlert && days > settings.maxAgeDays) alerts.ageDays = days;
      return { ...rest, alerts };
    });
    res.json({ groups: data.groups, entries, settings });
  });

  app.put('/api/settings', requireSession, (req, res) => {
    const maxAgeDays = Number(req.body.maxAgeDays);
    if (!Number.isInteger(maxAgeDays) || maxAgeDays < 30 || maxAgeDays > 3650) {
      throw bad('O prazo de senha antiga deve ficar entre 30 e 3650 dias');
    }
    res.json(mutate(req, (data) => {
      data.settings = { reuseAlert: Boolean(req.body.reuseAlert), ageAlert: Boolean(req.body.ageAlert), maxAgeDays };
      return data.settings;
    }));
  });

  const groupFields = (data, body, selfId) => {
    const name = text(body.name, 'nome', { max: 80, required: true }).trim();
    const parentId = body.parentId || null;
    // Impede mover um grupo para dentro dele mesmo.
    for (let id = parentId; id; id = find(data.groups, id).parentId) {
      if (id === selfId) throw bad('Um grupo não pode ficar dentro dele mesmo');
    }
    return { name, parentId };
  };

  app.post('/api/groups', requireSession, (req, res) => {
    res.json(mutate(req, (data) => {
      const group = { id: crypto.randomUUID(), ...groupFields(data, req.body) };
      data.groups.push(group);
      return group;
    }));
  });

  app.put('/api/groups/:id', requireSession, (req, res) => {
    res.json(mutate(req, (data) => {
      const group = find(data.groups, req.params.id);
      return Object.assign(group, groupFields(data, req.body, group.id));
    }));
  });

  app.delete('/api/groups/:id', requireSession, (req, res) => {
    mutate(req, (data) => {
      const { id } = find(data.groups, req.params.id);
      // Só apaga grupo vazio, para nunca perder senhas sem querer.
      if (data.groups.some((g) => g.parentId === id) || data.entries.some((e) => e.groupId === id)) {
        throw bad('Esvazie o grupo antes de excluir (há subgrupos ou senhas nele)', 409);
      }
      data.groups = data.groups.filter((g) => g.id !== id);
    });
    res.json({ ok: true });
  });

  const entryFields = (data, body) => {
    const groupId = body.groupId || null;
    if (groupId) find(data.groups, groupId);
    return {
      groupId,
      description: text(body.description, 'descrição', { required: true }),
      username: text(body.username, 'usuário'),
      url: text(body.url, 'endereço', { max: 2000 }),
      notes: text(body.notes, 'observações', { max: 5000 }),
    };
  };

  app.post('/api/entries', requireSession, (req, res) => {
    mutate(req, (data) => {
      const now = new Date().toISOString();
      data.entries.push({
        id: crypto.randomUUID(),
        ...entryFields(data, req.body),
        password: text(req.body.password, 'senha', { max: 2000, required: true }),
        updatedAt: now,
        passwordChangedAt: now,
      });
    });
    res.json({ ok: true });
  });

  app.put('/api/entries/:id', requireSession, (req, res) => {
    mutate(req, (data) => {
      const entry = find(data.entries, req.params.id);
      const now = new Date().toISOString();
      Object.assign(entry, entryFields(data, req.body), { updatedAt: now });
      // Senha em branco na edição = manter a atual.
      if (req.body.password && req.body.password !== entry.password) {
        entry.password = text(req.body.password, 'senha', { max: 2000 });
        entry.passwordChangedAt = now;
      }
    });
    res.json({ ok: true });
  });

  app.delete('/api/entries/:id', requireSession, (req, res) => {
    mutate(req, (data) => {
      find(data.entries, req.params.id);
      data.entries = data.entries.filter((e) => e.id !== req.params.id);
    });
    res.json({ ok: true });
  });

  app.post('/api/entries/:id/reveal', requireSession, (req, res) => {
    res.json({ password: find(vault.data(req.vaultKey).entries, req.params.id).password });
  });

  app.post('/api/entries/:id/copy', requireSession, wrap(async (req, res) => {
    await copySecret(find(vault.data(req.vaultKey).entries, req.params.id).password);
    res.json({ ok: true });
  }));

  // Importa linhas "descrição;usuário;senha" (ou separadas por TAB).
  app.post('/api/import', requireSession, (req, res) => {
    const count = mutate(req, (data) => {
      const groupId = req.body.groupId || null;
      if (groupId) find(data.groups, groupId);
      const lines = String(req.body.text ?? '').split(/\r?\n/).filter((l) => l.trim());
      if (!lines.length) throw bad('Nada para importar');
      lines.forEach((line, i) => {
        const sep = line.includes('\t') ? '\t' : ';';
        const [description, username = '', ...rest] = line.split(sep);
        const password = rest.join(sep); // a senha pode conter ";"
        if (!description.trim() || !password) throw bad(`Linha ${i + 1} fora do formato; nada foi importado`);
        const now = new Date().toISOString();
        data.entries.push({
          id: crypto.randomUUID(), groupId, description: description.trim(), username: username.trim(),
          password, url: '', notes: '', updatedAt: now, passwordChangedAt: now,
        });
      });
      return lines.length;
    });
    res.json({ count });
  });

  // Backup: o próprio arquivo cifrado, sem o Hello (que só vale nesta máquina).
  app.get('/api/export', requireSession, (req, res) => {
    const doc = vault.read();
    doc.hello = [];
    res.attachment(`keymanager-${new Date().toISOString().slice(0, 10)}.kmbackup`).send(JSON.stringify(doc));
  });

  app.use('/api', (req, res) => res.status(404).json({ error: 'Rota inexistente' }));
  if (webDir && fs.existsSync(webDir)) app.use(express.static(path.resolve(webDir)));

  app.use((err, req, res, next) => {
    const status = err.status ?? (err.type === 'entity.parse.failed' ? 400 : 500);
    if (status === 500) console.error(new Date().toISOString(), err.message);
    res.status(status).json({ error: status === 500 ? 'Erro interno (veja o log)' : err.message });
  });

  return app;
}
