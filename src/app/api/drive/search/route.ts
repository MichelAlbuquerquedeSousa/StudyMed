import type { NextRequest } from "next/server";
import { folderTree, searchFiles } from "@/lib/google/drive";
import { driveContext, driveErrorResponse, json } from "@/lib/google/session";

/** Busca por nome e conteúdo: ?q=termo&q=outro[&folder=ID para restringir à pasta da disciplina]. */
export async function GET(req: NextRequest) {
  const ctx = await driveContext();
  if (!ctx.ok) return ctx.response;
  const p = req.nextUrl.searchParams;
  const terms = p.getAll("q").map((t) => t.trim().slice(0, 80)).filter(Boolean).slice(0, 6);
  const folder = p.get("folder");
  if (folder && !/^[\w-]{1,200}$/.test(folder)) return json({ error: "bad_request" }, 400);
  try {
    const folders = folder ? await folderTree(ctx.token, folder) : null;
    return json({ files: await searchFiles(ctx.token, terms, folders) });
  } catch (e) {
    return driveErrorResponse(e);
  }
}
