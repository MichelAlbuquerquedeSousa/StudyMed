import { describe, expect, it } from "vitest";
import { compareLatest, formatDelta, formatMetric, goalStreak, pilatesInMonth, pilatesWeeks, series, upcoming, type HealthData, type PilatesClass } from "@/lib/saude";

const base: HealthData = {
  bio: [
    { id: "b1", date: "2026-10-01", values: { weight_kg: 63.2, body_fat_pct: 28.7, muscle_kg: 24.1 } },
    { id: "b2", date: "2026-11-01", values: { weight_kg: 62.8, body_fat_pct: 27.9 } },
    { id: "b3", date: "2026-12-01", values: { weight_kg: 62.4, body_fat_pct: 26.7, muscle_kg: 24.6, bmr_kcal: 1340 } },
  ],
  goals: [
    { metric: "body_fat_pct", target: 25, direction: "max" },
    { metric: "muscle_kg", target: 24, direction: "min" },
    { metric: "pilates_week", target: 2, direction: "min" },
  ],
  pilates: [],
  meds: [],
  appointments: [],
};

describe("bioimpedância", () => {
  it("compara a última medição com a anterior e com a meta", () => {
    const c = compareLatest(base);
    const fat = c.find((x) => x.metric === "body_fat_pct")!;
    expect(fat).toMatchObject({ value: 26.7, previous: { value: 27.9, delta: -1.2 }, goal: { gap: 1.7 } });
    const muscle = c.find((x) => x.metric === "muscle_kg")!;
    expect(muscle.previous).toEqual({ value: 24.1, date: "2026-10-01", delta: 0.5 }); // pula a medição sem músculo
    expect(muscle.goal?.gap).toBe(0); // meta atingida
    expect(c.find((x) => x.metric === "bmr_kcal")?.previous).toBeUndefined();
    expect(c.some((x) => x.metric === "water_pct")).toBe(false);
  });
  it("formata valores e diferenças", () => {
    expect(formatMetric("body_fat_pct", 26.7)).toBe("26,7%");
    expect(formatMetric("weight_kg", 62.4)).toBe("62,4 kg");
    expect(formatMetric("bmr_kcal", 1340)).toBe("1.340 kcal");
    expect(formatDelta("body_fat_pct", -1.2)).toBe("−1,2 pontos");
    expect(formatDelta("weight_kg", 0.4)).toBe("+0,4 kg");
    expect(formatDelta("visceral_fat", 0)).toBe("igual");
  });
  it("série em ordem de data", () => {
    expect(series(base, "muscle_kg")).toEqual([
      { date: "2026-10-01", value: 24.1 },
      { date: "2026-12-01", value: 24.6 },
    ]);
  });
});

describe("pilates", () => {
  const P = (date: string, minutes = 50): PilatesClass => ({ id: date, date, minutes, kind: "solo" });
  const list = [P("2026-11-10"), P("2026-11-12"), P("2026-11-17"), P("2026-11-19"), P("2026-11-24"), P("2026-11-26"), P("2026-12-01")];
  it("conta por semana (segunda a domingo)", () => {
    const w = pilatesWeeks(list, "2026-12-04", 4);
    expect(w.map((x) => [x.start, x.count])).toEqual([
      ["2026-11-09", 2],
      ["2026-11-16", 2],
      ["2026-11-23", 2],
      ["2026-11-30", 1],
    ]);
    expect(w[3].minutes).toBe(50);
  });
  it("aulas no mês e semanas seguidas na meta (semana atual em andamento não quebra)", () => {
    expect(pilatesInMonth(list, "2026-12-04")).toBe(1);
    expect(goalStreak(list, "2026-12-04", 2)).toBe(3);
    expect(goalStreak([...list, P("2026-12-03")], "2026-12-04", 2)).toBe(4);
    expect(goalStreak(list, "2026-12-04", 3)).toBe(0);
  });
});

describe("consultas", () => {
  it("lista próximas consultas e retornos, sem retorno já remarcado", () => {
    const u = upcoming(
      [
        { id: "a1", date: "2026-09-10", kind: "Endocrinologia", returnOn: "2026-12-10" },
        { id: "a2", date: "2026-12-20", time: "14:00", kind: "Dermatologia" },
        { id: "a3", date: "2026-10-01", kind: "Ginecologia", returnOn: "2027-04-01" },
        { id: "a4", date: "2027-03-20", kind: "ginecologia " },
        { id: "a5", date: "2026-11-01", kind: "Exame de sangue" },
      ],
      "2026-12-04",
    );
    expect(u.map((x) => [x.date, x.label, x.inDays])).toEqual([
      ["2026-12-10", "Retorno · Endocrinologia", 6],
      ["2026-12-20", "Dermatologia", 16],
      ["2027-03-20", "ginecologia ", 106],
    ]);
  });
});
