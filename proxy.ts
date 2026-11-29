import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { COOKIE_MANTER, COOKIE_SESSAO, ajustarCookie } from '@/lib/supabase/sessao';
import { ehPainel } from '@/lib/rotas';

// Renova a sessão do Supabase (cookies) só nas rotas de conta/painel/login. O resto do site continua estático e não passa por aqui.
// Nas rotas do painel grava x-caminho (caminho real), POR CIMA do que vier do navegador: a guarda usa para voltar à página certa.
// A proteção de /conta em si está em app/conta/layout.tsx (getUser valida o token no servidor do Supabase).
export async function proxy(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  request.headers.delete('x-caminho');
  if (ehPainel(request.nextUrl.pathname)) request.headers.set('x-caminho', request.nextUrl.pathname + request.nextUrl.search);
  let response = NextResponse.next({ request });
  if (!url || !key) return response;

  const manter = request.cookies.get(COOKIE_MANTER)?.value !== '0';
  const supabase = createServerClient(url, key, {
    cookieOptions: COOKIE_SESSAO,
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(lista) {
        lista.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        lista.forEach(({ name, value, options }) => response.cookies.set(name, value, ajustarCookie(options, manter)));
      },
    },
  });
  await supabase.auth.getClaims(); // renova o token se venceu; JWT conferido localmente (ES256), sem ida ao servidor de auth
  response.headers.set('Cache-Control', 'private, no-store');
  return response;
}

// O Next exige matcher literal: os caminhos do painel repetem lib/rotas.ts (PAINEL e ENTRAR); tests/unit/rotas.test.mjs confere.
export const config = { matcher: ['/conta/:path*', '/c113nt3/:path*', '/br4t5v0/:path*', '/3ntr4r/:path*', '/login', '/pedido/:path*', '/entregador/:path*', '/cozinha/:path*'] };
