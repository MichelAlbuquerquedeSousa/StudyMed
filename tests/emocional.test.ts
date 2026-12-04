import { describe, expect, it } from "vitest";
import { cleanPlan, EMPTY_PLAN, hasContent, moodByWeekday, needsSupport, planIsEmpty, sleepVsAnxiety, telHref, topEmotions, weeklyAverages, type Checkin } from "@/lib/emocional";

let n = 0;
const c = (date: string, x: Partial<Checkin> = {}): Checkin => ({ id: `c${n++}`, date, emotions: [], ...x });

describe("apoio e telefones", () => {
  it("atalho calmo só com humor 1 ou ansiedade 8+", () => {
    expect(needsSupport({ mood: 1 })).toBe(true);
    expect(needsSupport({ anxiety: 8 })).toBe(true);
    expect(needsSupport({ mood: 2, anxiety: 7 })).toBe(false);
    expect(needsSupport({})).toBe(false);
  });
  it("telHref normaliza e recusa lixo", () => {
    expect(telHref("(85) 99999-0000")).toBe("tel:85999990000");
    expect(telHref("+55 85 99999-0000")).toBe("tel:+5585999990000");
    expect(telHref("188")).toBe("tel:188");
    expect(telHref("ab")).toBeNull();
    expect(telHref(undefined)).toBeNull();
  });
  it("registro precisa de algum conteúdo", () => {
    expect(hasContent({ emotions: [] })).toBe(false);
    expect(hasContent({ emotions: ["feliz"] })).toBe(true);
    expect(hasContent({ emotions: [], anxiety: 0 })).toBe(true);
  });
});

describe("plano de crise", () => {
  it("limpa linhas vazias e contatos sem nada", () => {
    const p = cleanPlan({ ...EMPTY_PLAN, coping: [" respirar  fundo ", "", "  "], contacts: [{ name: "Mãe", phone: " 85 9999 " }, { name: " ", phone: "" }] });
    expect(p.coping).toEqual(["respirar fundo"]);
    expect(p.contacts).toEqual([{ name: "Mãe", phone: "85 9999" }]);
    expect(planIsEmpty(cleanPlan(EMPTY_PLAN))).toBe(true);
    expect(planIsEmpty(p)).toBe(false);
  });
  it("respeita os limites do banco (30 itens)", () => {
    expect(cleanPlan({ ...EMPTY_PLAN, reasons: Array.from({ length: 40 }, (_, i) => `m${i}`) }).reasons).toHaveLength(30);
  });
});

describe("padrões", () => {
  it("médias semanais terminam na semana atual e ignoram campos vazios", () => {
    const list = [c("2026-12-01", { mood: 4, anxiety: 3, sleepHours: 7 }), c("2026-12-02", { mood: 2 }), c("2026-11-24", { anxiety: 6 })];
    const w = weeklyAverages(list, "2026-12-04", 8);
    expect(w).toHaveLength(8);
    expect(w[7].start).toBe("2026-11-30");
    expect(w[7].mood).toEqual({ avg: 3, n: 2 });
    expect(w[7].anxiety).toEqual({ avg: 3, n: 1 });
    expect(w[6].anxiety).toEqual({ avg: 6, n: 1 });
    expect(w[5].mood.n).toBe(0);
  });
  it("sono × ansiedade exige 5 registros em cada grupo (6h a 7h fica de fora)", () => {
    const shortN = Array.from({ length: 5 }, (_, i) => c(`2026-11-0${i + 1}`, { sleepHours: 5, anxiety: 7 }));
    const longN = Array.from({ length: 4 }, (_, i) => c(`2026-11-1${i}`, { sleepHours: 8, anxiety: 3 }));
    const mid = c("2026-11-20", { sleepHours: 6.5, anxiety: 10 });
    let r = sleepVsAnxiety([...shortN, ...longN, mid]);
    expect(r.enough).toBe(false);
    expect(r.short).toEqual({ avg: 7, n: 5 });
    r = sleepVsAnxiety([...shortN, ...longN, mid, c("2026-11-21", { sleepHours: 7, anxiety: 4 })]);
    expect(r.enough).toBe(true);
    expect(r.long).toEqual({ avg: 3.2, n: 5 });
  });
  it("humor por dia da semana começa na segunda e marca dias com poucos registros", () => {
    const mondays = ["2026-11-02", "2026-11-09", "2026-11-16", "2026-11-23", "2026-11-30"].map((d) => c(d, { mood: 3 }));
    const r = moodByWeekday([...mondays, c("2026-12-01", { mood: 5 })]);
    expect(r[0]).toEqual({ weekday: 1, avg: 3, n: 5, enough: true });
    expect(r[1]).toMatchObject({ weekday: 2, n: 1, enough: false });
    expect(r[6].weekday).toBe(0);
  });
  it("emoções mais frequentes contam cada registro uma vez", () => {
    const r = topEmotions([c("2026-12-01", { emotions: ["ansiosa", "cansada"] }), c("2026-12-02", { emotions: ["ansiosa", "ansiosa"] }), c("2026-12-03", { emotions: ["feliz"] })]);
    expect(r[0]).toEqual({ emotion: "ansiosa", count: 2 });
    expect(r.map((x) => x.emotion)).toEqual(["ansiosa", "feliz", "cansada"]);
  });
});
