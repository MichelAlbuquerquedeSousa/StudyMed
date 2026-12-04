/** Psicologia no Supabase (migração 0006, RLS: só a dona lê e grava). */
import type { SupabaseClient } from "@supabase/supabase-js";
import type { GuidanceStatus, PsyData, PsyGuidance, PsyPoint, PsySession, PsyTheme } from "../psicologia";

type SB = SupabaseClient;
const opt = <T>(v: T | null | undefined) => (v === null || v === undefined ? undefined : v);

function check<T>(res: { data: T; error: { message: string; code?: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data;
}
const missingTable = (e: { code?: string; message?: string } | null) => Boolean(e && (e.code === "PGRST205" || /schema cache|does not exist/i.test(e.message ?? "")));

export async function fetchPsy(sb: SB): Promise<PsyData | null> {
  const [themes, sessions, links, points, guidance] = await Promise.all([
    sb.from("psy_themes").select("id,name,archived"),
    sb.from("psy_sessions").select("id,session_date,therapist,notes,mood_before,mood_after"),
    sb.from("psy_session_themes").select("session_id,theme_id"),
    sb.from("psy_points").select("id,body,created_on,brought_on"),
    sb.from("psy_guidance").select("id,body,status,given_on,status_on,notes"),
  ]);
  if ([themes, sessions, links, points, guidance].some((r) => missingTable(r.error))) return null;
  const byS = new Map<string, string[]>();
  for (const l of check(links) as { session_id: string; theme_id: string }[]) byS.set(l.session_id, [...(byS.get(l.session_id) ?? []), l.theme_id]);
  return {
    themes: check(themes) as PsyTheme[],
    sessions: (check(sessions) as Record<string, unknown>[]).map((s) => ({
      id: s.id as string,
      date: s.session_date as string,
      therapist: opt(s.therapist as string | null),
      notes: opt(s.notes as string | null),
      moodBefore: opt(s.mood_before as number | null),
      moodAfter: opt(s.mood_after as number | null),
      themeIds: byS.get(s.id as string) ?? [],
    })),
    points: (check(points) as Record<string, string | null>[]).map((p) => ({ id: p.id!, body: p.body!, createdOn: p.created_on!, broughtOn: opt(p.brought_on) })),
    guidance: (check(guidance) as Record<string, string | null>[]).map((g) => ({
      id: g.id!,
      body: g.body!,
      status: g.status as GuidanceStatus,
      givenOn: g.given_on!,
      statusOn: g.status_on!,
      notes: opt(g.notes),
    })),
  };
}

export async function saveThemes(sb: SB, userId: string, list: PsyTheme[]) {
  if (list.length) check(await sb.from("psy_themes").upsert(list.map((t) => ({ id: t.id, user_id: userId, name: t.name, archived: t.archived }))));
}
export async function deleteTheme(sb: SB, id: string) {
  check(await sb.from("psy_themes").delete().eq("id", id));
}

/** Grava a sessão e substitui as marcações de tema dela. */
export async function saveSession(sb: SB, userId: string, s: PsySession, previousThemeIds: string[]) {
  check(
    await sb.from("psy_sessions").upsert({
      id: s.id,
      user_id: userId,
      session_date: s.date,
      therapist: s.therapist ?? null,
      notes: s.notes ?? null,
      mood_before: s.moodBefore ?? null,
      mood_after: s.moodAfter ?? null,
    }),
  );
  const removed = previousThemeIds.filter((t) => !s.themeIds.includes(t));
  const added = s.themeIds.filter((t) => !previousThemeIds.includes(t));
  if (removed.length) check(await sb.from("psy_session_themes").delete().eq("session_id", s.id).in("theme_id", removed));
  if (added.length) check(await sb.from("psy_session_themes").insert(added.map((theme_id) => ({ user_id: userId, session_id: s.id, theme_id }))));
}
export async function deleteSession(sb: SB, id: string) {
  check(await sb.from("psy_sessions").delete().eq("id", id));
}

export async function savePoints(sb: SB, userId: string, list: PsyPoint[]) {
  if (list.length) check(await sb.from("psy_points").upsert(list.map((p) => ({ id: p.id, user_id: userId, body: p.body, created_on: p.createdOn, brought_on: p.broughtOn ?? null }))));
}
export async function deletePoint(sb: SB, id: string) {
  check(await sb.from("psy_points").delete().eq("id", id));
}

export async function saveGuidance(sb: SB, userId: string, g: PsyGuidance) {
  check(await sb.from("psy_guidance").upsert({ id: g.id, user_id: userId, body: g.body, status: g.status, given_on: g.givenOn, status_on: g.statusOn, notes: g.notes ?? null }));
}
export async function deleteGuidance(sb: SB, id: string) {
  check(await sb.from("psy_guidance").delete().eq("id", id));
}
