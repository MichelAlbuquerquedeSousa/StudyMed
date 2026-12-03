import { randomBytes } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { authUrl, googleEnv } from "@/lib/google/oauth";
import { originOf } from "@/lib/google/session";
import { serverSupabase } from "@/lib/supabase/server";

/** Inicia a conexão com o Google Drive (somente leitura). */
export async function GET(req: NextRequest) {
  const origin = originOf(req);
  const sb = await serverSupabase();
  const { data } = await sb.auth.getClaims();
  if (!data?.claims) return NextResponse.redirect(new URL("/login", origin));
  const env = googleEnv();
  if (!env) return NextResponse.redirect(new URL("/ajustes?drive=nao-configurado", origin));
  const state = randomBytes(24).toString("base64url");
  const res = NextResponse.redirect(authUrl(env, origin, state));
  // Protege contra CSRF: o retorno do Google precisa trazer o mesmo valor.
  res.cookies.set("sm_google_state", state, { httpOnly: true, secure: origin.startsWith("https"), sameSite: "lax", path: "/api/google", maxAge: 600 });
  return res;
}
