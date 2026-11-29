'use client';
import { useId, useRef, useState } from 'react';
import { MSG_CEP, buscarCep, mascaraCep, soDigitos } from '@/lib/viacep';

type Valores = { label: string; zip_code: string; street: string; number: string; complement: string; district: string; city: string; state: string; reference: string };

// Campos do endereço (dentro do <form> da Server Action). Ao completar o CEP, busca no ViaCEP e preenche rua, bairro,
// cidade e UF; o cliente pode corrigir tudo. CEP inválido ou falha da API só mostram aviso: o preenchimento manual segue livre.
export default function CamposEndereco({ v }: { v: Valores }) {
  const [msg, setMsg] = useState('');
  const u = useId(); // ids únicos: a página pode ter vários formulários de endereço (um pop-up por endereço)
  const refs = { street: useRef<HTMLInputElement>(null), district: useRef<HTMLInputElement>(null), city: useRef<HTMLInputElement>(null), state: useRef<HTMLInputElement>(null), number: useRef<HTMLInputElement>(null) };
  const ultimo = useRef('');

  async function aoDigitarCep(e: React.ChangeEvent<HTMLInputElement>) {
    e.target.value = mascaraCep(e.target.value);
    const d = soDigitos(e.target.value);
    if (d.length < 8) { setMsg(''); ultimo.current = ''; return; }
    if (d === ultimo.current) return;
    ultimo.current = d;
    setMsg(MSG_CEP.buscando);
    const r = await buscarCep(d);
    if (ultimo.current !== d) return; // CEP mudou enquanto buscava
    if (!r.ok) { setMsg(MSG_CEP[r.motivo]); return; }
    const por = (el: HTMLInputElement | null, val: string) => { if (el && val) el.value = val; };
    por(refs.street.current, r.end.rua); por(refs.district.current, r.end.bairro); por(refs.city.current, r.end.cidade); por(refs.state.current, r.end.uf);
    setMsg(refs.district.current?.value ? MSG_CEP.ok : MSG_CEP.okSemBairro);
    (refs.district.current?.value ? refs.number : refs.district).current?.focus();
  }

  return (
    <>
      <div className="end-campo end-nome">
        <label htmlFor={`${u}e-label`}>Nome do endereço</label>
        <input id={`${u}e-label`} name="label" maxLength={40} defaultValue={v.label} />
      </div>
      <div className="end-campo end-cep">
        <label htmlFor={`${u}e-cep`}>CEP</label>
        <input id={`${u}e-cep`} name="zip_code" inputMode="numeric" autoComplete="postal-code" maxLength={9} required defaultValue={v.zip_code} placeholder="00000-000" onChange={aoDigitarCep} aria-describedby={`${u}e-cep-msg`} />
      </div>
      <p className="nota end-cep-msg" id={`${u}e-cep-msg`} aria-live="polite">{msg}</p>
      <div className="end-campo end-rua">
        <label htmlFor={`${u}e-rua`}>Rua</label>
        <input id={`${u}e-rua`} ref={refs.street} name="street" autoComplete="address-line1" maxLength={120} required defaultValue={v.street} />
      </div>
      <div className="end-campo end-num">
        <label htmlFor={`${u}e-num`}>Número</label>
        <input id={`${u}e-num`} ref={refs.number} name="number" maxLength={10} required defaultValue={v.number} />
      </div>
      <div className="end-campo end-comp">
        <label htmlFor={`${u}e-comp`}>Complemento</label>
        <input id={`${u}e-comp`} name="complement" autoComplete="address-line2" maxLength={60} defaultValue={v.complement} />
      </div>
      <div className="end-campo end-bairro">
        <label htmlFor={`${u}e-bairro`}>Bairro</label>
        <input id={`${u}e-bairro`} ref={refs.district} name="district" autoComplete="address-level3" maxLength={100} required defaultValue={v.district} />
      </div>
      <div className="end-campo end-cidade">
        <label htmlFor={`${u}e-cidade`}>Cidade</label>
        <input id={`${u}e-cidade`} ref={refs.city} name="city" autoComplete="address-level2" maxLength={100} required defaultValue={v.city} />
      </div>
      <div className="end-campo end-uf">
        <label htmlFor={`${u}e-uf`}>UF</label>
        <input id={`${u}e-uf`} ref={refs.state} name="state" autoComplete="address-level1" maxLength={2} required defaultValue={v.state} />
      </div>
      <div className="end-campo end-ref">
        <label htmlFor={`${u}e-ref`}>Ponto de referência</label>
        <input id={`${u}e-ref`} name="reference" maxLength={150} defaultValue={v.reference} />
      </div>
    </>
  );
}
