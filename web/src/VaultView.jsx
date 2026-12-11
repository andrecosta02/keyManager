import React, { useCallback, useEffect, useRef, useState } from 'react';
import { api, post } from './api.js';
import { EntryForm, GroupForm, ImportForm, SettingsForm } from './forms.jsx';

// Grupos em ordem de árvore, com o nível e o caminho completo.
export function tree(groups, parentId = null, depth = 0, prefix = '') {
  return groups
    .filter((g) => g.parentId === parentId)
    .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
    .flatMap((g) => {
      const path = prefix + g.name;
      return [{ ...g, depth, path }, ...tree(groups, g.id, depth + 1, `${path} / `)];
    });
}

const hasAlert = (e) => Boolean(e.alerts?.reusedWith || e.alerts?.ageDays);
const normalize = (s) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

function Entry({ entry, path, onEdit, onDelete, notify }) {
  const [revealed, setRevealed] = useState(null);

  useEffect(() => {
    if (revealed === null) return undefined;
    const timer = setTimeout(() => setRevealed(null), 15_000);
    return () => clearTimeout(timer);
  }, [revealed]);

  const act = (fn) => () => fn().catch((e) => notify(e.message));
  const copyUser = act(async () => {
    await navigator.clipboard.writeText(entry.username);
    notify('Usuário copiado');
  });
  const copyPassword = act(async () => {
    await post(`/entries/${entry.id}/copy`);
    notify('Senha copiada. Será apagada em 30 segundos.');
  });
  const toggle = act(async () => {
    setRevealed(revealed === null ? (await post(`/entries/${entry.id}/reveal`)).password : null);
  });

  return (
    <li className="entry">
      <div className="entry-info">
        <strong>{entry.description}</strong>
        {path && <span className="muted">{path}</span>}
        {entry.alerts?.reusedWith && (
          <span className="badge">⚠ Mesma senha de: {entry.alerts.reusedWith.join(', ')}</span>
        )}
        {entry.alerts?.ageDays && <span className="badge">⚠ Senha trocada há {entry.alerts.ageDays} dias</span>}
        {/^https?:\/\//i.test(entry.url) && <a href={entry.url} target="_blank" rel="noreferrer">{entry.url}</a>}
        {entry.notes && <span className="muted notes">{entry.notes}</span>}
      </div>
      <div className="field">
        <span className="muted">Usuário</span>
        <code>{entry.username || '—'}</code>
        <button onClick={copyUser} disabled={!entry.username}>Copiar usuário</button>
      </div>
      <div className="field">
        <span className="muted">Senha</span>
        <code>{revealed ?? '**********'}</code>
        <button onClick={toggle}>{revealed === null ? 'Mostrar' : 'Ocultar'}</button>
        <button className="primary" onClick={copyPassword}>Copiar senha</button>
      </div>
      <div className="entry-actions">
        <button onClick={onEdit}>Editar</button>
        <button className="danger" onClick={onDelete}>Excluir</button>
      </div>
    </li>
  );
}

export default function VaultView({ hello, refreshStatus }) {
  const [data, setData] = useState({ groups: [], entries: [], settings: {} });
  const [selected, setSelected] = useState(null); // null = todas
  const [query, setQuery] = useState('');
  const [onlyAlerts, setOnlyAlerts] = useState(false);
  const [modal, setModal] = useState(null);
  const [toast, setToast] = useState('');
  const toastTimer = useRef();

  const notify = useCallback((message) => {
    setToast(message);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(''), 4000);
  }, []);
  const load = useCallback(() => api('/vault').then(setData).catch((e) => notify(e.message)), [notify]);
  useEffect(() => { load(); }, [load]);

  // Atividade do usuário mantém a sessão aberta (no máximo um aviso a cada 30s).
  useEffect(() => {
    let last = 0;
    const ping = () => {
      if (Date.now() - last < 30_000) return;
      last = Date.now();
      post('/ping').catch(() => {});
    };
    const events = ['pointerdown', 'keydown', 'pointermove', 'wheel'];
    events.forEach((e) => window.addEventListener(e, ping));
    return () => events.forEach((e) => window.removeEventListener(e, ping));
  }, []);

  const groups = tree(data.groups);
  const current = groups.find((g) => g.id === selected);
  // Um grupo mostra também as senhas dos seus subgrupos; a busca olha o cofre inteiro.
  const visibleIds = new Set(current ? [current.id, ...tree(data.groups, current.id).map((g) => g.id)] : []);
  const q = normalize(query.trim());
  const entries = data.entries
    .filter((e) => {
      if (onlyAlerts) return hasAlert(e);
      return q
        ? normalize(`${e.description} ${e.username} ${e.url} ${e.notes}`).includes(q)
        : !current || visibleIds.has(e.groupId);
    })
    .sort((a, b) => a.description.localeCompare(b.description, 'pt-BR'));

  const reused = data.entries.filter((e) => e.alerts?.reusedWith).length;
  const old = data.entries.filter((e) => e.alerts?.ageDays).length;
  const summary = [
    reused && `${reused} ${reused > 1 ? 'senhas repetidas' : 'senha repetida'}`,
    old && `${old} ${old > 1 ? 'senhas antigas' : 'senha antiga'} (mais de ${data.settings.maxAgeDays} dias)`,
  ].filter(Boolean).join(' · ');
  const select = (id) => { setSelected(id); setQuery(''); setOnlyAlerts(false); };

  const remove = async (path, question) => {
    if (!window.confirm(question)) return;
    try {
      await api(path, { method: 'DELETE' });
      if (path === `/groups/${selected}`) setSelected(null);
      load();
    } catch (e) {
      notify(e.message);
    }
  };

  const close = () => setModal(null);
  const saved = () => { close(); load(); };
  const lock = () => post('/lock').then(refreshStatus).catch((e) => notify(e.message));

  return (
    <div className="layout">
      <aside>
        <h1><img src="/favicon.svg" alt="" width="24" height="24" /> KeyManager</h1>
        <nav>
          <button className={!current && !onlyAlerts ? 'active' : ''} onClick={() => select(null)}>Todas as senhas</button>
          {groups.map((g) => (
            <button key={g.id} style={{ paddingLeft: 12 + g.depth * 18 }}
              className={g.id === selected && !onlyAlerts ? 'active' : ''}
              onClick={() => select(g.id)}>
              {g.depth ? '└ ' : '📁 '}{g.name}
            </button>
          ))}
        </nav>
        <button onClick={() => setModal({ type: 'group', group: { name: '', parentId: selected } })}>
          + Novo {current ? 'subgrupo' : 'grupo'}
        </button>
        {current && (
          <div className="row">
            <button onClick={() => setModal({ type: 'group', group: current })}>Renomear / mover</button>
            <button className="danger" onClick={() => remove(`/groups/${current.id}`, `Excluir o grupo "${current.name}"?`)}>Excluir</button>
          </div>
        )}
        <div className="spacer" />
        <button onClick={() => setModal({ type: 'import' })}>Importar</button>
        <button onClick={() => setModal({ type: 'settings' })}>⚙ Configurações</button>
        <button onClick={lock}>🔒 Bloquear</button>
      </aside>
      <main>
        <header>
          <input type="search" placeholder="Buscar em todo o cofre…" value={query}
            onChange={(e) => { setQuery(e.target.value); setOnlyAlerts(false); }} />
          <button className="primary"
            onClick={() => setModal({ type: 'entry', entry: { groupId: selected, description: '', username: '', url: '', notes: '' } })}>
            + Nova senha
          </button>
        </header>
        {summary && (
          <div className="alert-banner" role="status">
            <span>⚠ {summary}</span>
            <button onClick={() => { setOnlyAlerts(!onlyAlerts); setQuery(''); }}>{onlyAlerts ? 'Ver todas' : 'Ver quais'}</button>
          </div>
        )}
        <h2>{onlyAlerts ? 'Senhas com alerta' : q ? 'Resultado da busca' : current ? current.path : 'Todas as senhas'}</h2>
        {entries.length === 0 && <p className="muted">Nenhuma senha aqui ainda.</p>}
        <ul className="entries">
          {entries.map((e) => (
            <Entry key={e.id} entry={e} notify={notify}
              path={groups.find((g) => g.id === e.groupId)?.path}
              onEdit={() => setModal({ type: 'entry', entry: e })}
              onDelete={() => remove(`/entries/${e.id}`, `Excluir "${e.description}"?`)} />
          ))}
        </ul>
      </main>
      {modal?.type === 'entry' && <EntryForm entry={modal.entry} groups={groups} onClose={close} onSaved={saved} />}
      {modal?.type === 'group' && <GroupForm group={modal.group} groups={groups} onClose={close} onSaved={saved} />}
      {modal?.type === 'import' && (
        <ImportForm groupId={selected} groups={groups} onClose={close}
          onSaved={(count) => { saved(); notify(`${count} senha(s) importada(s)`); }} />
      )}
      {modal?.type === 'settings' && (
        <SettingsForm hello={hello} settings={data.settings} onSettingsSaved={load}
          refreshStatus={refreshStatus} onClose={close} notify={notify} />
      )}
      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}
