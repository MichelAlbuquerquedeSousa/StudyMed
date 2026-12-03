import type { NextRequest } from "next/server";
import { listFolder } from "@/lib/google/drive";
import { driveContext, driveErrorResponse, json } from "@/lib/google/session";

/** Conteúdo de uma pasta do Drive (?folder=ID; sem parâmetro = Meu Drive). */
export async function GET(req: NextRequest) {
  const ctx = await driveContext();
  if (!ctx.ok) return ctx.response;
  const folder = req.nextUrl.searchParams.get("folder") || "root";
  if (!/^[\w-]{1,200}$/.test(folder)) return json({ error: "bad_request" }, 400);
  try {
    return json({ files: await listFolder(ctx.token, folder) });
  } catch (e) {
    return driveErrorResponse(e);
  }
}
