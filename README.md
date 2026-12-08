# 🍥 Konoha Hardware — PC Builder

![Next.js](https://img.shields.io/badge/Next.js-15-000000?style=for-the-badge&logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Three.js](https://img.shields.io/badge/Three.js-React_Three_Fiber-000000?style=for-the-badge&logo=threedotjs&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3.4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma-PostgreSQL-2D3748?style=for-the-badge&logo=prisma&logoColor=white)
![License](https://img.shields.io/badge/License-MIT-green?style=for-the-badge)

Plataforma web educativa para **entender as peças de um computador e montar um PC sem errar**. Desenvolvida por alunos de Engenharia de Software da **UniLins**, com temática inspirada no universo ninja de Naruto.

O site reúne um **montador guiado com peças reais**, **verificação automática de compatibilidade**, **orçamento em tempo real**, **PCs prontos por faixa de preço**, um **PC em 3D que se desmonta** e uma **Central de Aprendizado gamificada** (quiz, mini-games e batalha de PCs).

---

## 📊 Em números

| | |
|---|---|
| **191** peças reais cadastradas | 8 categorias com especificações técnicas |
| **174** fotos reais de peças | correspondência visual 1:1 com o catálogo |
| **13** PCs prontos | 7 Gamer + 6 Trabalho, do mais barato ao mais caro |
| **12** fases no Quiz Ninja | 660 questões no banco, 240 ativas |

---

## ✨ Funcionalidades

### 🛠️ Monte seu PC (`#montar`)
- Montador em **8 etapas**: Processador, Placa-mãe, Memória RAM, Placa de vídeo, Armazenamento, Fonte, Gabinete e Cooler.
- **Compatibilidade automática**: soquetes (AM4, AM5, LGA 1200, 1700, 1851 e 2011-3), DDR4/DDR5, TDP do cooler, potência e folga da fonte, formato do gabinete. Peças incompatíveis ficam ocultas por padrão e sempre mostram o motivo.
- **Resultado** com preço total, nível da máquina, FPS estimado, limitações e gráfico "Para onde vai o dinheiro".
- Aba **"Conferir minhas peças"** para validar peças compradas em outras lojas.
- **Orçamento em PDF** enviado por e-mail pela conta Google (Gmail API), com alternativa automática de download do PDF + Gmail Web.
- Montagem salva no navegador (sobrevive a recarregar a página), com "Desfazer" ao remover peças.

### 🎮 PC Gamer (`#gamer`) e 💼 PC Trabalho (`#trabalho`)
- 7 configurações gamer (de 1080p eSports a 4K com Ray Tracing) e 6 de trabalho (home office, programação, AutoCAD, renderização 3D, workstation).
- Gabinete 3D interativo com bancada de montagem: arrastar e encaixar peças, guias de slot e recusa de peças incompatíveis.
- Qualquer PC pronto pode ser levado ao montador para personalização em um clique.

### 📜 Central de Aprendizado (`#aprendizado`)
| Atividade | Endereço | O que é |
|---|---|---|
| Desmonte e Aprenda | `#aprender` | PC em 3D que se desmonta com a rolagem: 12 peças, comparativos e diagrama de conexões |
| Quiz Ninja | `#quiz` | 12 fases de Arquitetura da Computação em um mapa de progressão, com XP e 8 patentes (de Estudante da Academia a Hokage) |
| Hardware Quest: Operação Gabinete | `#jogo` | Mini-game 2D com 5 fases práticas de montagem |
| Estrada de Dados | `#estrada-dados` | Mini-game sobre barramentos: largura, clock, taxa de transferência, gargalos e ISA × PCI × PCI Express |
| Batalha de Computadores | `#batalha` | Duelos entre PCs prontos ou personalizados, com animação cartoon |
| Mini-game Circuit | `#circuitos` | Desafios de portas lógicas (AND, OR, NOT, XOR…) e display de 7 segmentos |

### 👤 Conta e perfil
- **Login opcional com Google (OAuth 2.0)** com sessão em cookie `HttpOnly`.
- Perfil com preferências, conquistas e histórico de orçamentos enviados.
- Tokens OAuth e telefone criptografados com **AES-256-GCM** antes de ir para o PostgreSQL.

### ❓ Dúvidas (`#duvidas`), PCs prontos (`#prontos`) e Sobre o Projeto (`#equipe`)
- Glossário, perguntas frequentes, artigos e busca global por peças e termos.
- Vitrine dos PCs prontos com o comparativo "Pronto ou montado?".
- Página da equipe com integrantes, frentes de trabalho e links da UniLins.

> O site é uma única página; as telas trocam pelo `#` do endereço, então Voltar/Avançar do navegador e links salvos funcionam normalmente.

---

## 🧰 Tecnologias

| Camada | Tecnologias |
|---|---|
| Front-end | Next.js 15 (App Router), React 19, TypeScript 5.9, Tailwind CSS 3.4 |
| 3D e animação | Three.js, React Three Fiber, Drei, Postprocessing, Framer Motion, GSAP |
| Back-end | Rotas de API do Next.js, Prisma 6, PostgreSQL (Neon / Supabase / Vercel Postgres) |
| Autenticação | Google OAuth 2.0, cookie `HttpOnly`, AES-256-GCM, HMAC-SHA256 |
| Testes | Playwright (testes de ponta a ponta) |
| Deploy | Vercel (servidor) ou exportação estática |

---

## 🚀 Como rodar localmente

**Pré-requisitos:** Node.js 18.18+ (recomendado 20 LTS) e npm. O banco PostgreSQL só é necessário para o login com Google; o restante do site funciona sem ele.

```bash
git clone https://github.com/ViniciusEstev3s/pc-builder.git
cd pc-builder/konohafinal/site
npm install                    # também gera o Prisma Client
cp .env.example .env.local     # preencha as variáveis (veja abaixo)
npx prisma migrate deploy      # cria as tabelas users, oauth_tokens e sessions
npm run dev                    # http://localhost:3000
```

### Scripts disponíveis (`konohafinal/site`)

| Comando | O que faz |
|---|---|
| `npm run dev` | Servidor de desenvolvimento |
| `npm run build` | Gera o Prisma Client e o build de produção |
| `npm run start` | Sobe o build de produção localmente |
| `npm run build:relativo` | Exportação estática com caminhos relativos (sem login) |
| `npm run db:migrate:deploy` | Aplica as migrations no banco |
| `npm run test:fluxos` | Testes de ponta a ponta com Playwright |

### Variáveis de ambiente

Modelo completo em [`konohafinal/site/.env.example`](konohafinal/site/.env.example).

| Variável | Obrigatória | Descrição |
|---|---|---|
| `DATABASE_URL` | Para login | URL PostgreSQL com pooler (serverless) |
| `DIRECT_URL` | Para login | URL PostgreSQL direta, usada pelas migrations |
| `ENCRYPTION_KEY` | Para login | Chave AES-256 de 32 bytes (hex ou base64) |
| `AUTH_SECRET` | Para login | Segredo para o hash dos cookies de sessão |
| `GOOGLE_CLIENT_ID` / `NEXT_PUBLIC_GOOGLE_CLIENT_ID` | Para login | Client ID OAuth 2.0 do Google Cloud |
| `GOOGLE_CLIENT_SECRET` | Recomendada | Ativa o fluxo completo no servidor, com `refresh_token` |
| `NEXT_PUBLIC_APP_URL` | Opcional | URL pública do site, sem barra no final |

### Deploy na Vercel

1. Importe o repositório e defina o **Root Directory** como `konohafinal/site`.
2. Cadastre as variáveis acima em *Project Settings → Environment Variables*.
3. Rode `npx prisma migrate deploy` apontando para o banco de produção.
4. No Google Cloud Console, adicione a URL do site às origens autorizadas e `https://<seu-dominio>/api/auth/google/callback` aos URIs de redirecionamento. Para enviar orçamentos pelo Gmail, habilite a Gmail API.

O passo a passo detalhado está em [`konohafinal/site/README.md`](konohafinal/site/README.md).

---

## 📂 Estrutura do repositório

```text
pc-builder/
├── konohafinal/site/            # ⭐ Aplicação Next.js (código ativo)
│   ├── app/                     # Layout, página única (troca de telas) e rotas de API (auth, perfil)
│   ├── components/
│   │   ├── telas/               # Uma tela por arquivo (Início, Montar, PC Gamer, Aprendizado, Quiz…)
│   │   ├── montador/            # Montador, Resultado, Conferir peças, envio do orçamento
│   │   ├── three/               # Cenas 3D (React Three Fiber)
│   │   ├── quiz/                # Mapa de progressão ninja
│   │   ├── circuitos/           # Mini-game de portas lógicas
│   │   ├── perfil/              # Conta, preferências, conquistas e histórico
│   │   ├── sections/            # Seções do guia "Desmonte e Aprenda"
│   │   └── ui/                  # Modal, avisos, confirmação, contador…
│   ├── lib/
│   │   ├── konoha/              # Catálogo de peças, PCs prontos, compatibilidade, desempenho, quiz
│   │   ├── server/              # Banco (Prisma), criptografia, sessão e variáveis de ambiente
│   │   └── rotas.ts             # Navegação por # entre as telas
│   ├── prisma/                  # Schema e migrations do PostgreSQL
│   ├── public/                  # Fotos das peças e da equipe, mini-game Hardware Quest
│   └── tests/                   # Testes de ponta a ponta (Playwright)
├── grupo-1-desenvolvimento/     # Documentação do Grupo 1 (Desenvolvimento)
├── grupo-2-roteiro/             # Requisitos, regras de negócio, roteiro e cenários de teste (Grupo 2)
├── Imagens pecas/               # Fotos originais das peças, por categoria
├── *.md / *.pdf                 # Documentação, propostas e relatórios (ver abaixo)
└── index.html, src/, public/    # Estrutura inicial do planejamento (vazia, não usada pelo site)
```

> Para alterar preços ou especificações, edite `konohafinal/site/lib/konoha/pecas.ts`; totais, compatibilidade e PCs prontos se recalculam sozinhos.

---

## 📚 Documentação

| Documento | Conteúdo |
|---|---|
| [Documentação técnica](konohafinal/site/DOCUMENTACAO.md) ([PDF](DOCUMENTACAO_KONOHA_HARDWARE.pdf)) | Arquitetura, regras e decisões do projeto |
| [Relatório de desempenho e evolução](RELATORIO_DESEMPENHO_EVOLUCAO.md) ([PDF](RELATORIO_DESEMPENHO_EVOLUCAO_KONOHA.pdf)) | Histórico de evolução da plataforma |
| [Proposta temática Naruto Tech](PROPOSTA_TEMATICA_NARUTO_TECH.md) ([PDF](PROPOSTA_TEMATICA_NARUTO_TECH_KONOHA.pdf)) | Identidade visual e gamificação |
| [Propostas futuras](PROPOSTAS_FUTURAS.md) ([PDF](PROPOSTAS_FUTURAS_KONOHA_HARDWARE.pdf)) | Roadmap e próximas evoluções |
| [Apresentação Figma](APRESENTACAO_FIGMA.md) ([PDF](APRESENTACAO_FIGMA.pdf)) | Roteiro da apresentação |
| [Grupo 2 — Roteiro e requisitos](grupo-2-roteiro/README.md) | Requisitos, regras de negócio, perfis, cenários de teste |
| [Padrões de Git](PADROES_GIT.md) e [Guia Git/GitHub](GUIA_GIT_GITHUB.md) | Branches, commits e Pull Requests do projeto |

---

## 👥 Equipe

**Líder Geral:** Guilherme Zamberse

| Frente | Integrantes |
|---|---|
| **Desenvolvimento** | Leonardo Fioramonte de Oliveira (líder), Breno Martinho Denis, Eduardo Francisco Bernardes da Silva, Giovane Betez Romo, Edwin Bono Sanches, Gabriel Rocha Martins |
| **Documentação e Roteiro** | Nathan Crivelaro Prestes (líder), Mateus Carneiro Nunes, Matheus Henrique da Gama Pereira, Pedro dos Reis Escudeiro, Pedro Lucas Possidonio dos Santos, Renan Jose Pineli Nogueira, Lucas Katsushi Nyoha, Marcos Tomazela Junior, Marcos Vinicius Nascimento |
| **GitHub e Versionamento** | Vinícius Athayde Silva (líder), Vinícius Henrique Simões Esteves, Victoria Arine Esposito Lourencini |

---

## ⚠️ Limitações conhecidas

- Os preços são de referência, cadastrados à mão; o FPS é uma estimativa.
- A cena 3D exige WebGL; sem ele, ou com "reduzir movimento" ativo, aparece uma ilustração 2D.
- O login e o envio por Gmail dependem das credenciais do Google Cloud e de um banco PostgreSQL configurados por quem publica o site.

---

## ⚖️ Licença

Este projeto está sob a licença **MIT**. Consulte o arquivo [LICENSE](LICENSE) para mais detalhes.
