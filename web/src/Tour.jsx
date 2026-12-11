import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';

const GAP = 14;
const MARGIN = 12;
const clamp = (n, min, max) => Math.min(Math.max(n, min), Math.max(min, max));
const find = (target) => (target ? document.querySelector(`[data-tour="${target}"]`) : null);
const box = (el) => {
  const r = el.getBoundingClientRect();
  return { top: r.top, left: r.left, width: r.width, height: r.height, right: r.right, bottom: r.bottom };
};

// Escolhe onde o balão fica: abaixo do elemento, senão acima, ou ao lado se o elemento for alto.
function place(rect, balloon, placement) {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const { width: w, height: h } = balloon;
  if (!rect) return { top: (vh - h) / 2, left: (vw - w) / 2 };
  if (placement === 'right' || rect.height > vh * 0.45) {
    let left = rect.right + GAP;
    if (left + w > vw - MARGIN) left = rect.left - GAP - w;
    return { top: clamp(rect.top, MARGIN, vh - h - MARGIN), left: clamp(left, MARGIN, vw - w - MARGIN) };
  }
  const left = clamp(rect.left + rect.width / 2 - w / 2, MARGIN, vw - w - MARGIN);
  if (rect.bottom + GAP + h <= vh - MARGIN) return { top: rect.bottom + GAP, left };
  if (rect.top - GAP - h >= MARGIN) return { top: rect.top - GAP - h, left };
  return { top: clamp(rect.top, MARGIN, vh - h - MARGIN), left };
}

// Tour guiado: destaca um elemento por passo, com Voltar / Próximo / Encerrar.
export default function Tour({ steps, onStep, onClose }) {
  const [index, setIndex] = useState(0);
  const [rect, setRect] = useState(undefined); // undefined = procurando o elemento
  const [pos, setPos] = useState(null);
  const balloonRef = useRef();
  const nextRef = useRef();
  const step = steps[index];
  const last = index === steps.length - 1;

  const go = (delta) => setIndex((i) => clamp(i + delta, 0, steps.length - 1));
  const next = () => (last ? onClose() : go(1));

  // Abre/fecha a janela que o passo precisa (ex.: Configurações).
  useEffect(() => { onStep(step); }, [step]); // eslint-disable-line react-hooks/exhaustive-deps

  // Procura o elemento (a janela pode levar alguns quadros para aparecer) e acompanha resize/rolagem.
  useEffect(() => {
    let frame;
    let tries = 0;
    setRect(undefined);
    setPos(null);
    const locate = () => {
      const el = find(step.target);
      if (step.target && !el && tries++ < 40) {
        frame = requestAnimationFrame(locate);
        return;
      }
      el?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      setRect(el ? box(el) : null);
    };
    frame = requestAnimationFrame(locate);
    const update = () => {
      const el = find(step.target);
      setRect(el ? box(el) : null);
    };
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, true);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update, true);
    };
  }, [step]);

  // Mede o balão e posiciona.
  useLayoutEffect(() => {
    if (rect === undefined || !balloonRef.current) return;
    const { width, height } = balloonRef.current.getBoundingClientRect();
    setPos(place(rect, { width, height }, step.placement));
  }, [rect, step]);

  useEffect(() => { if (pos) nextRef.current?.focus(); }, [pos]);

  // Teclado: ← → navegam, Esc encerra. Nada chega aos atalhos e janelas por baixo enquanto o tour está aberto.
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Tab' || e.key === 'Enter' || e.key === ' ') return; // foco e botões funcionam normalmente
      e.stopPropagation();
      if (e.key === 'ArrowRight') { e.preventDefault(); next(); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); }
      else if (e.key === 'Escape') { e.preventDefault(); onClose(); }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  });

  const pad = 6;
  return (
    <div className="tour" role="dialog" aria-modal="true" aria-labelledby="tour-title">
      {rect ? (
        <div className="tour-spotlight" style={{
          top: rect.top - pad, left: rect.left - pad, width: rect.width + pad * 2, height: rect.height + pad * 2,
        }} />
      ) : <div className="tour-dim" />}
      <div ref={balloonRef} className="tour-balloon card"
        style={{ top: pos?.top ?? 0, left: pos?.left ?? 0, visibility: pos ? 'visible' : 'hidden' }}>
        <div className="tour-progress"><span style={{ width: `${((index + 1) / steps.length) * 100}%` }} /></div>
        <span className="muted">Passo {index + 1} de {steps.length}</span>
        <h3 id="tour-title">{step.title}</h3>
        <p>{step.text}</p>
        <div className="tour-actions">
          <button type="button" className="link" onClick={onClose}>Encerrar</button>
          <span className="spacer" />
          <button type="button" onClick={() => go(-1)} disabled={index === 0}>← Voltar</button>
          <button type="button" ref={nextRef} className="primary" onClick={next}>{last ? 'Concluir' : 'Próximo →'}</button>
        </div>
      </div>
    </div>
  );
}
