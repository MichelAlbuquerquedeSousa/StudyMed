/** Emocional e Plano de crise no Supabase (migração 0008, RLS: só a dona lê e grava). */
import type { SupabaseClient } from "@supabase/supabase-js";
import { EMPTY_PLAN, type Checkin, type CrisisPlan, type Emotion, type PlanContact } from "../emocional";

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

const CHECKIN_COLS = "id,logged_on,logged_at,mood,anxiety,energy,sleep_hours,sleep_quality,emotions,influences,notes";
const fromCheckin = (r: Row): Checkin => ({
  id: r.id as string,
  date: r.logged_on as string,
  time: opt((r.logged_at as string | null)?.slice(0, 5)),
  mood: num(r.mood),
  anxiety: num(r.anxiety),
  energy: num(r.energy),
  sleepHours: num(r.sleep_hours),
  sleepQuality: num(r.sleep_quality),
  emotions: ((r.emotions as string[] | null) ?? []) as Emotion[],
  influences: opt(r.influences as string | null),
  notes: opt(r.notes as string | null),
});

const strings = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);
const people = (v: unknown): PlanContact[] =>
  Array.isArray(v) ? v.filter((x) => x && typeof x === "object").map((x) => ({ name: String((x as Row).name ?? ""), phone: opt((x as Row).phone as string | null) || undefined })) : [];
const PLAN_COLS = "warning_signs,coping,distractions,contacts,professionals,safe_steps,reasons,updated_at";
const fromPlan = (r: Row | null): CrisisPlan =>
  r
    ? {
        warningSigns: strings(r.warning_signs),
        coping: strings(r.coping),
        distractions: strings(r.distractions),
        contacts: people(r.contacts),
        professionals: people(r.professionals),
        safeSteps: strings(r.safe_steps),
        reasons: strings(r.reasons),
        updatedAt: opt(r.updated_at as string | null),
      }
    : { ...EMPTY_PLAN };

/** Registros emocionais. null = migração 0008 ainda não rodada. */
export async function fetchCheckins(sb: SB): Promise<Checkin[] | null> {
  const res = await sb.from("emo_checkins").select(CHECKIN_COLS);
  if (missingTable(res.error)) return null;
  return (check(res) as unknown as Row[]).map(fromCheckin);
}

export async function saveCheckin(sb: SB, userId: string, c: Checkin) {
  check(
    await sb.from("emo_checkins").upsert({
      id: c.id,
      user_id: userId,
      logged_on: c.date,
      logged_at: nul(c.time),
      mood: nul(c.mood),
      anxiety: nul(c.anxiety),
      energy: nul(c.energy),
      sleep_hours: nul(c.sleepHours),
      sleep_quality: nul(c.sleepQuality),
      emotions: c.emotions,
      influences: nul(c.influences),
      notes: nul(c.notes),
    }),
  );
}
export async function deleteCheckin(sb: SB, id: string) {
  check(await sb.from("emo_checkins").delete().eq("id", id));
}

/** Plano de crise (vazio se ainda não foi escrito). null = migração 0008 ainda não rodada. */
export async function fetchPlan(sb: SB): Promise<CrisisPlan | null> {
  const res = await sb.from("crisis_plan").select(PLAN_COLS).maybeSingle();
  if (missingTable(res.error)) return null;
  return fromPlan(check(res) as Row | null);
}

/** Grava e devolve a data do servidor. */
export async function savePlan(sb: SB, userId: string, p: CrisisPlan): Promise<string | undefined> {
  const res = await sb
    .from("crisis_plan")
    .upsert(
      {
        user_id: userId,
        warning_signs: p.warningSigns,
        coping: p.coping,
        distractions: p.distractions,
        contacts: p.contacts.map((c) => ({ name: c.name, phone: c.phone ?? "" })),
        professionals: p.professionals.map((c) => ({ name: c.name, phone: c.phone ?? "" })),
        safe_steps: p.safeSteps,
        reasons: p.reasons,
      },
      { onConflict: "user_id" },
    )
    .select("updated_at")
    .maybeSingle();
  return opt((check(res) as Row | null)?.updated_at as string | null);
}
