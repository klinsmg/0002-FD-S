import type { MetadataRoute } from 'next';

// Manifest do site (ícones 192/512 e cores da marca). O entregador tem o próprio (public/entregador.webmanifest).
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'MDogão Itapevi', short_name: 'MDogão', description: 'Lanchonete e hamburgueria em Itapevi-SP desde 1995.',
    start_url: '/', display: 'browser', lang: 'pt-BR', background_color: '#130907', theme_color: '#130907',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
