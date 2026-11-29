import { ENTRAR } from '@/lib/rotas';
import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { gravarModoDev } from '@/lib/mfa';

// Só POST (um GET que desloga poderia ser disparado por qualquer link/imagem de outro site).
// O Dev volta ao Modo Cliente ao sair (o Avançado só volta com 2FA).
export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const uid = data?.claims?.sub;
  if (uid) await gravarModoDev(uid, 'cliente'); // filtra role='dev': para a Loja não muda nada
  await supabase.auth.signOut();
  return NextResponse.redirect(new URL(ENTRAR, request.url), 303);
}
