import { describe, expect, it } from "vitest";
import { guidanceCounts, lastTherapist, moodAverages, pendingPoints, themeCounts, type PsyData } from "@/lib/psicologia";

const d: PsyData = {
  themes: [
    { id: "t1", name: "Ansiedade", archived: false },
    { id: "t2", name: "Faculdade", archived: false },
    { id: "t3", name: "Família", archived: true },
    { id: "t4", name: "Sono", archived: false },
  ],
  sessions: [
    { id: "s1", date: "2026-11-10", therapist: "Dra. A", moodBefore: 2, moodAfter: 4, themeIds: ["t1", "t3"] },
    { id: "s2", date: "2026-11-24", moodBefore: 3, themeIds: ["t1", "t2", "t1"] },
    { id: "s3", date: "2026-12-02", therapist: "Dra. B", moodBefore: 2, moodAfter: 3, themeIds: ["t2"] },
    { id: "s4", date: "2026-12-09", themeIds: [] },
  ],
  points: [
    { id: "p1", body: "b", createdOn: "2026-12-03" },
    { id: "p2", body: "a", createdOn: "2026-12-01" },
    { id: "p3", body: "c", createdOn: "2026-11-20", broughtOn: "2026-11-24" },
  ],
  guidance: [
    { id: "g1", body: "x", status: "tentando", givenOn: "2026-11-10", statusOn: "2026-11-10" },
    { id: "g2", body: "y", status: "feito", givenOn: "2026-11-10", statusOn: "2026-11-24" },
    { id: "g3", body: "z", status: "tentando", givenOn: "2026-12-02", statusOn: "2026-12-02" },
  ],
};

describe("painel da psicologia", () => {
  it("conta temas por sessão (repetido na mesma sessão conta 1), inclusive arquivados", () => {
    expect(themeCounts(d).map((x) => [x.theme.name, x.count])).toEqual([
      ["Ansiedade", 2],
      ["Faculdade", 2],
      ["Família", 1],
    ]);
  });
  it("filtra por período", () => {
    expect(themeCounts(d, "2026-12-01").map((x) => [x.theme.name, x.count])).toEqual([["Faculdade", 1]]);
  });
  it("conta orientações por status", () => {
    expect(guidanceCounts(d)).toEqual({ a_fazer: 0, tentando: 2, feito: 1, nao_serviu: 0 });
  });
  it("pontos pendentes, mais antigos primeiro", () => {
    expect(pendingPoints(d).map((p) => p.id)).toEqual(["p2", "p1"]);
  });
  it("médias de como cheguei/saí nas últimas sessões com registro", () => {
    expect(moodAverages(d)).toEqual({ before: 2.3, after: 3.5, sessions: 3 });
    expect(moodAverages(d, 1)).toEqual({ before: 2, after: 3, sessions: 1 });
    expect(moodAverages({ ...d, sessions: [] })).toEqual({ before: undefined, after: undefined, sessions: 0 });
  });
  it("terapeuta da sessão mais recente", () => {
    expect(lastTherapist(d)).toBe("Dra. B");
  });
});
