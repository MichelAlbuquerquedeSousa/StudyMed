import "server-only";

/** Fluxo OAuth do Google (somente leitura do Drive). */
export const DRIVE_SCOPE = "https://www.googleapis.com/auth/drive.readonly";

export interface GoogleEnv {
  clientId: string;
  clientSecret: string;
}

/** Tolera espaços, quebras de linha e aspas coladas junto com o valor na Vercel. */
const clean = (v?: string) => v?.trim().replace(/^["']|["']$/g, "").trim() || undefined;

/** O ID do cliente OAuth tem o formato "123456789012-abc….apps.googleusercontent.com". */
export const clientIdLooksValid = (id: string) => /^\d+-[a-z0-9]+\.apps\.googleusercontent\.com$/.test(id);

/** Começo do ID (número do projeto), para conferir com o Google Cloud. O ID do cliente não é segredo. */
export const clientIdHint = (id: string) => (id.length > 16 ? `${id.slice(0, 14)}…${id.slice(-27)}` : id);

/** null quando o Google ainda não foi configurado (variáveis ausentes na Vercel/.env.local). */
export function googleEnv(): GoogleEnv | null {
  const clientId = clean(process.env.GOOGLE_CLIENT_ID);
  const clientSecret = clean(process.env.GOOGLE_CLIENT_SECRET);
  return clientId && clientSecret ? { clientId, clientSecret } : null;
}

export const redirectUri = (origin: string) => `${origin}/api/google/callback`;

export function authUrl(env: GoogleEnv, origin: string, state: string): string {
  const p = new URLSearchParams({
    client_id: env.clientId,
    redirect_uri: redirectUri(origin),
    response_type: "code",
    scope: DRIVE_SCOPE,
    access_type: "offline", // para receber o refresh token
    prompt: "consent", // garante o refresh token mesmo se já autorizado antes
    include_granted_scopes: "true",
    state,
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${p}`;
}

type Fetch = typeof fetch;

export interface TokenResponse {
  access_token: string;
  expires_in: number;
  refresh_token?: string;
  scope?: string;
}

async function tokenRequest(body: Record<string, string>, f: Fetch): Promise<TokenResponse> {
  const res = await f("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(body),
  });
  const json = (await res.json().catch(() => ({}))) as TokenResponse & { error?: string; error_description?: string };
  if (!res.ok) throw new GoogleAuthError(json.error ?? `HTTP ${res.status}`, json.error_description);
  return json;
}

export class GoogleAuthError extends Error {
  constructor(
    public code: string,
    detail?: string,
  ) {
    super(detail ? `${code}: ${detail}` : code);
  }
}

export function exchangeCode(env: GoogleEnv, code: string, origin: string, f: Fetch = fetch) {
  return tokenRequest({ code, client_id: env.clientId, client_secret: env.clientSecret, redirect_uri: redirectUri(origin), grant_type: "authorization_code" }, f);
}

export function refreshAccessToken(env: GoogleEnv, refreshToken: string, f: Fetch = fetch) {
  return tokenRequest({ refresh_token: refreshToken, client_id: env.clientId, client_secret: env.clientSecret, grant_type: "refresh_token" }, f);
}

export async function revokeToken(token: string, f: Fetch = fetch) {
  await f(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(token)}`, { method: "POST" }).catch(() => {});
}
