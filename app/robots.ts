import type { MetadataRoute } from 'next';
import { site } from '@/lib/info';
import { IAS } from '@/lib/llms';

// Áreas privadas (conta, login, pedidos, cozinha, entregador, APIs). O painel não entra aqui de propósito: listar o
// endereço dele no robots.txt o revelaria; ele já responde 404 a quem não é da loja e tem noindex.
const privado = ['/conta', '/login', '/auth', '/pedido', '/checkout', '/cozinha', '/entregador', '/api', '/tempo-real'];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: '*', allow: '/', disallow: privado }, ...IAS.map(userAgent => ({ userAgent, allow: '/', disallow: privado }))],
    sitemap: `${site}/sitemap.xml`,
    host: site,
  };
}
