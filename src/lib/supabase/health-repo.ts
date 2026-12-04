/** Saúde no Supabase (migração 0007, RLS: só a dona lê e grava). Valores numeric chegam como texto. */
import type { SupabaseClient } from "@supabase/supabase-js";
import { BIO_METRICS, type Appointment, type BioEntry, type Goal, type GoalMetric, type HealthData, type Med, type PilatesClass } from "../saude";

type SB = SupabaseClient;
type Row = Record<string, unknown>;
const opt = <T>(v: T | null | undefined) => (v === null || v === undefined ? undefined : v);
const num = (v: unknown) => (v === null || v === undefined || v === "" ? undefined : Number(v));
const nul = <T>(v: T | undefined) => (v === undefined ? null : v);

function check<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data;
}
const missingTable = (e: { code?: string; message?: string } | null) => Boolean(e && (e.code === "PGRST205" || /schema cache|does not exist/i.test(e.message ?? "")));

export const TABLE = { bio: "health_bio", pilates: "health_pilates", meds: "health_meds", appointments: "health_appointments" } as const;
export type HealthKind = keyof typeof TABLE;

const fromRow = {
  bio: (r: Row): BioEntry => ({
    id: r.id as string,
    date: r.measured_on as string,
    values: Object.fromEntries(BIO_METRICS.flatMap((m) => (num(r[m.key]) !== undefined ? [[m.key, num(r[m.key])]] : []))),
    notes: opt(r.notes as string | null),
  }),
  pilates: (r: Row): PilatesClass => ({
    id: r.id as string,
    date: r.done_on as string,
    minutes: opt(r.minutes as number | null),
    kind: r.kind as PilatesClass["kind"],
    feeling: opt(r.feeling as number | null),
    notes: opt(r.notes as string | null),
  }),
  meds: (r: Row): Med => ({
    id: r.id as string,
    name: r.name as string,
    dose: opt(r.dose as string | null),
    schedule: opt(r.schedule as string | null),
    prescriber: opt(r.prescriber as string | null),
    notes: opt(r.notes as string | null),
    active: Boolean(r.active),
    startedOn: opt(r.started_on as string | null),
    position: Number(r.position ?? 0),
  }),
  appointments: (r: Row): Appointment => ({
    id: r.id as string,
    date: r.at_date as string,
    time: opt((r.at_time as string | null)?.slice(0, 5)),
    kind: r.kind as string,
    place: opt(r.place as string | null),
    notes: opt(r.notes as string | null),
    returnOn: opt(r.return_on as string | null),
  }),
};

const toRow = {
  bio: (e: BioEntry) => ({ id: e.id, measured_on: e.date, notes: nul(e.notes), ...Object.fromEntries(BIO_METRICS.map((m) => [m.key, nul(e.values[m.key])])) }),
  pilates: (c: PilatesClass) => ({ id: c.id, done_on: c.date, minutes: nul(c.minutes), kind: c.kind, feeling: nul(c.feeling), notes: nul(c.notes) }),
  meds: (m: Med) => ({ id: m.id, name: m.name, dose: nul(m.dose), schedule: nul(m.schedule), prescriber: nul(m.prescriber), notes: nul(m.notes), active: m.active, started_on: nul(m.startedOn), position: m.position }),
  appointments: (a: Appointment) => ({ id: a.id, at_date: a.date, at_time: nul(a.time), kind: a.kind, place: nul(a.place), notes: nul(a.notes), return_on: nul(a.returnOn) }),
};

export async function fetchHealth(sb: SB): Promise<HealthData | null> {
  const [bio, goals, pilates, meds, appts] = await Promise.all([
    sb.from(TABLE.bio).select("id,measured_on,notes," + BIO_METRICS.map((m) => m.key).join(",")),
    sb.from("health_goals").select("metric,target,direction"),
    sb.from(TABLE.pilates).select("id,done_on,minutes,kind,feeling,notes"),
    sb.from(TABLE.meds).select("id,name,dose,schedule,prescriber,notes,active,started_on,position"),
    sb.from(TABLE.appointments).select("id,at_date,at_time,kind,place,notes,return_on"),
  ]);
  if ([bio, goals, pilates, meds, appts].some((r) => missingTable(r.error))) return null;
  return {
    bio: (check(bio) as unknown as Row[]).map(fromRow.bio),
    goals: (check(goals) as Row[]).map((g) => ({ metric: g.metric as GoalMetric, target: Number(g.target), direction: g.direction as Goal["direction"] })),
    pilates: (check(pilates) as Row[]).map(fromRow.pilates),
    meds: (check(meds) as Row[]).map(fromRow.meds),
    appointments: (check(appts) as Row[]).map(fromRow.appointments),
  };
}

type ItemOf<K extends HealthKind> = HealthData[K][number];

export async function saveItem<K extends HealthKind>(sb: SB, userId: string, kind: K, item: ItemOf<K>) {
  const row = (toRow[kind] as (x: ItemOf<K>) => Row)(item);
  check(await sb.from(TABLE[kind]).upsert({ ...row, user_id: userId }));
}
export async function deleteItem(sb: SB, kind: HealthKind, id: string) {
  check(await sb.from(TABLE[kind]).delete().eq("id", id));
}
export async function saveGoal(sb: SB, userId: string, g: Goal) {
  check(await sb.from("health_goals").upsert({ user_id: userId, metric: g.metric, target: g.target, direction: g.direction }, { onConflict: "user_id,metric" }));
}
export async function deleteGoal(sb: SB, metric: GoalMetric) {
  check(await sb.from("health_goals").delete().eq("metric", metric));
}
