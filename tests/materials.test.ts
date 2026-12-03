import { describe, expect, it } from "vitest";
import { classInfo, fileKind, folderFor, keywords, linksFor, openUrl, rankFiles, searchTerms, subjectKey } from "@/lib/materials";
import { encryptToken, decryptToken } from "@/lib/google/token-crypto";
import { fileStatuses, listFolder, q, searchFiles } from "@/lib/google/drive";
import { authUrl } from "@/lib/google/oauth";
import type { Discipline, DriveFolder, Exam, MaterialLink } from "@/lib/types";

const ped: Discipline = { id: "d1", semesterId: "s", name: "Pediatria", aliases: ["Ped"], passingGrade: 7 };
const folders: DriveFolder[] = [{ id: "f1", subjectKey: "pediatria", subjectLabel: "Pediatria", folderId: "DRIVE_PED", folderName: "S6 Pediatria" }];

describe("identificação da aula", () => {
  it("separa disciplina e tema do título importado", () => {
    expect(classInfo({ title: "Pediatria — Aula · Prática: Asma na infância" }, undefined, [])).toEqual({ subject: "Pediatria", topic: "Asma na infância" });
    expect(classInfo({ title: "Fisiologia: Sistema renal" }, undefined, [])).toEqual({ subject: "Fisiologia", topic: "Sistema renal" });
    expect(classInfo({ title: "Anatomia" }, undefined, [])).toEqual({ subject: "Anatomia", topic: undefined });
  });
  it("usa o nome cadastrado no Desempenho quando o título traz um apelido", () => {
    expect(classInfo({ title: "Ped: Bronquiolite" }, undefined, [ped]).subject).toBe("Pediatria");
  });
  it("prova: disciplina e conteúdos da checklist", () => {
    const exam = { id: "e", subject: "Pediatria", title: "AIM 2 — Pediatria", date: "2026-12-10", topics: [{ id: "t", title: "Asma", done: false }, { id: "u", title: "Bronquiolite", done: true }], source: "manual" } as Exam;
    expect(classInfo({ title: exam.title }, exam, [])).toEqual({ subject: "Pediatria", topic: "Asma · Bronquiolite" });
  });
});

describe("pasta e busca", () => {
  it("acha a pasta pela disciplina ou pelo apelido", () => {
    expect(folderFor("Pediatria", folders, [])?.folderId).toBe("DRIVE_PED");
    expect(folderFor("PEDIATRIA", folders, [])?.folderId).toBe("DRIVE_PED");
    expect(folderFor("Ped", folders, [ped])?.folderId).toBe("DRIVE_PED");
    expect(folderFor("Cardiologia", folders, [ped])).toBeUndefined();
  });
  it("palavras-chave sem acentos nem palavras vazias", () => {
    expect(keywords("Asma na infância: diagnóstico e tratamento")).toEqual(["asma", "infancia", "diagnostico", "tratamento"]);
    expect(subjectKey("Saúde Coletiva")).toBe("saude coletiva");
  });
  it("termos de busca: frase do tema + palavras; sem tema procura a disciplina (fora da pasta)", () => {
    expect(searchTerms({ subject: "Pediatria", topic: "Asma na infância" }, true)).toEqual(["Asma na infância", "asma", "infancia"]);
    expect(searchTerms({ subject: "Pediatria" }, false)).toEqual(["Pediatria"]);
    expect(searchTerms({ subject: "Pediatria" }, true)).toEqual([]);
  });
  it("ordena: tema no nome primeiro, depois PDF e mais recente", () => {
    const files = [
      { id: "1", name: "Bronquiolite.pdf", mimeType: "application/pdf", modifiedTime: "2026-11-01" },
      { id: "2", name: "Aula ASMA infância.pdf", mimeType: "application/pdf", modifiedTime: "2026-10-01" },
      { id: "3", name: "Asma - resumo", mimeType: "application/vnd.google-apps.document", modifiedTime: "2026-11-20" },
      { id: "4", name: "Outro.pdf", mimeType: "application/pdf", modifiedTime: "2026-11-25" },
    ];
    expect(rankFiles(files, { subject: "Pediatria", topic: "Asma na infância" }).map((f) => f.id)).toEqual(["2", "3", "4", "1"]);
  });
  it("vínculos da aula em ordem e link para abrir", () => {
    const links = [
      { id: "b", itemId: "i", driveFileId: "F2", name: "B", missing: false, position: 1 },
      { id: "a", itemId: "i", driveFileId: "F1", name: "A", missing: false, position: 0 },
      { id: "c", examId: "e", driveFileId: "F3", name: "C", missing: false, position: 0 },
    ] as MaterialLink[];
    expect(linksFor(links, { itemId: "i" }).map((l) => l.id)).toEqual(["a", "b"]);
    expect(linksFor(links, { examId: "e" }).map((l) => l.id)).toEqual(["c"]);
    expect(openUrl({ driveFileId: "F1" })).toBe("https://drive.google.com/file/d/F1/view");
    expect(openUrl({ driveFileId: "F1", webViewLink: "https://x" })).toBe("https://x");
    expect(fileKind("application/pdf")).toBe("PDF");
  });
});

describe("servidor", () => {
  it("refresh token criptografado: ida e volta, e chave errada falha", () => {
    const enc = encryptToken("1//token-secreto", "segredo-A");
    expect(enc).not.toContain("token-secreto");
    expect(decryptToken(enc, "segredo-A")).toBe("1//token-secreto");
    expect(() => decryptToken(enc, "segredo-B")).toThrow();
    expect(encryptToken("x", "s")).not.toBe(encryptToken("x", "s")); // IV aleatório
  });
  it("URL de autorização pede só leitura do Drive e refresh token", () => {
    const u = new URL(authUrl({ clientId: "cid", clientSecret: "s" }, "https://app.test", "st"));
    expect(u.searchParams.get("scope")).toBe("https://www.googleapis.com/auth/drive.readonly");
    expect(u.searchParams.get("access_type")).toBe("offline");
    expect(u.searchParams.get("redirect_uri")).toBe("https://app.test/api/google/callback");
    expect(u.searchParams.get("state")).toBe("st");
  });
  it("escapa aspas na busca do Drive", () => {
    expect(q("O'Neil \\ x")).toBe("'O\\'Neil \\\\ x'");
  });

  const fakeFetch = (handler: (url: URL) => unknown) =>
    (async (input: string | URL | Request) => {
      const url = new URL(String(input));
      const body = handler(url);
      if (body instanceof Response) return body;
      return new Response(JSON.stringify(body), { status: 200 });
    }) as typeof fetch;

  it("lista a pasta e busca por nome/conteúdo dentro das pastas", async () => {
    const seen: string[] = [];
    const f = fakeFetch((u) => {
      seen.push(u.searchParams.get("q") ?? "");
      return { files: [{ id: "x", name: "Asma.pdf", mimeType: "application/pdf" }] };
    });
    expect((await listFolder("tok", "root", f)).length).toBe(1);
    expect(seen[0]).toBe("'root' in parents and trashed = false");
    await searchFiles("tok", ["asma"], ["P1", "P2"], f);
    expect(seen[1]).toContain("('P1' in parents or 'P2' in parents)");
    expect(seen[1]).toContain("name contains 'asma' or fullText contains 'asma'");
    expect(await searchFiles("tok", [], null, f)).toEqual([]);
  });
  it("detecta arquivo apagado/sem acesso e monta o caminho de pastas", async () => {
    const f = fakeFetch((u) => {
      const id = u.pathname.split("/").pop();
      if (id === "GONE") return new Response(JSON.stringify({ error: { message: "File not found" } }), { status: 404 });
      if (id === "TRASH") return { id, name: "Velho.pdf", mimeType: "application/pdf", trashed: true, parents: ["P"] };
      if (id === "OK") return { id, name: "Asma (novo nome).pdf", mimeType: "application/pdf", parents: ["P"] };
      if (id === "P") return { id, name: "Pediatria", parents: ["R"] };
      if (id === "R") return { id, name: "S6", parents: ["ROOT"] };
      if (id === "ROOT") return { id, name: "Meu Drive" };
      return new Response("{}", { status: 500 });
    });
    const r = await fileStatuses("tok", ["OK", "GONE", "TRASH"], f);
    expect(r[0]).toMatchObject({ id: "OK", name: "Asma (novo nome).pdf", missing: false, path: "Meu Drive / S6 / Pediatria" });
    expect(r[1]).toEqual({ id: "GONE", missing: true });
    expect(r[2]).toMatchObject({ id: "TRASH", missing: true });
  });
});

describe("variáveis do Google", () => {
  it("ignora espaços/aspas coladas e reconhece o formato do ID do cliente", async () => {
    const { googleEnv, clientIdLooksValid, clientIdHint } = await import("@/lib/google/oauth");
    process.env.GOOGLE_CLIENT_ID = ' "123456789012-abc123def.apps.googleusercontent.com"\n';
    process.env.GOOGLE_CLIENT_SECRET = "GOCSPX-x ";
    expect(googleEnv()).toEqual({ clientId: "123456789012-abc123def.apps.googleusercontent.com", clientSecret: "GOCSPX-x" });
    expect(clientIdLooksValid("123456789012-abc123def.apps.googleusercontent.com")).toBe(true);
    expect(clientIdLooksValid("GOCSPX-abc")).toBe(false);
    expect(clientIdHint("123456789012-abc123def.apps.googleusercontent.com")).toBe("123456789012-a…c123def.apps.googleusercontent.com");
    delete process.env.GOOGLE_CLIENT_ID;
    delete process.env.GOOGLE_CLIENT_SECRET;
  });
});
