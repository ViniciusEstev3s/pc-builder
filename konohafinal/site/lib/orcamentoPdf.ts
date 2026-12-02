import { calcularConsumoSistema, validarMontagemCompleta } from './konoha/compatibilidade';
import { gerarRelatorioDesempenho } from './konoha/desempenho';
import { CATEGORIAS_MONTADOR } from './konoha/pecas';
import type { Finalidade, Selecao } from './konoha/tipos';
import { formatarMoeda, precoTotal } from './montagem';

/**
 * Converte caracteres UTF-8 comuns do português para códigos WinAnsi (Windows-1252 / Latin-1)
 * suportados nativamente pelas fontes padrão Helvetica / Helvetica-Bold do PDF 1.4.
 */
function paraWinAnsi(texto: string): string {
  const substituicoes: Record<string, string> = {
    '—': '-',
    '–': '-',
    '•': '-',
    '·': '-',
    '×': 'x',
    '“': '"',
    '”': '"',
    '‘': "'",
    '’': "'",
    '…': '...',
    '→': '->',
    '✓': 'OK',
  };
  let limpo = texto;
  for (const [de, para] of Object.entries(substituicoes)) {
    limpo = limpo.split(de).join(para);
  }
  let out = '';
  for (let i = 0; i < limpo.length; i++) {
    const code = limpo.charCodeAt(i);
    if (code >= 32 && code <= 255) {
      out += String.fromCharCode(code);
    } else if (code > 255) {
      out += '?';
    }
  }
  return out;
}

function escaparPdfTexto(texto: string): string {
  const ansi = paraWinAnsi(texto);
  let res = '';
  for (let i = 0; i < ansi.length; i++) {
    const ch = ansi[i];
    const code = ansi.charCodeAt(i);
    if (ch === '\\' || ch === '(' || ch === ')') {
      res += '\\' + ch;
    } else if (code >= 128) {
      res += '\\' + code.toString(8).padStart(3, '0');
    } else {
      res += ch;
    }
  }
  return res;
}

function truncar(texto: string, max: number): string {
  if (texto.length <= max) return texto;
  return texto.slice(0, max - 3).trimEnd() + '...';
}

function quebrarLinhas(texto: string, maxChars: number): string[] {
  const palavras = texto.trim().split(/\s+/);
  const linhas: string[] = [];
  let atual = '';
  for (const p of palavras) {
    if (!atual) {
      atual = p;
    } else if (atual.length + 1 + p.length <= maxChars) {
      atual += ' ' + p;
    } else {
      linhas.push(atual);
      atual = p;
    }
  }
  if (atual) linhas.push(atual);
  return linhas;
}

export function nomeArquivoPdfOrcamento(data = new Date()): string {
  const a = data.getFullYear();
  const m = String(data.getMonth() + 1).padStart(2, '0');
  const d = String(data.getDate()).padStart(2, '0');
  return `orcamento-konoha-hw-${a}-${m}-${d}.pdf`;
}

export function montarResumoTextoOrcamento(
  selecao: Selecao,
  finalidade: Finalidade = 'jogos',
  data = new Date(),
): string {
  const dataFmt = data.toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
  const horaFmt = data.toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
  });
  const total = precoTotal(selecao);
  const validacao = validarMontagemCompleta(selecao);
  const { consumoWatts, fonteMinimaRecomendada } = calcularConsumoSistema(selecao);

  const linhasPecas = CATEGORIAS_MONTADOR.map(({ id, tituloCurto }) => {
    const peca = selecao[id];
    const valor = peca ? (peca.preco ? formatarMoeda(peca.preco) : 'Incluso') : 'Não selecionado';
    return `${tituloCurto}: ${peca?.nome ?? '—'} · ${valor}`;
  });

  const linhasDesempenho: string[] = [];
  if (validacao.completa) {
    const rel = gerarRelatorioDesempenho(selecao, finalidade);
    linhasDesempenho.push(`Classificação de desempenho: Nível ${rel.classificacaoGeral}`);
    linhasDesempenho.push(`Resumo: ${rel.descricaoDesempenho}`);
    const jogosDisp = rel.estimativasFps.filter((j) => j.fps1080p.disponivel && j.fps1080p.media);
    if (jogosDisp.length > 0) {
      const resumoFps = jogosDisp
        .slice(0, 4)
        .map((j) => `${j.nome}: ~${j.fps1080p.media} FPS (1080p)`)
        .join(' | ');
      linhasDesempenho.push(`Estimativas 1080p: ${resumoFps}`);
    }
  } else {
    linhasDesempenho.push(
      `Desempenho: Montagem parcial (${8 - validacao.categoriasFaltantes.length}/8 peças escolhidas). Conclua as 8 etapas para o relatório completo de FPS.`,
    );
  }
  if (consumoWatts > 0) {
    linhasDesempenho.push(`Consumo energético estimado: ~${consumoWatts} W (fonte recomendada: ${fonteMinimaRecomendada} W)`);
  }

  return [
    'KONOHA.HW — ORÇAMENTO DE MONTAGEM DE PC',
    `Data da cotação: ${dataFmt} às ${horaFmt}`,
    '',
    'COMPONENTES SELECIONADOS:',
    ...linhasPecas,
    '',
    'DESEMPENHO E ENERGIA:',
    ...linhasDesempenho,
    '',
    `Total à vista: ${formatarMoeda(total)}`,
    '(Valores sujeitos a alteração conforme estoque e data da compra.)',
  ].join('\r\n');
}

/**
 * Gera um arquivo PDF 1.4 A4 válido (595 x 842 pt) com layout limpo da Konoha.hw:
 * - Logo KONOHA.HW no topo + Data/Hora do orçamento
 * - Tabela com as 8 peças (Processador, Placa-mãe, RAM, GPU, Armazenamento, Fonte, Gabinete, Cooler) + preços
 * - Bloco de Desempenho (classificação, descrição, FPS estimados e consumo)
 * - Caixa de Preço Total à vista no rodapé
 */
export function gerarPdfOrcamentoBytes(
  selecao: Selecao,
  finalidade: Finalidade = 'jogos',
  data = new Date(),
): Uint8Array {
  const cmds: string[] = [];
  const texto = (
    x: number,
    y: number,
    str: string,
    tamanho = 10,
    negrito = false,
    cor: [number, number, number] = [0.07, 0.07, 0.07],
  ) => {
    const fonte = negrito ? '/F2' : '/F1';
    cmds.push(
      `BT ${fonte} ${tamanho} Tf ${cor[0].toFixed(3)} ${cor[1].toFixed(3)} ${cor[2].toFixed(3)} rg 1 0 0 1 ${x.toFixed(1)} ${y.toFixed(1)} Tm (${escaparPdfTexto(str)}) Tj ET`,
    );
  };
  const retangulo = (x: number, y: number, w: number, h: number, cor: [number, number, number]) => {
    cmds.push(`${cor[0].toFixed(3)} ${cor[1].toFixed(3)} ${cor[2].toFixed(3)} rg ${x.toFixed(1)} ${y.toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)} re f`);
  };
  const linha = (x1: number, y1: number, x2: number, y2: number, esp = 0.6, cor: [number, number, number] = [0.86, 0.85, 0.83]) => {
    cmds.push(`${esp.toFixed(2)} w ${cor[0].toFixed(3)} ${cor[1].toFixed(3)} ${cor[2].toFixed(3)} RG ${x1.toFixed(1)} ${y1.toFixed(1)} m ${x2.toFixed(1)} ${y2.toFixed(1)} l S`);
  };

  const dataFmt = data.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
  const horaFmt = data.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  const total = precoTotal(selecao);
  const { consumoWatts, fonteMinimaRecomendada } = calcularConsumoSistema(selecao);
  const validacao = validarMontagemCompleta(selecao);

  // =========================================================
  // 1. CABEÇALHO COM LOGO KONOHA.HW + DATA
  // =========================================================
  retangulo(0, 762, 595, 80, [0.067, 0.067, 0.067]); // fundo escuro #111111
  retangulo(0, 758, 595, 4, [1.0, 0.416, 0.075]); // faixa laranja Konoha #FF6A13

  texto(42, 804, 'KONOHA', 22, true, [1, 1, 1]);
  texto(146, 804, '.HW', 22, true, [1.0, 0.416, 0.075]);
  texto(42, 783, 'Hardware Quest - Simulador e Orcamento de Montagem de PC', 9.5, false, [0.82, 0.84, 0.87]);

  texto(405, 807, `DATA: ${dataFmt} as ${horaFmt}`, 9, true, [1, 1, 1]);
  texto(405, 791, 'Cotacao salva para referencia', 8.5, false, [0.75, 0.77, 0.8]);

  // =========================================================
  // 2. TABELA DE COMPONENTES SELECIONADOS
  // =========================================================
  let y = 728;
  texto(42, y, '1. COMPONENTES DA MONTAGEM', 11, true, [0.69, 0.23, 0.04]);
  y -= 10;
  linha(42, y, 553, y, 1.0, [0.15, 0.15, 0.15]);
  y -= 18;

  // Cabeçalho das colunas
  retangulo(42, y - 5, 511, 19, [0.965, 0.957, 0.945]);
  texto(48, y, 'CATEGORIA', 8, true, [0.35, 0.33, 0.31]);
  texto(152, y, 'COMPONENTE E ESPECIFICACAO', 8, true, [0.35, 0.33, 0.31]);
  texto(478, y, 'PRECO A VISTA', 8, true, [0.35, 0.33, 0.31]);
  y -= 22;

  for (const cat of CATEGORIAS_MONTADOR) {
    const peca = selecao[cat.id];
    const nome = peca ? truncar(peca.nomeCurto || peca.nome, 46) : 'Nao selecionado';
    const specs = peca ? truncar(peca.resumoSpecs || '', 58) : 'Etapa pendente na montagem';
    const precoStr = peca ? (peca.preco ? formatarMoeda(peca.preco) : 'Incluso') : '-';

    texto(48, y + 4, cat.tituloCurto, 9.5, true, [0.08, 0.08, 0.08]);
    texto(152, y + 6, nome, 9.5, true, peca ? [0.08, 0.08, 0.08] : [0.55, 0.52, 0.49]);
    texto(152, y - 5, specs, 8, false, [0.42, 0.39, 0.36]);
    texto(482, y + 2, precoStr, 9.5, true, [0.08, 0.08, 0.08]);

    linha(42, y - 11, 553, y - 11, 0.5, [0.89, 0.88, 0.86]);
    y -= 32;
  }

  // =========================================================
  // 3. BLOCO DE DESEMPENHO E ESTIMATIVAS
  // =========================================================
  y -= 6;
  texto(42, y, '2. DESEMPENHO ESTIMADO E ENERGIA', 11, true, [0.69, 0.23, 0.04]);
  y -= 10;
  linha(42, y, 553, y, 1.0, [0.15, 0.15, 0.15]);
  y -= 20;

  if (validacao.completa) {
    const rel = gerarRelatorioDesempenho(selecao, finalidade);
    const rotuloFin = finalidade === 'trabalho' ? 'Trabalho e Produtividade' : finalidade === 'hibrido' ? 'Uso Hibrido (Jogos + Trabalho)' : 'Jogos (PC Gamer)';

    texto(48, y, `Classificacao Geral: Nivel ${rel.classificacaoGeral}  |  Perfil: ${rotuloFin}`, 9.8, true, [0.07, 0.07, 0.07]);
    y -= 15;

    const linhasDesc = quebrarLinhas(rel.descricaoDesempenho, 86).slice(0, 3);
    for (const ld of linhasDesc) {
      texto(48, y, ld, 8.8, false, [0.25, 0.23, 0.21]);
      y -= 12;
    }

    const jogosDisp = rel.estimativasFps.filter((j) => j.fps1080p.disponivel && j.fps1080p.media);
    if (jogosDisp.length > 0 && finalidade !== 'trabalho') {
      y -= 4;
      texto(48, y, 'Medias estimadas de FPS (1080p / 1440p):', 8.8, true, [0.15, 0.15, 0.15]);
      y -= 13;
      for (const j of jogosDisp.slice(0, 5)) {
        const f1080 = j.fps1080p.disponivel && j.fps1080p.media ? `${j.fps1080p.media} FPS` : 'N/D';
        const f1440 = j.fps1440p.disponivel && j.fps1440p.media ? `${j.fps1440p.media} FPS` : 'N/D';
        texto(56, y, `- ${truncar(j.nome, 34)}: ${f1080} em 1080p  |  ${f1440} em 1440p`, 8.4, false, [0.25, 0.23, 0.21]);
        y -= 11.5;
      }
    } else if (rel.avaliacaoAplicacoesTrabalho.length > 0) {
      y -= 4;
      for (const ap of rel.avaliacaoAplicacoesTrabalho.slice(0, 3)) {
        texto(56, y, `- ${ap.area}: ${ap.nivelAdequacao} (${truncar(ap.detalhe, 62)})`, 8.4, false, [0.25, 0.23, 0.21]);
        y -= 11.5;
      }
    }
  } else {
    const escolhidas = 8 - validacao.categoriasFaltantes.length;
    texto(48, y, `Montagem em andamento (${escolhidas}/8 pecas selecionadas).`, 9.5, true, [0.15, 0.15, 0.15]);
    y -= 14;
    if (validacao.categoriasFaltantes.length > 0) {
      texto(
        48,
        y,
        truncar(`Faltam selecionar: ${validacao.categoriasFaltantes.map((c) => c.tituloCurto).join(', ')}.`, 88),
        8.6,
        false,
        [0.35, 0.33, 0.31],
      );
      y -= 13;
    }
  }

  if (consumoWatts > 0) {
    y -= 3;
    texto(48, y, `Consumo energetico estimado: ~${consumoWatts} W (fonte recomendada: ${fonteMinimaRecomendada} W)`, 8.8, true, [0.2, 0.2, 0.2]);
  }

  // =========================================================
  // 4. CAIXA DE PREÇO TOTAL E RODAPÉ
  // =========================================================
  retangulo(42, 66, 511, 50, [0.067, 0.067, 0.067]);
  retangulo(42, 66, 6, 50, [1.0, 0.416, 0.075]);
  texto(58, 95, 'VALOR TOTAL ESTIMADO A VISTA', 9, true, [0.78, 0.8, 0.84]);
  texto(58, 78, 'Orcamento gerado na plataforma Konoha.hw (Hardware Quest)', 8, false, [0.6, 0.63, 0.67]);
  texto(385, 84, formatarMoeda(total), 18, true, [1.0, 0.416, 0.075]);

  texto(
    42,
    44,
    'Nota: Os precos sao referenciais na data de emissao deste PDF e podem variar conforme estoque e promocoes.',
    7.8,
    false,
    [0.45, 0.42, 0.4],
  );

  const streamConteudo = cmds.join('\n');

  // Montagem binária estrita do PDF 1.4 com tabela xref exata
  const objetos: string[] = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>\nendobj\n',
    '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>\nendobj\n',
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>\nendobj\n',
    `6 0 obj\n<< /Length ${streamConteudo.length} >>\nstream\n${streamConteudo}\nendstream\nendobj\n`,
  ];

  let pdfStr = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objetos) {
    offsets.push(pdfStr.length);
    pdfStr += obj;
  }

  const xrefPos = pdfStr.length;
  pdfStr += `xref\n0 ${objetos.length + 1}\n`;
  pdfStr += '0000000000 65535 f \n';
  for (let i = 1; i <= objetos.length; i++) {
    pdfStr += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdfStr += `trailer\n<< /Size ${objetos.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`;

  const bytes = new Uint8Array(pdfStr.length);
  for (let i = 0; i < pdfStr.length; i++) {
    bytes[i] = pdfStr.charCodeAt(i) & 0xff;
  }
  return bytes;
}

export function gerarPdfOrcamentoBase64(
  selecao: Selecao,
  finalidade: Finalidade = 'jogos',
  data = new Date(),
): string {
  const bytes = gerarPdfOrcamentoBytes(selecao, finalidade, data);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin);
}

export function baixarPdfOrcamento(
  selecao: Selecao,
  finalidade: Finalidade = 'jogos',
  data = new Date(),
): string {
  const bytes = gerarPdfOrcamentoBytes(selecao, finalidade, data);
  const nome = nomeArquivoPdfOrcamento(data);
  const blob = new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = nome;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
  return nome;
}
