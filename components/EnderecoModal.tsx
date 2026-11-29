'use client';
import { useState } from 'react';
import CamposEndereco from '@/components/CamposEndereco';
import BotaoEnviar from '@/components/BotaoEnviar';
import FormModal from '@/components/FormModal';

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

// Botão que abre o formulário de endereço num pop-up. Os campos e a busca do CEP são os mesmos de sempre (CamposEndereco);
// quem salva é a Server Action, como antes. Abre com o cursor no CEP (ele preenche rua, bairro e cidade sozinho).
export default function EnderecoModal({ action, titulo, rotulo, enviar, v, id, padrao, aberto = false, erro, className = 'btn btn-p' }: Props) {
  const [abrir, setAbrir] = useState(aberto);
  return (
    <>
      <button type="button" className={className} onClick={() => setAbrir(true)}>{rotulo}</button>
      <FormModal titulo={titulo} aberto={abrir} aoFechar={() => setAbrir(false)} foco='input[name="zip_code"]'>
        {erro}
        <form className="form pop-form" action={action}>
          {id && <input type="hidden" name="id" value={id} />}
          <CamposEndereco v={v} />
          <label className="conta-check"><input type="checkbox" name="is_default" defaultChecked={padrao} /> Usar como endereço padrão</label>
          <div className="confirmar-acoes">
            <button type="button" className="btn btn-o" onClick={() => setAbrir(false)}>Cancelar</button>
            <BotaoEnviar pendente="Salvando…">{enviar}</BotaoEnviar>
          </div>
        </form>
      </FormModal>
    </>
  );
}
