'use client';
import { ehPainel } from '@/lib/rotas';
import { usePathname } from 'next/navigation';
import RodapeLinha from './RodapeLinha';

// Rodapé por página:
//   página principal (/)  -> rodapé completo (children: logo, redes, menu, endereço + linha final)
//   painel (PAINEL.loja, PAINEL.dev, ENTRAR)     -> sem rodapé
//   todas as outras (cardápio, contato, legais, login, conta, pedido, 404) -> rodapé mínimo, só a linha final
export default function SemRodape({ children }: { children: React.ReactNode }) {
  const p = usePathname();
  if (p === '/') return children;
  if (ehPainel(p) || p === '/cozinha') return null; // painel e tela da cozinha: sem rodapé
  return <footer className="rodape-min"><RodapeLinha /></footer>;
}
