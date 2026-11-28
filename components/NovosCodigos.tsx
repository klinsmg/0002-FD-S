'use client';
import { useState } from 'react';
import { novosCodigosRecuperacao } from '@/app/[painel]/(area)/seguranca/actions';
import { CodigosRecuperacao } from '@/components/AtivarTotp';

// Gera novos códigos de recuperação e mostra UMA vez (pedir de novo invalida estes).
export default function NovosCodigos() {
  const [codigos, setCodigos] = useState<string[] | null>(null);
  const [erro, setErro] = useState('');
  const [ocupado, setOcupado] = useState(false);
  if (codigos) return <CodigosRecuperacao codigos={codigos} continuar="" />;
  return (
    <>
      {erro && <p className="nota" role="alert">{erro}</p>}
      <button className="btn btn-o" type="button" disabled={ocupado} onClick={async () => {
        setOcupado(true); setErro('');
        const r = await novosCodigosRecuperacao();
        setOcupado(false);
        if ('erro' in r) setErro(r.erro); else setCodigos(r.codigos);
      }}>Gerar novos códigos</button>
    </>
  );
}
