import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { FinancialAnalysisResult, IndicatorCategory } from '../types/financial';
import { formatBRL, formatIndicatorValue, formatMultiple, formatPercent } from './formatters';
import { runDeterministicSimulation, type SimulatorParams } from './simulator';

const COLORS = {
  slate900: [15, 23, 42] as [number, number, number],
  slate700: [51, 65, 85] as [number, number, number],
  slate500: [100, 116, 139] as [number, number, number],
  slate200: [226, 232, 240] as [number, number, number],
  slate50: [248, 250, 252] as [number, number, number],
  white: [255, 255, 255] as [number, number, number],
  emerald: [5, 150, 105] as [number, number, number],
  emeraldBg: [236, 253, 245] as [number, number, number],
  amber: [217, 119, 6] as [number, number, number],
  amberBg: [255, 251, 235] as [number, number, number],
  crimson: [220, 38, 38] as [number, number, number],
  crimsonBg: [254, 242, 242] as [number, number, number],
};

const CATEGORIES: IndicatorCategory[] = [
  'Liquidez & Capital de Giro',
  'Estrutura de Capital & Endividamento',
  'Rentabilidade & Retorno',
];

function sanitizePdfText(input: string | null | undefined): string {
  if (!input) return '';
  return input
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2265/g, '>=')
    .replace(/\u2264/g, '<=')
    .replace(/\u00D7/g, 'x')
    .replace(/\u0394/g, 'Delta ')
    .replace(/\u2022/g, '-')
    .replace(/\u00B7/g, ' | ')
    .replace(/[^\x09\x0A\x0D\x20-\x7E\xA0-\xFF]/g, '');
}

function getStatusColor(status: string): [number, number, number] {
  if (status === 'Saudável' || status === 'Baixo' || status === 'Completa') return COLORS.emerald;
  if (status === 'Atenção' || status === 'Moderado' || status === 'Parcial') return COLORS.amber;
  if (status === 'Crítico' || status === 'Elevado' || status === 'Limitada') return COLORS.crimson;
  return COLORS.slate500;
}

function slugifyFilename(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 48);
}

export function exportAnalysisToPdf(
  analysis: FinancialAnalysisResult,
  simulatorParams?: SimulatorParams
): void {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 15;
  const contentWidth = pageWidth - marginX * 2;
  const bottomLimit = pageHeight - 18;

  let cursorY = 18;

  const ensureSpace = (neededMm: number) => {
    if (cursorY + neededMm > bottomLimit) {
      doc.addPage();
      cursorY = 20;
    }
  };

  const drawSectionHeading = (title: string, subtitle?: string) => {
    ensureSpace(16);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(...COLORS.slate900);
    doc.text(sanitizePdfText(title), marginX, cursorY);
    cursorY += 4.5;

    if (subtitle) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(...COLORS.slate500);
      doc.text(sanitizePdfText(subtitle), marginX, cursorY);
      cursorY += 3.5;
    }

    doc.setDrawColor(...COLORS.slate200);
    doc.setLineWidth(0.3);
    doc.line(marginX, cursorY, pageWidth - marginX, cursorY);
    cursorY += 5;
  };

  const { auditoria, saldos, resumoExecutivo, classificacaoRiscos, indicadores } = analysis;
  const atual = saldos.atual;

  // =========================================================================
  // HEADER BANNER
  // =========================================================================
  doc.setFillColor(...COLORS.slate900);
  doc.rect(0, 0, pageWidth, 34, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(148, 163, 184);
  doc.text('FINSIGHT CONTABIL AI  |  RELATORIO EXECUTIVO DE ANALISE FUNDAMENTALISTA', marginX, 11);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(...COLORS.white);
  const companyLines = doc.splitTextToSize(sanitizePdfText(auditoria.empresa), contentWidth);
  doc.text(companyLines[0] || 'Demonstracao Financeira', marginX, 20);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(203, 213, 225);
  const periodLabel = auditoria.periodoAnterior
    ? `Exercicio: ${auditoria.periodoAtual} vs. ${auditoria.periodoAnterior}`
    : `Exercicio: ${auditoria.periodoAtual} (periodo unico)`;
  const metaLine = sanitizePdfText(
    `${periodLabel}  |  Unidade original: ${auditoria.unidadeOriginal}  |  Base: ${auditoria.qualidadeDados}  |  Valores em R$ absolutos`
  );
  doc.text(metaLine, marginX, 27.5);

  cursorY = 42;

  // =========================================================================
  // HEADLINE AUDIT STRIP (3 KPI BOXES)
  // =========================================================================
  const boxGap = 4;
  const boxW = (contentWidth - boxGap * 2) / 3;
  const boxH = 17;

  const kpis = [
    { label: 'Ativo Total', value: formatBRL(atual.ativoTotal) },
    { label: 'Receita Liquida', value: formatBRL(atual.receitaLiquida) },
    { label: 'Lucro Liquido', value: formatBRL(atual.lucroLiquido) },
  ];

  kpis.forEach((kpi, idx) => {
    const x = marginX + idx * (boxW + boxGap);
    doc.setFillColor(...COLORS.slate50);
    doc.setDrawColor(...COLORS.slate200);
    doc.setLineWidth(0.25);
    doc.roundedRect(x, cursorY, boxW, boxH, 1.5, 1.5, 'FD');

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...COLORS.slate500);
    doc.text(kpi.label, x + 3.5, cursorY + 6);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(...COLORS.slate900);
    doc.text(sanitizePdfText(kpi.value), x + 3.5, cursorY + 13);
  });

  cursorY += boxH + 6;

  // Missing data alerts
  if (auditoria.alertasDadosAusentes.length > 0) {
    const alertText = sanitizePdfText(
      `Alertas de Auditoria: ${auditoria.alertasDadosAusentes.join(' | ')}`
    );
    const wrappedAlert = doc.splitTextToSize(alertText, contentWidth - 8);
    const alertH = wrappedAlert.length * 4.2 + 6;
    ensureSpace(alertH + 4);

    doc.setFillColor(...COLORS.amberBg);
    doc.setDrawColor(...COLORS.amber);
    doc.setLineWidth(0.25);
    doc.roundedRect(marginX, cursorY, contentWidth, alertH, 1.5, 1.5, 'FD');

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(146, 64, 14);
    doc.text(wrappedAlert, marginX + 4, cursorY + 5);
    cursorY += alertH + 6;
  }

  // =========================================================================
  // SECTION 1: RESUMO TÉCNICO EXECUTIVO
  // =========================================================================
  drawSectionHeading(
    '1. Resumo Tecnico Executivo',
    'Diagnostico gerencial objetivo baseado nos CPCs 00/26 e metodologia Assaf Neto'
  );

  const paragraphs = [
    {
      label: '1.1 Saude Operacional e Eficiencia de Margens',
      text: resumoExecutivo.paragrafo1Operacional,
    },
    {
      label: '1.2 Equilibrio Financeiro, Liquidez e Endividamento',
      text: resumoExecutivo.paragrafo2Equilibrio,
    },
    {
      label: '1.3 Veredito Gerencial e Prioridade de Acao',
      text: resumoExecutivo.paragrafo3Veredito,
    },
  ];

  paragraphs.forEach((p) => {
    const lines = doc.splitTextToSize(sanitizePdfText(p.text), contentWidth);
    const needed = 6 + lines.length * 4.4 + 3;
    ensureSpace(needed);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(...COLORS.slate700);
    doc.text(sanitizePdfText(p.label), marginX, cursorY);
    cursorY += 4.5;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(...COLORS.slate900);
    doc.text(lines, marginX, cursorY);
    cursorY += lines.length * 4.3 + 4;
  });

  // Quadro de Conclusão Executiva
  ensureSpace(34);
  autoTable(doc, {
    startY: cursorY,
    margin: { left: marginX, right: marginX },
    head: [['Dimensao Executiva', 'Sintese Gerencial']],
    body: [
      ['Situacao Atual', sanitizePdfText(resumoExecutivo.quadroConclusao.situacaoAtual)],
      ['Principal Problema', sanitizePdfText(resumoExecutivo.quadroConclusao.principalProblema)],
      ['Principal Risco', sanitizePdfText(resumoExecutivo.quadroConclusao.principalRisco)],
      ['Prioridade de Correcao', sanitizePdfText(resumoExecutivo.quadroConclusao.prioridadeCorrecao)],
    ],
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 8.5,
      cellPadding: 2.5,
      textColor: COLORS.slate900,
      lineColor: COLORS.slate200,
      lineWidth: 0.2,
    },
    headStyles: {
      fillColor: COLORS.slate50,
      textColor: COLORS.slate700,
      fontStyle: 'bold',
    },
    columnStyles: {
      0: { cellWidth: 44, fontStyle: 'bold', textColor: COLORS.slate700 },
      1: { cellWidth: contentWidth - 44 },
    },
  });

  cursorY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 7;

  // Classificação de Riscos
  ensureSpace(32);
  autoTable(doc, {
    startY: cursorY,
    margin: { left: marginX, right: marginX },
    head: [['Dimensao de Risco', 'Nivel', 'Justificativa Tecnica']],
    body: classificacaoRiscos.map((r) => [
      sanitizePdfText(r.dimensao),
      sanitizePdfText(r.nivel),
      sanitizePdfText(r.justificativa),
    ]),
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 8.5,
      cellPadding: 2.5,
      textColor: COLORS.slate900,
      lineColor: COLORS.slate200,
      lineWidth: 0.2,
    },
    headStyles: {
      fillColor: COLORS.slate900,
      textColor: COLORS.white,
      fontStyle: 'bold',
    },
    columnStyles: {
      0: { cellWidth: 34, fontStyle: 'bold' },
      1: { cellWidth: 24, fontStyle: 'bold', halign: 'center' },
      2: { cellWidth: contentWidth - 58 },
    },
    didParseCell: (data) => {
      if (data.section === 'body' && data.column.index === 1) {
        const val = String(data.cell.raw ?? '');
        data.cell.styles.textColor = getStatusColor(val);
      }
    },
  });

  cursorY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 9;

  // =========================================================================
  // SECTION 2: INDICADORES FUNDAMENTALISTAS
  // =========================================================================
  drawSectionHeading(
    '2. Indicadores Fundamentalistas e Memoria de Calculo',
    'Liquidez, Estrutura de Capital e Rentabilidade com substituicao numerica'
  );

  CATEGORIES.forEach((cat) => {
    const items = indicadores.filter((i) => i.categoria === cat);
    if (items.length === 0) return;

    ensureSpace(22);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(...COLORS.slate700);
    doc.text(sanitizePdfText(cat), marginX, cursorY);
    cursorY += 3;

    autoTable(doc, {
      startY: cursorY,
      margin: { left: marginX, right: marginX },
      head: [['Indicador', 'Valor', 'Status', 'Interpretacao e Memoria de Calculo']],
      body: items.map((ind) => [
        sanitizePdfText(ind.nome),
        sanitizePdfText(formatIndicatorValue(ind.valor, ind.unidade)),
        sanitizePdfText(ind.status),
        sanitizePdfText(
          `${ind.interpretacao}\nFormula: ${ind.formula}\nCalculo: ${ind.substituicaoNumerica}`
        ),
      ]),
      theme: 'grid',
      styles: {
        font: 'helvetica',
        fontSize: 8,
        cellPadding: 2.4,
        textColor: COLORS.slate900,
        lineColor: COLORS.slate200,
        lineWidth: 0.2,
        valign: 'top',
      },
      headStyles: {
        fillColor: COLORS.slate50,
        textColor: COLORS.slate700,
        fontStyle: 'bold',
      },
      columnStyles: {
        0: { cellWidth: 40, fontStyle: 'bold' },
        1: { cellWidth: 24, halign: 'right', fontStyle: 'bold' },
        2: { cellWidth: 22, halign: 'center', fontStyle: 'bold' },
        3: { cellWidth: contentWidth - 86 },
      },
      didParseCell: (data) => {
        if (data.section === 'body' && data.column.index === 2) {
          const val = String(data.cell.raw ?? '');
          data.cell.styles.textColor = getStatusColor(val);
        }
      },
    });

    cursorY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 6;
  });

  // =========================================================================
  // SECTION 3: DESTAQUES POSITIVOS & PONTOS DE ATENÇÃO
  // =========================================================================
  drawSectionHeading(
    '3. Destaques Positivos e Pontos de Atencao',
    'Alavancas de valor e fragilidades identificadas nas demonstracoes'
  );

  if (analysis.destaquesPositivos.length > 0) {
    ensureSpace(22);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(...COLORS.emerald);
    doc.text('Destaques Positivos (Alavancas de Valor)', marginX, cursorY);
    cursorY += 3;

    autoTable(doc, {
      startY: cursorY,
      margin: { left: marginX, right: marginX },
      head: [['Alavanca / Conta', 'AH / AV e Impacto', 'Analise']],
      body: analysis.destaquesPositivos.map((d) => [
        sanitizePdfText(`${d.titulo}\n(${d.linhaContabil})`),
        sanitizePdfText(`${d.variacaoHV}\nImpacto: ${d.impactoFinanceiro}`),
        sanitizePdfText(d.descricao),
      ]),
      theme: 'grid',
      styles: {
        font: 'helvetica',
        fontSize: 8,
        cellPadding: 2.5,
        textColor: COLORS.slate900,
        lineColor: COLORS.slate200,
        lineWidth: 0.2,
        valign: 'top',
      },
      headStyles: {
        fillColor: COLORS.emeraldBg,
        textColor: COLORS.emerald,
        fontStyle: 'bold',
      },
      columnStyles: {
        0: { cellWidth: 46, fontStyle: 'bold' },
        1: { cellWidth: 44 },
        2: { cellWidth: contentWidth - 90 },
      },
    });

    cursorY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 6;
  }

  if (analysis.pontosAtencao.length > 0) {
    ensureSpace(22);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(...COLORS.crimson);
    doc.text('Pontos de Atencao e Fragilidades', marginX, cursorY);
    cursorY += 3;

    autoTable(doc, {
      startY: cursorY,
      margin: { left: marginX, right: marginX },
      head: [['Fragilidade / Conta', 'AH / AV e Impacto', 'Analise e Recomendacao Pratica']],
      body: analysis.pontosAtencao.map((p) => [
        sanitizePdfText(`${p.titulo}\n(${p.linhaContabil})`),
        sanitizePdfText(`${p.variacaoHV}\nImpacto: ${p.impactoFinanceiro}`),
        sanitizePdfText(
          p.recomendacao
            ? `${p.descricao}\nRecomendacao: ${p.recomendacao}`
            : p.descricao
        ),
      ]),
      theme: 'grid',
      styles: {
        font: 'helvetica',
        fontSize: 8,
        cellPadding: 2.5,
        textColor: COLORS.slate900,
        lineColor: COLORS.slate200,
        lineWidth: 0.2,
        valign: 'top',
      },
      headStyles: {
        fillColor: COLORS.crimsonBg,
        textColor: COLORS.crimson,
        fontStyle: 'bold',
      },
      columnStyles: {
        0: { cellWidth: 46, fontStyle: 'bold' },
        1: { cellWidth: 44 },
        2: { cellWidth: contentWidth - 90 },
      },
    });

    cursorY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 9;
  }

  // =========================================================================
  // SECTION 4: ANÁLISE HORIZONTAL E VERTICAL (BALANÇO & DRE)
  // =========================================================================
  if (analysis.analiseHV.length > 0) {
    drawSectionHeading(
      '4. Conferencia Contabil: Analise Horizontal (AH) e Vertical (AV)',
      'AV sobre Ativo Total (Balanco) e Receita Liquida (DRE)'
    );

    const hasPrev = Boolean(auditoria.periodoAnterior);
    const hvHead = hasPrev
      ? [
          [
            'Conta Contabil',
            'Grupo',
            `${auditoria.periodoAtual} (R$)`,
            'AV Atual',
            `${auditoria.periodoAnterior} (R$)`,
            'AV Ant.',
            'AH (%)',
          ],
        ]
      : [['Conta Contabil', 'Grupo', `${auditoria.periodoAtual} (R$)`, 'AV Atual']];

    const hvBody = analysis.analiseHV.map((row) =>
      hasPrev
        ? [
            sanitizePdfText(row.conta),
            sanitizePdfText(row.grupo),
            sanitizePdfText(formatBRL(row.valorAtual)),
            sanitizePdfText(formatPercent(row.avAtualPct)),
            sanitizePdfText(formatBRL(row.valorAnterior)),
            sanitizePdfText(formatPercent(row.avAnteriorPct)),
            sanitizePdfText(formatPercent(row.ahVarPct, true)),
          ]
        : [
            sanitizePdfText(row.conta),
            sanitizePdfText(row.grupo),
            sanitizePdfText(formatBRL(row.valorAtual)),
            sanitizePdfText(formatPercent(row.avAtualPct)),
          ]
    );

    autoTable(doc, {
      startY: cursorY,
      margin: { left: marginX, right: marginX },
      head: hvHead,
      body: hvBody,
      theme: 'grid',
      styles: {
        font: 'helvetica',
        fontSize: 7.5,
        cellPadding: 2.2,
        textColor: COLORS.slate900,
        lineColor: COLORS.slate200,
        lineWidth: 0.2,
      },
      headStyles: {
        fillColor: COLORS.slate900,
        textColor: COLORS.white,
        fontStyle: 'bold',
      },
      columnStyles: hasPrev
        ? {
            0: { cellWidth: 46, fontStyle: 'bold' },
            1: { cellWidth: 26 },
            2: { cellWidth: 26, halign: 'right' },
            3: { cellWidth: 18, halign: 'right' },
            4: { cellWidth: 26, halign: 'right' },
            5: { cellWidth: 18, halign: 'right' },
            6: { cellWidth: 20, halign: 'right', fontStyle: 'bold' },
          }
        : {
            0: { cellWidth: 74, fontStyle: 'bold' },
            1: { cellWidth: 40 },
            2: { cellWidth: 38, halign: 'right' },
            3: { cellWidth: 28, halign: 'right' },
          },
    });

    cursorY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 9;
  }

  // =========================================================================
  // SECTION 5: SIMULADOR DE SENSIBILIDADE (CENÁRIO ATUAL DO USUÁRIO)
  // =========================================================================
  if (simulatorParams) {
    const sim = runDeterministicSimulation(atual, simulatorParams);
    drawSectionHeading(
      '5. Projecao do Simulador de Sensibilidade',
      `Parametros aplicados: Receita ${simulatorParams.receitaDeltaPct >= 0 ? '+' : ''}${simulatorParams.receitaDeltaPct.toFixed(1)}% | Custos Var. ${simulatorParams.custoVariavelPct}% | Inflacao Fixos +${simulatorParams.inflacaoFixosPct.toFixed(1)}% | Juros ${simulatorParams.choqueJurosPp >= 0 ? '+' : ''}${simulatorParams.choqueJurosPp.toFixed(2).replace('.', ',')} p.p. | Var. Divida ${formatBRL(simulatorParams.variacaoDivida)}`
    );

    autoTable(doc, {
      startY: cursorY,
      margin: { left: marginX, right: marginX },
      head: [['Metrica Financeira', `Cenario Base (${atual.label})`, 'Cenario Projetado']],
      body: [
        [
          'Receita Liquida',
          sanitizePdfText(formatBRL(sim.receitaBase)),
          sanitizePdfText(formatBRL(sim.receitaProjetada)),
        ],
        [
          'EBIT Operacional',
          sanitizePdfText(formatBRL(sim.ebitBase)),
          sanitizePdfText(formatBRL(sim.ebitProjetado)),
        ],
        [
          'Despesa Financeira',
          sanitizePdfText(formatBRL(sim.despesaFinanceiraBase)),
          sanitizePdfText(formatBRL(sim.despesaFinanceiraProjetada)),
        ],
        [
          'Lucro Liquido',
          sanitizePdfText(formatBRL(sim.lucroLiquidoBase)),
          sanitizePdfText(formatBRL(sim.lucroLiquidoProjetado)),
        ],
        [
          'Margem Liquida',
          sanitizePdfText(formatPercent(sim.margemLiquidaBasePct)),
          sanitizePdfText(formatPercent(sim.margemLiquidaProjetadaPct)),
        ],
        [
          'Cobertura de Juros (EBIT / Desp. Fin.)',
          sanitizePdfText(formatMultiple(sim.coberturaJurosBase)),
          sanitizePdfText(formatMultiple(sim.coberturaJurosProjetada)),
        ],
        [
          'Divida Liquida / EBIT',
          sanitizePdfText(formatMultiple(sim.dividaLiquidaEbitBase)),
          sanitizePdfText(formatMultiple(sim.dividaLiquidaEbitProjetada)),
        ],
      ],
      theme: 'grid',
      styles: {
        font: 'helvetica',
        fontSize: 8.5,
        cellPadding: 2.5,
        textColor: COLORS.slate900,
        lineColor: COLORS.slate200,
        lineWidth: 0.2,
      },
      headStyles: {
        fillColor: COLORS.slate50,
        textColor: COLORS.slate700,
        fontStyle: 'bold',
      },
      columnStyles: {
        0: { cellWidth: 74, fontStyle: 'bold' },
        1: { cellWidth: 53, halign: 'right' },
        2: { cellWidth: 53, halign: 'right', fontStyle: 'bold' },
      },
    });
  }

  // =========================================================================
  // GLOBAL PAGE FOOTERS
  // =========================================================================
  const totalPages = doc.getNumberOfPages();
  const generatedAt = new Date().toLocaleDateString('pt-BR');

  for (let page = 1; page <= totalPages; page++) {
    doc.setPage(page);
    doc.setDrawColor(...COLORS.slate200);
    doc.setLineWidth(0.25);
    doc.line(marginX, pageHeight - 13, pageWidth - marginX, pageHeight - 13);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...COLORS.slate500);
    doc.text(
      sanitizePdfText(`FinSight Contabil AI  |  ${auditoria.empresa}  |  Gerado em ${generatedAt}`),
      marginX,
      pageHeight - 8.5
    );
    doc.text(
      `Pagina ${page} de ${totalPages}`,
      pageWidth - marginX,
      pageHeight - 8.5,
      { align: 'right' }
    );
  }

  const companySlug = slugifyFilename(auditoria.empresa) || 'Empresa';
  const periodSlug = slugifyFilename(auditoria.periodoAtual) || 'Analise';
  doc.save(`Relatorio_FinSight_${companySlug}_${periodSlug}.pdf`);
}
