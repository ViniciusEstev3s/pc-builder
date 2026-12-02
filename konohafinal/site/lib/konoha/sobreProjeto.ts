/**
 * Dados estruturados da aba "Sobre o Projeto" — Hardware Quest / Konoha Hardware.
 *
 * Todas as informações abaixo foram extraídas diretamente da documentação oficial do repositório:
 * - DOCUMENTACAO.md
 * - RELATORIO_DESEMPENHO_EVOLUCAO.md
 * - PROPOSTA_TEMATICA_NARUTO_TECH.md
 * - PROPOSTAS_FUTURAS.md
 * - PADROES_GIT.md e GUIA_GIT_GITHUB.md
 * - grupo-1-desenvolvimento/README.md
 * - grupo-2-roteiro/README.md
 *
 * Para adicionar a fotografia de um integrante no futuro:
 * 1. Salve a imagem em `public/img/equipe/<id>.webp` (ou .jpg/.png).
 * 2. Preencha o campo `foto` do integrante abaixo (ex.: `'img/equipe/leonardo.webp'`).
 */

export type FrenteOrganizacao = 'desenvolvimento' | 'documentacao' | 'github';

export interface IntegranteEquipe {
  id: string;
  nome: string;
  iniciais: string;
  cargo: string;
  frente: FrenteOrganizacao;
  frenteRotulo: string;
  lider?: boolean;
  /** Caminho relativo em public/ (ex.: 'img/equipe/leonardo.webp'). Deixe indefinido para usar o espaço reservado. */
  foto?: string;
  /** Posição opcional de enquadramento CSS (object-position), ex.: '50% 45%'. */
  fotoPosicao?: string;
  descricao: string;
  responsabilidades: string[];
  /** Campos opcionais preparados para informações complementares futuras. */
  complemento?: string;
}

export interface ModuloFuncionalidade {
  id: string;
  titulo: string;
  etiqueta: string;
  icone: string;
  destinoHash: string;
  rotuloAcao: string;
  descricao: string;
  destaques: string[];
}

export interface FrenteProjetoInfo {
  id: FrenteOrganizacao;
  titulo: string;
  subtitulo: string;
  icone: string;
  liderNome: string;
  liderCargo: string;
  descricao: string;
  pontos: string[];
  itensExtrasTitulo: string;
  itensExtras: string[];
  linkExterno?: {
    rotulo: string;
    url: string;
  };
}

export interface LiderGeralInfo {
  id: string;
  nome: string;
  iniciais: string;
  cargo: string;
  /** Caminho relativo em public/ (ex.: 'img/equipe/guilherme.webp'). Deixe indefinido para usar o espaço reservado. */
  foto?: string;
  descricao: string;
  responsabilidades: string[];
  complemento?: string;
}

export const LIDER_GERAL_PROJETO: LiderGeralInfo = {
  id: 'guilherme-zamberse',
  nome: 'Guilherme Zamberse',
  iniciais: 'GZ',
  cargo: 'Líder Geral do Projeto',
  descricao:
    'Responsável pela coordenação geral do Hardware Quest, promovendo o alinhamento estratégico entre as frentes de Desenvolvimento, Documentação e GitHub e acompanhando a evolução integrada das entregas do projeto.',
  responsabilidades: [
    'Coordenação geral e visão estratégica da plataforma',
    'Integração e alinhamento entre Desenvolvimento, Documentação e GitHub',
    'Acompanhamento das metas, prazos e qualidade global das entregas',
  ],
};

export const REPOSITORIO_GITHUB_URL = 'https://github.com/ViniciusEstev3s/pc-builder';

export const METRICAS_PROJETO = [
  { valor: '191', rotulo: 'Peças reais cadastradas', detalhe: '8 categorias com especificações técnicas' },
  { valor: '174', rotulo: 'Fotos autênticas', detalhe: 'Correspondência visual 1:1 das peças' },
  { valor: '13', rotulo: 'PCs prontos', detalhe: '7 Gamer + 6 Trabalho por faixa de preço' },
  { valor: '12', rotulo: 'Fases no Quiz Ninja', detalhe: '660 questões no banco · 240 ativas' },
] as const;

export const MODULOS_IMPLEMENTADOS: readonly ModuloFuncionalidade[] = [
  {
    id: 'pc-gamer',
    titulo: 'PC Gamer',
    etiqueta: 'Desempenho & Jogos',
    icone: '🎮',
    destinoHash: 'gamer',
    rotuloAcao: 'Explorar PC Gamer',
    descricao:
      'Vitrine interativa com 7 configurações gamer ordenadas do menor ao maior preço, permitindo comparar perfis de 1080p a 4K e levar qualquer máquina para personalização.',
    destaques: [
      '7 configurações balanceadas por orçamento',
      'Estimativa de FPS em jogos populares (1080p e 1440p)',
      'Personalização direta no montador em 1 clique',
    ],
  },
  {
    id: 'pc-trabalho',
    titulo: 'PC Trabalho',
    etiqueta: 'Produtividade & Engenharia',
    icone: '💼',
    destinoHash: 'trabalho',
    rotuloAcao: 'Explorar PC Trabalho',
    descricao:
      '6 máquinas configuradas para estudos, escritório, desenvolvimento de software, AutoCAD, renderização 3D e estações profissionais, com transparência sobre limites de cada setup.',
    destaques: [
      '6 perfis: do Home Office econômico à Workstation 3D',
      'Foco em multitarefa, estabilidade e custo-benefício',
      'Comparativo "Pronto ou Montado?"',
    ],
  },
  {
    id: 'montador-compatibilidade',
    titulo: 'Monte seu PC & Compatibilidade',
    etiqueta: 'Simulador de 8 Etapas',
    icone: '🛠️',
    destinoHash: 'montar',
    rotuloAcao: 'Abrir Montador',
    descricao:
      'Montador guiado com 191 peças reais, cálculo de orçamento em tempo real, verificador avulso ("Conferir minhas peças") e validação automática de regras físicas e elétricas.',
    destaques: [
      'Validação de 6 soquetes (AM4, AM5, LGA 1200/1700/1851/2011-3)',
      'Suporte híbrido DDR4/DDR5, TDP térmico e folga da fonte',
      'Relatório final com divisão de custos e limitações',
    ],
  },
  {
    id: 'visualizador-3d',
    titulo: 'Visualização e Bancada 3D',
    etiqueta: 'Three.js · React Three Fiber',
    icone: '🧊',
    destinoHash: 'gamer',
    rotuloAcao: 'Ver Gabinete 3D',
    descricao:
      'Gabinete 3D interativo com bancada lateral de montagem ("arrastar e encaixar"), guias luminosas de slot, trava de câmera, validação de ordem física e personalização de iluminação.',
    destaques: [
      'Desmontagem para bancada e encaixe interativo em 3D',
      'Recusa imediata de peças incompatíveis com motivo técnico',
      'Anatomia 3D explodida sincronizada com a rolagem',
    ],
  },
  {
    id: 'central-aprendizado',
    titulo: 'Central de Aprendizado',
    etiqueta: 'Desmonte 3D · Quiz · Mini-game',
    icone: '📜',
    destinoHash: 'aprendizado',
    rotuloAcao: 'Acessar Aprendizado',
    descricao:
      'Ambiente educacional unificado que reúne o guia visual Desmonte e Aprenda, o Quiz Ninja de Arquitetura da Computação (12 fases) e o mini-game Hardware Quest: Operação Gabinete.',
    destaques: [
      'Desmonte e Aprenda: 12 peças, comparativos e fluxo de dados',
      'Quiz Ninja: 12 módulos no mapa com 20 questões ativas cada',
      'Mini-game Operação Gabinete 2D com 5 fases práticas',
    ],
  },
  {
    id: 'gamificacao',
    titulo: 'Gamificação & Progressão',
    etiqueta: 'XP · Patentes · Conta Google',
    icone: '🔥',
    destinoHash: 'quiz',
    rotuloAcao: 'Ver Mapa Ninja',
    descricao:
      'Sistema de progressão com pontos de experiência (XP), 8 patentes inspiradas no universo Naruto (de Estudante da Academia até Hokage), mapa interativo com Naruto animado e salvamento de progresso.',
    destaques: [
      'Progressão em 12 missões com desbloqueio gradual no mapa',
      'Efeitos sonoros dedicados e histórico de tentativas',
      'Sincronização de progresso via Login com Google (opcional)',
    ],
  },
];

export const EVOLUCOES_FUTURAS: readonly { titulo: string; descricao: string }[] = [
  {
    titulo: 'Perfil Dedicado (#perfil) e Garagem de Máquinas',
    descricao:
      'Área planejada no Roadmap v2.0 para salvar múltiplas montagens em nuvem, comparar orçamentos e reabrir projetos salvos.',
  },
  {
    titulo: 'Economia de K-Coins e Desbloqueáveis 3D',
    descricao:
      'Moeda virtual pedagógica prevista para desbloquear cabos sleeved, acabamentos de gabinete e efeitos visuais extras no 3D.',
  },
  {
    titulo: 'Envio da Montagem por E-mail (Gmail + PDF)',
    descricao:
      'Integração planejada para disparar o resumo técnico completo da configuração com anexo PDF e link direto para edição.',
  },
];

export const STACK_TECNOLOGICA: readonly string[] = [
  'Next.js 15 (App Router)',
  'React 19',
  'TypeScript 5.9',
  'Three.js & React Three Fiber',
  'Tailwind CSS 3.4',
  'Framer Motion & GSAP',
  'Playwright (Testes E2E)',
  'Google Identity Services (OAuth 2.0)',
  'Docker & Python',
  'Git & GitHub',
];

/**
 * Integrantes reais identificados na documentação oficial do projeto.
 * Os três líderes das frentes aparecem em destaque primeiro, seguidos por todos os demais integrantes.
 */
export const INTEGRANTES_PROJETO: readonly IntegranteEquipe[] = [
  // ── LIDERANÇAS DAS 3 FRENTES ──────────────────────────────────────────────
  {
    id: 'leonardo-fioramonte',
    nome: 'Leonardo Fioramonte de Oliveira',
    iniciais: 'LF',
    cargo: 'Líder de Desenvolvimento',
    frente: 'desenvolvimento',
    frenteRotulo: 'Time de Desenvolvimento',
    lider: true,
    descricao:
      'Liderança técnica e organização do desenvolvimento da plataforma, acompanhando a implementação das funcionalidades, a arquitetura Next.js/TypeScript e a evolução contínua do projeto.',
    responsabilidades: [
      'Liderança técnica e organização do desenvolvimento',
      'Arquitetura Next.js / TypeScript e pipeline de build',
      'Integração do catálogo com 191 peças reais',
    ],
  },
  {
    id: 'vinicius-athayde',
    nome: 'Vinícius Athayde Silva',
    iniciais: 'VA',
    cargo: 'Líder do GitHub',
    frente: 'github',
    frenteRotulo: 'GitHub & Versionamento',
    lider: true,
    foto: '/img/equipe/vinicius-athayde.jpg',
    descricao:
      'Organização e gerenciamento do repositório, acompanhamento do versionamento, definição das boas práticas de Git e suporte às atividades colaborativas no GitHub.',
    responsabilidades: [
      'Gerenciamento e organização do repositório GitHub',
      'Padronização de branches, commits e Pull Requests',
      'Acompanhamento do versionamento entre os grupos',
    ],
  },
  {
    id: 'nathan-crivelaro',
    nome: 'Nathan Crivelaro Prestes',
    iniciais: 'NC',
    cargo: 'Líder da Documentação',
    frente: 'documentacao',
    frenteRotulo: 'Documentação & Roteiro',
    lider: true,
    foto: '/img/equipe/nathan-crivelaro.jpg',
    descricao:
      'Organização, elaboração e acompanhamento da documentação técnica, definição dos cenários de uso, roteiro de apresentação e alinhamento dos requisitos com o time de desenvolvimento.',
    responsabilidades: [
      'Liderança da documentação e dos registros técnicos',
      'Coordenação do roteiro e das regras de negócio',
      'Alinhamento de requisitos entre os grupos',
    ],
  },

  // ── DEMAIS INTEGRANTES: TIME DE DESENVOLVIMENTO (GRUPO 1) ─────────────────
  {
    id: 'breno-martinho',
    nome: 'Breno Martinho Denis',
    iniciais: 'BM',
    cargo: 'Dev Front-End · Telas Iniciais & Identidade Visual',
    frente: 'desenvolvimento',
    frenteRotulo: 'Time de Desenvolvimento',
    descricao:
      'Construção do Design System em Tailwind CSS, tipografia Unbounded/Manrope, telas iniciais, navegação principal, vitrines de PCs Prontos e acessibilidade visual.',
    responsabilidades: [
      'Design System e identidade visual da interface',
      'Telas iniciais, navegação e vitrines de PCs Prontos',
      'Acessibilidade visual e organização do Grupo 1',
    ],
  },
  {
    id: 'eduardo-francisco',
    nome: 'Eduardo Francisco Bernardes da Silva',
    iniciais: 'EF',
    cargo: 'Dev Front-End · Catálogo de Componentes',
    frente: 'desenvolvimento',
    frenteRotulo: 'Time de Desenvolvimento',
    descricao:
      'Implementação da interface do Montador por etapas, cards de componentes, filtros inteligentes, badges de especificações técnicas e galeria de fotografias reais.',
    responsabilidades: [
      'Interface do Montador por etapas',
      'Cards de hardware, filtros e badges técnicos',
      'Integração da galeria de imagens reais das peças',
    ],
  },
  {
    id: 'giovane-betez',
    nome: 'Giovane Betez Romo',
    iniciais: 'GB',
    cargo: 'Dev Front-End · Resumo, Orçamento & Quiz',
    frente: 'desenvolvimento',
    frenteRotulo: 'Time de Desenvolvimento',
    foto: '/img/equipe/giovane-betez.jpg',
    descricao:
      'Desenvolvimento da tela de resultado, estimativa de consumo energético, distribuição gráfica de custos em tempo real e evolução interativa do Quiz Ninja.',
    responsabilidades: [
      'Tela de resultado e orçamento em tempo real',
      'Cálculo energético e distribuição gráfica de custos',
      'Mapa de progressão e experiência do Quiz Ninja',
    ],
  },
  {
    id: 'edwin-bono',
    nome: 'Edwin Bono Sanches',
    iniciais: 'EB',
    cargo: 'Dev de Lógica & Compatibilidade',
    frente: 'desenvolvimento',
    frenteRotulo: 'Time de Desenvolvimento',
    descricao:
      'Construção do motor de compatibilidade de hardware, validação física de soquetes, suporte híbrido DDR4/DDR5, verificação térmica (TDP) e calibração de desempenho/FPS.',
    responsabilidades: [
      'Motor de compatibilidade e regras técnicas',
      'Validação de soquetes, DDR4/DDR5 e TDP',
      'Calibração da estimativa de desempenho e FPS',
    ],
  },
  {
    id: 'gabriel-rocha',
    nome: 'Gabriel Rocha Martins',
    iniciais: 'GR',
    cargo: 'QA (Testes), Integração & 3D',
    frente: 'desenvolvimento',
    frenteRotulo: 'Time de Desenvolvimento',
    descricao:
      'Criação e manutenção da suíte de testes ponta a ponta com Playwright, integração das cenas 3D em Three.js e controle contínuo da qualidade da plataforma.',
    responsabilidades: [
      'Testes automatizados E2E com Playwright',
      'Integração das cenas 3D em Three.js',
      'Garantia de qualidade e validação contínua',
    ],
  },

  // ── DEMAIS INTEGRANTES: DOCUMENTAÇÃO & ROTEIRO (GRUPO 2) ──────────────────
  {
    id: 'mateus-carneiro',
    nome: 'Mateus Carneiro Nunes',
    iniciais: 'MC',
    cargo: 'Documentação & Roteiro',
    frente: 'documentacao',
    frenteRotulo: 'Documentação & Roteiro',
    foto: '/img/equipe/mateus-carneiro.jpg',
    descricao:
      'Atuação no Grupo 2 na definição de cenários do simulador, levantamento de requisitos, especificações técnicas, pesquisa de referências e preparação da documentação.',
    responsabilidades: [
      'Cenários de uso e roteiro de apresentação',
      'Levantamento de requisitos e regras de negócio',
    ],
  },
  {
    id: 'matheus-gama',
    nome: 'Matheus Henrique da Gama Pereira',
    iniciais: 'MG',
    cargo: 'Documentação & Roteiro',
    frente: 'documentacao',
    frenteRotulo: 'Documentação & Roteiro',
    foto: '/img/equipe/matheus-gama.jpg',
    descricao:
      'Atuação no Grupo 2 na estruturação de requisitos funcionais, pesquisa de componentes e organização dos registros documentais em alinhamento com o desenvolvimento.',
    responsabilidades: [
      'Organização de especificações técnicas e referências',
      'Apoio ao roteiro e documentação final',
    ],
  },
  {
    id: 'pedro-escudeiro',
    nome: 'Pedro dos Reis Escudeiro',
    iniciais: 'PE',
    cargo: 'Documentação & Roteiro',
    frente: 'documentacao',
    frenteRotulo: 'Documentação & Roteiro',
    foto: '/img/equipe/pedro-escudeiro.jpg',
    descricao:
      'Atuação no Grupo 2 na pesquisa de compatibilidade, preços de referência, estudo de simuladores semelhantes e elaboração da documentação do projeto.',
    responsabilidades: [
      'Pesquisa de referências técnicas e compatibilidade',
      'Documentação de requisitos e cenários',
    ],
  },
  {
    id: 'pedro-possidonio',
    nome: 'Pedro Lucas Possidonio dos Santos',
    iniciais: 'PP',
    cargo: 'Documentação & Roteiro',
    frente: 'documentacao',
    frenteRotulo: 'Documentação & Roteiro',
    foto: '/img/equipe/pedro-possidonio.jpg',
    descricao:
      'Atuação no Grupo 2 na definição das finalidades de uso, organização de especificações e imagens de referência, e construção do roteiro de apresentação.',
    responsabilidades: [
      'Definição de finalidades e critérios de seleção',
      'Organização de referências visuais e roteiro',
    ],
  },
  {
    id: 'renan-pineli',
    nome: 'Renan Jose Pineli Nogueira',
    iniciais: 'RP',
    cargo: 'Documentação & Roteiro',
    frente: 'documentacao',
    frenteRotulo: 'Documentação & Roteiro',
    foto: '/img/equipe/renan-pineli.jpg',
    descricao:
      'Atuação no Grupo 2 no levantamento de regras de negócio, documentação das etapas do simulador e alinhamento das entregas com a equipe de desenvolvimento.',
    responsabilidades: [
      'Documentação de regras de negócio e requisitos',
      'Alinhamento de entregas e relatórios do grupo',
    ],
  },
  {
    id: 'lucas-nyoha',
    nome: 'Lucas Katsushi Nyoha',
    iniciais: 'LN',
    cargo: 'Documentação & Roteiro',
    frente: 'documentacao',
    frenteRotulo: 'Documentação & Roteiro',
    foto: '/img/equipe/lucas-nyoha.jpg',
    descricao:
      'Atuação no Grupo 2 na catalogação de especificações técnicas, apoio à validação documental de compatibilidade e preparação dos materiais de apresentação.',
    responsabilidades: [
      'Catalogação de dados técnicos e fontes consultadas',
      'Preparação da documentação e apresentação',
    ],
  },
  {
    id: 'marcos-tomazela',
    nome: 'Marcos Tomazela Junior',
    iniciais: 'MT',
    cargo: 'Documentação & Roteiro',
    frente: 'documentacao',
    frenteRotulo: 'Documentação & Roteiro',
    descricao:
      'Atuação no Grupo 2 na análise de simuladores de referência, organização das regras funcionais e elaboração dos registros técnicos do projeto.',
    responsabilidades: [
      'Estudo comparativo de simuladores semelhantes',
      'Elaboração de registros e documentação do projeto',
    ],
  },
  {
    id: 'marcos-vinicius',
    nome: 'Marcos Vinicius Nascimento',
    iniciais: 'MV',
    cargo: 'Documentação & Roteiro',
    frente: 'documentacao',
    frenteRotulo: 'Documentação & Roteiro',
    foto: '/img/equipe/marcos-vinicius.jpg',
    descricao:
      'Atuação no Grupo 2 na revisão do roteiro, organização das especificações de hardware e consolidação dos documentos entregáveis da equipe.',
    responsabilidades: [
      'Revisão de roteiro e cenários de demonstração',
      'Consolidação dos entregáveis documentais',
    ],
  },

  // ── DEMAIS INTEGRANTES: GIT & GITHUB (PADROES_GIT.md) ─────────────────────
  {
    id: 'vinicius-esteves',
    nome: 'Vinícius Henrique Simões Esteves',
    iniciais: 'VE',
    cargo: 'Git, GitHub & Governança do Repositório',
    frente: 'github',
    frenteRotulo: 'GitHub & Versionamento',
    foto: '/img/equipe/vinicius-esteves.jpg',
    descricao:
      'Coautor do guia de versionamento e colaboração em Git e GitHub adotado pela equipe e mantenedor da hospedagem do repositório principal do projeto.',
    responsabilidades: [
      'Hospedagem e manutenção do repositório no GitHub',
      'Elaboração do guia de Git, branches e Pull Requests',
    ],
  },
  {
    id: 'victoria-lourencini',
    nome: 'Victoria Arine Esposito Lourencini',
    iniciais: 'VL',
    cargo: 'Git, GitHub & Padrões de Versionamento',
    frente: 'github',
    frenteRotulo: 'GitHub & Versionamento',
    foto: '/img/equipe/victoria-lourencini.jpg',
    descricao:
      'Coautora dos padrões de Git e GitHub utilizados pelos grupos para organizar branches, commits semânticos, revisões de código e integração segura à branch principal.',
    responsabilidades: [
      'Definição dos padrões de commits semânticos e PRs',
      'Apoio às boas práticas de colaboração no GitHub',
    ],
  },
];

export const FRENTES_ORGANIZACAO: readonly FrenteProjetoInfo[] = [
  {
    id: 'desenvolvimento',
    titulo: 'Time de Desenvolvimento',
    subtitulo: 'Construção da Plataforma & Engenharia',
    icone: '⚡',
    liderNome: 'Leonardo Fioramonte de Oliveira',
    liderCargo: 'Líder de Desenvolvimento',
    descricao:
      'Responsável por transformar os requisitos do projeto em uma aplicação web completa, unindo o montador de 191 peças reais, a validação automática de compatibilidade, a cena 3D interativa e a central gamificada de aprendizado.',
    pontos: [
      'Implementação modular em Next.js 15, React 19, TypeScript e Three.js',
      'Motor de compatibilidade física, elétrica e térmica em tempo real',
      'Experiências interativas: Bancada 3D, Quiz Ninja (12 fases) e Mini-game',
      'Qualidade assegurada por checagem estrita de tipos e testes E2E',
    ],
    itensExtrasTitulo: 'Integrantes da frente',
    itensExtras: [
      'Leonardo Fioramonte de Oliveira (Líder)',
      'Breno Martinho Denis',
      'Eduardo Francisco Bernardes da Silva',
      'Giovane Betez Romo',
      'Edwin Bono Sanches',
      'Gabriel Rocha Martins',
    ],
  },
  {
    id: 'documentacao',
    titulo: 'Documentação',
    subtitulo: 'Roteiro, Requisitos & Registros Técnicos',
    icone: '📜',
    liderNome: 'Nathan Crivelaro Prestes',
    liderCargo: 'Líder da Documentação',
    descricao:
      'Responsável por organizar o planejamento, os cenários de uso, os requisitos funcionais, as pesquisas de referência e os documentos técnicos que orientam a evolução e a apresentação do Hardware Quest.',
    pontos: [
      'Definição de cenários, finalidades de uso e roteiro de demonstração',
      'Registro de regras de negócio, compatibilidade e fontes consultadas',
      'Documentação da arquitetura, evolução técnica e direção criativa',
      'Alinhamento contínuo entre especificações e entregas do simulador',
    ],
    itensExtrasTitulo: 'Documentos oficiais no repositório',
    itensExtras: [
      'DOCUMENTACAO.md — Arquitetura e especificação técnica',
      'RELATORIO_DESEMPENHO_EVOLUCAO.md — Evolução e métricas',
      'PROPOSTA_TEMATICA_NARUTO_TECH.md — Identidade visual',
      'PROPOSTAS_FUTURAS.md — Roadmap v2.0 planejado',
      'grupo-1-desenvolvimento/ e grupo-2-roteiro/ — Escopo e roteiro',
    ],
  },
  {
    id: 'github',
    titulo: 'GitHub',
    subtitulo: 'Versionamento, Branches & Colaboração',
    icone: '🔀',
    liderNome: 'Vinícius Athayde Silva',
    liderCargo: 'Líder do GitHub',
    descricao:
      'Responsável pela governança do código-fonte, controle de versões e fluxo colaborativo no GitHub, permitindo que múltiplos integrantes evoluam o projeto em paralelo com histórico rastreável e seguro.',
    pontos: [
      'Fluxo estruturado: branch por tarefa → commit → push → Pull Request → revisão',
      'Padrão de branches (grupo-N/tarefa) e Conventional Commits (feat, fix, docs, chore)',
      'Proteção da branch main e prevenção de conflitos entre frentes',
      'Histórico auditável de toda a evolução técnica da plataforma',
    ],
    itensExtrasTitulo: 'Guias de governança no repositório',
    itensExtras: [
      'PADROES_GIT.md — Regras de branches, commits e PRs',
      'GUIA_GIT_GITHUB.md — Guia completo de versionamento da equipe',
      'Repositório ativo com integração contínua da equipe',
    ],
    linkExterno: {
      rotulo: 'Acessar repositório no GitHub',
      url: REPOSITORIO_GITHUB_URL,
    },
  },
];
