import { fileStatuses } from "@/lib/google/drive";
import { driveContext, driveErrorResponse, json } from "@/lib/google/session";

/** Dados atuais dos arquivos vinculados (nome, caminho, se ainda existem). Corpo: { ids: string[] }. */
export async function POST(req: Request) {
  const ctx = await driveContext();
  if (!ctx.ok) return ctx.response;
  const body = (await req.json().catch(() => null)) as { ids?: unknown } | null;
  const ids = Array.isArray(body?.ids) ? body.ids.filter((x): x is string => typeof x === "string" && /^[\w-]{1,200}$/.test(x)).slice(0, 30) : [];
  if (!ids.length) return json({ files: [] });
  try {
    return json({ files: await fileStatuses(ctx.token, ids) });
  } catch (e) {
    return driveErrorResponse(e);
  }
}
