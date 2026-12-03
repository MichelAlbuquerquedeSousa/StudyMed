import { clientIdHint, clientIdLooksValid, googleEnv } from "@/lib/google/oauth";
import { json } from "@/lib/google/session";
import { serverSupabase } from "@/lib/supabase/server";

/** Situação da integração: configurada no servidor? conta conectada? */
export async function GET() {
  const sb = await serverSupabase();
  const { data } = await sb.auth.getClaims();
  if (!data?.claims) return json({ error: "not_signed_in" }, 401);
  const env = googleEnv();
  const configured = Boolean(env);
  const clientId = env ? { hint: clientIdHint(env.clientId), valid: clientIdLooksValid(env.clientId) } : null;
  const { data: conn, error } = await sb.from("google_connections").select("google_email,connected_at").maybeSingle();
  const tableMissing = Boolean(error && /schema cache|PGRST205|does not exist/.test(`${error.code} ${error.message}`));
  return json({ configured, tableMissing, connected: Boolean(conn), email: conn?.google_email ?? null, connectedAt: conn?.connected_at ?? null, clientId });
}
