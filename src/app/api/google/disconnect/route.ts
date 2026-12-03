import { googleEnv, revokeToken } from "@/lib/google/oauth";
import { json } from "@/lib/google/session";
import { decryptToken } from "@/lib/google/token-crypto";
import { serverSupabase } from "@/lib/supabase/server";

/** Desconecta: revoga o acesso no Google e apaga o token. Os vínculos salvos continuam (são só links). */
export async function POST() {
  const sb = await serverSupabase();
  const { data } = await sb.auth.getClaims();
  if (!data?.claims) return json({ error: "not_signed_in" }, 401);
  const env = googleEnv();
  const { data: conn } = await sb.from("google_connections").select("refresh_token_enc").maybeSingle();
  if (conn && env) {
    try {
      await revokeToken(decryptToken(conn.refresh_token_enc, env.clientSecret));
    } catch {
      // token ilegível: basta apagar
    }
  }
  const { error } = await sb.from("google_connections").delete().eq("user_id", data.claims.sub);
  if (error) return json({ error: "db", detail: error.message }, 500);
  return json({ ok: true });
}
