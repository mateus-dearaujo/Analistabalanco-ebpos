export interface PeriodoSaldo {
  label: string;
  ativoTotal: number | null;
  ativoCirculante: number | null;
  disponivel: number | null;
  clientes: number | null;
  estoques: number | null;
  ativoNaoCirculante: number | null;
  imobilizado: number | null;
  passivoCirculante: number | null;
  passivoNaoCirculante: number | null;
  dividaOnerosaBruta: number | null;
  patrimonioLiquido: number | null;
  receitaLiquida: number | null;
  custosCmv: number | null;
  lucroBruto: number | null;
  despesasOperacionais: number | null;
  ebit: number | null;
  resultadoFinanceiro: number | null;
  despesaFinanceira: number | null;
  lucroLiquido: number | null;
}

export interface AnaliseHorizontalVerticalItem {
  conta: string;
  grupo: 'Balanço Patrimonial' | 'DRE';
  valorAtual: number | null;
  valorAnterior: number | null;
  avAtualPct: number | null;
  avAnteriorPct: number | null;
  ahVarPct: number | null;
}

export type IndicatorCategory =
  | 'Liquidez & Capital de Giro'
  | 'Estrutura de Capital & Endividamento'
  | 'Rentabilidade & Retorno';

export type IndicatorStatus = 'Saudável' | 'Atenção' | 'Crítico' | 'Indisponível';

export interface IndicadorItem {
  id: string;
  nome: string;
  categoria: IndicatorCategory;
  valor: number | null;
  unidade: 'x' | '%' | 'R$';
  status: IndicatorStatus;
  interpretacao: string;
  formula: string;
  substituicaoNumerica: string;
}

export type RiskDimension =
  | 'Liquidez'
  | 'Operacional'
  | 'Patrimonial'
  | 'Endividamento'
  | 'Rentabilidade';

export type RiskLevel = 'Baixo' | 'Moderado' | 'Elevado' | 'Crítico';

export interface RiscoDimensao {
  dimensao: RiskDimension;
  nivel: RiskLevel;
  justificativa: string;
}

export interface DestaqueItem {
  titulo: string;
  linhaContabil: string;
  variacaoHV: string;
  impactoFinanceiro: string;
  descricao: string;
  recomendacao: string | null;
  severidade: 'positivo' | 'atencao' | 'critico';
}

export interface FinancialAnalysisResult {
  auditoria: {
    empresa: string;
    periodoAtual: string;
    periodoAnterior: string | null;
    unidadeOriginal: string;
    qualidadeDados: 'Completa' | 'Parcial' | 'Limitada';
    alertasDadosAusentes: string[];
    notasMetodologicas: string[];
  };
  saldos: {
    atual: PeriodoSaldo;
    anterior: PeriodoSaldo | null;
  };
  analiseHV: AnaliseHorizontalVerticalItem[];
  resumoExecutivo: {
    paragrafo1Operacional: string;
    paragrafo2Equilibrio: string;
    paragrafo3Veredito: string;
    quadroConclusao: {
      situacaoAtual: string;
      principalProblema: string;
      principalRisco: string;
      prioridadeCorrecao: string;
    };
  };
  classificacaoRiscos: RiscoDimensao[];
  indicadores: IndicadorItem[];
  destaquesPositivos: DestaqueItem[];
  pontosAtencao: DestaqueItem[];
  metaIA?: {
    provedor: 'Gemini' | 'OpenRouter';
    modelo: string;
    usouFallback: boolean;
    motivoFallback?: string | null;
  };
}

export interface OpenRouterFallbackConfig {
  enabled: boolean;
  apiKey: string;
  model: string;
  temperature: number;
  maxTokens: number;
  simulatePrimaryFailure: boolean;
}

export interface AnalyzeRequestPayload {
  fileName: string;
  mimeType: string;
  mode: 'pdf_inline' | 'text';
  base64Data?: string;
  extractedText?: string;
  fallbackConfig?: OpenRouterFallbackConfig;
}
