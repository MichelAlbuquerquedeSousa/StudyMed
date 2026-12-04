import { describe, expect, it } from "vitest";
import {
  accountsForMonth,
  applyImport,
  exportLegacy,
  planImport,
  addMonths,
  copyFromPrevious,
  daysLeft,
  formatBRL,
  formatInput,
  history,
  parseLegacy,
  parseMoney,
  perDay,
  previousAmount,
  savedUntil,
  STARTING_DATA,
  summarize,
  type FinData,
} from "@/lib/financas";

/** Os dados da ferramenta antiga, convertidos como a importação faz. */
function fromLegacy(text = STARTING_DATA): FinData {
  const l = parseLegacy(text);
  return {
    settings: l.settings,
    accounts: l.accounts.map((a, i) => ({ id: a.legacyId, name: a.name, kind: a.kind, position: i, archived: false })),
    months: l.months.map((m) => ({ month: m.month, income: m.income, reserveManual: m.reserveManual, paidManual: m.paidManual, bankBalance: m.bankBalance })),
    values: l.months.flatMap((m) => Object.entries(m.values).map(([accountId, amount]) => ({ accountId, month: m.month, amount, paid: m.paidIds.includes(accountId) }))),
  };
}

describe("dinheiro", () => {
  it("aceita vírgula, ponto de milhar e R$", () => {
    expect(parseMoney("291,06")).toBe(291.06);
    expect(parseMoney("1.234,56")).toBe(1234.56);
    expect(parseMoney("R$ 70")).toBe(70);
    expect(parseMoney("291.06")).toBe(291.06);
    expect(parseMoney("1.234")).toBe(1234);
    expect(parseMoney("-50,5")).toBe(-50.5);
    expect(parseMoney("")).toBeUndefined();
    expect(parseMoney("abc")).toBeNaN();
    expect(parseMoney("1,2,3")).toBeNaN();
  });
  it("formata em reais", () => {
    expect(formatBRL(1234.56)).toBe("R$ 1.234,56");
    expect(formatBRL(-0.001)).toBe("R$ 0,00");
    expect(formatInput(291.06)).toBe("291,06");
    expect(formatInput(undefined)).toBe("");
  });
});

describe("meses", () => {
  it("navega entre meses e anos", () => {
    expect(addMonths("2026-12", 1)).toBe("2027-01");
    expect(addMonths("2026-01", -1)).toBe("2025-12");
  });
  it("conta os dias que restam, incluindo hoje", () => {
    expect(daysLeft("2026-12", "2026-12-04")).toBe(28);
    expect(daysLeft("2026-12", "2026-12-31")).toBe(1);
    expect(daysLeft("2027-02", "2026-12-04")).toBe(28);
    expect(daysLeft("2026-11", "2026-12-04")).toBe(0);
  });
});

describe("Meu mês livre com os dados importados", () => {
  const data = fromLegacy();

  it("importa contas, meses e ajustes", () => {
    expect(data.accounts.map((a) => a.name)).toEqual(["Cartão 1", "Cartão 2", "Internet e celular"]);
    expect(data.settings).toEqual({ reservePct: 25, savedBase: 982, savedSince: "2026-12" });
    expect(data.months.find((m) => m.month === "2026-12")).toMatchObject({ income: 750, paidManual: 200, bankBalance: 982 });
  });

  it("dezembro: reserva automática de 25% e livre para gastar", () => {
    const s = summarize(data, "2026-12");
    expect(s.bills).toBe(291.06);
    expect(s.reserveIdeal).toBe(187.5);
    expect(s.reserve).toBe(187.5);
    expect(s.reserveIsManual).toBe(false);
    expect(s.free).toBe(271.44);
    expect(perDay(s, "2026-12-04")).toEqual({ days: 28, value: 9.69 });
  });

  it("dezembro: pago manual, falta pagar e saldo do banco", () => {
    const s = summarize(data, "2026-12");
    expect(s.paid).toBe(200);
    expect(s.paidIsManual).toBe(true);
    expect(s.toPay).toBe(91.06);
    expect(s.bankAfterBills).toBe(890.94);
  });

  it("novembro: a reserva não passa do que sobra das contas", () => {
    const s = summarize(data, "2026-11");
    expect(s.bills).toBe(361.06);
    expect(s.reserveIdeal).toBe(100);
    expect(s.reserve).toBe(38.94);
    expect(s.free).toBe(0);
    expect(perDay(s, "2026-12-04")).toBeNull();
  });

  it("reserva digitada substitui a automática e pode deixar o livre negativo", () => {
    const d = { ...data, months: data.months.map((m) => (m.month === "2026-12" ? { ...m, reserveManual: 500 } : m)) };
    const s = summarize(d, "2026-12");
    expect(s.reserve).toBe(500);
    expect(s.reserveIsManual).toBe(true);
    expect(s.free).toBe(-41.06);
    expect(s.committed).toBeGreaterThan(1);
  });

  it("sem pago manual: soma das contas marcadas", () => {
    const d: FinData = {
      ...data,
      months: data.months.map((m) => (m.month === "2026-11" ? m : m)),
      values: data.values.map((v) => (v.month === "2026-11" && v.accountId === "f3" ? { ...v, paid: true } : v)),
    };
    const s = summarize(d, "2026-11");
    expect(s.paid).toBe(70);
    expect(s.toPay).toBe(291.06);
    expect(s.paidPct).toBeCloseTo(70 / 361.06);
  });

  it("dinheiro guardado soma as reservas desde o mês de referência", () => {
    expect(savedUntil(data, "2026-11")).toBeNull();
    expect(savedUntil(data, "2026-12")).toEqual({ total: 1169.5, base: 982, reserves: 187.5, months: 1 });
    // janeiro sem renda: reserva 0
    expect(savedUntil(data, "2027-01")?.total).toBe(1169.5);
  });

  it("placeholder com o valor anterior e cópia do mês anterior", () => {
    expect(previousAmount(data, "f3", "2026-12")).toBe(70);
    expect(previousAmount(data, "c1", "2027-01")).toBe(291.06);
    expect(copyFromPrevious(data, "2027-01")).toEqual({ income: 750, values: [{ accountId: "c1", month: "2027-01", amount: 291.06, paid: false }] });
    expect(copyFromPrevious(data, "2026-11")).toBeNull();
  });

  it("histórico só com meses que têm dados", () => {
    expect(history(data, "2027-01").map((h) => [h.month, h.income, h.bills, h.free])).toEqual([
      ["2026-11", 400, 361.06, 0],
      ["2026-12", 750, 291.06, 271.44],
    ]);
  });

  it("conta removida some dos meses novos mas fica no histórico", () => {
    const d = { ...data, accounts: data.accounts.map((a) => (a.id === "f3" ? { ...a, archived: true } : a)) };
    expect(accountsForMonth(d, "2026-11").map((a) => a.id)).toContain("f3");
    expect(accountsForMonth(d, "2026-12").map((a) => a.id)).not.toContain("f3");
    expect(summarize(d, "2026-11").bills).toBe(361.06);
  });
});

describe("importação", () => {
  it("recusa JSON inválido ou incoerente", () => {
    expect(() => parseLegacy("{")).toThrow("JSON válido");
    expect(() => parseLegacy('{"contas":[],"meses":{"2026-13":{}}}')).toThrow("Mês inválido");
    expect(() => parseLegacy('{"contas":[],"meses":{"2026-12":{"valores":{"x":1}}}}')).toThrow("não existe");
    expect(() => parseLegacy('{"contas":[{"id":"a","nome":"A"}],"meses":{"2026-12":{"valores":{"a":-1}}}}')).toThrow("Valor inválido");
    expect(() => parseLegacy('{"pct":150}')).toThrow("entre 0 e 100");
  });
  it("aceita valores com vírgula e tipo desconhecido vira 'outra'", () => {
    const l = parseLegacy('{"contas":[{"id":"a","nome":"Aluguel","tipo":"x"}],"meses":{"2026-12":{"renda":"1.000,50","valores":{"a":"300,25"}}}}');
    expect(l.accounts[0].kind).toBe("outra");
    expect(l.months[0]).toMatchObject({ income: 1000.5, values: { a: 300.25 } });
    expect(l.settings.reservePct).toBe(10);
  });
});

describe("plano de importação", () => {
  let n = 0;
  const id = () => `id-${++n}`;
  const empty: FinData = { settings: { reservePct: 10 }, accounts: [], months: [], values: [] };

  it("cria as contas e lança os valores nos ids novos", () => {
    const plan = planImport(empty, parseLegacy(STARTING_DATA), id);
    expect(plan.accounts).toHaveLength(3);
    expect(plan.reused).toBe(0);
    expect(plan.overwrites).toEqual([]);
    const data = applyImport(empty, plan);
    expect(summarize(data, "2026-12").free).toBe(271.44);
  });

  it("importar de novo reaproveita as contas e avisa os meses substituídos", () => {
    const first = applyImport(empty, planImport(empty, parseLegacy(STARTING_DATA), id));
    const again = planImport(first, parseLegacy(STARTING_DATA), id);
    expect(again.accounts).toHaveLength(0);
    expect(again.reused).toBe(3);
    expect(again.overwrites).toEqual(["2026-11", "2026-12"]);
    const data = applyImport(first, again);
    expect(data.accounts).toHaveLength(3);
    expect(data.values).toHaveLength(first.values.length);
  });

  it("o backup volta igual", () => {
    const data = applyImport(empty, planImport(empty, parseLegacy(STARTING_DATA), id));
    const round = applyImport(empty, planImport(empty, parseLegacy(exportLegacy(data)), id));
    for (const m of ["2026-11", "2026-12"]) expect(summarize(round, m)).toEqual(summarize(data, m));
    expect(round.settings).toEqual(data.settings);
  });
});
