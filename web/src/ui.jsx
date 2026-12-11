import React, { useEffect, useState } from 'react';

const EYE = <><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" /></>;
const EYE_OFF = (
  <>
    <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
    <path d="M1 1l22 22" />
  </>
);

export function EyeButton({ shown, onClick }) {
  const label = shown ? 'Ocultar senha' : 'Mostrar senha';
  return (
    <button type="button" className="icon-button" onClick={onClick} aria-label={label} title={label} aria-pressed={shown}>
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2"
        strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {shown ? EYE_OFF : EYE}
      </svg>
    </button>
  );
}

// Campo de senha com o olho dentro. "shown/onShownChange" são opcionais (para controlar de fora).
export function PasswordInput({ shown: controlled, onShownChange, ...props }) {
  const [own, setOwn] = useState(false);
  const shown = controlled ?? own;
  const toggle = () => (onShownChange ? onShownChange(!shown) : setOwn(!shown));
  return (
    <span className="password-input">
      <input {...props} type={shown ? 'text' : 'password'} />
      <EyeButton shown={shown} onClick={toggle} />
    </span>
  );
}

// useState que lembra o valor neste navegador (preferências de tela, nunca dados do cofre).
export function useLocalState(key, initial) {
  const [value, setValue] = useState(() => {
    try {
      const saved = localStorage.getItem(key);
      return saved === null ? initial : JSON.parse(saved);
    } catch {
      return initial;
    }
  });
  useEffect(() => { localStorage.setItem(key, JSON.stringify(value)); }, [key, value]);
  return [value, setValue];
}

export function Segmented({ label, options, value, onChange }) {
  return (
    <div className="segmented" role="radiogroup" aria-label={label}>
      {options.map(([optionValue, text, title]) => (
        <button key={optionValue} type="button" role="radio" aria-checked={value === optionValue} title={title}
          className={value === optionValue ? 'active' : ''} onClick={() => onChange(optionValue)}>
          {text}
        </button>
      ))}
    </div>
  );
}

const PANEL = <><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M9 4v16" /></>;
export function PanelIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{PANEL}</svg>
  );
}

// O zxcvbn (com dicionários) só é carregado quando o medidor aparece pela primeira vez.
let strengthModule;
const loadStrength = () => (strengthModule ??= import('../../shared/strength.js'));

export function StrengthMeter({ password }) {
  const [result, setResult] = useState(null);

  useEffect(() => {
    let alive = true;
    if (!password) {
      setResult(null);
      return undefined;
    }
    loadStrength().then(({ passwordStrength, LABELS }) => {
      if (!alive) return;
      const { score, warning } = passwordStrength(password);
      setResult({ score, warning, label: LABELS[score] });
    });
    return () => { alive = false; };
  }, [password]);

  return (
    <div className="strength" data-score={result?.score ?? ''} aria-live="polite">
      <div className="strength-bar">{[0, 1, 2, 3, 4].map((i) => <span key={i} className={result && i <= result.score ? 'on' : ''} />)}</div>
      <span className="muted">{result ? `${result.label}${result.warning ? ` · ${result.warning}` : ''}` : 'Força da senha'}</span>
    </div>
  );
}
