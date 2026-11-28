import React, { useMemo } from 'react';
import { RotateCcw, AlertTriangle, ShieldCheck, AlertOctagon } from 'lucide-react';
import type { FinancialAnalysisResult } from '../types/financial';
import {
  DEFAULT_SIMULATOR_PARAMS,
  runDeterministicSimulation,
  type SimulatorParams,
} from '../utils/simulator';
import { formatBRL, formatMultiple, formatPercent } from '../utils/formatters';

interface TabSimuladorProps {
  analysis: FinancialAnalysisResult;
  params: SimulatorParams;
  setParams: React.Dispatch<React.SetStateAction<SimulatorParams>>;
}

const DEFAULT_PARAMS = DEFAULT_SIMULATOR_PARAMS;

interface BridgeBar {
  label: string;
  start: number;
  end: number;
  delta: number;
  isTotal?: boolean;
}

const BridgeWaterfallChart: React.FC<{
  bridge: ReturnType<typeof runDeterministicSimulation>['bridge'];
}> = ({ bridge }) => {
  const bars: BridgeBar[] = useMemo(() => {
    const b0 = bridge.lucroBase;
    const b1 = b0 + bridge.impactoReceita;
    const b2 = b1 + bridge.impactoCustosVariaveis;
    const b3 = b2 + bridge.impactoCustosFixos;
    const b4 = b3 + bridge.impactoFinanceiro;
    const b5 = b4 + bridge.impactoTributos;

    return [
      { label: 'Lucro Base', start: 0, end: b0, delta: b0, isTotal: true },
      { label: 'Receita', start: b0, end: b1, delta: bridge.impactoReceita },
      { label: 'C. Variáveis', start: b1, end: b2, delta: bridge.impactoCustosVariaveis },
      { label: 'C. Fixos', start: b2, end: b3, delta: bridge.impactoCustosFixos },
      { label: 'Juros/Dívida', start: b3, end: b4, delta: bridge.impactoFinanceiro },
      { label: 'Tributos', start: b4, end: b5, delta: bridge.impactoTributos },
      { label: 'Projetado', start: 0, end: bridge.lucroProjetado, delta: bridge.lucroProjetado, isTotal: true },
    ];
  }, [bridge]);

  const width = 680;
  const height = 270;
  const padTop = 30;
  const padBottom = 42;
  const padLeft = 18;
  const padRight = 18;
  const chartH = height - padTop - padBottom;
  const chartW = width - padLeft - padRight;

  const allValues = bars.flatMap((b) => [0, b.start, b.end]);
  const rawMin = Math.min(...allValues);
  const rawMax = Math.max(...allValues);
  const span = Math.max(1, rawMax - rawMin);
  const minVal = rawMin - span * 0.12;
  const maxVal = rawMax + span * 0.14;
  const range = Math.max(1, maxVal - minVal);

  const toY = (val: number) => padTop + ((maxVal - val) / range) * chartH;
  const zeroY = toY(0);

  const slotW = chartW / bars.length;
  const barW = Math.min(54, slotW * 0.62);

  return (
    <div className="w-full overflow-x-auto">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto min-w-[520px]"
        role="img"
        aria-label="Gráfico em cascata do impacto da simulação no Lucro Líquido"
      >
        {/* Zero baseline */}
        <line
          x1={padLeft}
          y1={zeroY}
          x2={width - padRight}
          y2={zeroY}
          stroke="#CBD5E1"
          strokeWidth={1}
          strokeDasharray="3 3"
        />

        {bars.map((bar, idx) => {
          const x = padLeft + idx * slotW + (slotW - barW) / 2;
          const y1 = toY(bar.start);
          const y2 = toY(bar.end);
          const topY = Math.min(y1, y2);
          const rectH = Math.max(3, Math.abs(y2 - y1));

          let fill = '#0F172A';
          if (bar.isTotal) {
            fill = bar.end < 0 ? '#DC2626' : '#0F172A';
          } else {
            fill = bar.delta >= 0 ? '#059669' : '#DC2626';
          }

          // Connector line from previous bar end
          const prevBar = idx > 0 ? bars[idx - 1] : null;
          const prevX = padLeft + (idx - 1) * slotW + (slotW - barW) / 2 + barW;
          const connectorY = prevBar ? toY(prevBar.end) : 0;

          const labelY = bar.end >= bar.start ? topY - 7 : topY + rectH + 13;

          return (
            <g key={bar.label}>
              {prevBar && !bar.isTotal && (
                <line
                  x1={prevX}
                  y1={connectorY}
                  x2={x}
                  y2={connectorY}
                  stroke="#E2E8F0"
                  strokeWidth={1}
                />
              )}

              <rect
                x={x}
                y={topY}
                width={barW}
                height={rectH}
                rx={3}
                fill={fill}
              />

              <text
                x={x + barW / 2}
                y={Math.max(14, Math.min(height - padBottom - 4, labelY))}
                textAnchor="middle"
                className="font-mono-tabular"
                fontSize={10}
                fontWeight={600}
                fill={bar.isTotal ? '#0F172A' : bar.delta >= 0 ? '#059669' : '#DC2626'}
              >
                {bar.isTotal
                  ? formatBRL(bar.end, true)
                  : `${bar.delta >= 0 ? '+' : ''}${formatBRL(bar.delta, true)}`}
              </text>

              <text
                x={x + barW / 2}
                y={height - 16}
                textAnchor="middle"
                fontSize={10.5}
                fontWeight={500}
                fill="#475569"
              >
                {bar.label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
};

export const TabSimulador: React.FC<TabSimuladorProps> = ({
  analysis,
  params,
  setParams,
}) => {
  const base = analysis.saldos.atual;

  const sim = useMemo(() => runDeterministicSimulation(base, params), [base, params]);

  const hasReceita = (base.receitaLiquida ?? 0) > 0;
  const fixedShare = 100 - params.custoVariavelPct;

  const handleDebtInput = (raw: string) => {
    const cleaned = raw.replace(/[^\d-]/g, '');
    const parsed = cleaned === '' || cleaned === '-' ? 0 : Number(cleaned);
    if (!Number.isNaN(parsed)) {
      setParams((p) => ({ ...p, variacaoDivida: parsed }));
    }
  };

  // Debt Risk Thermometer statuses
  const covStatus =
    sim.coberturaJurosProjetada === null
      ? 'Indisponível'
      : sim.coberturaJurosProjetada < 1.5
      ? 'Crítico'
      : sim.coberturaJurosProjetada < 2.5
      ? 'Atenção'
      : 'Saudável';

  const levStatus =
    sim.dividaLiquidaEbitProjetada === null
      ? 'Indisponível'
      : sim.dividaLiquidaEbitProjetada > 3.5
      ? 'Crítico'
      : sim.dividaLiquidaEbitProjetada > 2.0
      ? 'Atenção'
      : 'Saudável';

  // Coverage gauge percentage (0x to 5x scale)
  const covGaugePct =
    sim.coberturaJurosProjetada === null
      ? 0
      : Math.min(100, Math.max(4, (sim.coberturaJurosProjetada / 5) * 100));

  return (
    <div className="space-y-6">
      {!hasReceita && (
        <div className="bg-[#FFFBEB] border border-[#FDE68A] rounded-lg p-4 flex items-center gap-3 text-xs text-[#92400E]">
          <AlertTriangle className="w-4 h-4 text-[#D97706] shrink-0" />
          <span>
            A demonstração analisada não apresentou Receita Líquida positiva extraída; algumas
            projeções de margem podem permanecer indisponíveis.
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Interactive Controls Panel */}
        <section className="lg:col-span-5 bg-white border border-[#E2E8F0] rounded-lg p-6 space-y-6">
          <div className="flex items-center justify-between gap-3 border-b border-[#F1F5F9] pb-4">
            <div>
              <h2 className="font-display text-base font-bold text-[#0F172A]">
                Parâmetros de Sensibilidade
              </h2>
              <p className="text-xs text-[#64748B] mt-0.5">
                Cálculo determinístico instantâneo sobre o ano base ({base.label})
              </p>
            </div>
            <button
              type="button"
              onClick={() => setParams(DEFAULT_PARAMS)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#475569] bg-[#F8FAFC] border border-[#E2E8F0] rounded-md hover:text-[#0F172A] hover:bg-[#F1F5F9] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Resetar
            </button>
          </div>

          {/* 1. Receita Líquida */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="sim-receita" className="font-semibold text-[#0F172A]">
                1. Variação na Receita Líquida
              </label>
              <span
                className={`font-mono-tabular font-semibold ${
                  params.receitaDeltaPct > 0
                    ? 'text-[#059669]'
                    : params.receitaDeltaPct < 0
                    ? 'text-[#DC2626]'
                    : 'text-[#0F172A]'
                }`}
              >
                {params.receitaDeltaPct > 0 ? '+' : ''}
                {params.receitaDeltaPct.toFixed(1)}%
              </span>
            </div>
            <input
              id="sim-receita"
              type="range"
              min={-30}
              max={50}
              step={1}
              value={params.receitaDeltaPct}
              onChange={(e) =>
                setParams((p) => ({ ...p, receitaDeltaPct: Number(e.target.value) }))
              }
              className="w-full finsight-slider"
            />
            <div className="flex justify-between text-[11px] font-mono-tabular text-[#64748B]">
              <span>-30%</span>
              <span>0%</span>
              <span>+50%</span>
            </div>
          </div>

          {/* 2. Elasticidade Custos Variáveis vs Fixos */}
          <div className="space-y-2 pt-3 border-t border-[#F1F5F9]">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="sim-variavel" className="font-semibold text-[#0F172A]">
                2. Parcela de Custos/Despesas Variáveis
              </label>
              <span className="font-mono-tabular font-semibold text-[#0F172A]">
                {params.custoVariavelPct}% Var. · {fixedShare}% Fixos
              </span>
            </div>
            <input
              id="sim-variavel"
              type="range"
              min={0}
              max={100}
              step={5}
              value={params.custoVariavelPct}
              onChange={(e) =>
                setParams((p) => ({ ...p, custoVariavelPct: Number(e.target.value) }))
              }
              className="w-full finsight-slider"
            />
            <p className="text-[11px] text-[#64748B]">
              Custos variáveis acompanham o volume da receita; custos fixos sofrem apenas a inflação
              abaixo.
            </p>
          </div>

          {/* 3. Inflação sobre Fixos */}
          <div className="space-y-2 pt-3 border-t border-[#F1F5F9]">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="sim-inflacao" className="font-semibold text-[#0F172A]">
                3. Inflação sobre Custos e Despesas Fixas
              </label>
              <span className="font-mono-tabular font-semibold text-[#D97706]">
                +{params.inflacaoFixosPct.toFixed(1)}%
              </span>
            </div>
            <input
              id="sim-inflacao"
              type="range"
              min={0}
              max={20}
              step={0.5}
              value={params.inflacaoFixosPct}
              onChange={(e) =>
                setParams((p) => ({ ...p, inflacaoFixosPct: Number(e.target.value) }))
              }
              className="w-full finsight-slider"
            />
            <div className="flex justify-between text-[11px] font-mono-tabular text-[#64748B]">
              <span>0%</span>
              <span>+10%</span>
              <span>+20%</span>
            </div>
          </div>

          {/* 4. Curva de Juros (CDI) */}
          <div className="space-y-2 pt-3 border-t border-[#F1F5F9]">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="sim-juros" className="font-semibold text-[#0F172A]">
                4. Choque na Taxa de Juros / CDI
              </label>
              <span
                className={`font-mono-tabular font-semibold ${
                  params.choqueJurosPp > 0
                    ? 'text-[#DC2626]'
                    : params.choqueJurosPp < 0
                    ? 'text-[#059669]'
                    : 'text-[#0F172A]'
                }`}
              >
                {params.choqueJurosPp > 0 ? '+' : ''}
                {params.choqueJurosPp.toFixed(2).replace('.', ',')} p.p.
              </span>
            </div>
            <input
              id="sim-juros"
              type="range"
              min={-4}
              max={6}
              step={0.25}
              value={params.choqueJurosPp}
              onChange={(e) =>
                setParams((p) => ({ ...p, choqueJurosPp: Number(e.target.value) }))
              }
              className="w-full finsight-slider"
            />
            <div className="flex justify-between text-[11px] font-mono-tabular text-[#64748B]">
              <span>-4,0 p.p.</span>
              <span>Taxa base ~{sim.taxaJurosImplicitaBasePct.toFixed(1)}% a.a.</span>
              <span>+6,0 p.p.</span>
            </div>
          </div>

          {/* 5. Amortização ou Captação de Dívida */}
          <div className="space-y-2.5 pt-3 border-t border-[#F1F5F9]">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="sim-divida" className="font-semibold text-[#0F172A]">
                5. Amortização (-) ou Captação (+) de Dívida
              </label>
              <span className="font-mono-tabular text-[#64748B]">
                Dívida Base: {formatBRL(sim.dividaBase, true)}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-mono-tabular text-[#64748B]">
                  R$
                </span>
                <input
                  id="sim-divida"
                  type="number"
                  step={100000}
                  value={params.variacaoDivida}
                  onChange={(e) => handleDebtInput(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 text-xs font-mono-tabular text-[#0F172A] bg-[#F8FAFC] border border-[#E2E8F0] rounded-md focus:outline-none focus:border-[#0F172A]"
                />
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() =>
                  setParams((p) => ({
                    ...p,
                    variacaoDivida: -Math.round(sim.dividaBase * 0.25),
                  }))
                }
                disabled={sim.dividaBase === 0}
                className="px-2.5 py-1 text-[11px] font-medium text-[#059669] bg-[#ECFDF5] border border-[#A7F3D0] rounded hover:bg-[#D1FAE5] disabled:opacity-40 cursor-pointer"
              >
                Quitar 25%
              </button>
              <button
                type="button"
                onClick={() => setParams((p) => ({ ...p, variacaoDivida: 0 }))}
                className="px-2.5 py-1 text-[11px] font-medium text-[#475569] bg-[#F8FAFC] border border-[#E2E8F0] rounded hover:bg-[#F1F5F9] cursor-pointer"
              >
                Neutro (R$ 0)
              </button>
              <button
                type="button"
                onClick={() =>
                  setParams((p) => ({
                    ...p,
                    variacaoDivida: Math.round(Math.max(sim.dividaBase * 0.25, 1_000_000)),
                  }))
                }
                className="px-2.5 py-1 text-[11px] font-medium text-[#D97706] bg-[#FFFBEB] border border-[#FDE68A] rounded hover:bg-[#FEF3C7] cursor-pointer"
              >
                Captar +25%
              </button>
            </div>
          </div>
        </section>

        {/* Right: Real-Time Outputs, Risk Thermometer & Waterfall Chart */}
        <div className="lg:col-span-7 space-y-6">
          {/* Dynamic Stress Alerts */}
          {(sim.alertaPrejuizo || sim.alertaCoberturaCritica) && (
            <div className="bg-[#FEF2F2] border border-[#FECACA] rounded-lg p-4 space-y-1.5">
              <div className="flex items-center gap-2 text-sm font-bold text-[#DC2626]">
                <AlertOctagon className="w-4 h-4 shrink-0" />
                <span>Alerta de Estresse Financeiro no Cenário Projetado</span>
              </div>
              <ul className="text-xs text-[#7F1D1D] space-y-1 pl-6 list-disc">
                {sim.alertaPrejuizo && (
                  <li>
                    A combinação de choques leva o <strong>Lucro Líquido Projetado</strong> ao
                    campo negativo ({formatBRL(sim.lucroLiquidoProjetado, true)}).
                  </li>
                )}
                {sim.alertaCoberturaCritica && (
                  <li>
                    O <strong>Índice de Cobertura de Juros</strong> recuou para{' '}
                    <span className="font-mono-tabular font-semibold">
                      {formatMultiple(sim.coberturaJurosProjetada)}
                    </span>{' '}
                    (abaixo do limite prudencial de 1,50x), sinalizando risco de insuficiência
                    operacional para servir a dívida.
                  </li>
                )}
              </ul>
            </div>
          )}

          {/* Base vs Projected Comparison Strip */}
          <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
            <div className="bg-white border border-[#E2E8F0] rounded-lg p-4 space-y-1">
              <p className="text-xs font-medium text-[#64748B]">Receita Líquida Projetada</p>
              <p className="font-mono-tabular text-lg font-bold text-[#0F172A]">
                {formatBRL(sim.receitaProjetada, true)}
              </p>
              <p className="font-mono-tabular text-[11px] text-[#64748B]">
                Base: {formatBRL(sim.receitaBase, true)}
              </p>
            </div>

            <div className="bg-white border border-[#E2E8F0] rounded-lg p-4 space-y-1">
              <p className="text-xs font-medium text-[#64748B]">EBIT Operacional Projetado</p>
              <p
                className={`font-mono-tabular text-lg font-bold ${
                  sim.ebitProjetado < 0 ? 'text-[#DC2626]' : 'text-[#0F172A]'
                }`}
              >
                {formatBRL(sim.ebitProjetado, true)}
              </p>
              <p className="font-mono-tabular text-[11px] text-[#64748B]">
                Base: {formatBRL(sim.ebitBase, true)}
              </p>
            </div>

            <div className="bg-white border border-[#E2E8F0] rounded-lg p-4 space-y-1">
              <p className="text-xs font-medium text-[#64748B]">Despesa Financeira Projetada</p>
              <p className="font-mono-tabular text-lg font-bold text-[#0F172A]">
                {formatBRL(sim.despesaFinanceiraProjetada, true)}
              </p>
              <p className="font-mono-tabular text-[11px] text-[#64748B]">
                Base: {formatBRL(sim.despesaFinanceiraBase, true)} · Taxa{' '}
                {sim.taxaJurosProjetadaPct.toFixed(1)}%
              </p>
            </div>

            <div className="bg-white border border-[#E2E8F0] rounded-lg p-4 space-y-1 sm:col-span-2 xl:col-span-2">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-medium text-[#64748B]">Lucro Líquido Projetado</p>
                <span className="font-mono-tabular text-xs font-semibold text-[#475569]">
                  Margem Líquida: {formatPercent(sim.margemLiquidaProjetadaPct)} (Base:{' '}
                  {formatPercent(sim.margemLiquidaBasePct)})
                </span>
              </div>
              <div className="flex items-baseline gap-3">
                <p
                  className={`font-mono-tabular text-2xl font-bold ${
                    sim.lucroLiquidoProjetado < 0 ? 'text-[#DC2626]' : 'text-[#0F172A]'
                  }`}
                >
                  {formatBRL(sim.lucroLiquidoProjetado, true)}
                </p>
                <span
                  className={`font-mono-tabular text-xs font-semibold ${
                    sim.lucroLiquidoProjetado >= sim.lucroLiquidoBase
                      ? 'text-[#059669]'
                      : 'text-[#DC2626]'
                  }`}
                >
                  {sim.lucroLiquidoProjetado >= sim.lucroLiquidoBase ? '+' : ''}
                  {formatBRL(sim.lucroLiquidoProjetado - sim.lucroLiquidoBase, true)} vs. Base
                </span>
              </div>
            </div>

            <div className="bg-white border border-[#E2E8F0] rounded-lg p-4 space-y-1">
              <p className="text-xs font-medium text-[#64748B]">Dívida Bruta Projetada</p>
              <p className="font-mono-tabular text-lg font-bold text-[#0F172A]">
                {formatBRL(sim.dividaProjetada, true)}
              </p>
              <p className="font-mono-tabular text-[11px] text-[#64748B]">
                Base: {formatBRL(sim.dividaBase, true)}
              </p>
            </div>
          </section>

          {/* Debt Risk Thermometer */}
          <section className="bg-white border border-[#E2E8F0] rounded-lg p-5 space-y-4">
            <div className="flex items-center justify-between gap-3 border-b border-[#F1F5F9] pb-3">
              <div>
                <h3 className="font-display text-sm font-bold text-[#0F172A]">
                  Termômetro de Risco de Endividamento
                </h3>
                <p className="text-xs text-[#64748B]">
                  Monitoramento de solvência operacional e capacidade de serviço da dívida
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              {/* Interest Coverage */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#0F172A]">
                    Cobertura de Juros (EBIT / Desp. Fin.)
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded border ${
                      covStatus === 'Saudável'
                        ? 'text-[#059669] bg-[#ECFDF5] border-[#A7F3D0]'
                        : covStatus === 'Atenção'
                        ? 'text-[#D97706] bg-[#FFFBEB] border-[#FDE68A]'
                        : covStatus === 'Crítico'
                        ? 'text-[#DC2626] bg-[#FEF2F2] border-[#FECACA]'
                        : 'text-[#64748B] bg-[#F8FAFC] border-[#E2E8F0]'
                    }`}
                  >
                    {covStatus === 'Saudável' ? (
                      <ShieldCheck className="w-3 h-3" />
                    ) : (
                      <AlertTriangle className="w-3 h-3" />
                    )}
                    {covStatus}
                  </span>
                </div>

                <div className="flex items-baseline justify-between">
                  <span className="font-mono-tabular text-xl font-bold text-[#0F172A]">
                    {formatMultiple(sim.coberturaJurosProjetada)}
                  </span>
                  <span className="font-mono-tabular text-xs text-[#64748B]">
                    Base: {formatMultiple(sim.coberturaJurosBase)} · Referência ≥ 1,50x
                  </span>
                </div>

                <div className="h-2 w-full bg-[#F1F5F9] rounded-full overflow-hidden">
                  <div
                    className={`h-full transition-all duration-150 ${
                      covStatus === 'Saudável'
                        ? 'bg-[#059669]'
                        : covStatus === 'Atenção'
                        ? 'bg-[#D97706]'
                        : 'bg-[#DC2626]'
                    }`}
                    style={{ width: `${covGaugePct}%` }}
                  />
                </div>
              </div>

              {/* Net Debt / EBIT */}
              <div className="space-y-2 sm:border-l sm:border-[#F1F5F9] sm:pl-6">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#0F172A]">
                    Dívida Líquida / EBIT
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded border ${
                      levStatus === 'Saudável'
                        ? 'text-[#059669] bg-[#ECFDF5] border-[#A7F3D0]'
                        : levStatus === 'Atenção'
                        ? 'text-[#D97706] bg-[#FFFBEB] border-[#FDE68A]'
                        : levStatus === 'Crítico'
                        ? 'text-[#DC2626] bg-[#FEF2F2] border-[#FECACA]'
                        : 'text-[#64748B] bg-[#F8FAFC] border-[#E2E8F0]'
                    }`}
                  >
                    {levStatus === 'Saudável' ? (
                      <ShieldCheck className="w-3 h-3" />
                    ) : (
                      <AlertTriangle className="w-3 h-3" />
                    )}
                    {levStatus}
                  </span>
                </div>

                <div className="flex items-baseline justify-between">
                  <span className="font-mono-tabular text-xl font-bold text-[#0F172A]">
                    {formatMultiple(sim.dividaLiquidaEbitProjetada)}
                  </span>
                  <span className="font-mono-tabular text-xs text-[#64748B]">
                    Base: {formatMultiple(sim.dividaLiquidaEbitBase)} · Referência ≤ 2,50x
                  </span>
                </div>

                <p className="text-[11px] text-[#64748B]">
                  Tempo em anos de geração operacional (EBIT) necessário para quitar a dívida
                  líquida.
                </p>
              </div>
            </div>
          </section>

          {/* Waterfall Impact Chart */}
          <section className="bg-white border border-[#E2E8F0] rounded-lg p-5 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#F1F5F9] pb-3">
              <div>
                <h3 className="font-display text-sm font-bold text-[#0F172A]">
                  Ponte de Sensibilidade até o Lucro Líquido
                </h3>
                <p className="text-xs text-[#64748B]">
                  Decomposição do efeito combinado de receita, custos, inflação e juros sobre a
                  última linha
                </p>
              </div>
              <div className="flex items-center gap-3 text-[11px] text-[#64748B] shrink-0">
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-xs bg-[#059669]" />
                  Ganho
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-xs bg-[#DC2626]" />
                  Redução
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-xs bg-[#0F172A]" />
                  Saldo
                </span>
              </div>
            </div>

            <BridgeWaterfallChart bridge={sim.bridge} />
          </section>
        </div>
      </div>
    </div>
  );
};
