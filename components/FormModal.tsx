'use client';
import { useEffect, useId, useRef } from 'react';

// Pop-up de formulário (<dialog> nativo: foco preso, Esc fecha, fundo escurecido; clique fora da caixa também fecha).
// Controlado por quem usa: aberto liga/desliga; aoFechar avisa quando a pessoa fecha. foco = campo que recebe o cursor.
export default function FormModal({ titulo, aberto, aoFechar, foco, children }: { titulo: string; aberto: boolean; aoFechar: () => void; foco?: string; children: React.ReactNode }) {
  const dlg = useRef<HTMLDialogElement>(null);
  const t = useId();
  useEffect(() => {
    const d = dlg.current;
    if (!d) return;
    if (aberto && !d.open) { d.showModal(); if (foco) d.querySelector<HTMLElement>(foco)?.focus(); }
    if (!aberto && d.open) d.close();
  }, [aberto, foco]);
  const fora = (e: React.MouseEvent<HTMLDialogElement>) => {
    const r = dlg.current?.getBoundingClientRect();
    if (r && e.target === dlg.current && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) dlg.current?.close();
  };
  return (
    <dialog ref={dlg} className="pop" aria-labelledby={t} onClick={fora} onClose={aoFechar}>
      <div className="pop-cab">
        <h3 className="conta-sub" id={t}>{titulo}</h3>
        <button type="button" className="pop-x" aria-label="Fechar" onClick={() => dlg.current?.close()}>×</button>
      </div>
      {aberto && children}
    </dialog>
  );
}
