import { NextResponse, type NextRequest } from "next/server";
import { aboutEmail } from "@/lib/google/drive";
import { exchangeCode, googleEnv, revokeToken } from "@/lib/google/oauth";
import { originOf } from "@/lib/google/session";
import { encryptToken } from "@/lib/google/token-crypto";
import { serverSupabase } from "@/lib/supabase/server";

/** Retorno do Google: troca o código pelo refresh token e guarda-o criptografado. */
export async function GET(req: NextRequest) {
  const origin = originOf(req);
  const done = (status: string) => {
    const res = NextResponse.redirect(new URL(`/ajustes?drive=${status}#drive`, origin));
    res.cookies.set("sm_google_state", "", { path: "/api/google", maxAge: 0 });
    return res;
  };
  const p = req.nextUrl.searchParams;
  const expected = req.cookies.get("sm_google_state")?.value;
  if (p.get("error")) return done("cancelado");
  if (!expected || p.get("state") !== expected || !p.get("code")) return done("erro");
  const env = googleEnv();
  if (!env) return done("nao-configurado");

  const sb = await serverSupabase();
  const { data } = await sb.auth.getClaims();
  if (!data?.claims) return NextResponse.redirect(new URL("/login", origin));

  try {
    const tokens = await exchangeCode(env, p.get("code")!, origin);
    if (!tokens.refresh_token) return done("erro");
    if (tokens.scope && !tokens.scope.includes("drive")) {
      await revokeToken(tokens.refresh_token);
      return done("sem-permissao");
    }
    const email = await aboutEmail(tokens.access_token).catch(() => undefined);
    const { error } = await sb.from("google_connections").upsert({
      user_id: data.claims.sub,
      refresh_token_enc: encryptToken(tokens.refresh_token, env.clientSecret),
      google_email: email ?? null,
      connected_at: new Date().toISOString(),
    });
    if (error) return done(/schema cache|PGRST205/.test(error.message) ? "sem-tabela" : "erro");
    return done("ok");
  } catch {
    return done("erro");
  }
}
