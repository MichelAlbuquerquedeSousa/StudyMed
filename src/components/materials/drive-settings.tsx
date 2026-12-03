"use client";

import { useEffect, useState } from "react";
import { FolderOpen, HardDrive, Trash2 } from "lucide-react";
import { useApp } from "@/store/app-store";
import { Card } from "../ui/card";
import { SecondaryButton } from "../ui/form";
import { driveApi, driveErrorText, invalidateDriveStatus, useDriveStatus } from "./drive-client";

const RESULT: Record<string, string> = {
  ok: "Google Drive conectado.",
  cancelado: "Conexão cancelada.",
  erro: "Não foi possível conectar ao Google. Tente de novo.",
  "sem-permissao": "O acesso ao Drive não foi concedido. Ao conectar, marque a permissão de ver os arquivos.",
  "nao-configurado": "A integração com o Google ainda não foi configurada no servidor.",
  "sem-tabela": "Rode a migração 0003_drive.sql no Supabase e conecte de novo.",
};

/** Ajustes → Google Drive: conectar/desconectar e pastas por disciplina. */
export function DriveSettings() {
  const status = useDriveStatus();
  const driveReady = useApp((s) => s.driveReady);
  const folders = useApp((s) => s.driveFolders);
  const removeFolder = useApp((s) => s.removeDriveFolder);
  const [result, setResult] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const r = new URLSearchParams(window.location.search).get("drive");
    if (!r) return;
    queueMicrotask(() => setResult(RESULT[r] ?? null));
    invalidateDriveStatus();
    window.history.replaceState(null, "", window.location.pathname + window.location.hash);
  }, []);

  const sorted = [...folders].sort((a, b) => a.subjectLabel.localeCompare(b.subjectLabel, "pt-BR"));

  return (
    <Card id="drive" className="scroll-mt-20">
      <h2 className="mb-1 flex items-center gap-2 font-semibold">
        <HardDrive className="size-5" /> Google Drive
      </h2>
      <p className="mb-3 text-sm text-muted">
        Abra os materiais das aulas direto do seu Drive. O acesso é <strong className="font-medium text-fg">somente leitura</strong> e nada é copiado: o
        StudyMed guarda só o link de cada arquivo.
      </p>
      {result && (
        <p role="status" className="mb-3 rounded-xl bg-surface-2 p-3 text-sm">
          {result}
        </p>
      )}

      {!driveReady ? (
        <p className="text-sm">
          Falta criar as tabelas: rode <code>supabase/migrations/0003_drive.sql</code> no SQL Editor do Supabase.
        </p>
      ) : status.state === "loading" ? (
        <p className="text-sm text-muted">Verificando…</p>
      ) : status.state === "error" ? (
        <p className="text-sm">{status.message}</p>
      ) : !status.configured ? (
        <p className="text-sm">
          Falta configurar o Google no servidor (GOOGLE_CLIENT_ID e GOOGLE_CLIENT_SECRET na Vercel). Passo a passo em <code>docs/CONFIGURACAO-GOOGLE-DRIVE.md</code>.
        </p>
      ) : status.connected ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm">
            Conectado{status.email ? (
              <>
                {" "}
                como <strong className="font-medium">{status.email}</strong>
              </>
            ) : null}
            .
          </p>
          <SecondaryButton
            disabled={busy}
            onClick={async () => {
              if (!confirm("Desconectar o Google Drive? Os vínculos salvos continuam, mas não será possível procurar arquivos até conectar de novo.")) return;
              setBusy(true);
              try {
                await driveApi.disconnect();
                setResult("Google Drive desconectado.");
              } catch (e) {
                setResult(driveErrorText(e));
              } finally {
                setBusy(false);
                invalidateDriveStatus();
              }
            }}
          >
            Desconectar
          </SecondaryButton>
        </div>
      ) : (
        <div className="space-y-2">
          {/* Navegação completa de propósito: a rota redireciona para a tela de consentimento do Google. */}
          <a href="/api/google/connect" className="inline-flex min-h-11 items-center gap-2 rounded-full bg-accent px-5 font-medium text-accent-fg">
            <HardDrive className="size-4" /> Conectar Google Drive
          </a>
          {status.clientId && (
            <p className="text-xs break-all text-muted">
              ID do cliente em uso: <code>{status.clientId.hint}</code>
              {!status.clientId.valid && (
                <strong className="mt-1 block font-medium text-fg">
                  Este valor não tem o formato de um ID do cliente (número-código.apps.googleusercontent.com). Confira GOOGLE_CLIENT_ID na Vercel.
                </strong>
              )}
            </p>
          )}
        </div>
      )}

      {driveReady && (
        <div className="mt-4">
          <h3 className="mb-1 text-sm font-semibold">Pastas das disciplinas</h3>
          {sorted.length === 0 ? (
            <p className="text-sm text-muted">Nenhuma ainda. Ao procurar o material de uma aula, abra a aba “Pastas” e toque em “Usar esta pasta”.</p>
          ) : (
            <ul className="divide-y divide-line">
              {sorted.map((f) => (
                <li key={f.id} className="flex min-h-11 items-center gap-3">
                  <FolderOpen className="size-4 shrink-0 text-muted" />
                  <span className="min-w-0 flex-1 truncate text-sm">
                    <strong className="font-medium">{f.subjectLabel}</strong> <span className="text-muted">→ {f.folderName ?? "pasta"}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => removeFolder(f.id)}
                    aria-label={`Esquecer a pasta de ${f.subjectLabel}`}
                    className="grid size-10 place-items-center rounded-full text-muted hover:bg-surface-2 hover:text-fg"
                  >
                    <Trash2 className="size-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </Card>
  );
}
