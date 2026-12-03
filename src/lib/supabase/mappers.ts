/** Conversão entre as linhas do Postgres (snake_case) e os tipos do app. Funções puras e testadas. */
import { DEFAULT_CATEGORIES } from "../categories";
import type { DriveFolder, MaterialLink, Assessment, Category, CategoryKey, DataSource, Discipline, Exam, ExamTopic, Item, ItemKind, OccurrenceOverride, Semester, WeeklyRecurrence } from "../types";

export interface ItemRow {
  id: string;
  kind: ItemKind;
  title: string;
  category: CategoryKey;
  date: string | null;
  start_time: string | null;
  end_time: string | null;
  location: string | null;
  notes: string | null;
  recurrence: WeeklyRecurrence | null;
  done_at: string | null;
  source: DataSource;
  import_batch_id?: string | null;
}

export interface OccurrenceRow {
  item_id: string;
  occurrence_date: string;
  done: boolean;
  cancelled: boolean;
  move_date: string | null;
  move_start_time: string | null;
  move_end_time: string | null;
}

export interface ExamRow {
  id: string;
  subject: string;
  title: string;
  date: string;
  start_time: string | null;
  location: string | null;
  notes: string | null;
  source: DataSource;
  import_batch_id?: string | null;
}

export interface TopicRow {
  id: string;
  exam_id: string;
  title: string;
  done: boolean;
  done_at?: string | null;
  position: number;
}

/** "07:30:00" → "07:30" */
export const hhmm = (t: string | null | undefined) => (t ? t.slice(0, 5) : undefined);
const opt = <T,>(v: T | null | undefined) => (v === null || v === undefined || v === "" ? undefined : v);
const nul = <T,>(v: T | undefined) => (v === undefined || v === "" ? null : v);

export function itemFromRow(r: ItemRow): Item {
  return {
    id: r.id,
    kind: r.kind,
    title: r.title,
    category: r.category,
    date: opt(r.date),
    startTime: hhmm(r.start_time),
    endTime: hhmm(r.end_time),
    location: opt(r.location),
    notes: opt(r.notes),
    recurrence: opt(r.recurrence),
    doneAt: r.done_at,
    source: r.source,
    ...(r.import_batch_id ? { importBatchId: r.import_batch_id } : {}),
  };
}

export function itemToRow(i: Item): ItemRow {
  return {
    id: i.id,
    kind: i.kind,
    title: i.title,
    category: i.category,
    date: i.recurrence ? null : nul(i.date),
    start_time: nul(i.startTime),
    end_time: nul(i.endTime),
    location: nul(i.location),
    notes: nul(i.notes),
    recurrence: i.recurrence ?? null,
    done_at: i.kind === "tarefa" ? (i.doneAt ?? null) : null,
    source: i.source,
    import_batch_id: i.importBatchId ?? null,
  };
}

export function occurrenceFromRow(r: OccurrenceRow): OccurrenceOverride {
  return {
    itemId: r.item_id,
    date: r.occurrence_date,
    done: r.done,
    cancelled: r.cancelled,
    moveTo: r.move_date ? { date: r.move_date, startTime: hhmm(r.move_start_time), endTime: hhmm(r.move_end_time) } : undefined,
  };
}

export function occurrenceToRow(o: OccurrenceOverride): OccurrenceRow {
  return {
    item_id: o.itemId,
    occurrence_date: o.date,
    done: Boolean(o.done),
    cancelled: Boolean(o.cancelled),
    move_date: o.moveTo?.date ?? null,
    move_start_time: nul(o.moveTo?.startTime),
    move_end_time: nul(o.moveTo?.endTime),
  };
}

export function examsFromRows(exams: ExamRow[], topics: TopicRow[]): Exam[] {
  const byExam = new Map<string, TopicRow[]>();
  for (const t of topics) byExam.set(t.exam_id, [...(byExam.get(t.exam_id) ?? []), t]);
  return exams.map((e) => ({
    id: e.id,
    subject: e.subject,
    title: e.title,
    date: e.date,
    startTime: hhmm(e.start_time),
    location: opt(e.location),
    notes: opt(e.notes),
    source: e.source,
    ...(e.import_batch_id ? { importBatchId: e.import_batch_id } : {}),
    topics: (byExam.get(e.id) ?? [])
      .sort((a, b) => a.position - b.position)
      .map((t): ExamTopic => ({ id: t.id, title: t.title, done: t.done })),
  }));
}

export function examToRow(e: Exam): ExamRow {
  return {
    id: e.id,
    subject: e.subject,
    title: e.title,
    date: e.date,
    start_time: nul(e.startTime),
    location: nul(e.location),
    notes: nul(e.notes),
    source: e.source,
    import_batch_id: e.importBatchId ?? null,
  };
}

export function topicsToRows(examId: string, topics: ExamTopic[]): TopicRow[] {
  return topics.map((t, position) => ({ id: t.id, exam_id: examId, title: t.title, done: t.done, position }));
}

/** Aplica as cores salvas sobre as categorias padrão (ignora valores inválidos). */
export function categoriesFromColors(colors: Record<string, string> | null | undefined): Category[] {
  return DEFAULT_CATEGORIES.map((c) => {
    const v = colors?.[c.key];
    return typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v) ? { ...c, color: v } : c;
  });
}

/** Só grava as cores que diferem do padrão. */
export function colorsFromCategories(categories: Category[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const c of categories) {
    const def = DEFAULT_CATEGORIES.find((d) => d.key === c.key);
    if (def && def.color.toLowerCase() !== c.color.toLowerCase()) out[c.key] = c.color;
  }
  return out;
}

// ---------------- Desempenho ----------------

export interface SemesterRow {
  id: string;
  name: string;
  starts_on: string | null;
  ends_on: string | null;
}
export interface DisciplineRow {
  id: string;
  semester_id: string;
  name: string;
  aliases: string[] | null;
  passing_grade: number | string | null;
  recovery_passing: number | string | null;
  notes: string | null;
}
export interface AssessmentRow {
  id: string;
  discipline_id: string;
  name: string;
  unit: string | null;
  weight: number | string | null;
  max_grade: number | string;
  grade: number | string | null;
  graded_on: string | null;
  is_recovery: boolean;
  exam_id: string | null;
  position: number;
}

/** Postgres "numeric" chega como texto pela API. */
const num = (v: number | string | null | undefined) => (v === null || v === undefined || v === "" ? undefined : Number(v));

export const semesterFromRow = (r: SemesterRow): Semester => ({ id: r.id, name: r.name, startsOn: opt(r.starts_on), endsOn: opt(r.ends_on) });
export const semesterToRow = (s: Semester): SemesterRow => ({ id: s.id, name: s.name, starts_on: nul(s.startsOn), ends_on: nul(s.endsOn) });

export const disciplineFromRow = (r: DisciplineRow): Discipline => ({
  id: r.id,
  semesterId: r.semester_id,
  name: r.name,
  aliases: r.aliases ?? [],
  passingGrade: num(r.passing_grade),
  recoveryPassing: num(r.recovery_passing),
  notes: opt(r.notes),
});
export const disciplineToRow = (d: Discipline): DisciplineRow => ({
  id: d.id,
  semester_id: d.semesterId,
  name: d.name,
  aliases: d.aliases,
  passing_grade: d.passingGrade ?? null,
  recovery_passing: d.recoveryPassing ?? null,
  notes: nul(d.notes),
});

export const assessmentFromRow = (r: AssessmentRow): Assessment => ({
  id: r.id,
  disciplineId: r.discipline_id,
  name: r.name,
  unit: opt(r.unit),
  weight: num(r.weight),
  maxGrade: num(r.max_grade) ?? 10,
  grade: num(r.grade),
  gradedOn: opt(r.graded_on),
  isRecovery: r.is_recovery,
  examId: opt(r.exam_id),
  position: r.position,
});
export const assessmentToRow = (a: Assessment): AssessmentRow => ({
  id: a.id,
  discipline_id: a.disciplineId,
  name: a.name,
  unit: nul(a.unit),
  weight: a.weight ?? null,
  max_grade: a.maxGrade,
  grade: a.grade ?? null,
  graded_on: nul(a.gradedOn),
  is_recovery: a.isRecovery,
  exam_id: nul(a.examId),
  position: a.position,
});

// ---------------- Materiais (Google Drive) ----------------

export interface DriveFolderRow {
  id: string;
  subject_key: string;
  subject_label: string;
  folder_id: string;
  folder_name: string | null;
}
export interface MaterialLinkRow {
  id: string;
  item_id: string | null;
  exam_id: string | null;
  drive_file_id: string;
  name: string;
  mime_type: string | null;
  web_view_link: string | null;
  path: string | null;
  missing: boolean;
  position: number;
}

export const driveFolderFromRow = (r: DriveFolderRow): DriveFolder => ({
  id: r.id,
  subjectKey: r.subject_key,
  subjectLabel: r.subject_label,
  folderId: r.folder_id,
  folderName: opt(r.folder_name),
});
export const driveFolderToRow = (f: DriveFolder): DriveFolderRow => ({
  id: f.id,
  subject_key: f.subjectKey,
  subject_label: f.subjectLabel,
  folder_id: f.folderId,
  folder_name: nul(f.folderName),
});
export const materialLinkFromRow = (r: MaterialLinkRow): MaterialLink => ({
  id: r.id,
  itemId: opt(r.item_id),
  examId: opt(r.exam_id),
  driveFileId: r.drive_file_id,
  name: r.name,
  mimeType: opt(r.mime_type),
  webViewLink: opt(r.web_view_link),
  path: opt(r.path),
  missing: Boolean(r.missing),
  position: r.position ?? 0,
});
export const materialLinkToRow = (m: MaterialLink): MaterialLinkRow => ({
  id: m.id,
  item_id: nul(m.itemId),
  exam_id: nul(m.examId),
  drive_file_id: m.driveFileId,
  name: m.name.slice(0, 500),
  mime_type: nul(m.mimeType),
  web_view_link: nul(m.webViewLink),
  path: nul(m.path?.slice(0, 1000)),
  missing: m.missing,
  position: m.position,
});
