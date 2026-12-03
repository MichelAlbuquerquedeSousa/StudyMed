"use client";

import { useEffect, useState } from "react";

/** Cliente das rotas /api/drive (o token do Google nunca chega ao navegador). */

export interface DriveStatus {
  configured: boolean;
  connected: boolean;
  tableMissing: boolean;
  email: string | null;
  clientId?: { hint: string; valid: boolean } | null;
}

export interface DriveItem {
  id: string;
  name: string;
  mimeType: string;
  modifiedTime?: string;
  webViewLink?: string;
  parents?: string[];
}

export interface DriveFileStatus extends Partial<DriveItem> {
  id: string;
  missing: boolean;
  path?: string;
}

export class DriveApiError extends Error {
  constructor(public code: string) {
    super(code);
  }
}

export const DRIVE_ERROR: Record<string, string> = {
  not_configured: "A integração com o Google ainda não foi configurada no servidor (veja docs/CONFIGURACAO-GOOGLE-DRIVE.md).",
  not_connected: "Conecte sua conta do Google em Ajustes para procurar no Drive.",
  reconnect: "O acesso ao Google Drive expirou ou foi removido. Conecte de novo em Ajustes.",
  not_signed_in: "Sua sessão expirou. Entre novamente.",
  offline: "Sem conexão com a internet.",
  drive: "O Google Drive não respondeu. Tente de novo em instantes.",
  google: "O Google não respondeu. Tente de novo em instantes.",
};
export const driveErrorText = (e: unknown) => DRIVE_ERROR[e instanceof DriveApiError ? e.code : "drive"] ?? DRIVE_ERROR.drive;

async function call<T>(url: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, { cache: "no-store", ...init });
  } catch {
    throw new DriveApiError("offline");
  }
  const body = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw new DriveApiError(body.error ?? "drive");
  return body;
}

export const driveApi = {
  list: (folder: string) => call<{ files: DriveItem[] }>(`/api/drive/list?folder=${encodeURIComponent(folder)}`).then((r) => r.files),
  search: (terms: string[], folder?: string) => {
    const p = new URLSearchParams();
    terms.forEach((t) => p.append("q", t));
    if (folder) p.set("folder", folder);
    return call<{ files: DriveItem[] }>(`/api/drive/search?${p}`).then((r) => r.files);
  },
  files: (ids: string[]) =>
    call<{ files: DriveFileStatus[] }>("/api/drive/files", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ids }) }).then((r) => r.files),
  disconnect: () => call<{ ok: true }>("/api/google/disconnect", { method: "POST" }),
};

// Situação da conexão: uma consulta compartilhada por todas as telas (refeita sob demanda).
let statusPromise: Promise<DriveStatus> | null = null;
const listeners = new Set<() => void>();

function loadStatus(): Promise<DriveStatus> {
  statusPromise ??= call<DriveStatus>("/api/drive/status").catch((e) => {
    statusPromise = null;
    throw e;
  });
  return statusPromise;
}

export function invalidateDriveStatus() {
  statusPromise = null;
  listeners.forEach((l) => l());
}

export type DriveStatusState = { state: "loading" } | { state: "error"; message: string } | ({ state: "ok" } & DriveStatus);

export function useDriveStatus(): DriveStatusState {
  const [s, setS] = useState<DriveStatusState>({ state: "loading" });
  const [version, setVersion] = useState(0);
  useEffect(() => {
    const l = () => setVersion((v) => v + 1);
    listeners.add(l);
    return () => void listeners.delete(l);
  }, []);
  useEffect(() => {
    let alive = true;
    loadStatus()
      .then((st) => alive && setS({ state: "ok", ...st }))
      .catch((e) => alive && setS({ state: "error", message: driveErrorText(e) }));
    return () => {
      alive = false;
    };
  }, [version]);
  return s;
}
