/**
 * Repositório de dados no Supabase. Todas as funções lançam erro em caso de falha;
 * o store faz atualização otimista e recarrega do servidor se algo der errado.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import type { AppData } from "@/data/mock";
import type { Assessment, Category, Discipline, DriveFolder, MaterialLink, Exam, ExamTopic, Item, OccurrenceOverride, Semester } from "../types";
import {
  categoriesFromColors,
  colorsFromCategories,
  examToRow,
  examsFromRows,
  itemFromRow,
  itemToRow,
  occurrenceFromRow,
  occurrenceToRow,
  topicsToRows,
  type ExamRow,
  type ItemRow,
  type OccurrenceRow,
  type TopicRow,
  assessmentFromRow,
  assessmentToRow,
  disciplineFromRow,
  disciplineToRow,
  semesterFromRow,
  semesterToRow,
  type AssessmentRow,
  type DisciplineRow,
  type SemesterRow,
  driveFolderFromRow,
  driveFolderToRow,
  materialLinkFromRow,
  materialLinkToRow,
  type DriveFolderRow,
  type MaterialLinkRow,
} from "./mappers";

type SB = SupabaseClient;

function check<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data;
}

export interface RemoteData extends AppData {
  categories: Category[];
  semesters: Semester[];
  disciplines: Discipline[];
  assessments: Assessment[];
  /** false enquanto a migração 0002 (Desempenho) não tiver sido rodada no Supabase. */
  performanceReady: boolean;
  driveFolders: DriveFolder[];
  materialLinks: MaterialLink[];
  /** false enquanto a migração 0003 (Google Drive) não tiver sido rodada. */
  driveReady: boolean;
}

const missingTable = (e: { code?: string; message?: string } | null) => Boolean(e && (e.code === "PGRST205" || /schema cache|does not exist/i.test(e.message ?? "")));

export async function fetchAll(sb: SB): Promise<RemoteData> {
  const [items, occ, exams, topics, settings, sems, discs, asses, folders, links] = await Promise.all([
    sb.from("items").select("id,kind,title,category,date,start_time,end_time,location,notes,recurrence,done_at,source,import_batch_id"),
    sb.from("item_occurrences").select("item_id,occurrence_date,done,cancelled,move_date,move_start_time,move_end_time"),
    sb.from("exams").select("id,subject,title,date,start_time,location,notes,source,import_batch_id"),
    sb.from("exam_topics").select("id,exam_id,title,done,position"),
    sb.from("user_settings").select("category_colors").maybeSingle(),
    sb.from("semesters").select("id,name,starts_on,ends_on"),
    sb.from("disciplines").select("id,semester_id,name,aliases,passing_grade,recovery_passing,notes"),
    sb.from("assessments").select("id,discipline_id,name,unit,weight,max_grade,grade,graded_on,is_recovery,exam_id,position"),
    sb.from("drive_folders").select("id,subject_key,subject_label,folder_id,folder_name"),
    sb.from("material_links").select("id,item_id,exam_id,drive_file_id,name,mime_type,web_view_link,path,missing,position"),
  ]);
  const driveReady = ![folders, links].some((r) => missingTable(r.error));
  // As tabelas de Desempenho são opcionais até a migração 0002 ser aplicada: o resto do app continua funcionando.
  const performanceReady = ![sems, discs, asses].some((r) => missingTable(r.error));
  return {
    items: (check(items) as ItemRow[]).map(itemFromRow),
    overrides: (check(occ) as OccurrenceRow[]).map(occurrenceFromRow),
    exams: examsFromRows(check(exams) as ExamRow[], check(topics) as TopicRow[]),
    categories: categoriesFromColors((check(settings) as { category_colors: Record<string, string> } | null)?.category_colors),
    semesters: performanceReady ? (check(sems) as SemesterRow[]).map(semesterFromRow) : [],
    disciplines: performanceReady ? (check(discs) as DisciplineRow[]).map(disciplineFromRow) : [],
    assessments: performanceReady ? (check(asses) as AssessmentRow[]).map(assessmentFromRow) : [],
    performanceReady,
    driveFolders: driveReady ? (check(folders) as DriveFolderRow[]).map(driveFolderFromRow) : [],
    materialLinks: driveReady ? (check(links) as MaterialLinkRow[]).map(materialLinkFromRow) : [],
    driveReady,
  };
}

// ---------------- Materiais (Google Drive) ----------------

export async function upsertMaterialLinks(sb: SB, list: MaterialLink[]) {
  if (list.length) check(await sb.from("material_links").upsert(list.map(materialLinkToRow)));
}
export async function deleteMaterialLink(sb: SB, id: string) {
  check(await sb.from("material_links").delete().eq("id", id));
}
export async function upsertDriveFolder(sb: SB, f: DriveFolder) {
  check(await sb.from("drive_folders").upsert(driveFolderToRow(f)));
}
export async function deleteDriveFolder(sb: SB, id: string) {
  check(await sb.from("drive_folders").delete().eq("id", id));
}

// ---------------- Desempenho ----------------

export async function upsertSemester(sb: SB, s: Semester) {
  check(await sb.from("semesters").upsert(semesterToRow(s)));
}
export async function deleteSemester(sb: SB, id: string) {
  check(await sb.from("semesters").delete().eq("id", id));
}
export async function upsertDiscipline(sb: SB, d: Discipline) {
  check(await sb.from("disciplines").upsert(disciplineToRow(d)));
}
export async function deleteDiscipline(sb: SB, id: string) {
  check(await sb.from("disciplines").delete().eq("id", id));
}
export async function upsertAssessments(sb: SB, list: Assessment[]) {
  if (list.length) check(await sb.from("assessments").upsert(list.map(assessmentToRow)));
}
export async function deleteAssessment(sb: SB, id: string) {
  check(await sb.from("assessments").delete().eq("id", id));
}

export async function upsertItem(sb: SB, item: Item) {
  check(await sb.from("items").upsert(itemToRow(item)));
}

export async function setItemDone(sb: SB, id: string, doneAt: string | null) {
  check(await sb.from("items").update({ done_at: doneAt }).eq("id", id));
}

export async function deleteItem(sb: SB, id: string) {
  check(await sb.from("items").delete().eq("id", id));
}

export async function upsertOccurrence(sb: SB, o: OccurrenceOverride) {
  check(await sb.from("item_occurrences").upsert(occurrenceToRow(o), { onConflict: "item_id,occurrence_date" }));
}

export async function upsertExam(sb: SB, exam: Exam) {
  check(await sb.from("exams").upsert(examToRow(exam)));
}

export async function deleteExam(sb: SB, id: string) {
  check(await sb.from("exams").delete().eq("id", id));
}

export async function updateTopic(sb: SB, id: string, patch: Partial<Pick<ExamTopic, "title" | "done">>) {
  const row: Record<string, unknown> = { ...patch };
  if (patch.done !== undefined) row.done_at = patch.done ? new Date().toISOString() : null;
  check(await sb.from("exam_topics").update(row).eq("id", id));
}

export async function insertTopic(sb: SB, examId: string, topic: ExamTopic, position: number) {
  check(await sb.from("exam_topics").insert({ id: topic.id, exam_id: examId, title: topic.title, done: topic.done, position }));
}

export async function insertTopics(sb: SB, examId: string, topics: ExamTopic[]) {
  if (topics.length) check(await sb.from("exam_topics").insert(topicsToRows(examId, topics)));
}

export async function deleteTopic(sb: SB, id: string) {
  check(await sb.from("exam_topics").delete().eq("id", id));
}

/** Grava a nova ordem dos conteúdos (linhas completas, para o upsert não violar NOT NULL). */
export async function saveTopicOrder(sb: SB, examId: string, topics: ExamTopic[]) {
  check(await sb.from("exam_topics").upsert(topicsToRows(examId, topics)));
}

export async function saveCategoryColors(sb: SB, categories: Category[]) {
  check(await sb.from("user_settings").upsert({ category_colors: colorsFromCategories(categories) }, { onConflict: "user_id" }));
}

/** Insere os dados de exemplo (todos com source = 'ficticio'). */
export async function insertDemo(sb: SB, data: AppData) {
  check(await sb.from("items").insert(data.items.map(itemToRow)));
  check(await sb.from("exams").insert(data.exams.map(examToRow)));
  const topics = data.exams.flatMap((e) => topicsToRows(e.id, e.topics));
  if (topics.length) check(await sb.from("exam_topics").insert(topics));
  if (data.overrides.length) check(await sb.from("item_occurrences").insert(data.overrides.map(occurrenceToRow)));
}

/** Remove somente os dados de exemplo; ocorrências e conteúdos saem em cascata. */
export async function clearDemo(sb: SB) {
  check(await sb.from("items").delete().eq("source", "ficticio"));
  check(await sb.from("exams").delete().eq("source", "ficticio"));
}

// ---------------- Importação ----------------

export interface ImportBatchInfo {
  id: string;
  sourceType: "texto" | "pdf" | "imagem";
  fileName: string | null;
  status: "rascunho" | "confirmado" | "descartado";
  createdAt: string;
}

/**
 * Grava um lote de importação e seus itens/provas/conteúdos.
 * Se algo falhar no meio, remove o que já tinha sido gravado do lote (para não deixar importação pela metade).
 */
export async function insertImport(
  sb: SB,
  batch: { id: string; sourceType: ImportBatchInfo["sourceType"]; fileName?: string; rawText: string },
  items: Item[],
  exams: Exam[],
) {
  check(
    await sb.from("import_batches").insert({ id: batch.id, source_type: batch.sourceType, file_name: batch.fileName ?? null, raw_text: batch.rawText.slice(0, 200_000), status: "confirmado" }),
  );
  try {
    if (items.length) check(await sb.from("items").insert(items.map(itemToRow)));
    if (exams.length) check(await sb.from("exams").insert(exams.map(examToRow)));
    const topics = exams.flatMap((e) => topicsToRows(e.id, e.topics));
    if (topics.length) check(await sb.from("exam_topics").insert(topics));
  } catch (e) {
    await undoImport(sb, batch.id).catch(() => {});
    throw e;
  }
}

export async function listImportBatches(sb: SB): Promise<ImportBatchInfo[]> {
  const rows = check(await sb.from("import_batches").select("id,source_type,file_name,status,created_at").order("created_at", { ascending: false }).limit(15)) as {
    id: string;
    source_type: ImportBatchInfo["sourceType"];
    file_name: string | null;
    status: ImportBatchInfo["status"];
    created_at: string;
  }[];
  return rows.map((r) => ({ id: r.id, sourceType: r.source_type, fileName: r.file_name, status: r.status, createdAt: r.created_at }));
}

/** Desfaz uma importação: remove itens e provas do lote (ocorrências e conteúdos saem em cascata). */
export async function undoImport(sb: SB, batchId: string) {
  check(await sb.from("items").delete().eq("import_batch_id", batchId));
  check(await sb.from("exams").delete().eq("import_batch_id", batchId));
  check(await sb.from("import_batches").update({ status: "descartado" }).eq("id", batchId));
}
