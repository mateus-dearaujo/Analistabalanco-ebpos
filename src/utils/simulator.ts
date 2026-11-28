import type { PeriodoSaldo } from '../types/financial';

export interface SimulatorParams {
  receitaDeltaPct: number; // -30 to +50
  custoVariavelPct: number; // 0 to 100 (% of total costs & opex that vary with revenue)
  inflacaoFixosPct: number; // 0 to +20
  choqueJurosPp: number; // -4.0 to +6.0
  variacaoDivida: number; // R$ delta (+ captação, - amortização)
}

export const DEFAULT_SIMULATOR_PARAMS: SimulatorParams = {
  receitaDeltaPct: 0,
  custoVariavelPct: 65,
  inflacaoFixosPct: 4.5,
  choqueJurosPp: 0,
  variacaoDivida: 0,
};

export interface SimulatorOutput {
  disponivelBase: number;
  receitaBase: number;
  receitaProjetada: number;
  custosDespesasBase: number;
  custosDespesasProjetados: number;
  ebitBase: number;
  ebitProjetado: number;
  dividaBase: number;
  dividaProjetada: number;
  taxaJurosImplicitaBasePct: number;
  taxaJurosProjetadaPct: number;
  despesaFinanceiraBase: number;
  despesaFinanceiraProjetada: number;
  aliquotaEfetivaPct: number;
  lucroLiquidoBase: number;
  lucroLiquidoProjetado: number;
  margemLiquidaBasePct: number | null;
  margemLiquidaProjetadaPct: number | null;
  coberturaJurosBase: number | null;
  coberturaJurosProjetada: number | null;
  dividaLiquidaEbitBase: number | null;
  dividaLiquidaEbitProjetada: number | null;
  alertaPrejuizo: boolean;
  alertaCoberturaCritica: boolean;
  bridge: {
    lucroBase: number;
    impactoReceita: number;
    impactoCustosVariaveis: number;
    impactoCustosFixos: number;
    impactoFinanceiro: number;
    impactoTributos: number;
    lucroProjetado: number;
  };
}

export function runDeterministicSimulation(
  base: PeriodoSaldo,
  params: SimulatorParams
): SimulatorOutput {
  const receitaBase = Math.max(0, base.receitaLiquida ?? 0);
  const disponivelBase = Math.max(0, base.disponivel ?? 0);

  // Determine base operating costs & expenses magnitude cleanly
  const ebitBase =
    base.ebit !== null
      ? base.ebit
      : receitaBase - Math.abs(base.custosCmv ?? 0) - Math.abs(base.despesasOperacionais ?? 0);

  const custosDespesasBase = Math.max(0, receitaBase - ebitBase);

  // Base Gross Debt & Financial Expense
  const dividaBase = Math.max(0, base.dividaOnerosaBruta ?? 0);
  const despesaFinanceiraBase =
    base.despesaFinanceira !== null && base.despesaFinanceira >= 0
      ? base.despesaFinanceira
      : base.resultadoFinanceiro !== null && base.resultadoFinanceiro < 0
      ? Math.abs(base.resultadoFinanceiro)
      : 0;

  // Implied interest rate on gross debt (default to 12.5% CDI-proxy if debt > 0 and expense = 0)
  const taxaJurosImplicitaBasePct =
    dividaBase > 0 && despesaFinanceiraBase > 0
      ? Math.min(45, Math.max(2, (despesaFinanceiraBase / dividaBase) * 100))
      : 12.5;

  // Non-operating financial income (if resultadoFinanceiro > -despesaFinanceiraBase)
  const receitaFinanceiraBase =
    base.resultadoFinanceiro !== null
      ? Math.max(0, base.resultadoFinanceiro + despesaFinanceiraBase)
      : 0;

  // Base Net Income & Effective Tax Rate
  const lairBase =
    base.resultadoFinanceiro !== null
      ? ebitBase + base.resultadoFinanceiro
      : ebitBase - despesaFinanceiraBase;

  const lucroLiquidoBase = base.lucroLiquido ?? lairBase * 0.72;

  let aliquotaEfetivaPct = 28;
  if (lairBase > 0 && lucroLiquidoBase <= lairBase) {
    const rawRate = ((lairBase - lucroLiquidoBase) / lairBase) * 100;
    aliquotaEfetivaPct = Math.min(34, Math.max(0, rawRate));
  }

  // Projected Revenue
  const receitaFactor = 1 + params.receitaDeltaPct / 100;
  const receitaProjetada = receitaBase * receitaFactor;

  // Split Costs & Expenses into Variable vs Fixed
  const varShare = Math.min(1, Math.max(0, params.custoVariavelPct / 100));
  const fixShare = 1 - varShare;

  const custoVariavelBase = custosDespesasBase * varShare;
  const custoFixoBase = custosDespesasBase * fixShare;

  const custoVariavelProjetado = custoVariavelBase * receitaFactor;
  const custoFixoProjetado = custoFixoBase * (1 + params.inflacaoFixosPct / 100);
  const custosDespesasProjetados = custoVariavelProjetado + custoFixoProjetado;

  const ebitProjetado = receitaProjetada - custosDespesasProjetados;

  // Projected Debt & Financial Expense
  const dividaProjetada = Math.max(0, dividaBase + params.variacaoDivida);
  const taxaJurosProjetadaPct = Math.max(0, taxaJurosImplicitaBasePct + params.choqueJurosPp);

  let despesaFinanceiraProjetada = 0;
  if (dividaProjetada > 0) {
    if (dividaBase > 0 && despesaFinanceiraBase > 0) {
      // Scale base interest expense by debt ratio and interest rate delta
      const debtRatio = dividaProjetada / dividaBase;
      const rateRatio = taxaJurosProjetadaPct / taxaJurosImplicitaBasePct;
      despesaFinanceiraProjetada = despesaFinanceiraBase * debtRatio * rateRatio;
    } else {
      despesaFinanceiraProjetada = dividaProjetada * (taxaJurosProjetadaPct / 100);
    }
  }

  const resultadoFinanceiroProjetado = receitaFinanceiraBase - despesaFinanceiraProjetada;
  const lairProjetado = ebitProjetado + resultadoFinanceiroProjetado;

  const tributosBase = Math.max(0, lairBase - lucroLiquidoBase);
  const tributosProjetados = lairProjetado > 0 ? lairProjetado * (aliquotaEfetivaPct / 100) : 0;
  const lucroLiquidoProjetado = lairProjetado - tributosProjetados;

  const margemLiquidaBasePct =
    receitaBase > 0 ? (lucroLiquidoBase / receitaBase) * 100 : null;
  const margemLiquidaProjetadaPct =
    receitaProjetada > 0 ? (lucroLiquidoProjetado / receitaProjetada) * 100 : null;

  const coberturaJurosBase =
    despesaFinanceiraBase > 0 ? ebitBase / despesaFinanceiraBase : null;
  const coberturaJurosProjetada =
    despesaFinanceiraProjetada > 0 ? ebitProjetado / despesaFinanceiraProjetada : null;

  const dividaLiquidaBase = dividaBase - disponivelBase;
  const dividaLiquidaProjetada = dividaProjetada - disponivelBase;

  const dividaLiquidaEbitBase = ebitBase > 0 ? dividaLiquidaBase / ebitBase : null;
  const dividaLiquidaEbitProjetada = ebitProjetado > 0 ? dividaLiquidaProjetada / ebitProjetado : null;

  const alertaPrejuizo = lucroLiquidoProjetado < 0;
  const alertaCoberturaCritica =
    coberturaJurosProjetada !== null && coberturaJurosProjetada < 1.5;

  // Waterfall Bridge (from Lucro Líquido Base to Lucro Líquido Projetado)
  const impactoReceita = receitaProjetada - receitaBase;
  const impactoCustosVariaveis = -(custoVariavelProjetado - custoVariavelBase);
  const impactoCustosFixos = -(custoFixoProjetado - custoFixoBase);
  const impactoFinanceiro = -(despesaFinanceiraProjetada - despesaFinanceiraBase);
  const impactoTributos = -(tributosProjetados - tributosBase);

  return {
    disponivelBase,
    receitaBase,
    receitaProjetada,
    custosDespesasBase,
    custosDespesasProjetados,
    ebitBase,
    ebitProjetado,
    dividaBase,
    dividaProjetada,
    taxaJurosImplicitaBasePct,
    taxaJurosProjetadaPct,
    despesaFinanceiraBase,
    despesaFinanceiraProjetada,
    aliquotaEfetivaPct,
    lucroLiquidoBase,
    lucroLiquidoProjetado,
    margemLiquidaBasePct,
    margemLiquidaProjetadaPct,
    coberturaJurosBase,
    coberturaJurosProjetada,
    dividaLiquidaEbitBase,
    dividaLiquidaEbitProjetada,
    alertaPrejuizo,
    alertaCoberturaCritica,
    bridge: {
      lucroBase: lucroLiquidoBase,
      impactoReceita,
      impactoCustosVariaveis,
      impactoCustosFixos,
      impactoFinanceiro,
      impactoTributos,
      lucroProjetado: lucroLiquidoProjetado,
    },
  };
}
