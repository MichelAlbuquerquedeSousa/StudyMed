import { describe, expect, it } from "vitest";
import { evaluate, parseGrade, simulate, splitWeight, type Component } from "@/lib/grades";

const c = (id: string, weight: number | null, grade: number | null = null, extra: Partial<Component> = {}): Component => ({
  id,
  name: id.toUpperCase(),
  weight,
  maxGrade: 10,
  grade,
  ...extra,
});
const rules = { passingGrade: 7 };

describe("exemplo da Pediatria: 3 AIMs valendo 6 (2 cada) + OSCE 2 + Extensão 2", () => {
  it("divide o valor total igualmente", () => {
    expect(splitWeight(6, 3)).toEqual([2, 2, 2]);
    expect(splitWeight(10, 3).reduce((a, b) => a + b, 0)).toBeCloseTo(10, 6);
  });

  const comps = (g: (number | null)[]) => [c("aim1", 2, g[0]), c("aim2", 2, g[1]), c("aim3", 2, g[2]), c("osce", 2, g[3]), c("ext", 2, g[4])];

  it("sem notas: precisa de média 7 em tudo", () => {
    const r = evaluate(comps([null, null, null, null, null]), rules);
    expect(r).toMatchObject({ totalWeight: 10, earned: 0, neededOnRemaining: 7, status: "em-andamento", partialAverage: null, finalAverage: null });
  });

  it("com AIM 1 = 8 e AIM 2 = 6: calcula pontos, média parcial e o que falta", () => {
    const r = evaluate(comps([8, 6, null, null, null]), rules);
    // 8/10·2 + 6/10·2 = 1,6 + 1,2 = 2,8 pontos; faltam 4,2 pontos em 6 de valor ⇒ 7 de média
    expect(r.earned).toBeCloseTo(2.8);
    expect(r.partialAverage).toBe(7);
    expect(r.remainingWeight).toBe(6);
    expect(r.neededOnRemaining).toBe(7);
    expect(r.guaranteedAverage).toBe(2.8);
    expect(r.maxPossibleAverage).toBe(8.8);
  });

  it("aprovação garantida antes do fim", () => {
    const r = evaluate(comps([10, 10, 10, 10, null]), rules);
    expect(r.status).toBe("aprovada");
    expect(r.neededOnRemaining).toBe(0);
  });

  it("média final quando tudo foi lançado", () => {
    const r = evaluate(comps([7, 8, 9, 6, 10]), rules);
    expect(r.finalAverage).toBe(8);
    expect(r.status).toBe("aprovada");
  });

  it("impossível atingir 7 sem recuperação ⇒ reprovada; com recuperação ⇒ recuperação", () => {
    const low = comps([2, 2, 2, 2, null]);
    expect(evaluate(low, rules).status).toBe("reprovada");
    expect(evaluate(low, { passingGrade: 7, recovery: { passing: 5 } }).status).toBe("recuperacao");
  });
});

describe("recuperação (NAF): (média + NAF) / 2 ≥ 5", () => {
  const withNaf = (naf: number | null) => [c("a", 5, 4), c("b", 5, 6), c("naf", null, naf, { isRecovery: true })];
  const r5 = { passingGrade: 7, recovery: { passing: 5 } };

  it("calcula a nota necessária na recuperação", () => {
    const r = evaluate(withNaf(null), r5);
    expect(r).toMatchObject({ finalAverage: 5, status: "recuperacao", neededOnRecovery: 5 });
  });

  it("aplica a nota da recuperação", () => {
    expect(evaluate(withNaf(6), r5).status).toBe("aprovada");
    expect(evaluate(withNaf(4), r5).status).toBe("reprovada");
  });

  it("NAF não entra na média regular", () => {
    expect(evaluate(withNaf(10), r5).finalAverage).toBe(5);
  });
});

describe("escalas, pendências e simulação", () => {
  it("nota lançada em pontos (máx. 2) equivale a nota 0–10", () => {
    const r = evaluate([c("trab", 2, 1.5, { maxGrade: 2 }), c("prova", 8, 7)], rules);
    // 1,5/2·2 + 7/10·8 = 1,5 + 5,6 = 7,1
    expect(r.finalAverage).toBe(7.1);
  });

  it("não presume nada: valor ausente e média ausente viram pendências", () => {
    const r = evaluate([c("a", 5, 8), c("b", null)], null);
    expect(r.status).toBe("sem-regras");
    expect(r.issues.join(" | ")).toMatch(/Valor não informado: B/);
    expect(r.issues.join(" | ")).toMatch(/Média de aprovação não informada/);
    expect(r.neededOnRemaining).toBeNull();
  });

  it("avisa quando os valores não somam 10 (média proporcional)", () => {
    const r = evaluate([c("a", 4, 8), c("b", 4, 6)], rules);
    expect(r.issues.join()).toMatch(/somam 8/);
    expect(r.finalAverage).toBe(7);
  });

  it("aponta nota fora da escala", () => {
    expect(evaluate([c("a", 10, 11)], rules).issues.join()).toMatch(/fora da escala/);
  });

  it("simulação não altera as notas oficiais", () => {
    const comps = [c("a", 5, 6), c("b", 5, null)];
    const sim = simulate(comps, rules, { b: 9, a: 0 });
    expect(sim.finalAverage).toBe(7.5); // usa 6 (oficial) em A e 9 (hipotético) em B
    expect(comps[1].grade).toBeNull();
  });

  it("lê notas com vírgula", () => {
    expect(parseGrade("8,5")).toBe(8.5);
    expect(parseGrade(" 7 ")).toBe(7);
    expect(parseGrade("")).toBeNull();
    expect(parseGrade("abc")).toBeNull();
  });
});
