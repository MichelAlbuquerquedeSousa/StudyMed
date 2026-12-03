import "server-only";
import { NextResponse } from "next/server";
import { serverSupabase } from "../supabase/server";
import { googleEnv, refreshAccessToken, GoogleAuthError, type GoogleEnv } from "./oauth";
import { decryptToken } from "./token-crypto";
import { DriveError } from "./drive";

export const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

export type DriveContext =
  | { ok: true; token: string; env: GoogleEnv; userId: string }
  | { ok: false; response: NextResponse };

/** Usuária logada + Google configurado + conta conectada ⇒ access token novo. */
export async function driveContext(): Promise<DriveContext> {
  const sb = await serverSupabase();
  const { data } = await sb.auth.getClaims();
  const userId = data?.claims?.sub as string | undefined;
  if (!userId) return { ok: false, response: json({ error: "not_signed_in" }, 401) };
  const env = googleEnv();
  if (!env) return { ok: false, response: json({ error: "not_configured" }, 503) };
  const { data: conn, error } = await sb.from("google_connections").select("refresh_token_enc").maybeSingle();
  if (error) return { ok: false, response: json({ error: "db", detail: error.message }, 500) };
  if (!conn) return { ok: false, response: json({ error: "not_connected" }, 409) };
  try {
    const t = await refreshAccessToken(env, decryptToken(conn.refresh_token_enc, env.clientSecret));
    return { ok: true, token: t.access_token, env, userId };
  } catch (e) {
    // invalid_grant: acesso revogado na conta Google ou segredo trocado ⇒ precisa conectar de novo
    if (e instanceof GoogleAuthError && e.code === "invalid_grant") return { ok: false, response: json({ error: "reconnect" }, 409) };
    if (e instanceof Error && /unsupported state|auth/i.test(e.message)) return { ok: false, response: json({ error: "reconnect" }, 409) };
    return { ok: false, response: json({ error: "google", detail: e instanceof Error ? e.message : String(e) }, 502) };
  }
}

export function driveErrorResponse(e: unknown) {
  if (e instanceof DriveError) return json({ error: e.status === 401 || e.status === 403 ? "reconnect" : "drive", detail: e.message }, e.status === 404 ? 404 : 502);
  return json({ error: "drive", detail: e instanceof Error ? e.message : String(e) }, 502);
}

/** Origem pública do app (respeita o domínio da Vercel atrás de proxy). */
export function originOf(req: Request) {
  const h = req.headers;
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? (host?.startsWith("localhost") ? "http" : "https");
  return host ? `${proto}://${host}` : new URL(req.url).origin;
}
