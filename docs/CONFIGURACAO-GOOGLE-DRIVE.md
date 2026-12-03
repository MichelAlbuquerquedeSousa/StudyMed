# Configurar o Google Drive (para a integração com os materiais)

Feito **uma vez**, por você, no Google Cloud (gratuito). Leva cerca de 15 minutos.
Os nomes dos menus podem variar um pouco conforme a versão do console do Google.

> Nunca envie o "Client secret" (chave secreta) em chat. Ele vai direto para as
> variáveis de ambiente da Vercel (passo 6).

## 1. Criar o projeto
1. Acesse <https://console.cloud.google.com> com a **mesma conta pessoal** do seu Drive.
2. No seletor de projetos (topo), clique em **Novo projeto** → nome **StudyMed** → **Criar**.

## 2. Ativar a API do Drive
**APIs e serviços → Biblioteca** → procure **Google Drive API** → **Ativar**.

## 3. Tela de consentimento (Google Auth Platform)
Menu **APIs e serviços → Tela de consentimento OAuth** (ou **Google Auth Platform**) → **Começar**:
- Nome do app: **StudyMed**; e-mail de suporte: o seu.
- Público: **Externo**.
- Dados de contato: o seu e-mail. Aceite a política e **Criar**.

## 4. Permissão (escopo)
**Acesso a dados** (Data Access) → **Adicionar ou remover escopos** → marque
`https://www.googleapis.com/auth/drive.readonly` (ver arquivos do Drive, **somente leitura**) → **Salvar**.

## 5. Credenciais do app
**Clientes** (ou **Credenciais → Criar credenciais → ID do cliente OAuth**):
- Tipo: **Aplicativo da Web**; nome: **StudyMed Web**.
- **URIs de redirecionamento autorizados** — adicione os dois:
  - `https://studymedicine.vercel.app/api/google/callback`
  - `http://localhost:3000/api/google/callback`
- **Criar**. Aparecem o **ID do cliente** e a **Chave secreta do cliente**.

## 6. Guardar as chaves na Vercel
Vercel → projeto StudyMed → **Settings → Environment Variables** → adicione (marque Production, Preview e Development):
- `GOOGLE_CLIENT_ID` = ID do cliente
- `GOOGLE_CLIENT_SECRET` = chave secreta do cliente

(Para testar no computador, coloque as mesmas duas linhas no seu `.env.local`.)

## 7. Publicar o app (evita desconectar a cada 7 dias)
**Público** (Audience) → **Publicar app** → confirmar. Status: **Em produção**.
- Não é preciso enviar para verificação: o uso é pessoal.
- No modo "Teste", o Google desconecta o app a cada 7 dias — por isso publicar.

Ao conectar o Drive no StudyMed, o Google mostrará **"O Google não verificou este app"**.
É esperado em apps de uso pessoal: clique em **Avançado → Acessar StudyMed** e permita
a leitura do Drive.

## Pronto?
Me avise quando os passos 1–7 estiverem feitos (sem mandar as chaves). Na etapa D1 eu
implemento a conexão e informo se será necessária mais alguma variável na Vercel.
