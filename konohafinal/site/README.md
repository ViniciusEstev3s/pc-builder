# Konoha Hardware

Site para quem quer entender as peças de um computador e montar um PC sem errar. Une dois projetos anteriores:

- **Anatomia do PC** (Next.js): guia educativo com um PC em 3D que se desmonta com a rolagem, comparativos, diagrama de conexões, glossário, FAQ e artigos.
- **Konoha Hardware** (HTML/JS): montador com catálogo real, verificação de compatibilidade, preços, PCs prontos, relatório de desempenho e quiz de Arquitetura da Computação.

## Rodar

```bash
npm install
npx prisma migrate deploy  # aplica as tabelas users, oauth_tokens e sessions no PostgreSQL
npm run dev                # http://localhost:3000
npm run build              # gera Prisma Client + build de produção compatível com Vercel
npm run start              # sobe o servidor de produção local
npm run build:relativo     # exportação estática opcional com caminhos relativos
npm run test:fluxos        # testes de ponta a ponta (Playwright)
```

## Autenticação Google OAuth 2.0, PostgreSQL e Criptografia (Deploy na Vercel)

O login com Google utiliza sessão gerenciada no servidor via **cookie `HttpOnly`** (`SameSite=Lax`, `Secure` em produção), persistência em **PostgreSQL** via **Prisma** (com instância singleton compatível com connection pooling serverless — Neon, Supabase ou Vercel Postgres) e criptografia **AES-256-GCM** (`IV` aleatório único por operação + validação de tag de autenticação) antes de gravar tokens OAuth (`access_token`, `refresh_token`, `id_token`) e telefone do perfil no banco. Nenhum token OAuth sensível é armazenado em `localStorage`.

### 1. Variáveis de Ambiente na Vercel

Configure as variáveis abaixo em **Vercel > Project Settings > Environment Variables** (veja também [`.env.example`](./.env.example)):

| Variável | Obrigatória | Descrição |
|---|---|---|
| `DATABASE_URL` | Sim | String PostgreSQL pooled (ex.: Neon/Supabase com `?sslmode=require&pgbouncer=true&connection_limit=1`). |
| `DIRECT_URL` | Sim | String PostgreSQL direta (sem pooler) usada pelo `prisma migrate deploy`. |
| `ENCRYPTION_KEY` | Sim | Chave AES-256-GCM de exatos **32 bytes** em hex (64 chars) ou base64. Gere com `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`. |
| `AUTH_SECRET` | Sim | Segredo aleatório (32+ bytes) para assinar/hashear tokens de sessão no banco. |
| `GOOGLE_CLIENT_ID` | Sim | Client ID OAuth 2.0 do Google Cloud (ex.: `237903773328-68enk6auh5td0qs9f2p4d0e6me3dafa3.apps.googleusercontent.com`). |
| `NEXT_PUBLIC_GOOGLE_CLIENT_ID` | Sim | Mesmo Client ID público para o botão de login no cliente. |
| `GOOGLE_CLIENT_SECRET` | Recomendada | Client Secret OAuth 2.0. Quando definido, ativa o fluxo completo server-side Authorization Code (`/api/auth/google/start` → `/api/auth/google/callback`) com `refresh_token` criptografado. |
| `NEXT_PUBLIC_APP_URL` | Opcional | URL pública sem barra final (ex.: `https://seu-app.vercel.app`). Se omitida, a aplicação resolve dinamicamente via headers da requisição / `VERCEL_URL`. |

### 2. Configuração no Google Cloud Console (Liberar para Qualquer Usuário)

1. Acesse **Google Cloud Console > APIs e Serviços > Tela de permissão OAuth (OAuth consent screen)**:
   - Selecione **Externo (External)**.
   - Para permitir login de **qualquer conta Google**, clique em **Publicar aplicativo (Publish App)** (status *Em produção*). Enquanto permanecer em *Teste*, apenas e-mails listados em **Usuários de teste** conseguem autenticar.
   - Adicione os escopos `openid`, `email` e `profile` (e `https://www.googleapis.com/auth/gmail.send` caso use envio direto via Gmail API).
2. Acesse **APIs e Serviços > Credenciais** e abra o cliente OAuth 2.0 (*Aplicativo da Web*):
   - Em **Origens JavaScript autorizadas (Authorized JavaScript origins)**, adicione:
     - `http://localhost:3000`
     - `https://<seu-dominio>.vercel.app` (e domínio customizado, se houver)
   - Em **URIs de redirecionamento autorizados (Authorized redirect URIs)**, adicione:
     - `http://localhost:3000/api/auth/google/callback`
     - `https://<seu-dominio>.vercel.app/api/auth/google/callback`

### 3. Aplicar Migrations no Banco de Produção

```bash
npx prisma migrate deploy
```

> **Root Directory na Vercel:** caso o repositório contenha subpastas, aponte o **Root Directory** do projeto na Vercel para `konohafinal/site`.

Para enviar o resumo do **Montar seu PC** pela conta conectada, habilite a Gmail API no mesmo projeto Google Cloud. Caso não esteja ativa, a plataforma oferece fallback automático para download do PDF + abertura do Gmail Web.

## Telas

Uma página só, com seis telas trocadas pelo `#` do endereço. Voltar/Avançar do navegador e links salvos funcionam em qualquer hospedagem estática.

| Endereço | Tela | De onde veio |
|---|---|---|
| `#inicio` | Proposta do site e os quatro caminhos | novo |
| `#aprender` | PC 3D que se desmonta, 12 peças, comparativos, conexões | Anatomia |
| `#montar` | Montador por etapas e aba "Conferir minhas peças" | Konoha + verificador do Anatomia |
| `#resultado` | Preço, nível, FPS estimado, limitações, divisão do orçamento | Konoha + gráfico do Anatomia |
| `#prontos` | 6 PCs prontos e "Pronto ou montado?" | Konoha + Anatomia |
| `#quiz` | 12 temas de Arquitetura da Computação | Konoha |
| `#duvidas` | Glossário, perguntas frequentes e artigos | Anatomia (+ termos do Konoha) |
| `#equipe` | Integrantes | Konoha |

## Estrutura

```
app/                      layout, página (troca de telas) e estilos globais
components/telas/         uma tela por arquivo (Início, Aprender, Montar, Prontos, Quiz, Dúvidas, Equipe)
components/montador/      Montador, Resultado e ConferirPecas
components/sections/      seções do guia 3D (Hero, peças, comparativos, diagrama, glossário, FAQ...)
components/three/         cena 3D (React Three Fiber)
components/ui/            Modal, Confirmação, Avisos, Termo, Contador
lib/konoha/               dados e motores do Konoha em TypeScript: catálogo, PCs prontos,
                          compatibilidade, desempenho e quiz
lib/montagem.ts           montagem do usuário (salva no navegador)
lib/rotas.ts              navegação por # entre as telas
lib/parts.ts, lib/site.ts conteúdo do guia, glossário, FAQ e artigos
public/img/pecas/         fotos das peças (WebP, 480 px)
scripts/                  ajuste de caminhos das fontes no build relativo
tests/fluxos.mjs          testes de ponta a ponta
```

Para mudar preços ou especificações, edite `lib/konoha/pecas.ts`; totais, compatibilidade e PCs prontos se recalculam sozinhos.

## Principais decisões

- **Base Next.js do Anatomia**: código tipado e em componentes. A lógica do Konoha (catálogo, compatibilidade, desempenho, quiz) foi portada sem mudar as regras.
- **Um montador só**: o verificador manual do Anatomia virou a aba "Conferir minhas peças", para peças de outras lojas. O catálogo do Anatomia, que só levava de volta às explicações, foi removido; cada etapa do montador agora tem o link "Entenda esta peça", que abre a explicação 3D.
- **PC de referência**: a seção sem preços deu lugar aos PCs prontos com preços reais, e o gráfico "Para onde vai o dinheiro" agora usa os preços das peças.
- **Contato removido**: os dados de contato eram fictícios ("seudominio", "(00) 00000-0000"). No lugar, a tela "Sobre a equipe".
- **Visualizador 3D único**: o visualizador do Konoha (aba Gamer) foi substituído pela cena 3D do Anatomia, mais completa.
- **Login opcional**: antes, o site pedia ao visitante um "Client ID" do Google. Agora o ID é configurado por quem publica.
- **Menos ruído**: avisos só quando algo sai da montagem (sempre com "Desfazer"); peças incompatíveis escondidas por padrão; detalhes secundários recolhidos.

## Testes

`tests/fluxos.mjs` abre o site num navegador real e confere 44 pontos: montar as 8 peças, resultado, Voltar do navegador, remover e desfazer, limpar com confirmação, persistência após recarregar, incompatibilidades com motivo, busca de peças e termos, PCs prontos com confirmação de substituição, "Conferir minhas peças", quiz pelo teclado, ajuda contextual, atalhos, link do montador para a explicação 3D, e celular (barra fixa, menu, nada passando da largura da tela).

A suíte também valida o painel de conta, as preferências e o histórico com respostas simuladas de Google OAuth e Gmail. Para usar um navegador Chromium já instalado, informe o caminho em `PLAYWRIGHT_CHROMIUM_EXECUTABLE`.

## Limitações conhecidas

- Preços são de referência, cadastrados à mão; o FPS é estimativa.
- As fotos dos PCs prontos (222 px) e da tela inicial (390 px) têm baixa resolução; trocar por fotos maiores melhora a nitidez.
- A cena 3D exige WebGL; sem ele, ou com "reduzir movimento" ativo, aparece uma ilustração 2D.
