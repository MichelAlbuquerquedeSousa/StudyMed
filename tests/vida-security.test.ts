import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { isPublicPath } from "@/lib/auth-paths";
import { useVida } from "@/store/vida-store";

describe("segurança da área Vida", () => {
  it("nenhuma rota da Vida é pública (o proxy exige login)", () => {
    for (const p of ["/vida", "/vida/financas", "/vida/psicologia", "/vida/saude", "/vida/emocional", "/vida/crise", "/vida/qualquer/coisa"]) expect(isPublicPath(p)).toBe(false);
    expect(isPublicPath("/login")).toBe(true);
    expect(isPublicPath("/vidaX")).toBe(false);
    expect(isPublicPath("/login-falso")).toBe(false);
  });

  it("o estado da Vida não é gravado no aparelho (sem persist)", () => {
    expect((useVida as unknown as { persist?: unknown }).persist).toBeUndefined();
  });

  it("o service worker não guarda páginas da Vida, só o Plano de crise", () => {
    const sw = readFileSync("public/sw.js", "utf8");
    const isPrivate = new Function("url", sw.match(/const isPrivate = \(url\) => (.+);/)![1].replace(/^/, "return ")) as (u: URL) => boolean;
    const u = (p: string) => new URL(p, "https://x.app");
    expect(isPrivate(u("/vida"))).toBe(true);
    expect(isPrivate(u("/vida/psicologia"))).toBe(true);
    expect(isPrivate(u("/vida/crise"))).toBe(false);
    expect(isPrivate(u("/provas"))).toBe(false);
  });
});
