import "server-only";

/** Consultas ao Google Drive (somente leitura). `f` permite trocar o fetch nos testes. */
type Fetch = typeof fetch;
const API = "https://www.googleapis.com/drive/v3";
export const FOLDER = "application/vnd.google-apps.folder";
const FIELDS = "id,name,mimeType,modifiedTime,webViewLink,parents,trashed";

export interface DriveFile {
  id: string;
  name: string;
  mimeType: string;
  modifiedTime?: string;
  webViewLink?: string;
  parents?: string[];
  trashed?: boolean;
}

export class DriveError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

async function get<T>(token: string, path: string, params: Record<string, string>, f: Fetch): Promise<T> {
  const res = await f(`${API}${path}?${new URLSearchParams(params)}`, { headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
    throw new DriveError(res.status, body.error?.message ?? `HTTP ${res.status}`);
  }
  return (await res.json()) as T;
}

/** Escapa um valor para a linguagem de busca do Drive ('…' com \\ e \'). */
export const q = (s: string) => `'${s.replace(/\\/g, "\\\\").replace(/'/g, "\\'")}'`;

export async function aboutEmail(token: string, f: Fetch = fetch): Promise<string | undefined> {
  const r = await get<{ user?: { emailAddress?: string } }>(token, "/about", { fields: "user(emailAddress)" }, f);
  return r.user?.emailAddress;
}

/** Conteúdo de uma pasta ("root" = Meu Drive): pastas primeiro, depois arquivos, por nome. */
export async function listFolder(token: string, folderId: string, f: Fetch = fetch): Promise<DriveFile[]> {
  const out: DriveFile[] = [];
  let pageToken: string | undefined;
  do {
    const r = await get<{ files: DriveFile[]; nextPageToken?: string }>(
      token,
      "/files",
      {
        q: `${q(folderId)} in parents and trashed = false`,
        fields: `nextPageToken,files(${FIELDS})`,
        orderBy: "folder,name_natural",
        pageSize: "200",
        ...(pageToken ? { pageToken } : {}),
      },
      f,
    );
    out.push(...r.files);
    pageToken = r.nextPageToken;
  } while (pageToken && out.length < 1000);
  return out;
}

/** Subpastas (busca em largura) até `max` pastas, para restringir a busca à pasta da disciplina. */
export async function folderTree(token: string, rootId: string, f: Fetch = fetch, max = 40): Promise<string[]> {
  const seen = [rootId];
  for (let i = 0; i < seen.length && seen.length < max; i++) {
    const r = await get<{ files: DriveFile[] }>(
      token,
      "/files",
      { q: `${q(seen[i])} in parents and mimeType = ${q(FOLDER)} and trashed = false`, fields: "files(id)", pageSize: "100" },
      f,
    );
    for (const c of r.files) if (seen.length < max && !seen.includes(c.id)) seen.push(c.id);
  }
  return seen;
}

/**
 * Busca arquivos pelo nome OU pelo conteúdo (o Drive indexa o texto de PDFs e slides),
 * dentro das pastas indicadas (ou em todo o Drive).
 */
export async function searchFiles(token: string, terms: string[], folderIds: string[] | null, f: Fetch = fetch): Promise<DriveFile[]> {
  const words = terms.filter(Boolean).slice(0, 6);
  if (!words.length) return [];
  const textQ = words.map((t) => `name contains ${q(t)} or fullText contains ${q(t)}`).join(" or ");
  const parentsQ = folderIds?.length ? ` and (${folderIds.map((id) => `${q(id)} in parents`).join(" or ")})` : "";
  const r = await get<{ files: DriveFile[] }>(
    token,
    "/files",
    { q: `trashed = false and mimeType != ${q(FOLDER)}${parentsQ} and (${textQ})`, fields: `files(${FIELDS})`, pageSize: "30", corpora: "user" },
    f,
  );
  return r.files;
}

export interface FileStatus extends Partial<DriveFile> {
  id: string;
  missing: boolean;
  path?: string;
}

/** Dados atuais de cada arquivo (para atualizar nome/caminho e detectar apagados). */
export async function fileStatuses(token: string, ids: string[], f: Fetch = fetch): Promise<FileStatus[]> {
  const names = new Map<string, string>();
  const folderName = async (id: string) => {
    if (!names.has(id)) {
      const r = await get<DriveFile>(token, `/files/${encodeURIComponent(id)}`, { fields: "id,name,parents" }, f).catch(() => null);
      names.set(id, r?.name ?? "");
      if (r?.parents?.[0]) parentOf.set(id, r.parents[0]);
    }
    return names.get(id)!;
  };
  const parentOf = new Map<string, string>();
  const pathOf = async (parent?: string) => {
    const parts: string[] = [];
    let cur = parent;
    for (let i = 0; cur && i < 6; i++) {
      const n = await folderName(cur);
      if (!n) break;
      parts.unshift(n);
      cur = parentOf.get(cur);
    }
    return parts.join(" / ");
  };
  return Promise.all(
    ids.slice(0, 30).map(async (id) => {
      try {
        const file = await get<DriveFile>(token, `/files/${encodeURIComponent(id)}`, { fields: FIELDS }, f);
        return { ...file, missing: Boolean(file.trashed), path: await pathOf(file.parents?.[0]) };
      } catch (e) {
        if (e instanceof DriveError && (e.status === 404 || e.status === 403)) return { id, missing: true };
        throw e;
      }
    }),
  );
}
