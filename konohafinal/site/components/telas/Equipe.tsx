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
    <li className="cartao group flex flex-col justify-between overflow-hidden border-[1.5px] border-[rgba(17,17,17,0.16)] bg-white p-0 transition-all duration-200 hover:-translate-y-1 hover:border-[#111] hover:shadow-[5px_5px_0_var(--violet)]">
      <div>
        {/* Topo do card com foto grande em cima + nome e cargo embaixo */}
        <div className="relative flex flex-col items-center border-b border-[var(--line)] bg-gradient-to-b from-[var(--ink)] via-[#faf7f4] to-white px-6 pb-5 pt-7 text-center">
          {integrante.foto ? (
            <img
              src={integrante.foto}
              alt={`Fotografia de ${integrante.nome}`}
              loading="lazy"
              style={integrante.fotoPosicao ? { objectPosition: integrante.fotoPosicao } : undefined}
              className={`h-44 w-44 shrink-0 rounded-[28px] bg-white object-cover object-center transition-transform duration-300 group-hover:scale-[1.03] sm:h-48 sm:w-48 ${
                integrante.lider
                  ? 'border-2 border-[#111] shadow-[4px_4px_0_var(--violet)]'
                  : 'border-[1.5px] border-[rgba(17,17,17,0.22)] shadow-md'
              }`}
            />
          ) : (
            <div
              className={`relative grid h-44 w-44 shrink-0 place-items-center overflow-hidden rounded-[28px] bg-gradient-to-br from-[#f6f4f1] via-[#ece8e3] to-[#fff3eb] text-[var(--fg)] transition-transform duration-300 group-hover:scale-[1.03] sm:h-48 sm:w-48 ${
                integrante.lider
                  ? 'border-2 border-[#111] shadow-[4px_4px_0_var(--violet)]'
                  : 'border border-dashed border-[rgba(17,17,17,0.28)] shadow-sm'
              }`}
              aria-label={`Espaço reservado para fotografia de ${integrante.nome}`}
            >
              <span className="display text-[2.2rem] font-extrabold tracking-tight text-[var(--fg)]">
                {integrante.iniciais}
              </span>
              <span className="mono absolute inset-x-0 bottom-0 bg-[rgba(17,17,17,0.07)] py-1.5 text-center text-[0.62rem] font-bold uppercase tracking-wider text-[var(--muted)]">
                Espaço p/ foto
              </span>
            </div>
          )}

          {integrante.lider && (
            <span className="mono mt-4 inline-flex items-center gap-1 rounded-full border border-[#111] bg-[var(--violet)] px-3 py-1 text-[0.68rem] font-extrabold uppercase tracking-wider text-[#111] shadow-xs">
              ★ Líder da equipe
            </span>
          )}

          <h4 className="display mt-3.5 text-[1.12rem] font-extrabold leading-snug text-[var(--fg)] sm:text-[1.2rem]">
            {integrante.nome}
          </h4>
          <p className="mt-1.5 text-[0.88rem] font-bold text-[var(--lilac)]">{integrante.cargo}</p>
        </div>

        {/* O que a pessoa fez (descrição + entregas) */}
        <div className="px-6 pt-5">
          <p className="text-[0.92rem] leading-relaxed text-[var(--fg2)]">{integrante.descricao}</p>

          {integrante.responsabilidades.length > 0 && (
            <div className="mt-4 rounded-2xl border border-[var(--line)] bg-[var(--ink)]/75 p-4">
              <span className="mono block text-[0.66rem] font-bold uppercase tracking-wider text-[var(--muted)]">
                O que realizou no projeto
              </span>
              <ul className="lista-pontos mt-2 space-y-1.5 text-[0.83rem] leading-snug text-[var(--fg2)]">
                {integrante.responsabilidades.map((resp) => (
                  <li key={resp}>{resp}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>

      <div className="mt-5 flex items-center justify-between gap-2 border-t border-[var(--line)] px-6 py-3.5 text-[0.75rem] text-[var(--muted)]">
        <span className="mono font-bold text-[var(--fg2)]">{integrante.frenteRotulo}</span>
        {integrante.complemento ? (
          <span className="truncate font-medium text-[var(--fg2)]">{integrante.complemento}</span>
        ) : (
          <span className="mono text-[0.7rem]">UniLins · Eng. Software</span>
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

      {/* Cards individuais amplos de todos os integrantes lado a lado */}
      <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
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
      <div className="mx-auto max-w-[1320px] space-y-20">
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

          <article className="cartao relative mx-auto mt-7 max-w-[880px] overflow-hidden border-2 border-[#111] bg-white p-7 shadow-[8px_8px_0_var(--violet)] sm:p-10">
            <div
              className="absolute inset-x-0 top-0 h-2 bg-gradient-to-r from-[#ff6a13] via-[#ff8c3a] to-[#111]"
              aria-hidden
            />

            <div className="flex flex-col items-center text-center">
              {/* Foto grande em cima do Líder Geral */}
              <div className="relative shrink-0">
                {LIDER_GERAL_PROJETO.foto ? (
                  <img
                    src={LIDER_GERAL_PROJETO.foto}
                    alt={`Fotografia de ${LIDER_GERAL_PROJETO.nome}`}
                    className="h-44 w-44 rounded-[30px] border-2 border-[#111] object-cover object-center shadow-[5px_5px_0_var(--violet)] sm:h-52 sm:w-52"
                  />
                ) : (
                  <div
                    className="relative grid h-44 w-44 place-items-center overflow-hidden rounded-[30px] border-2 border-[#111] bg-gradient-to-br from-[#fff3eb] via-[#ffe2cc] to-[#ffd2b3] text-[#111] shadow-[5px_5px_0_var(--violet)] sm:h-52 sm:w-52"
                    aria-label={`Espaço reservado para fotografia de ${LIDER_GERAL_PROJETO.nome}`}
                  >
                    <span className="display text-[2.6rem] font-extrabold tracking-tight">
                      {LIDER_GERAL_PROJETO.iniciais}
                    </span>
                    <span className="mono absolute inset-x-0 bottom-0 bg-[rgba(17,17,17,0.09)] py-1.5 text-center text-[0.64rem] font-bold uppercase tracking-wider text-[var(--fg2)]">
                      Foto oficial
                    </span>
                  </div>
                )}
                <span
                  className="absolute -right-2 -top-2 grid h-10 w-10 place-items-center rounded-full border-2 border-[#111] bg-[var(--violet)] text-[1.1rem] shadow-sm"
                  title="Líder Geral do Projeto"
                  aria-hidden
                >
                  🔥
                </span>
              </div>

              <span className="mono mt-5 inline-flex items-center rounded-full border border-[#111] bg-[var(--violet)] px-4 py-1 text-[0.74rem] font-extrabold uppercase tracking-wider text-[#111]">
                {LIDER_GERAL_PROJETO.cargo}
              </span>
              <h3 className="display mt-3 text-[1.55rem] font-extrabold text-[var(--fg)] sm:text-[1.9rem]">
                {LIDER_GERAL_PROJETO.nome}
              </h3>
              <p className="mt-3 max-w-[66ch] text-[0.98rem] leading-relaxed text-[var(--fg2)] sm:text-[1.04rem]">
                {LIDER_GERAL_PROJETO.descricao}
              </p>

              <div className="mt-6 w-full max-w-[680px] rounded-2xl border border-[var(--line)] bg-[var(--ink)]/85 p-5 text-left">
                <span className="mono block text-[0.68rem] font-bold uppercase tracking-wider text-[var(--muted)]">
                  Atribuições na liderança geral
                </span>
                <ul className="lista-pontos mt-2.5 space-y-2 text-[0.9rem] text-[var(--fg2)]">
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
