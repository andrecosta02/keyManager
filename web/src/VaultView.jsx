import React, { useCallback, useEffect, useRef, useState } from 'react';
import { api, post, setOnVerify, verified } from './api.js';
import { EntryForm, GroupForm, HistoryForm, ImportForm, SettingsForm, VerifyForm } from './forms.jsx';
import { EyeButton, PanelIcon, Segmented, useLocalState } from './ui.jsx';
import Tour from './Tour.jsx';
import { TOUR_STEPS } from './tutorial.js';

const SIDEBAR = { min: 200, max: 480, initial: 260 };
const clamp = (n) => Math.min(SIDEBAR.max, Math.max(SIDEBAR.min, Math.round(n)));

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

const hasAlert = (e) => Boolean(e.alerts?.reusedWith || e.alerts?.ageDays || e.alerts?.weak);
const normalize = (s) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
const plural = (n, one, many) => `${n} ${n > 1 ? many : one}`;

function Entry({ entry, path, onEdit, onHistory, onDelete, notify, tourTarget }) {
  const [revealed, setRevealed] = useState(null);

  useEffect(() => {
    if (revealed === null) return undefined;
    const timer = setTimeout(() => setRevealed(null), 15_000);
    return () => clearTimeout(timer);
  }, [revealed]);

  const act = (fn) => () => fn().catch((e) => !e.cancelled && notify(e.message));
  const copyUser = act(async () => {
    await navigator.clipboard.writeText(entry.username);
    notify('Usuário copiado');
  });
  const copyPassword = act(async () => {
    await verified(() => post(`/entries/${entry.id}/copy`));
    notify('Senha copiada. Será apagada em 30 segundos.');
  });
  const toggle = act(async () => {
    if (revealed !== null) return setRevealed(null);
    setRevealed((await verified(() => post(`/entries/${entry.id}/reveal`))).password);
  });

  return (
    <li className="entry" data-tour={tourTarget ? 'entry' : undefined}>
      <div className="entry-info">
        <strong>{entry.description}</strong>
        {path && <span className="muted">{path}</span>}
        {entry.alerts?.reusedWith && (
          <span className="badge">⚠ Mesma senha de: {entry.alerts.reusedWith.join(', ')}</span>
        )}
        {entry.alerts?.weak && <span className="badge">⚠ Senha fraca</span>}
        {entry.alerts?.ageDays && <span className="badge">⚠ Senha trocada há {entry.alerts.ageDays} dias</span>}
        {/^https?:\/\//i.test(entry.url) && <a href={entry.url} target="_blank" rel="noreferrer">{entry.url}</a>}
        {entry.notes && <span className="muted notes">{entry.notes}</span>}
      </div>
      <div className="field">
        <span className="muted">Usuário</span>
        <span className="secret"><code>{entry.username || '—'}</code></span>
        <button onClick={copyUser} disabled={!entry.username}>Copiar usuário</button>
      </div>
      <div className="field">
        <span className="muted">Senha</span>
        <span className="secret">
          <code>{revealed ?? '**********'}</code>
          <EyeButton shown={revealed !== null} onClick={toggle} />
        </span>
        <button className="primary" onClick={copyPassword}>Copiar senha</button>
      </div>
      <div className="entry-actions">
        {entry.historyCount > 0 && <button onClick={onHistory}>🕘 Senhas anteriores ({entry.historyCount})</button>}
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
  const searchRef = useRef();
  const [verifyPrompt, setVerifyPrompt] = useState(null);
  const [view, setView] = useLocalState('km-view', 'list');
  const [columns, setColumns] = useLocalState('km-columns', 3);
  const [collapsed, setCollapsed] = useLocalState('km-sidebar-collapsed', false);
  const [sidebarWidth, setSidebarWidth] = useLocalState('km-sidebar-width', SIDEBAR.initial);

  // A janela de confirmação é aberta pela api.js quando o servidor pede (ver/copiar senha).
  useEffect(() => {
    setOnVerify(() => new Promise((resolve, reject) => setVerifyPrompt({ resolve, reject })));
  }, []);
  const finishVerify = (ok) => {
    if (ok) verifyPrompt.resolve();
    else verifyPrompt.reject(Object.assign(new Error('Cancelado'), { cancelled: true }));
    setVerifyPrompt(null);
  };

  // Arrastar a divisória redimensiona o menu; duplo clique volta ao tamanho padrão.
  const startResize = (e) => {
    e.preventDefault();
    const handle = e.currentTarget;
    handle.setPointerCapture(e.pointerId);
    document.body.classList.add('resizing');
    const move = (ev) => setSidebarWidth(clamp(ev.clientX));
    const stop = () => {
      document.body.classList.remove('resizing');
      handle.removeEventListener('pointermove', move);
      handle.removeEventListener('pointerup', stop);
    };
    handle.addEventListener('pointermove', move);
    handle.addEventListener('pointerup', stop);
  };
  const resizeWithKeys = (e) => {
    const step = { ArrowLeft: -20, ArrowRight: 20 }[e.key];
    if (step) setSidebarWidth(clamp(sidebarWidth + step));
  };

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

  const close = () => setModal(null);
  const saved = () => { close(); load(); };
  const lock = () => post('/lock').then(refreshStatus).catch((e) => notify(e.message));
  const newEntry = () => setModal({ type: 'entry', entry: { groupId: selected, description: '', username: '', url: '', notes: '' } });

  // Tutorial: abre sozinho no primeiro acesso e pelo botão em Configurações.
  const [tour, setTour] = useState(null); // passos do tour aberto, ou null
  const autoStarted = useRef(false);
  const startTour = useCallback(() => {
    setModal(null);
    setCollapsed(false);
    setQuery('');
    setOnlyAlerts(false);
    // Espera a tela se ajustar (menu expandido, janelas fechadas) antes de ver quais passos opcionais existem.
    setTimeout(() => setTour(TOUR_STEPS.filter((s) => !s.optional || document.querySelector(`[data-tour="${s.target}"]`))), 60);
  }, [setCollapsed]);
  const tourStep = useCallback((step) => setModal(step.modal ? { type: step.modal } : null), []);
  const endTour = () => {
    setTour(null);
    setModal(null);
    if (!data.settings.tutorialDone) {
      api('/settings', { method: 'PUT', body: { tutorialDone: true } }).then(load).catch((e) => notify(e.message));
    }
  };
  useEffect(() => {
    if (data.settings.tutorialDone === false && !autoStarted.current) {
      autoStarted.current = true;
      startTour();
    }
  }, [data.settings.tutorialDone, startTour]);

  // Atalhos: Ctrl+K (ou /) busca, Alt+N nova senha, Alt+B bloqueia, Alt+M menu.
  // O Esc é tratado por cada janela. (O Chrome não deixa sites usarem Ctrl+N.)
  useEffect(() => {
    const onKey = (e) => {
      const typing = e.target.closest?.('input, textarea, select');
      const busy = modal || verifyPrompt;
      if ((e.ctrlKey || e.metaKey) && e.code === 'KeyK' && !busy) {
        e.preventDefault();
        searchRef.current.focus();
        searchRef.current.select();
      } else if (e.key === '/' && !typing && !busy) {
        e.preventDefault();
        searchRef.current.focus();
      } else if (e.altKey && e.code === 'KeyN' && !busy) {
        e.preventDefault();
        newEntry();
      } else if (e.altKey && e.code === 'KeyM' && !busy) {
        e.preventDefault();
        setCollapsed(!collapsed);
      } else if (e.altKey && e.code === 'KeyB') {
        e.preventDefault();
        lock();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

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

  const count = (key) => data.entries.filter((e) => e.alerts?.[key]).length;
  const [reused, weak, old] = [count('reusedWith'), count('weak'), count('ageDays')];
  const summary = [
    reused && plural(reused, 'senha repetida', 'senhas repetidas'),
    weak && plural(weak, 'senha fraca', 'senhas fracas'),
    old && `${plural(old, 'senha antiga', 'senhas antigas')} (mais de ${data.settings.maxAgeDays} dias)`,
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

  return (
    <div className={`layout${collapsed ? ' collapsed' : ''}`} style={{ '--sidebar': `${sidebarWidth}px` }}>
      {collapsed ? (
        <aside className="rail">
          <img src="/favicon.svg" alt="KeyManager" width="28" height="28" />
          <div className="spacer" />
          <button onClick={() => setModal({ type: 'import' })} title="Importar" aria-label="Importar">📥</button>
          <button onClick={() => setModal({ type: 'settings' })} title="Configurações" aria-label="Configurações">⚙</button>
          <button onClick={lock} title="Bloquear (Alt+B)" aria-label="Bloquear">🔒</button>
          <button className="collapse-button" onClick={() => setCollapsed(false)} title="Expandir menu (Alt+M)" aria-label="Expandir menu">
            <PanelIcon />
          </button>
        </aside>
      ) : (
      <aside>
        <h1><img src="/favicon.svg" alt="" width="24" height="24" /> KeyManager</h1>
        <nav data-tour="groups">
          <button className={!current && !onlyAlerts ? 'active' : ''} onClick={() => select(null)}>Todas as senhas</button>
          {groups.map((g) => (
            <button key={g.id} style={{ paddingLeft: 12 + g.depth * 18 }}
              className={g.id === selected && !onlyAlerts ? 'active' : ''}
              onClick={() => select(g.id)}>
              {g.depth ? '└ ' : '📁 '}{g.name}
            </button>
          ))}
        </nav>
        <button data-tour="new-group" onClick={() => setModal({ type: 'group', group: { name: '', parentId: selected } })}>
          + Novo {current ? 'subgrupo' : 'grupo'}
        </button>
        {current && (
          <div className="row">
            <button onClick={() => setModal({ type: 'group', group: current })}>Renomear / mover</button>
            <button className="danger" onClick={() => remove(`/groups/${current.id}`, `Excluir o grupo "${current.name}"?`)}>Excluir</button>
          </div>
        )}
        <div className="spacer" />
        <button data-tour="import" onClick={() => setModal({ type: 'import' })}>Importar</button>
        <button data-tour="settings" onClick={() => setModal({ type: 'settings' })}>⚙ Configurações</button>
        <button data-tour="lock" onClick={lock} title="Alt+B">🔒 Bloquear</button>
        <button data-tour="collapse" className="collapse-button" onClick={() => setCollapsed(true)} title="Recolher menu (Alt+M)">
          <PanelIcon /> Recolher menu
        </button>
        <div className="resizer" role="separator" aria-orientation="vertical" aria-label="Largura do menu"
          aria-valuemin={SIDEBAR.min} aria-valuemax={SIDEBAR.max} aria-valuenow={sidebarWidth} tabIndex={0}
          title="Arraste para ajustar a largura (duplo clique volta ao padrão)"
          onPointerDown={startResize} onKeyDown={resizeWithKeys} onDoubleClick={() => setSidebarWidth(SIDEBAR.initial)} />
      </aside>
      )}
      <main>
        <header>
          <input data-tour="search" ref={searchRef} type="search" placeholder="Buscar em todo o cofre… (Ctrl+K)" value={query}
            onChange={(e) => { setQuery(e.target.value); setOnlyAlerts(false); }} />
          <button data-tour="new-entry" className="primary" onClick={newEntry} title="Alt+N">+ Nova senha</button>
        </header>
        {summary && (
          <div data-tour="alerts" className="alert-banner" role="status">
            <span>⚠ {summary}</span>
            <button onClick={() => { setOnlyAlerts(!onlyAlerts); setQuery(''); }}>{onlyAlerts ? 'Ver todas' : 'Ver quais'}</button>
          </div>
        )}
        <div className="list-header">
          <h2>
            {onlyAlerts ? 'Senhas com alerta' : q ? 'Resultado da busca' : current ? current.path : 'Todas as senhas'}
            <span className="muted count">{entries.length}</span>
          </h2>
          <div data-tour="view" className="view-controls">
            {view === 'grid' && (
              <Segmented label="Colunas" value={columns} onChange={setColumns}
                options={[[2, '2', '2 colunas'], [3, '3', '3 colunas'], [4, '4', '4 colunas']]} />
            )}
            <Segmented label="Visualização" value={view} onChange={setView}
              options={[['list', '☰ Lista', 'Mostrar em lista'], ['grid', '▦ Grade', 'Mostrar em grade']]} />
          </div>
        </div>
        {entries.length === 0 && <p className="muted">Nenhuma senha aqui ainda.</p>}
        <ul className={`entries${view === 'grid' ? ' grid' : ''}`} data-cols={columns}>
          {entries.map((e, i) => (
            <Entry key={e.id} entry={e} notify={notify} tourTarget={i === 0}
              path={groups.find((g) => g.id === e.groupId)?.path}
              onEdit={() => setModal({ type: 'entry', entry: e })}
              onHistory={() => setModal({ type: 'history', entry: e })}
              onDelete={() => remove(`/entries/${e.id}`, `Excluir "${e.description}"?`)} />
          ))}
        </ul>
      </main>
      {modal?.type === 'entry' && <EntryForm entry={modal.entry} groups={groups} onClose={close} onSaved={saved} />}
      {modal?.type === 'history' && <HistoryForm entry={modal.entry} onClose={close} notify={notify} />}
      {modal?.type === 'group' && <GroupForm group={modal.group} groups={groups} onClose={close} onSaved={saved} />}
      {modal?.type === 'import' && (
        <ImportForm groupId={selected} groups={groups} onClose={close}
          onSaved={(n) => { saved(); notify(`${n} senha(s) importada(s)`); }} />
      )}
      {modal?.type === 'settings' && (
        <SettingsForm hello={hello} settings={data.settings} onSettingsSaved={load} onTutorial={startTour}
          refreshStatus={refreshStatus} onClose={close} notify={notify} />
      )}
      {verifyPrompt && <VerifyForm hello={hello} onDone={() => finishVerify(true)} onCancel={() => finishVerify(false)} />}
      {tour && <Tour steps={tour} onStep={tourStep} onClose={endTour} />}
      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}
