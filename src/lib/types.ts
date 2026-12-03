import type { HHMM, ISODate } from "./time";

export type CategoryKey = "aula" | "pratica" | "tutoria" | "estudo" | "pessoal" | "prova";

export interface Category {
  key: CategoryKey;
  name: string;
  color: string; // #hex pastel
  icon: string; // nome do ícone lucide
}

/** evento = compromisso fixo (aula, prática); tarefa = algo que se conclui com checkbox */
export type ItemKind = "evento" | "tarefa";
export type DataSource = "manual" | "importado" | "ficticio";

export interface WeeklyRecurrence {
  freq: "weekly";
  weekdays: number[]; // 0 = domingo
  startsOn: ISODate;
  endsOn?: ISODate;
}

export interface Item {
  id: string;
  kind: ItemKind;
  title: string;
  category: CategoryKey;
  /** Data de itens avulsos (ignorada quando há recorrência). */
  date?: ISODate;
  startTime?: HHMM;
  endTime?: HHMM;
  location?: string;
  notes?: string;
  recurrence?: WeeklyRecurrence;
  /** Conclusão de tarefa avulsa (ISO timestamp). */
  doneAt?: string | null;
  source: DataSource;
  /** Lote de importação de origem (permite desfazer a importação). */
  importBatchId?: string;
}

/** Ajuste de uma ocorrência específica de um item recorrente. */
export interface OccurrenceOverride {
  itemId: string;
  date: ISODate; // data original da ocorrência
  done?: boolean;
  cancelled?: boolean;
  moveTo?: { date: ISODate; startTime?: HHMM; endTime?: HHMM };
}

export interface ExamTopic {
  id: string;
  title: string;
  done: boolean;
}

export interface Exam {
  id: string;
  subject: string;
  title: string;
  date: ISODate;
  startTime?: HHMM;
  location?: string;
  notes?: string;
  topics: ExamTopic[];
  source: DataSource;
  importBatchId?: string;
}

/** Entrada já resolvida para exibição no calendário / listas. */
export interface CalendarEntry {
  key: string; // único por ocorrência
  kind: ItemKind | "prova";
  title: string;
  category: CategoryKey;
  date: ISODate;
  startTime?: HHMM;
  endTime?: HHMM;
  location?: string;
  notes?: string;
  done: boolean;
  recurring: boolean;
  itemId?: string;
  examId?: string;
  /** Data original da ocorrência (para recorrentes). */
  originalDate?: ISODate;
  source: DataSource;
}

// ---------------- Desempenho Acadêmico ----------------

export interface Semester {
  id: string;
  name: string; // "2026.2"
  startsOn?: ISODate;
  endsOn?: ISODate;
}

export interface Discipline {
  id: string;
  semesterId: string;
  name: string;
  /** Outros nomes usados no calendário ("Pediatria / Neonatologia", "Ped"). */
  aliases: string[];
  /** Média para aprovação (0–10). */
  passingGrade?: number;
  /** Média mínima após recuperação: (média + recuperação)/2 ≥ valor. Ausente = sem recuperação. */
  recoveryPassing?: number;
  notes?: string;
}

export interface Assessment {
  id: string;
  disciplineId: string;
  name: string;
  unit?: string;
  /** Valor em pontos dentro do total da disciplina; ausente = não informado. */
  weight?: number;
  maxGrade: number;
  grade?: number;
  gradedOn?: ISODate;
  isRecovery: boolean;
  examId?: string;
  position: number;
}

// ---------------- Materiais (Google Drive) ----------------
// Os arquivos ficam SOMENTE no Drive: aqui são guardados apenas vínculos (ID do arquivo) e dados de exibição.

/** Pasta do Drive escolhida para uma disciplina. */
export interface DriveFolder {
  id: string;
  subjectKey: string; // normalizado ("pediatria")
  subjectLabel: string; // "Pediatria"
  folderId: string;
  folderName?: string;
}

/** Vínculo de um arquivo do Drive com uma aula (item) ou prova. */
export interface MaterialLink {
  id: string;
  itemId?: string;
  examId?: string;
  driveFileId: string;
  name: string;
  mimeType?: string;
  webViewLink?: string;
  path?: string;
  missing: boolean;
  position: number;
}
