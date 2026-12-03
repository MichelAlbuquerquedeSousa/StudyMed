"use client";

import { useEffect, useMemo, useState } from "react";
import clsx from "clsx";
import { ChevronRight, FolderCheck, Loader2, Search } from "lucide-react";
import { fileKind, FOLDER_MIME, folderFor, keywords, rankFiles, searchTerms, subjectKey, type ClassInfo } from "@/lib/materials";
import { formatShortDate } from "@/lib/time";
import { useApp, type LinkableFile, type MaterialTarget } from "@/store/app-store";
import { fieldClass, PrimaryButton, SecondaryButton } from "../ui/form";
import { Segmented } from "../ui/segmented";
import { driveApi, driveErrorText, type DriveItem } from "./drive-client";
import { FileIcon } from "./file-icon";

type Crumb = { id: string; name: string };
type Tab = "sugestoes" | "pastas";

/**
 * Escolher arquivos do Drive para a aula/prova: sugestões (busca por nome e conteúdo na pasta da
 * disciplina) ou navegação pelas pastas. Só o ID e o nome do arquivo são guardados.
 */
export function DrivePicker({ info, target, onClose }: { info: ClassInfo; target: MaterialTarget; onClose: () => void }) {
  const driveFolders = useApp((s) => s.driveFolders);
  const disciplines = useApp((s) => s.disciplines);
  const linkMaterials = useApp((s) => s.linkMaterials);
  const setDriveFolder = useApp((s) => s.setDriveFolder);
  const folder = folderFor(info.subject, driveFolders, disciplines);

  const [tab, setTab] = useState<Tab>("sugestoes");
  const [selected, setSelected] = useState<Map<string, LinkableFile>>(new Map());

  const toggle = (f: DriveItem, path?: string) =>
    setSelected((cur) => {
      const next = new Map(cur);
      if (next.has(f.id)) next.delete(f.id);
      else next.set(f.id, { id: f.id, name: f.name, mimeType: f.mimeType, webViewLink: f.webViewLink, path });
      return next;
    });

  return (
    <div className="space-y-3">
      <div>
        <p className="font-semibold">Encontrar no Drive</p>
        <p className="text-sm text-muted">
          {info.subject}
          {info.topic && ` · ${info.topic}`}
          {folder ? ` · pasta “${folder.folderName ?? "da disciplina"}”` : " · sem pasta definida para a disciplina"}
        </p>
      </div>
      <Segmented
        value={tab}
        onChange={setTab}
        options={[
          { value: "sugestoes", label: "Sugestões" },
          { value: "pastas", label: "Pastas" },
        ]}
        label="Modo de busca"
      />
      {tab === "sugestoes" ? (
        <Suggestions info={info} folderId={folder?.folderId} selected={selected} toggle={toggle} />
      ) : (
        <Browser
          start={folder ? [{ id: "root", name: "Meu Drive" }, { id: folder.folderId, name: folder.folderName ?? info.subject }] : [{ id: "root", name: "Meu Drive" }]}
          subject={info.subject}
          currentSubjectFolder={folder?.folderId}
          onUseFolder={(c) => setDriveFolder(subjectKey(info.subject), info.subject, { id: c.id, name: c.name })}
          selected={selected}
          toggle={toggle}
        />
      )}
      <div className="sticky bottom-0 -mx-1 flex flex-wrap gap-2 bg-surface px-1 pt-2 pb-1">
        <PrimaryButton
          disabled={selected.size === 0}
          onClick={() => {
            linkMaterials(target, [...selected.values()]);
            onClose();
          }}
        >
          {selected.size <= 1 ? "Vincular arquivo" : `Vincular ${selected.size} arquivos`}
        </PrimaryButton>
        <SecondaryButton onClick={onClose}>Cancelar</SecondaryButton>
      </div>
    </div>
  );
}

/** Carrega dados do Drive para a chave atual; "loading" enquanto a resposta da chave não chegou. */
function useLoad<T>(load: () => Promise<T>, key: string) {
  const [state, setState] = useState<{ key: string | null; data?: T; error?: string }>({ key: null });
  useEffect(() => {
    let alive = true;
    load()
      .then((data) => alive && setState({ key, data }))
      .catch((e) => alive && setState({ key, error: driveErrorText(e) }));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return state.key === key ? { loading: false, data: state.data, error: state.error } : { loading: true, data: undefined, error: undefined };
}

function Suggestions({
  info,
  folderId,
  selected,
  toggle,
}: {
  info: ClassInfo;
  folderId?: string;
  selected: Map<string, LinkableFile>;
  toggle: (f: DriveItem) => void;
}) {
  const [query, setQuery] = useState(info.topic?.split(" · ")[0] ?? info.subject);
  const [submitted, setSubmitted] = useState<string | null>(null);
  const [everywhere, setEverywhere] = useState(!folderId);
  const scope = everywhere ? undefined : folderId;

  const terms = useMemo(() => {
    if (submitted !== null) {
      const t = submitted.trim();
      return t ? [t, ...keywords(t, 3)].filter((x, i, a) => a.indexOf(x) === i) : [];
    }
    return searchTerms(info, Boolean(scope));
  }, [submitted, info, scope]);

  // Sem termos (aula sem tema, com pasta definida): mostra os arquivos da pasta da disciplina.
  const { loading, data, error } = useLoad(
    () => (terms.length ? driveApi.search(terms, scope) : scope ? driveApi.list(scope).then((f) => f.filter((x) => x.mimeType !== FOLDER_MIME)) : Promise.resolve([])),
    `${terms.join("|")}#${scope ?? ""}`,
  );
  const files = useMemo(() => rankFiles(data ?? [], submitted ? { subject: info.subject, topic: submitted } : info), [data, info, submitted]);

  return (
    <div className="space-y-3">
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          setSubmitted(query);
        }}
      >
        <input className={fieldClass} value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Nome ou conteúdo do arquivo" aria-label="Buscar no Drive" enterKeyHint="search" />
        <SecondaryButton type="submit" aria-label="Buscar">
          <Search className="size-4" />
        </SecondaryButton>
      </form>
      {folderId && (
        <label className="flex items-center gap-2 text-sm text-muted">
          <input type="checkbox" checked={everywhere} onChange={(e) => setEverywhere(e.target.checked)} className="size-4 accent-[var(--color-accent)]" />
          Buscar em todo o Drive (não só na pasta da disciplina)
        </label>
      )}
      <FileList loading={loading} error={error} files={files} selected={selected} toggle={toggle} empty={terms.length || scope ? "Nada encontrado. Tente outras palavras ou navegue pelas pastas." : "Digite o que procurar ou navegue pelas pastas."} />
    </div>
  );
}

function Browser({
  start,
  subject,
  currentSubjectFolder,
  onUseFolder,
  selected,
  toggle,
}: {
  start: Crumb[];
  subject: string;
  currentSubjectFolder?: string;
  onUseFolder: (c: Crumb) => void;
  selected: Map<string, LinkableFile>;
  toggle: (f: DriveItem, path?: string) => void;
}) {
  const [crumbs, setCrumbs] = useState<Crumb[]>(start);
  const here = crumbs[crumbs.length - 1];
  const { loading, data, error } = useLoad(() => driveApi.list(here.id), here.id);
  const path = crumbs.map((c) => c.name).join(" / ");

  return (
    <div className="space-y-3">
      <nav aria-label="Caminho no Drive" className="flex flex-wrap items-center gap-0.5 text-sm">
        {crumbs.map((c, i) => (
          <span key={c.id} className="flex items-center">
            {i > 0 && <ChevronRight className="size-3.5 text-muted" aria-hidden />}
            <button
              type="button"
              onClick={() => setCrumbs(crumbs.slice(0, i + 1))}
              aria-current={i === crumbs.length - 1 ? "location" : undefined}
              className={clsx("min-h-9 rounded-lg px-1.5", i === crumbs.length - 1 ? "font-semibold" : "text-muted hover:text-fg")}
            >
              {c.name}
            </button>
          </span>
        ))}
      </nav>
      {here.id !== "root" &&
        (here.id === currentSubjectFolder ? (
          <p className="flex items-center gap-2 text-sm text-muted">
            <FolderCheck className="size-4" /> Pasta de {subject}
          </p>
        ) : (
          <SecondaryButton onClick={() => onUseFolder(here)}>
            <FolderCheck className="size-4" /> Usar esta pasta para {subject}
          </SecondaryButton>
        ))}
      <FileList
        loading={loading}
        error={error}
        files={data ?? []}
        selected={selected}
        toggle={(f) => toggle(f, path)}
        openFolder={(f) => setCrumbs([...crumbs, { id: f.id, name: f.name }])}
        empty="Pasta vazia."
      />
    </div>
  );
}

function FileList({
  loading,
  error,
  files,
  selected,
  toggle,
  openFolder,
  empty,
}: {
  loading: boolean;
  error?: string;
  files: DriveItem[];
  selected: Map<string, LinkableFile>;
  toggle: (f: DriveItem) => void;
  openFolder?: (f: DriveItem) => void;
  empty: string;
}) {
  if (loading)
    return (
      <p className="flex items-center gap-2 py-4 text-sm text-muted" role="status">
        <Loader2 className="size-4 animate-spin" /> Procurando no Drive…
      </p>
    );
  if (error) return <p className="rounded-xl bg-surface-2 p-3 text-sm" role="alert">{error}</p>;
  if (!files.length) return <p className="py-3 text-sm text-muted">{empty}</p>;
  return (
    <ul className="max-h-[45vh] divide-y divide-line overflow-y-auto rounded-2xl border border-line">
      {files.map((f) => {
        const isFolder = f.mimeType === FOLDER_MIME;
        const meta = [fileKind(f.mimeType), f.modifiedTime ? `alterado ${formatShortDate(f.modifiedTime.slice(0, 10))}` : ""].filter(Boolean).join(" · ");
        if (isFolder && openFolder)
          return (
            <li key={f.id}>
              <button type="button" onClick={() => openFolder(f)} className="flex min-h-12 w-full items-center gap-3 px-3 py-2 text-left hover:bg-surface-2">
                <FileIcon mime={f.mimeType} className="size-5 text-muted" />
                <span className="min-w-0 flex-1 truncate font-medium">{f.name}</span>
                <ChevronRight className="size-4 text-muted" aria-hidden />
              </button>
            </li>
          );
        if (isFolder) return null;
        const on = selected.has(f.id);
        return (
          <li key={f.id}>
            <label className={clsx("flex min-h-12 cursor-pointer items-center gap-3 px-3 py-2", on ? "bg-accent/10" : "hover:bg-surface-2")}>
              <input type="checkbox" checked={on} onChange={() => toggle(f)} className="size-5 shrink-0 accent-[var(--color-accent)]" aria-label={`Selecionar ${f.name}`} />
              <FileIcon mime={f.mimeType} className="size-5 shrink-0 text-muted" />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{f.name}</span>
                <span className="block text-xs text-muted">{meta}</span>
              </span>
            </label>
          </li>
        );
      })}
    </ul>
  );
}
