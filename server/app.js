import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { Vault } from './vault.js';
import { Session } from './session.js';
import { helloRoutes } from './hello.js';
import { copySecret } from './windows.js';
import { passwordStrength, WEAK_SCORE } from '../shared/strength.js';

const MIN_PASSWORD = 12;
const DAY = 86_400_000;
const HISTORY_KEPT = 10;
const DEFAULT_SETTINGS = {
  reuseAlert: true, ageAlert: true, weakAlert: true, maxAgeDays: 365,
  lockOnWindowsLock: true, idleMinutes: 5, confirmCopy: false, tutorialDone: false,
};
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

export function createApp({ dataDir, port, webDir }) {
  const app = express();
  const vault = new Vault(dataDir);
  const session = new Session();
  const settingsOf = (data) => ({ ...DEFAULT_SETTINGS, ...data.settings });
  const startSession = (res, key) => session.start(res, key, settingsOf(vault.data(key)));
  app.locals.onWindowsLock = () => session.windowsLocked();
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
    startSession(res, await vault.create(newPassword(req.body.password)));
    res.json({ ok: true });
  }));

  app.post('/api/login', limiter, wrap(async (req, res) => {
    const key = await vault.unlockWithPassword(String(req.body.password ?? ''));
    if (!key) return limiter.fail(res, 'Senha mestra incorreta');
    limiter.reset();
    startSession(res, key);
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

  // Com "confirmar antes de copiar" ligado, ver/copiar senhas exige ter confirmado
  // a identidade (senha mestra ou Windows Hello) nos últimos 2 minutos.
  const requireVerified = (req, res, next) => {
    if (settingsOf(vault.data(req.vaultKey)).confirmCopy && !session.isVerified()) {
      return res.status(403).json({ error: 'Confirme sua identidade para continuar', needsVerify: true });
    }
    next();
  };

  app.post('/api/verify', requireSession, limiter, wrap(async (req, res) => {
    if (!(await vault.unlockWithPassword(String(req.body.password ?? '')))) return limiter.fail(res, 'Senha mestra incorreta');
    limiter.reset();
    session.verify();
    res.json({ ok: true });
  }));

  const markVerified = () => session.verify();
  app.use('/api/hello', helloRoutes({ vault, startSession, markVerified, origins, requireSession, limiter, wrap }));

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

  // A listagem nunca envia senhas (nem as antigas), só os alertas calculados a partir delas.
  app.get('/api/vault', requireSession, (req, res) => {
    let data = vault.data(req.vaultKey);
    // Senhas cadastradas antes do medidor de força: calcula uma vez e guarda.
    if (data.entries.some((e) => e.strength == null)) {
      data = mutate(req, (d) => {
        for (const e of d.entries) e.strength ??= passwordStrength(e.password).score;
        return d;
      });
    }
    const settings = settingsOf(data);
    const byPassword = new Map();
    for (const e of data.entries) byPassword.set(e.password, [...(byPassword.get(e.password) ?? []), e]);

    const entries = data.entries.map((entry) => {
      const { password, history = [], strength, ...rest } = entry;
      const alerts = {};
      const same = byPassword.get(password).filter((other) => other !== entry);
      if (settings.reuseAlert && same.length) alerts.reusedWith = same.map((o) => o.description);
      const days = Math.floor((Date.now() - Date.parse(entry.passwordChangedAt ?? entry.updatedAt)) / DAY);
      if (settings.ageAlert && days > settings.maxAgeDays) alerts.ageDays = days;
      if (settings.weakAlert && strength <= WEAK_SCORE) alerts.weak = true;
      return { ...rest, alerts, historyCount: history.length };
    });
    res.json({ groups: data.groups, entries, settings });
  });

  const between = (value, min, max, message) => {
    const n = Number(value);
    if (!Number.isInteger(n) || n < min || n > max) throw bad(message);
    return n;
  };

  // Aceita alteração parcial: o que não vier mantém o valor atual.
  app.put('/api/settings', requireSession, (req, res) => {
    const settings = mutate(req, (data) => {
      const merged = { ...settingsOf(data), ...req.body };
      data.settings = {
        reuseAlert: Boolean(merged.reuseAlert),
        ageAlert: Boolean(merged.ageAlert),
        weakAlert: Boolean(merged.weakAlert),
        maxAgeDays: between(merged.maxAgeDays, 30, 3650, 'O prazo de senha antiga deve ficar entre 30 e 3650 dias'),
        lockOnWindowsLock: Boolean(merged.lockOnWindowsLock),
        confirmCopy: Boolean(merged.confirmCopy),
        tutorialDone: Boolean(merged.tutorialDone),
        idleMinutes: between(merged.idleMinutes, 1, 60, 'O tempo de bloqueio deve ficar entre 1 e 60 minutos'),
      };
      return data.settings;
    });
    session.configure(settings);
    res.json(settings);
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

  // Campos derivados da senha, recalculados sempre que ela muda.
  const passwordFields = (password, now) => ({
    password, passwordChangedAt: now, strength: passwordStrength(password).score,
  });

  app.post('/api/entries', requireSession, (req, res) => {
    mutate(req, (data) => {
      const now = new Date().toISOString();
      data.entries.push({
        id: crypto.randomUUID(),
        ...entryFields(data, req.body),
        ...passwordFields(text(req.body.password, 'senha', { max: 2000, required: true }), now),
        updatedAt: now,
      });
    });
    res.json({ ok: true });
  });

  app.put('/api/entries/:id', requireSession, (req, res) => {
    mutate(req, (data) => {
      const entry = find(data.entries, req.params.id);
      const now = new Date().toISOString();
      Object.assign(entry, entryFields(data, req.body), { updatedAt: now });
      // Senha em branco na edição = manter a atual. Ao trocar, a anterior vai para o histórico.
      if (req.body.password && req.body.password !== entry.password) {
        const next = text(req.body.password, 'senha', { max: 2000 });
        entry.history = [
          { password: entry.password, since: entry.passwordChangedAt ?? entry.updatedAt, until: now },
          ...(entry.history ?? []),
        ].slice(0, HISTORY_KEPT);
        Object.assign(entry, passwordFields(next, now));
      }
    });
    res.json({ ok: true });
  });

  // Senhas anteriores (da mais recente para a mais antiga).
  app.post('/api/entries/:id/history', requireSession, requireVerified, (req, res) => {
    res.json({ history: find(vault.data(req.vaultKey).entries, req.params.id).history ?? [] });
  });

  app.post('/api/entries/:id/history/:index/copy', requireSession, requireVerified, wrap(async (req, res) => {
    const old = (find(vault.data(req.vaultKey).entries, req.params.id).history ?? [])[Number(req.params.index)];
    if (!old) throw bad('Item do histórico não encontrado', 404);
    await copySecret(old.password);
    res.json({ ok: true });
  }));

  app.delete('/api/entries/:id', requireSession, (req, res) => {
    mutate(req, (data) => {
      find(data.entries, req.params.id);
      data.entries = data.entries.filter((e) => e.id !== req.params.id);
    });
    res.json({ ok: true });
  });

  app.post('/api/entries/:id/reveal', requireSession, requireVerified, (req, res) => {
    res.json({ password: find(vault.data(req.vaultKey).entries, req.params.id).password });
  });

  app.post('/api/entries/:id/copy', requireSession, requireVerified, wrap(async (req, res) => {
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
          url: '', notes: '', updatedAt: now, ...passwordFields(password, now),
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
