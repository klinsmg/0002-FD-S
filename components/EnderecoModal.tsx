'use client';
import { useEffect, useId, useRef } from 'react';
import CamposEndereco from '@/components/CamposEndereco';
import BotaoEnviar from '@/components/BotaoEnviar';

type Valores = Parameters<typeof CamposEndereco>[0]['v'];
type Props = {
  action: (f: FormData) => void | Promise<void>;
  titulo: string;            // título do pop-up, ex.: "Novo endereço"
  rotulo: string;            // texto do botão que abre, ex.: "Adicionar endereço"
  enviar: string;            // texto do botão de salvar
  v: Valores;
  id?: string;               // edição: id do endereço
  padrao: boolean;           // checkbox "endereço padrão" já marcado
  aberto?: boolean;          // volta de um erro do servidor: reabre com a mensagem
  erro?: React.ReactNode;
  className?: string;
};

// Botão que abre o formulário de endereço num pop-up (<dialog> nativo: foco preso, Esc fecha, fundo escurecido).
// Os campos e a busca do CEP são os mesmos de sempre (CamposEndereco); quem salva é a Server Action, como antes.
export default function EnderecoModal({ action, titulo, rotulo, enviar, v, id, padrao, aberto, erro, className = 'btn btn-p' }: Props) {
  const dlg = useRef<HTMLDialogElement>(null);
  const t = useId();
  // abre com o cursor no CEP (ele preenche rua, bairro e cidade sozinho)
  const abrir = () => { dlg.current?.showModal(); dlg.current?.querySelector<HTMLInputElement>('input[name="zip_code"]')?.focus(); };
  useEffect(() => { if (aberto) abrir(); }, [aberto]);
  // clicar no fundo escuro (fora da caixa) também fecha
  const fora = (e: React.MouseEvent<HTMLDialogElement>) => {
    const r = dlg.current?.getBoundingClientRect();
    if (r && e.target === dlg.current && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) dlg.current?.close();
  };

  return (
    <>
      <button type="button" className={className} onClick={abrir}>{rotulo}</button>
      <dialog ref={dlg} className="end-modal" aria-labelledby={t} onClick={fora}>
        <div className="end-modal-cab">
          <h3 className="conta-sub" id={t}>{titulo}</h3>
          <button type="button" className="end-modal-x" aria-label="Fechar" onClick={() => dlg.current?.close()}>×</button>
        </div>
        {erro}
        <form className="form end-modal-form" action={action}>
          {id && <input type="hidden" name="id" value={id} />}
          <CamposEndereco v={v} />
          <label className="conta-check"><input type="checkbox" name="is_default" defaultChecked={padrao} /> Usar como endereço padrão</label>
          <div className="confirmar-acoes">
            <button type="button" className="btn btn-o" onClick={() => dlg.current?.close()}>Cancelar</button>
            <BotaoEnviar pendente="Salvando…">{enviar}</BotaoEnviar>
          </div>
        </form>
      </dialog>
    </>
  );
}
