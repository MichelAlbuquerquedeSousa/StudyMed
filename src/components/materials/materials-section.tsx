"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, ExternalLink, HardDrive, Plus, X } from "lucide-react";
import { classInfo, fileKind, linksFor, openUrl } from "@/lib/materials";
import type { Exam, MaterialLink } from "@/lib/types";
import { useApp, type MaterialTarget } from "@/store/app-store";
import { driveApi, useDriveStatus } from "./drive-client";
import { DrivePicker } from "./drive-picker";
import { FileIcon } from "./file-icon";

/**
 * Materiais da aula/prova (arquivos do Google Drive).
 * 1 vínculo ⇒ botão "Abrir material"; vários ⇒ lista; nenhum ⇒ "Encontrar no Drive".
 * Ao abrir, os vínculos são conferidos no Drive: nome/pasta novos aparecem e apagados são sinalizados
 * (o vínculo usa o ID do arquivo, que não muda ao renomear ou mover).
 */
export function MaterialsSection({ target, title, exam }: { target: MaterialTarget; title: string; exam?: Exam }) {
  const allLinks = useApp((s) => s.materialLinks);
  const disciplines = useApp((s) => s.disciplines);
  const driveReady = useApp((s) => s.driveReady);
  const unlink = useApp((s) => s.unlinkMaterial);
  const syncCache = useApp((s) => s.syncMaterialCache);
  const status = useDriveStatus();
  const [picking, setPicking] = useState(false);

  const links = useMemo(() => linksFor(allLinks, target), [allLinks, target]);
  const info = useMemo(() => classInfo({ title }, exam, disciplines), [title, exam, disciplines]);
  const connected = status.state === "ok" && status.connected;
  const idsKey = links.map((l) => l.driveFileId).join(",");

  // Confere os arquivos vinculados no Drive (uma vez por abertura).
  useEffect(() => {
    if (!connected || !idsKey) return;
    let alive = true;
    const current = useApp.getState().materialLinks;
    driveApi
      .files(idsKey.split(","))
      .then((files) => {
        if (!alive) return;
        const byId = new Map(files.map((f) => [f.id, f]));
        const mine = linksFor(current, target);
        syncCache(
          mine.flatMap((l): MaterialLink[] => {
            const f = byId.get(l.driveFileId);
            if (!f) return [];
            return f.missing
              ? [{ ...l, missing: true }]
              : [{ ...l, missing: false, name: f.name ?? l.name, mimeType: f.mimeType ?? l.mimeType, webViewLink: f.webViewLink ?? l.webViewLink, path: f.path || l.path }];
          }),
        );
      })
      .catch(() => {}); // sem conexão: mostra os dados guardados
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [connected, idsKey]);

  if (!driveReady) {
    return (
      <Section>
        <p className="text-sm text-muted">Para vincular materiais do Google Drive, rode a migração <code>0003_drive.sql</code> no Supabase.</p>
      </Section>
    );
  }

  if (picking) {
    return (
      <Section>
        {connected ? (
          <DrivePicker info={info} target={target} onClose={() => setPicking(false)} />
        ) : (
          <ConnectHint status={status} onCancel={() => setPicking(false)} />
        )}
      </Section>
    );
  }

  const single = links.length === 1 && !links[0].missing ? links[0] : null;

  return (
    <Section count={links.length}>
      {single ? (
        <div className="space-y-2">
          <a
            href={openUrl(single)}
            target="_blank"
            rel="noopener noreferrer"
            className="flex min-h-12 items-center gap-3 rounded-2xl bg-accent px-4 py-2.5 font-medium text-accent-fg hover:opacity-95"
          >
            <FileIcon mime={single.mimeType} />
            <span className="min-w-0 flex-1">
              <span className="block">Abrir material</span>
              <span className="block truncate text-xs font-normal opacity-85">{single.name}</span>
            </span>
            <ExternalLink className="size-4 shrink-0" aria-hidden />
          </a>
          {single.path && <p className="truncate px-1 text-xs text-muted">{single.path}</p>}
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <SmallButton onClick={() => unlink(single.id)}>Remover vínculo</SmallButton>
            <SmallButton onClick={() => setPicking(true)}>
              <Plus className="size-3.5" /> Outro arquivo
            </SmallButton>
          </div>
        </div>
      ) : links.length > 0 ? (
        <>
          <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line">
            {links.map((l) => (
              <li key={l.id} className="flex items-center gap-1 pr-1">
                {l.missing ? (
                  <div className="flex min-h-12 min-w-0 flex-1 items-center gap-3 px-3 py-2">
                    <AlertTriangle className="size-5 shrink-0 text-muted" aria-hidden />
                    <span className="min-w-0">
                      <span className="block truncate font-medium line-through decoration-1">{l.name}</span>
                      <span className="block text-xs text-muted">Não encontrado no Drive (apagado, na lixeira ou sem acesso)</span>
                    </span>
                  </div>
                ) : (
                  <a href={openUrl(l)} target="_blank" rel="noopener noreferrer" className="flex min-h-12 min-w-0 flex-1 items-center gap-3 px-3 py-2 hover:bg-surface-2">
                    <FileIcon mime={l.mimeType} className="size-5 shrink-0 text-muted" />
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{l.name}</span>
                      <span className="block truncate text-xs text-muted">{[fileKind(l.mimeType), l.path].filter(Boolean).join(" · ")}</span>
                    </span>
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => unlink(l.id)}
                  aria-label={`Remover vínculo de ${l.name}`}
                  title="Remover vínculo (o arquivo continua no Drive)"
                  className="grid size-10 shrink-0 place-items-center rounded-full text-muted hover:bg-surface-2 hover:text-fg"
                >
                  <X className="size-4" />
                </button>
              </li>
            ))}
          </ul>
          <SmallButton onClick={() => setPicking(true)} className="mt-2">
            <Plus className="size-3.5" /> {links.some((l) => l.missing) ? "Vincular outro arquivo" : "Adicionar arquivo"}
          </SmallButton>
        </>
      ) : (
        <div className="space-y-2">
          <p className="text-sm text-muted">Nenhum material vinculado{info.topic ? ` para “${info.topic}”` : ""}.</p>
          <button
            type="button"
            onClick={() => setPicking(true)}
            className="inline-flex min-h-11 items-center gap-2 rounded-full border border-line px-4 text-sm font-medium hover:bg-surface-2"
          >
            <HardDrive className="size-4" /> Encontrar no Drive
          </button>
        </div>
      )}
    </Section>
  );
}

function Section({ children, count }: { children: React.ReactNode; count?: number }) {
  return (
    <section aria-labelledby="materiais-titulo" className="rounded-2xl bg-surface-2/60 p-3">
      <h4 id="materiais-titulo" className="mb-2 flex items-center gap-2 text-xs font-semibold tracking-wide text-muted uppercase">
        <HardDrive className="size-3.5" aria-hidden /> Materiais
        {count ? <span className="tabular-nums">· {count}</span> : null}
      </h4>
      {children}
    </section>
  );
}

function SmallButton({ children, onClick, className = "" }: { children: React.ReactNode; onClick: () => void; className?: string }) {
  return (
    <button type="button" onClick={onClick} className={`inline-flex min-h-9 items-center gap-1.5 rounded-full border border-line px-3 text-xs font-medium hover:bg-surface ${className}`}>
      {children}
    </button>
  );
}

function ConnectHint({ status, onCancel }: { status: ReturnType<typeof useDriveStatus>; onCancel: () => void }) {
  const text =
    status.state === "loading"
      ? "Verificando a conexão com o Google Drive…"
      : status.state === "error"
        ? status.message
        : !status.configured
          ? "A integração com o Google ainda não foi configurada no servidor (veja docs/CONFIGURACAO-GOOGLE-DRIVE.md)."
          : "Conecte sua conta do Google (somente leitura) para procurar os materiais no Drive.";
  return (
    <div className="space-y-2">
      <p className="text-sm" role="status">
        {text}
      </p>
      <div className="flex flex-wrap gap-2">
        {status.state === "ok" && status.configured && (
          <Link href="/ajustes#drive" className="inline-flex min-h-10 items-center rounded-full bg-accent px-4 text-sm font-medium text-accent-fg">
            Conectar Google Drive
          </Link>
        )}
        <SmallButton onClick={onCancel}>Voltar</SmallButton>
      </div>
    </div>
  );
}
