import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Política de Privacidade · StudyMed" };

/** Página pública exigida pelo Google para a tela de consentimento do acesso ao Drive. */
export default function PrivacyPage() {
  return (
    <main className="mx-auto max-w-2xl space-y-5 px-4 py-10 leading-relaxed">
      <header>
        <p className="text-sm text-muted">StudyMed</p>
        <h1 className="font-display text-3xl font-medium tracking-tight">Política de Privacidade</h1>
        <p className="mt-1 text-sm text-muted">Atualizada em dezembro de 2026.</p>
      </header>

      <p>
        O StudyMed é um planner acadêmico de uso pessoal. Esta página explica quais dados o app usa e como eles são protegidos, inclusive
        os dados acessados no Google Drive.
      </p>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold">Dados guardados pelo app</h2>
        <p>
          Agenda, tarefas, provas, notas e configurações ficam num banco de dados (Supabase) protegido por regras que permitem a cada
          conta ver e alterar somente os próprios dados.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold">Google Drive</h2>
        <ul className="list-disc space-y-1 pl-5">
          <li>
            O acesso é <strong>somente leitura</strong> (permissão <code>drive.readonly</code>) e só é concedido quando a própria usuária
            toca em “Conectar Google Drive”.
          </li>
          <li>O app lista pastas e procura arquivos para que a usuária escolha o material de cada aula ou prova.</li>
          <li>
            <strong>Nenhum arquivo é copiado nem armazenado.</strong> O app guarda apenas o identificador, o nome, o tipo, a pasta e o link
            dos arquivos escolhidos.
          </li>
          <li>O app nunca cria, altera, compartilha nem apaga arquivos no Drive.</li>
          <li>
            A credencial de acesso do Google fica criptografada no servidor e nunca é enviada ao navegador nem a terceiros. Os dados do Google
            não são vendidos, não são usados para publicidade nem para treinar modelos de inteligência artificial.
          </li>
          <li>
            O uso de dados recebidos das APIs do Google segue a{" "}
            <a className="underline" href="https://developers.google.com/terms/api-services-user-data-policy" target="_blank" rel="noopener noreferrer">
              Política de Dados do Usuário dos Serviços de API do Google
            </a>
            , incluindo os requisitos de Uso Limitado.
          </li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold">Como revogar o acesso e apagar dados</h2>
        <p>
          Em Ajustes → Google Drive → Desconectar, o acesso é revogado no Google e a credencial é apagada. O acesso também pode ser removido em{" "}
          <a className="underline" href="https://myaccount.google.com/permissions" target="_blank" rel="noopener noreferrer">
            myaccount.google.com/permissions
          </a>
          . Os vínculos de materiais podem ser removidos a qualquer momento na própria aula.
        </p>
      </section>

      <p className="text-sm text-muted">
        <Link href="/" className="underline">
          Voltar ao StudyMed
        </Link>
      </p>
    </main>
  );
}
