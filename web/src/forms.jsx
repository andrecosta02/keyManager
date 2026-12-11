import React, { useEffect, useRef, useState } from 'react';
import { api, post, helloRegister, helloVerify, verified } from './api.js';
import { getTheme, setTheme } from './theme.js';
import { EyeButton, PasswordInput, Segmented, StrengthMeter } from './ui.jsx';

const THEMES = [['auto', '🖥 Automático'], ['light', '☀️ Claro'], ['dark', '🌙 Escuro']];

function ThemePicker() {
  const [theme, setCurrent] = useState(getTheme);
  return (
    <Segmented label="Tema" options={THEMES} value={theme}
      onChange={(value) => { setTheme(value); setCurrent(value); }} />
  );
}

// Janelas abertas, da mais antiga para a mais recente: o Esc fecha só a de cima.
const openModals = [];

export function Modal({ title, onClose, wide = false, actions = null, children }) {
  // Fecha ao clicar fora, mas só se o clique começou fora: arrastar uma seleção
  // de texto de dentro do modal até o fundo não deve fechá-lo.
  const pressedOutside = useRef(false);
  const isBackdrop = (e) => e.target === e.currentTarget;
  const close = useRef(onClose);
  close.current = onClose;

  useEffect(() => {
    const me = {};
    openModals.push(me);
    const onKey = (e) => {
      if (e.key === 'Escape' && openModals.at(-1) === me) close.current();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      openModals.splice(openModals.indexOf(me), 1);
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  return (
    <div className="backdrop"
      onMouseDown={(e) => { pressedOutside.current = isBackdrop(e); }}
      onClick={(e) => { if (pressedOutside.current && isBackdrop(e)) onClose(); }}>
      <div className={`card modal${wide ? ' wide' : ''}`} role="dialog" aria-label={title}>
        <header>
          <h3>{title}</h3>
          <div className="modal-actions">
            {actions}
            <button type="button" onClick={onClose} aria-label="Fechar">✕</button>
          </div>
        </header>
        {children}
      </div>
    </div>
  );
}

// Envia o formulário e mostra o erro do servidor, se houver.
function useSubmit(action) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await action(e);
    } catch (err) {
      setError(err.name === 'NotAllowedError' ? 'Windows Hello cancelado' : err.message);
    } finally {
      setBusy(false);
    }
  };
  return { submit, busy, error: error && <p className="error" role="alert">{error}</p> };
}

const GroupSelect = ({ groups, value, onChange, empty }) => (
  <select value={value ?? ''} onChange={(e) => onChange(e.target.value || null)}>
    <option value="">{empty}</option>
    {groups.map((g) => <option key={g.id} value={g.id}>{g.path}</option>)}
  </select>
);

// Sorteio uniforme com o gerador criptográfico do navegador, garantindo um de cada tipo.
function generatePassword(length = 20) {
  const sets = ['abcdefghijkmnopqrstuvwxyz', 'ABCDEFGHJKLMNPQRSTUVWXYZ', '23456789', '!@#$%&*-_=+?'];
  const all = sets.join('');
  const below = (n) => {
    const buf = new Uint32Array(1);
    const limit = 2 ** 32 - (2 ** 32 % n);
    do crypto.getRandomValues(buf); while (buf[0] >= limit);
    return buf[0] % n;
  };
  for (;;) {
    const result = Array.from({ length }, () => all[below(all.length)]).join('');
    if (sets.every((s) => [...result].some((c) => s.includes(c)))) return result;
  }
}

export function EntryForm({ entry, groups, onClose, onSaved }) {
  const [form, setForm] = useState({ ...entry, password: '' });
  const [show, setShow] = useState(false);
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });
  const { submit, busy, error } = useSubmit(async () => {
    await api(entry.id ? `/entries/${entry.id}` : '/entries', { method: entry.id ? 'PUT' : 'POST', body: form });
    onSaved();
  });

  return (
    <Modal title={entry.id ? 'Editar senha' : 'Nova senha'} onClose={onClose} wide>
      <form onSubmit={submit}>
        <div className="form-grid">
          <div className="form-column">
            <label>Descrição<input value={form.description} onChange={set('description')} required autoFocus /></label>
            <label>Usuário<input value={form.username} onChange={set('username')} autoComplete="off" /></label>
            <label>Senha{entry.id && ' (deixe em branco para manter a atual)'}
              <PasswordInput value={form.password} onChange={set('password')} shown={show} onShownChange={setShow}
                required={!entry.id} autoComplete="new-password" />
            </label>
            <StrengthMeter password={form.password} />
            <button type="button" onClick={() => { setForm({ ...form, password: generatePassword() }); setShow(true); }}>
              Gerar senha forte
            </button>
          </div>
          <div className="form-column">
            <label>Grupo
              <GroupSelect groups={groups} value={form.groupId} empty="(sem grupo)" onChange={(groupId) => setForm({ ...form, groupId })} />
            </label>
            <label>Endereço (opcional)<input value={form.url} onChange={set('url')} placeholder="https://" /></label>
            <label className="grow">Observações (opcional)<textarea rows="3" value={form.notes} onChange={set('notes')} /></label>
          </div>
        </div>
        {error}
        <button className="primary" disabled={busy}>Salvar</button>
      </form>
    </Modal>
  );
}

const date = (iso) => new Date(iso).toLocaleDateString('pt-BR');

export function HistoryForm({ entry, onClose, notify }) {
  const [items, setItems] = useState(null);
  const [shown, setShown] = useState({});

  useEffect(() => {
    verified(() => post(`/entries/${entry.id}/history`))
      .then((r) => setItems(r.history))
      .catch((e) => (e.cancelled ? onClose() : notify(e.message)));
  }, [entry.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const copy = (index) => verified(() => post(`/entries/${entry.id}/history/${index}/copy`))
    .then(() => notify('Senha antiga copiada. Será apagada em 30 segundos.'))
    .catch((e) => !e.cancelled && notify(e.message));

  return (
    <Modal title={`Senhas anteriores: ${entry.description}`} onClose={onClose}>
      {!items ? <p className="muted">Carregando…</p> : (
        <ul className="history">
          {items.map((item, i) => (
            <li key={item.until}>
              <span className="muted">Usada de {date(item.since)} até {date(item.until)}</span>
              <div className="field">
                <span className="secret">
                  <code>{shown[i] ? item.password : '**********'}</code>
                  <EyeButton shown={Boolean(shown[i])} onClick={() => setShown({ ...shown, [i]: !shown[i] })} />
                </span>
                <button type="button" onClick={() => copy(i)}>Copiar</button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <p className="muted">São guardadas as 10 últimas senhas de cada item.</p>
    </Modal>
  );
}

export function GroupForm({ group, groups, onClose, onSaved }) {
  const [name, setName] = useState(group.name);
  const [parentId, setParentId] = useState(group.parentId);
  const { submit, busy, error } = useSubmit(async () => {
    await api(group.id ? `/groups/${group.id}` : '/groups', { method: group.id ? 'PUT' : 'POST', body: { name, parentId } });
    onSaved();
  });
  // Não oferece o próprio grupo nem seus descendentes como "pai".
  const self = group.id && groups.find((g) => g.id === group.id);
  const options = self ? groups.filter((g) => g.id !== self.id && !g.path.startsWith(`${self.path} / `)) : groups;

  return (
    <Modal title={group.id ? 'Editar grupo' : 'Novo grupo'} onClose={onClose}>
      <form onSubmit={submit}>
        <label>Nome<input value={name} onChange={(e) => setName(e.target.value)} required autoFocus maxLength="80" /></label>
        <label>Dentro de<GroupSelect groups={options} value={parentId} empty="(nível principal)" onChange={setParentId} /></label>
        {error}
        <button className="primary" disabled={busy}>Salvar</button>
      </form>
    </Modal>
  );
}

export function ImportForm({ groupId: initial, groups, onClose, onSaved }) {
  const [text, setText] = useState('');
  const [groupId, setGroupId] = useState(initial);
  const { submit, busy, error } = useSubmit(async () => {
    const { count } = await post('/import', { text, groupId });
    onSaved(count);
  });

  return (
    <Modal title="Importar do bloco de notas" onClose={onClose}>
      <form onSubmit={submit}>
        <p className="muted">Uma senha por linha: <code>descrição;usuário;senha</code></p>
        <textarea rows="8" value={text} onChange={(e) => setText(e.target.value)} required autoFocus spellCheck="false" />
        <label>Importar para<GroupSelect groups={groups} value={groupId} empty="(sem grupo)" onChange={setGroupId} /></label>
        {error}
        <button className="primary" disabled={busy}>Importar</button>
      </form>
    </Modal>
  );
}


// Pede a senha mestra ou o Windows Hello antes de ver/copiar senhas.
export function VerifyForm({ hello, onDone, onCancel }) {
  const [password, setPassword] = useState('');
  const form = useSubmit(async () => {
    await post('/verify', { password });
    onDone();
  });
  const withHello = useSubmit(async () => {
    await helloVerify();
    onDone();
  });

  return (
    <Modal title="Confirme sua identidade" onClose={onCancel}>
      <p className="muted">Para ver ou copiar senhas. Depois de confirmar, fica liberado por 2 minutos.</p>
      {hello && (
        <form onSubmit={withHello.submit}>
          <button className="primary" disabled={withHello.busy} autoFocus>Usar Windows Hello</button>
          {withHello.error}
        </form>
      )}
      {hello && <span className="muted center-text">ou</span>}
      <form onSubmit={form.submit}>
        <label>Senha mestra
          <PasswordInput value={password} onChange={(e) => setPassword(e.target.value)} required autoFocus={!hello} />
        </label>
        {form.error}
        <button className={hello ? '' : 'primary'} disabled={form.busy}>Confirmar</button>
      </form>
    </Modal>
  );
}

function HelloForm({ hello, refreshStatus, onClose, notify }) {
  const [password, setPassword] = useState('');
  const register = useSubmit(async () => {
    const mode = await helloRegister(password);
    refreshStatus();
    notify(mode === 'prf' ? 'Windows Hello ativado (chave protegida pela biometria)' : 'Windows Hello ativado (chave protegida pelo Windows)');
    onClose();
  });
  const disable = async () => {
    if (!window.confirm('Desativar o Windows Hello? Você passará a entrar só com a senha mestra.')) return;
    await api('/hello', { method: 'DELETE' });
    refreshStatus();
    notify('Windows Hello desativado');
    onClose();
  };

  return (
    <Modal title="Windows Hello" onClose={onClose}>
      <p className="muted">
        {hello ? 'Ativado neste computador. Recadastre se trocou a digital ou o PIN do Windows.' : 'Entre com a digital, o rosto ou o PIN do Windows em vez da senha mestra.'}
      </p>
      <form onSubmit={register.submit}>
        <label>Confirme a senha mestra
          <PasswordInput value={password} onChange={(e) => setPassword(e.target.value)} required autoFocus />
        </label>
        {register.error}
        <div className="row">
          <button className="primary" disabled={register.busy}>{hello ? 'Recadastrar' : 'Ativar'}</button>
          {hello && <button type="button" className="danger" onClick={() => disable().catch((e) => notify(e.message))}>Desativar</button>}
        </div>
      </form>
    </Modal>
  );
}

function MasterPasswordForm({ onClose, notify }) {
  const [passwords, setPasswords] = useState({ current: '', next: '', confirm: '' });
  const set = (key) => (e) => setPasswords({ ...passwords, [key]: e.target.value });
  const change = useSubmit(async () => {
    if (passwords.next !== passwords.confirm) throw new Error('As senhas não conferem');
    await post('/master-password', passwords);
    notify('Senha mestra alterada');
    onClose();
  });

  return (
    <Modal title="Trocar senha mestra" onClose={onClose}>
      <form onSubmit={change.submit}>
        <label>Senha atual<PasswordInput value={passwords.current} onChange={set('current')} required autoFocus /></label>
        <label>Nova senha (mínimo 12)<PasswordInput value={passwords.next} onChange={set('next')} required minLength="12" /></label>
        <StrengthMeter password={passwords.next} />
        <label>Repita a nova<PasswordInput value={passwords.confirm} onChange={set('confirm')} required /></label>
        {change.error}
        <button className="primary" disabled={change.busy}>Alterar</button>
      </form>
    </Modal>
  );
}

export function SettingsForm({ hello, settings, onSettingsSaved, onTutorial, refreshStatus, onClose, notify }) {
  const [prefs, setPrefs] = useState(settings);
  const [sub, setSub] = useState(null); // janela aberta por cima: 'hello' ou 'password'
  const check = (key) => ({ checked: prefs[key], onChange: (e) => setPrefs({ ...prefs, [key]: e.target.checked }) });
  const number = (key) => ({ value: prefs[key], onChange: (e) => setPrefs({ ...prefs, [key]: e.target.value }) });
  const normalized = { ...prefs, maxAgeDays: Number(prefs.maxAgeDays), idleMinutes: Number(prefs.idleMinutes) };
  const dirty = JSON.stringify(normalized) !== JSON.stringify(settings);

  // Um único "Salvar" (no topo, ao lado do X) grava todas as configurações.
  const save = useSubmit(async () => {
    await api('/settings', { method: 'PUT', body: normalized });
    onSettingsSaved();
    notify('Configurações salvas');
  });
  const close = () => {
    if (dirty && !window.confirm('Há alterações não salvas. Fechar mesmo assim?')) return;
    onClose();
  };
  const closeSub = () => setSub(null);
  const startTutorial = () => {
    if (dirty && !window.confirm('Há alterações não salvas. Abrir o tutorial mesmo assim?')) return;
    onTutorial();
  };

  const saveButton = (
    <button data-tour="save-settings" className="primary" form="settings-form" disabled={!dirty || save.busy} title={dirty ? 'Salvar alterações' : 'Nada para salvar'}>
      {save.busy ? 'Salvando…' : 'Salvar'}
    </button>
  );

  return (
    <>
      <Modal title="Configurações" onClose={close} wide actions={saveButton}>
        <form id="settings-form" onSubmit={save.submit}>
          <div className="settings-grid">
            <div className="settings-column">
              <section>
                <h4>Aparência</h4>
                <ThemePicker />
                <p className="muted">Aplica na hora. Automático segue o tema do Windows.</p>
              </section>

              <section>
                <h4>Atalhos</h4>
                <ul className="shortcuts muted">
                  <li><kbd>Ctrl</kbd>+<kbd>K</kbd> buscar</li>
                  <li><kbd>Alt</kbd>+<kbd>N</kbd> nova senha</li>
                  <li><kbd>Alt</kbd>+<kbd>B</kbd> bloquear</li>
                  <li><kbd>Alt</kbd>+<kbd>M</kbd> recolher/expandir o menu</li>
                  <li><kbd>Esc</kbd> fechar janela</li>
                </ul>
              </section>

              <section data-tour="settings-help">
                <h4>Ajuda</h4>
                <button type="button" onClick={startTutorial}>▶ Ver tutorial</button>
              </section>
            </div>

            <div className="settings-column">
              <section data-tour="settings-security">
                <h4>Segurança</h4>
                <label className="check">
                  <input type="checkbox" {...check('lockOnWindowsLock')} />
                  Bloquear junto com o Windows (Win+L, suspensão)
                </label>
                <label className="check">
                  <input type="checkbox" {...check('confirmCopy')} />
                  Pedir senha mestra ou Windows Hello para ver ou copiar senhas (vale por 2 min)
                </label>
                <label>Bloquear após ficar sem uso por (minutos)
                  <input type="number" min="1" max="60" required {...number('idleMinutes')} />
                </label>
              </section>

              <section data-tour="settings-access">
                <h4>Acesso</h4>
                <div className="setting-row">
                  <span>
                    <strong>Windows Hello</strong>
                    <span className="muted">{hello ? 'Ativado neste computador' : 'Desativado'}</span>
                  </span>
                  <button type="button" onClick={() => setSub('hello')}>{hello ? 'Gerenciar' : 'Ativar'}</button>
                </div>
                <div className="setting-row">
                  <span>
                    <strong>Senha mestra</strong>
                    <span className="muted">Usada para abrir o cofre e os backups</span>
                  </span>
                  <button type="button" onClick={() => setSub('password')}>Trocar</button>
                </div>
              </section>
            </div>

            <div className="settings-column">
              <section data-tour="settings-alerts">
                <h4>Alertas</h4>
                <label className="check">
                  <input type="checkbox" {...check('reuseAlert')} />
                  Avisar quando a mesma senha for usada em mais de um lugar
                </label>
                <label className="check">
                  <input type="checkbox" {...check('weakAlert')} />
                  Avisar sobre senhas fracas
                </label>
                <label className="check">
                  <input type="checkbox" {...check('ageAlert')} />
                  Avisar sobre senhas antigas
                </label>
                <label>Considerar antiga depois de (dias)
                  <input type="number" min="30" max="3650" required disabled={!prefs.ageAlert} {...number('maxAgeDays')} />
                </label>
              </section>

              <section>
                <h4>Backup</h4>
                <p className="muted">Arquivo criptografado; abre com a senha mestra atual. Guarde fora deste notebook.</p>
                <a className="button" href="/api/export" download>Baixar backup</a>
              </section>
            </div>
          </div>
          {save.error}
        </form>
        <footer className="modal-footer muted">
          KeyManager v{__APP_VERSION__} · as novidades de cada versão estão no CHANGELOG.md do projeto
        </footer>
      </Modal>
      {sub === 'hello' && <HelloForm hello={hello} refreshStatus={refreshStatus} onClose={closeSub} notify={notify} />}
      {sub === 'password' && <MasterPasswordForm onClose={closeSub} notify={notify} />}
    </>
  );
}
