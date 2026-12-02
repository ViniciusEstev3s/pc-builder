'use client';

import {
  EVOLUCOES_FUTURAS,
  FRENTES_ORGANIZACAO,
  INTEGRANTES_PROJETO,
  LIDER_GERAL_PROJETO,
  METRICAS_PROJETO,
  MODULOS_IMPLEMENTADOS,
  STACK_TECNOLOGICA,
  type FrenteProjetoInfo,
  type IntegranteEquipe,
} from '@/lib/konoha/sobreProjeto';
import { irPara } from '@/lib/rotas';

function CardIntegrante({ integrante }: { integrante: IntegranteEquipe }) {
  return (
    <li className="cartao group flex flex-col justify-between overflow-hidden p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-[rgba(17,17,17,0.35)] hover:shadow-md">
      <div>
        {/* Espaço reservado para fotografia + identificação */}
        <div className="flex items-start gap-3.5">
          {integrante.foto ? (
            <img
              src={integrante.foto}
              alt={`Fotografia de ${integrante.nome}`}
              loading="lazy"
              className="h-16 w-16 shrink-0 rounded-2xl border border-[var(--line)] object-cover object-top shadow-sm transition-transform duration-200 group-hover:scale-[1.03]"
            />
          ) : (
            <div
              className="relative grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-2xl border border-dashed border-[rgba(17,17,17,0.26)] bg-[var(--ink)] text-[var(--fg)] transition-transform duration-200 group-hover:scale-[1.03]"
              aria-label={`Espaço reservado para fotografia de ${integrante.nome}`}
            >
              <span className="display text-[1.05rem] font-extrabold tracking-tight">
                {integrante.iniciais}
              </span>
              <span className="mono absolute inset-x-0 bottom-0 bg-[rgba(17,17,17,0.06)] py-0.5 text-center text-[0.52rem] font-bold uppercase tracking-wider text-[var(--muted)]">
                Foto
              </span>
            </div>
          )}

          <div className="min-w-0 flex-1">
            {integrante.lider && (
              <span className="mono mb-1 inline-flex items-center rounded-full border border-[rgba(255,106,19,0.4)] bg-[rgba(255,106,19,0.1)] px-2 py-0.5 text-[0.64rem] font-bold uppercase tracking-wider text-[var(--lilac)]">
                Líder da equipe
              </span>
            )}
            <h4 className="text-[0.98rem] font-extrabold leading-snug text-[var(--fg)]">
              {integrante.nome}
            </h4>
            <p className="mt-0.5 text-[0.8rem] font-semibold text-[var(--lilac)]">{integrante.cargo}</p>
          </div>
        </div>

        {/* Contribuição breve */}
        <p className="mt-3.5 text-[0.84rem] leading-relaxed text-[var(--fg2)]">{integrante.descricao}</p>

        {/* Responsabilidades documentadas */}
        {integrante.responsabilidades.length > 0 && (
          <ul className="lista-pontos mt-3 space-y-1 text-[0.78rem] leading-snug text-[var(--fg2)]">
            {integrante.responsabilidades.map((resp) => (
              <li key={resp}>{resp}</li>
            ))}
          </ul>
        )}
      </div>

      <div className="mt-4 flex items-center justify-between gap-2 border-t border-[var(--line)] pt-2.5 text-[0.72rem] text-[var(--muted)]">
        <span className="mono font-semibold">{integrante.frenteRotulo}</span>
        {integrante.complemento ? (
          <span className="truncate font-medium text-[var(--fg2)]">{integrante.complemento}</span>
        ) : integrante.foto ? (
          <span className="mono text-[0.68rem] text-[var(--fg2)]">UniLins</span>
        ) : (
          <span>Espaço para foto</span>
        )}
      </div>
    </li>
  );
}

function SecaoEquipe({
  frente,
  integrantes,
  tituloGrande,
}: {
  frente: FrenteProjetoInfo;
  integrantes: readonly IntegranteEquipe[];
  tituloGrande: string;
}) {
  return (
    <section aria-labelledby={`titulo-equipe-${frente.id}`} className="space-y-5">
      {/* Cabeçalho destacado da Equipe */}
      <div className="rounded-[22px] border border-[var(--line)] bg-[var(--ink)] p-5 sm:p-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
          <div className="max-w-[76ch]">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="grid h-9 w-9 place-items-center rounded-xl border border-[rgba(255,106,19,0.35)] bg-[rgba(255,106,19,0.12)] text-[1.1rem]"
                aria-hidden
              >
                {frente.icone}
              </span>
              <span className="eyebrow">{frente.subtitulo}</span>
              <span className="mono rounded-full border border-[var(--line)] bg-white px-2.5 py-0.5 text-[0.68rem] font-bold text-[var(--muted)]">
                {integrantes.length} {integrantes.length === 1 ? 'integrante' : 'integrantes'}
              </span>
            </div>

            <h3
              id={`titulo-equipe-${frente.id}`}
              className="display mt-2.5 text-[clamp(1.45rem,3vw,2rem)] font-extrabold tracking-tight text-[var(--fg)]"
            >
              {tituloGrande}
            </h3>

            <p className="mt-2 text-[0.9rem] leading-relaxed text-[var(--fg2)]">{frente.descricao}</p>
          </div>

          {frente.linkExterno && (
            <a
              href={frente.linkExterno.url}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-escuro btn-pequeno shrink-0 self-start"
            >
              <span>{frente.linkExterno.rotulo}</span>
              <span aria-hidden>↗</span>
            </a>
          )}
        </div>

        {/* Pontos-chave / documentos reais da frente */}
        <div className="mt-4 flex flex-wrap gap-2 border-t border-[var(--line)] pt-4">
          {frente.pontos.map((ponto) => (
            <span
              key={ponto}
              className="rounded-lg border border-[var(--line)] bg-white px-2.5 py-1 text-[0.76rem] font-medium text-[var(--fg2)]"
            >
              • {ponto}
            </span>
          ))}
        </div>
      </div>

      {/* Cards individuais de todos os integrantes lado a lado com o mesmo padrão */}
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {integrantes.map((integrante) => (
          <CardIntegrante key={integrante.id} integrante={integrante} />
        ))}
      </ul>
    </section>
  );
}

export default function Equipe() {
  const frenteDesenvolvimento = FRENTES_ORGANIZACAO.find((f) => f.id === 'desenvolvimento')!;
  const frenteDocumentacao = FRENTES_ORGANIZACAO.find((f) => f.id === 'documentacao')!;
  const frenteGithub = FRENTES_ORGANIZACAO.find((f) => f.id === 'github')!;

  const equipeDesenvolvimento = INTEGRANTES_PROJETO.filter((m) => m.frente === 'desenvolvimento');
  const equipeDocumentacao = INTEGRANTES_PROJETO.filter((m) => m.frente === 'documentacao');
  const equipeGithub = INTEGRANTES_PROJETO.filter((m) => m.frente === 'github');

  return (
    <div className="gutter tela">
      <div className="mx-auto max-w-[1180px] space-y-16">
        {/* ================================================================ */}
        {/* A) SOBRE O HARDWARE QUEST                                        */}
        {/* ================================================================ */}
        <section aria-labelledby="titulo-sobre-projeto">
          <div className="relative overflow-hidden rounded-[24px] border-[1.5px] border-[#111] bg-white p-6 shadow-[6px_6px_0_var(--violet)] sm:p-9">
            <div className="bg-pcb pointer-events-none absolute inset-0 opacity-45" aria-hidden />
            <div className="relative">
              <div className="flex flex-wrap items-center gap-2">
                <a
                  href="https://unilins.edu.br/graduacao/engenharia-de-software/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="eyebrow inline-flex items-center gap-1 underline-offset-4 hover:underline"
                  title="Acessar a página oficial do curso de Engenharia de Software na UniLins"
                >
                  <span>Projeto Acadêmico · Estudante de Engenharia de Software na UniLins</span>
                  <span aria-hidden>↗</span>
                </a>
                <span className="mono rounded-full border border-[rgba(255,106,19,0.4)] bg-[rgba(255,106,19,0.1)] px-2.5 py-0.5 text-[0.68rem] font-bold uppercase tracking-wider text-[var(--lilac)]">
                  Vila da Folha · Hardware Quest
                </span>
              </div>

              <h1 id="titulo-sobre-projeto" className="titulo-tela mt-3">
                <span className="text-gradient">Hardware Quest</span> - Simulador Interativo
              </h1>

              {/* Descrição à esquerda + Card destacado "Sobre a UniLins" à direita */}
              <div className="mt-4 grid items-center gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(280px,0.85fr)]">
                <p className="text-[1rem] leading-relaxed text-[var(--fg2)] sm:text-[1.05rem]">
                  O <strong>Hardware Quest - Simulador Interativo (Konoha Hardware)</strong> é uma plataforma web
                  educacional de montagem de computadores desenvolvida por{' '}
                  <a
                    href="https://unilins.edu.br/graduacao/engenharia-de-software/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-bold text-[var(--lilac)] underline decoration-[rgba(177,58,10,0.45)] underline-offset-4 transition-colors hover:text-[#ff6a13] hover:decoration-[#ff6a13]"
                  >
                    Estudantes de Engenharia de Software da UniLins ↗
                  </a>
                  . Ele unifica o estudo visual de <strong>Arquitetura da Computação</strong> com uma ferramenta prática
                  que orienta a escolha de peças reais e valida automaticamente a compatibilidade do conjunto.
                </p>

                <a
                  href="https://unilins.edu.br/historia/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group flex flex-col justify-between rounded-2xl border-[1.5px] border-[rgba(17,17,17,0.18)] bg-[var(--ink)]/95 p-4 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-[#ff6a13] hover:bg-white hover:shadow-[4px_4px_0_var(--violet)] sm:p-5"
                  title="Conhecer a história e informações institucionais da UniLins"
                >
                  <div className="flex items-center justify-between gap-3">
                    <img
                      src="/img/logo-unilins.svg"
                      alt="Logo da UniLins"
                      className="h-8 w-auto object-contain sm:h-9"
                    />
                    <span className="mono inline-flex items-center gap-1 rounded-lg border border-[rgba(255,106,19,0.45)] bg-[rgba(255,106,19,0.12)] px-2.5 py-1 text-[0.68rem] font-bold uppercase tracking-wider text-[var(--lilac)] transition-colors group-hover:bg-[#ff6a13] group-hover:text-white">
                      <span>Sobre a UniLins</span>
                      <span aria-hidden>↗</span>
                    </span>
                  </div>
                  <p className="mt-3 text-[0.82rem] leading-relaxed text-[var(--fg2)]">
                    <strong>Centro Universitário de Lins</strong> — instituição mantida pela FPTE com tradição em
                    engenharia, tecnologia e formação de profissionais de inovação.
                  </p>
                </a>
              </div>

              {/* Métricas reais da plataforma */}
              <dl className="mt-7 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {METRICAS_PROJETO.map((item) => (
                  <div
                    key={item.rotulo}
                    className="rounded-2xl border border-[var(--line)] bg-[var(--ink)]/90 px-4 py-3.5"
                  >
                    <dt className="mono text-[0.7rem] font-bold uppercase tracking-wider text-[var(--muted)]">
                      {item.rotulo}
                    </dt>
                    <dd className="display tnum mt-1 text-[1.7rem] font-extrabold text-[var(--fg)]">
                      {item.valor}
                    </dd>
                    <p className="mt-0.5 text-[0.78rem] text-[var(--fg2)]">{item.detalhe}</p>
                  </div>
                ))}
              </dl>
            </div>
          </div>

          {/* Proposta, Problema Resolvido e Gamificação */}
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            <article className="cartao p-6">
              <span className="mono text-[0.7rem] font-bold uppercase tracking-widest text-[var(--lilac)]">
                01 · Problema &amp; Necessidade
              </span>
              <h2 className="mt-1.5 text-[1.08rem] font-extrabold text-[var(--fg)]">
                Montar um PC sem errar na compatibilidade
              </h2>
              <p className="mt-2 text-[0.88rem] leading-relaxed text-[var(--fg2)]">
                Quem está começando no universo de hardware costuma enfrentar dúvidas sobre soquetes de CPU, gerações
                de memória DDR4 e DDR5, potência real da fonte e espaço físico no gabinete. O Hardware Quest traduz
                essas regras técnicas em feedback imediato e transparente.
              </p>
            </article>

            <article className="cartao p-6">
              <span className="mono text-[0.7rem] font-bold uppercase tracking-widest text-[var(--lilac)]">
                02 · Objetivos Educacionais
              </span>
              <h2 className="mt-1.5 text-[1.08rem] font-extrabold text-[var(--fg)]">
                Da teoria de Von Neumann à prática real
              </h2>
              <p className="mt-2 text-[0.88rem] leading-relaxed text-[var(--fg2)]">
                Projetado especialmente para estudantes e jovens de 15 a 24 anos, o sistema aproxima conceitos
                fundamentais de Arquitetura de Computadores — processador, ULA, cache, registradores, barramentos e
                DMA — de componentes reais do mercado.
              </p>
            </article>

            <article className="cartao p-6">
              <span className="mono text-[0.7rem] font-bold uppercase tracking-widest text-[var(--lilac)]">
                03 · Interatividade &amp; Gamificação
              </span>
              <h2 className="mt-1.5 text-[1.08rem] font-extrabold text-[var(--fg)]">
                Aprender explorando, jogando e evoluindo
              </h2>
              <p className="mt-2 text-[0.88rem] leading-relaxed text-[var(--fg2)]">
                A temática inspirada em Naruto atua de forma madura e funcional: o usuário progride por patentes
                shinobi, acumula XP no Quiz de 12 fases, manipula peças na bancada 3D e pratica nos mini-games
                interativos, tornando o aprendizado ativo e memorável.
              </p>
            </article>
          </div>

          {/* Principais Funcionalidades Implementadas */}
          <div className="mt-10">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <span className="eyebrow">Recursos disponíveis hoje na plataforma</span>
                <h2 className="mt-1 text-[1.35rem] font-extrabold tracking-tight text-[var(--fg)]">
                  Principais Módulos e Funcionalidades
                </h2>
              </div>
              <span className="mono rounded-full border border-emerald-300 bg-emerald-50 px-3 py-1 text-[0.72rem] font-bold text-emerald-800">
                ✓ Módulos implementados e ativos
              </span>
            </div>

            <div className="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {MODULOS_IMPLEMENTADOS.map((mod) => (
                <article
                  key={mod.id}
                  className="cartao flex flex-col justify-between p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-[rgba(17,17,17,0.3)]"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="grid h-10 w-10 place-items-center rounded-xl border border-[rgba(255,106,19,0.35)] bg-[rgba(255,106,19,0.1)] text-[1.2rem]"
                        aria-hidden
                      >
                        {mod.icone}
                      </span>
                      <span className="mono rounded-full bg-[var(--ink)] px-2.5 py-0.5 text-[0.68rem] font-bold text-[var(--muted)]">
                        {mod.etiqueta}
                      </span>
                    </div>

                    <h3 className="mt-3 text-[1.04rem] font-extrabold text-[var(--fg)]">{mod.titulo}</h3>
                    <p className="mt-1.5 text-[0.86rem] leading-relaxed text-[var(--fg2)]">{mod.descricao}</p>

                    <ul className="lista-pontos mt-3 space-y-1 text-[0.8rem] text-[var(--fg2)]">
                      {mod.destaques.map((d) => (
                        <li key={d}>{d}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="mt-4 border-t border-[var(--line)] pt-3">
                    <button
                      type="button"
                      onClick={() => irPara(mod.destinoHash)}
                      className="link-texto inline-flex items-center gap-1 text-[0.84rem]"
                    >
                      <span>{mod.rotuloAcao}</span>
                      <span aria-hidden>→</span>
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </div>

          {/* Stack Tecnológica + Evoluções Futuras */}
          <div className="mt-6 grid gap-4 lg:grid-cols-12">
            <div className="rounded-[22px] border border-[var(--line)] bg-[var(--ink)] p-6 lg:col-span-7">
              <span className="eyebrow">Engenharia &amp; Tecnologias</span>
              <h3 className="mt-1 text-[1.1rem] font-extrabold text-[var(--fg)]">Stack Tecnológica Utilizada</h3>
              <p className="mt-1.5 text-[0.86rem] leading-relaxed text-[var(--fg2)]">
                Construído como aplicação SPA estática em Next.js com tipagem estrita, renderização 3D em WebGL e
                ambiente containerizado em Docker com suporte a Python para execução local.
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                {STACK_TECNOLOGICA.map((tech) => (
                  <span
                    key={tech}
                    className="rounded-xl border border-[var(--line)] bg-white px-3 py-1.5 text-[0.8rem] font-semibold text-[var(--fg)]"
                  >
                    {tech}
                  </span>
                ))}
              </div>
            </div>

            <div className="rounded-[22px] border border-dashed border-[rgba(17,17,17,0.22)] bg-white p-6 lg:col-span-5">
              <div className="flex items-center justify-between gap-2">
                <span className="eyebrow">Roadmap Documentado (v2.0)</span>
                <span className="mono rounded-full bg-[var(--ink)] px-2.5 py-0.5 text-[0.68rem] font-bold text-[var(--muted)]">
                  Em planejamento
                </span>
              </div>
              <h3 className="mt-1 text-[1.1rem] font-extrabold text-[var(--fg)]">Evoluções Futuras Previstas</h3>
              <ul className="mt-3 space-y-2.5 text-[0.83rem] text-[var(--fg2)]">
                {EVOLUCOES_FUTURAS.map((item) => (
                  <li key={item.titulo} className="rounded-xl bg-[var(--ink)]/70 p-3">
                    <strong className="block text-[var(--fg)]">{item.titulo}</strong>
                    <span className="mt-0.5 block leading-snug">{item.descricao}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* ================================================================ */}
        {/* B) LIDERANÇA GERAL DO PROJETO (ÚNICO CARD INDIVIDUAL EM DESTAQUE)*/}
        {/* ================================================================ */}
        <section aria-labelledby="titulo-lideranca-geral">
          <div className="text-center">
            <span className="eyebrow">Coordenação Geral · Hardware Quest</span>
            <h2 id="titulo-lideranca-geral" className="titulo-tela mt-1 text-[clamp(1.45rem,3vw,2.1rem)]">
              Liderança Geral do Projeto
            </h2>
          </div>

          <article className="cartao relative mx-auto mt-6 max-w-[780px] overflow-hidden border-[1.5px] border-[#111] bg-white p-6 shadow-[6px_6px_0_var(--violet)] sm:p-8">
            <div
              className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-[#ff6a13] via-[#ff8c3a] to-[#111]"
              aria-hidden
            />

            <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-start">
              {/* Espaço reservado para foto do Líder Geral */}
              <div className="relative shrink-0">
                {LIDER_GERAL_PROJETO.foto ? (
                  <img
                    src={LIDER_GERAL_PROJETO.foto}
                    alt={`Fotografia de ${LIDER_GERAL_PROJETO.nome}`}
                    className="h-28 w-28 rounded-3xl border-2 border-[#111] object-cover shadow-sm"
                  />
                ) : (
                  <div
                    className="relative grid h-28 w-28 place-items-center overflow-hidden rounded-3xl border-2 border-[#111] bg-gradient-to-br from-[#fff3eb] via-[#ffe2cc] to-[#ffd2b3] text-[#111] shadow-sm"
                    aria-label={`Espaço reservado para fotografia de ${LIDER_GERAL_PROJETO.nome}`}
                  >
                    <span className="display text-[1.9rem] font-extrabold tracking-tight">
                      {LIDER_GERAL_PROJETO.iniciais}
                    </span>
                    <span className="mono absolute inset-x-0 bottom-0 bg-[rgba(17,17,17,0.08)] py-1 text-center text-[0.58rem] font-bold uppercase tracking-wider text-[var(--fg2)]">
                      Foto oficial
                    </span>
                  </div>
                )}
                <span
                  className="absolute -right-2 -top-2 grid h-8 w-8 place-items-center rounded-full border-[1.5px] border-[#111] bg-[var(--violet)] text-[0.9rem] shadow-xs"
                  title="Líder Geral do Projeto"
                  aria-hidden
                >
                  🔥
                </span>
              </div>

              <div className="min-w-0 flex-1 text-center sm:text-left">
                <span className="mono inline-flex items-center rounded-full border border-[#111] bg-[var(--violet)] px-3 py-0.5 text-[0.68rem] font-extrabold uppercase tracking-wider text-[#111]">
                  {LIDER_GERAL_PROJETO.cargo}
                </span>
                <h3 className="display mt-2 text-[1.35rem] font-extrabold text-[var(--fg)] sm:text-[1.55rem]">
                  {LIDER_GERAL_PROJETO.nome}
                </h3>
                <p className="mt-2.5 text-[0.92rem] leading-relaxed text-[var(--fg2)]">
                  {LIDER_GERAL_PROJETO.descricao}
                </p>

                <ul className="lista-pontos mt-4 space-y-1.5 text-left text-[0.84rem] text-[var(--fg2)]">
                  {LIDER_GERAL_PROJETO.responsabilidades.map((resp) => (
                    <li key={resp}>{resp}</li>
                  ))}
                </ul>
              </div>
            </div>
          </article>
        </section>

        {/* ================================================================ */}
        {/* C) EQUIPES DO PROJETO (3 SEÇÕES INDEPENDENTES)                   */}
        {/* ================================================================ */}
        <div className="space-y-14">
          <div className="border-t border-[var(--line)] pt-10">
            <span className="eyebrow">Equipes &amp; Frentes de Atuação · {INTEGRANTES_PROJETO.length} Integrantes</span>
            <h2 className="titulo-tela mt-1 text-[clamp(1.45rem,3vw,2.1rem)]">Equipes do Projeto</h2>
            <p className="subtitulo-tela">
              O trabalho do Hardware Quest é conduzido por três equipes complementares — Desenvolvimento, Documentação
              e GitHub — cada uma com sua liderança técnica e todos os integrantes reconhecidos lado a lado.
            </p>
          </div>

          {/* 1. DESENVOLVIMENTO */}
          <SecaoEquipe
            frente={frenteDesenvolvimento}
            integrantes={equipeDesenvolvimento}
            tituloGrande="Desenvolvimento"
          />

          {/* 2. DOCUMENTAÇÃO */}
          <SecaoEquipe
            frente={frenteDocumentacao}
            integrantes={equipeDocumentacao}
            tituloGrande="Documentação"
          />

          {/* 3. GITHUB */}
          <SecaoEquipe
            frente={frenteGithub}
            integrantes={equipeGithub}
            tituloGrande="GitHub"
          />
        </div>
      </div>
    </div>
  );
}
