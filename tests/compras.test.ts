import { describe, expect, it } from "vitest";
import { cleanLink, monthsTo, planPurchases, sortPurchases, speedUp, suggestedBudget, xray, type Purchase } from "@/lib/compras";
import { applyImport, parseLegacy, planImport, STARTING_DATA, type FinData } from "@/lib/financas";

let n = 0;
const empty: FinData = { settings: { reservePct: 10 }, accounts: [], months: [], values: [] };
const fin = applyImport(empty, planImport(empty, parseLegacy(STARTING_DATA), () => `id-${++n}`));
const P = (p: Partial<Purchase>): Purchase => ({ id: String(++n), name: "Item", price: 100, priority: "media", saved: 0, position: 0, ...p });
const TODAY = "2026-12-04";

describe("links", () => {
  it("aceita http(s) e completa https://", () => {
    expect(cleanLink("https://loja.com/x")).toBe("https://loja.com/x");
    expect(cleanLink("loja.com.br/produto")).toBe("https://loja.com.br/produto");
    expect(cleanLink("")).toBeUndefined();
  });
  it("recusa links perigosos ou estranhos", () => {
    expect(cleanLink("javascript:alert(1)")).toBeNull();
    expect(cleanLink("data:text/html,x")).toBeNull();
    expect(cleanLink("abc")).toBeNull();
  });
});

describe("planejamento", () => {
  it("ordena por prioridade", () => {
    const list = sortPurchases([P({ name: "b", priority: "baixa" }), P({ name: "a", priority: "alta" }), P({ name: "m" })]);
    expect(list.map((p) => p.priority)).toEqual(["alta", "media", "baixa"]);
  });

  it("sugestão = média do livre dos últimos meses com dados", () => {
    // nov: 0; dez: 271,44 → média 135,72
    expect(suggestedBudget(fin, TODAY)).toEqual({ value: 135.72, months: ["2026-11", "2026-12"] });
    expect(suggestedBudget(empty, TODAY)).toBeNull();
  });

  it("meses que faltam, contando a economia deste mês", () => {
    expect(monthsTo(550, 150)).toBe(4);
    expect(monthsTo(300, 150)).toBe(2);
    expect(monthsTo(0, 150)).toBe(0);
    expect(monthsTo(10, undefined)).toBeUndefined();
  });

  it("com valor próprio por mês: data prevista", () => {
    const [p] = planPurchases([P({ name: "Estetoscópio", price: 650, saved: 100, monthly: 150, priority: "alta" })], fin, TODAY);
    expect(p).toMatchObject({ remaining: 550, monthsLeft: 4, expected: "2027-03", monthlySource: "seu" });
    expect(p.progress).toBeCloseTo(100 / 650);
  });

  it("sem valor próprio: divide a sugestão entre os itens pendentes", () => {
    const plans = planPurchases([P({ price: 300 }), P({ price: 200 }), P({ price: 50, boughtOn: "2026-11-10" })], fin, TODAY);
    expect(plans).toHaveLength(2); // comprado fica fora
    expect(plans.map((p) => [p.monthly, p.monthlySource])).toEqual([
      [67.86, "sugestao"],
      [67.86, "sugestao"],
    ]);
    expect(plans.map((p) => p.monthsLeft)).toEqual([5, 3]);
  });

  it("valores escolhidos saem da sugestão antes de dividir", () => {
    const plans = planPurchases([P({ price: 1000, monthly: 100 }), P({ price: 200 })], fin, TODAY);
    expect(plans[1].monthly).toBe(35.72);
  });

  it("já juntou tudo: dá para comprar", () => {
    const [p] = planPurchases([P({ price: 100, saved: 120 })], fin, TODAY);
    expect(p).toMatchObject({ remaining: 0, monthsLeft: 0, expected: "2026-12" });
  });

  it("sem dados nem valor por mês: sem previsão", () => {
    const [p] = planPurchases([P({ price: 100 })], empty, TODAY);
    expect(p).toMatchObject({ monthlySource: "nenhum", monthsLeft: undefined, expected: undefined });
  });
});

describe("raio-x", () => {
  it("contas que mais pesam e quanto sobraria reduzindo", () => {
    const x = xray(fin, "2026-11")!;
    expect(x.rows.map((r) => [r.account.name, r.amount])).toEqual([
      ["Cartão 1", 291.06],
      ["Internet e celular", 70],
    ]);
    expect(x.rows[0].share).toBeCloseTo(291.06 / 361.06);
    expect(x.rows[0].savings).toEqual([29.11, 58.21, 145.53]);
    expect(x.totalSavings).toEqual([36.11, 72.21, 180.53]);
  });

  it("mês sem contas usa o último mês com contas", () => {
    expect(xray(fin, "2027-02")?.month).toBe("2026-12");
    expect(xray(empty, "2026-12")).toBeNull();
  });

  it("quanto a economia adiantaria a compra mais importante", () => {
    const plans = planPurchases([P({ name: "Estetoscópio", price: 650, saved: 100, monthly: 150, priority: "alta" })], fin, TODAY);
    const s = speedUp(plans, xray(fin, "2026-12"))!;
    // dezembro: contas 291,06 → +29,11 / +58,21 / +145,53 por mês
    expect(s.now).toBe(4);
    expect(s.withCut).toEqual([4, 3, 2]);
  });
});
