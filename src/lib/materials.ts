/**
 * Materiais do Google Drive ligados a aulas e provas (funções puras; testes em tests/materials.test.ts).
 * Nada de arquivo é copiado: só identificamos disciplina/tema para sugerir arquivos e guardar vínculos.
 */
import { matchesDiscipline, norm } from "./performance";
import type { Discipline, DriveFolder, Exam, MaterialLink } from "./types";

export const subjectKey = (subject: string) => norm(subject).slice(0, 120);

export interface ClassInfo {
  /** Disciplina ("Pediatria"), já trocada pelo nome cadastrado no Desempenho quando há apelido. */
  subject: string;
  /** Tema da aula ("Asma na infância"), quando o título traz. */
  topic?: string;
}

const STOP = new Set(
  "de da do das dos e a o as os na no nas nos em para por com sem um uma ao aos à às pelo pela sobre entre aula aulas pratica praticas teorica teoricas tutoria sessao modulo parte introducao conteudo conteudos revisao prova".split(" "),
);

/** Palavras que ajudam a achar o arquivo (sem acentos, sem palavras vazias). */
export function keywords(text: string, max = 5): string[] {
  const out: string[] = [];
  for (const w of norm(text).split(" ")) {
    if (w.length >= 3 && !STOP.has(w) && !/^\d+$/.test(w) && !out.includes(w)) out.push(w);
    if (out.length >= max) break;
  }
  return out;
}

/**
 * Disciplina e tema a partir do título da aula. Formatos vindos da importação:
 * "Pediatria — Aula · Prática: Asma na infância", "Fisiologia: Sistema renal", "Anatomia".
 * Provas usam o campo disciplina e os conteúdos da checklist.
 */
export function classInfo(entry: { title: string }, exam: Exam | undefined, disciplines: Discipline[]): ClassInfo {
  let subject: string;
  let topic: string | undefined;
  if (exam) {
    subject = exam.subject;
    topic = exam.topics.map((t) => t.title).slice(0, 3).join(" · ") || undefined;
  } else {
    const title = entry.title.trim();
    const colon = title.indexOf(":");
    const head = colon > 0 ? title.slice(0, colon) : title;
    topic = colon > 0 ? title.slice(colon + 1).trim() || undefined : undefined;
    subject = head.split(/\s+[—–-]\s+|\s+·\s+/)[0].trim();
  }
  const d = disciplines.find((x) => matchesDiscipline(subject, x));
  return { subject: d?.name ?? subject, topic };
}

/** Pasta da disciplina: pela chave normalizada ou por um apelido cadastrado no Desempenho. */
export function folderFor(subject: string, folders: DriveFolder[], disciplines: Discipline[]): DriveFolder | undefined {
  const key = subjectKey(subject);
  const direct = folders.find((f) => f.subjectKey === key);
  if (direct) return direct;
  const d = disciplines.find((x) => matchesDiscipline(subject, x));
  if (!d) return undefined;
  const keys = [d.name, ...d.aliases].map(subjectKey);
  return folders.find((f) => keys.includes(f.subjectKey));
}

/** Termos de busca no Drive (nome e conteúdo). Sem tema, procura pela disciplina. */
export function searchTerms(info: ClassInfo, restrictedToFolder: boolean): string[] {
  if (!info.topic) return restrictedToFolder ? [] : [info.subject];
  const words = keywords(info.topic, 4);
  const phrase = info.topic.split(" · ")[0].trim().slice(0, 60);
  const seen = new Set<string>();
  return [phrase, ...words].filter((t) => t && !seen.has(norm(t)) && seen.add(norm(t))).slice(0, 5);
}

export interface RankableFile {
  id: string;
  name: string;
  mimeType: string;
  modifiedTime?: string;
}

/** Ordena sugestões: palavras do tema no nome do arquivo > disciplina no nome > PDF > mais recente. */
export function rankFiles<T extends RankableFile>(files: T[], info: ClassInfo): T[] {
  const words = info.topic ? keywords(info.topic, 6) : [];
  const subj = norm(info.subject);
  const score = (f: T) => {
    const n = norm(f.name);
    let s = words.filter((w) => n.includes(w)).length * 3;
    if (subj && n.includes(subj)) s += 2;
    if (f.mimeType === "application/pdf") s += 1;
    return s;
  };
  return [...files].map((f) => ({ f, s: score(f) })).sort((a, b) => b.s - a.s || (b.f.modifiedTime ?? "").localeCompare(a.f.modifiedTime ?? "") || a.f.name.localeCompare(b.f.name, "pt-BR")).map((x) => x.f);
}

/** Vínculos de uma aula/prova, na ordem em que foram adicionados. */
export function linksFor(links: MaterialLink[], target: { itemId?: string; examId?: string }): MaterialLink[] {
  return links
    .filter((m) => (target.itemId ? m.itemId === target.itemId : target.examId ? m.examId === target.examId : false))
    .sort((a, b) => a.position - b.position || a.name.localeCompare(b.name, "pt-BR"));
}

/** Link para abrir o arquivo (no celular, o sistema oferece abrir no app do Drive). */
export const openUrl = (m: { driveFileId?: string; id?: string; webViewLink?: string }) =>
  m.webViewLink || `https://drive.google.com/file/d/${encodeURIComponent(m.driveFileId ?? m.id ?? "")}/view`;

export const FOLDER_MIME = "application/vnd.google-apps.folder";

export function fileKind(mime?: string): string {
  if (!mime) return "Arquivo";
  if (mime === "application/pdf") return "PDF";
  if (mime === FOLDER_MIME) return "Pasta";
  if (mime.includes("presentation")) return "Apresentação";
  if (mime.includes("document") || mime.includes("word")) return "Documento";
  if (mime.includes("spreadsheet") || mime.includes("excel")) return "Planilha";
  if (mime.startsWith("image/")) return "Imagem";
  if (mime.startsWith("video/")) return "Vídeo";
  return "Arquivo";
}
