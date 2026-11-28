import React from 'react';
import { TrendingUp, AlertTriangle, ArrowUpRight, ArrowDownRight } from 'lucide-react';
import type { FinancialAnalysisResult, DestaqueItem } from '../types/financial';

interface TabDestaquesProps {
  analysis: FinancialAnalysisResult;
}

const HighlightCard: React.FC<{ item: DestaqueItem; variant: 'positive' | 'attention' }> = ({
  item,
  variant,
}) => {
  const isCritical = variant === 'attention' && item.severidade === 'critico';
  const borderAccent =
    variant === 'positive'
      ? 'border-l-[3px] border-l-[#059669]'
      : isCritical
      ? 'border-l-[3px] border-l-[#DC2626]'
      : 'border-l-[3px] border-l-[#D97706]';

  const statusColor =
    variant === 'positive'
      ? 'text-[#059669]'
      : isCritical
      ? 'text-[#DC2626]'
      : 'text-[#D97706]';

  return (
    <article
      className={`bg-white border border-[#E2E8F0] ${borderAccent} rounded-lg p-5 space-y-3`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2 text-xs text-[#64748B]">
            <span>{item.linhaContabil}</span>
          </div>
          <h3 className="font-display text-base font-bold text-[#0F172A]">{item.titulo}</h3>
        </div>

        <span
          className={`inline-flex items-center gap-1 font-mono-tabular text-xs font-semibold whitespace-nowrap shrink-0 ${statusColor}`}
        >
          {variant === 'positive' ? (
            <ArrowUpRight className="w-3.5 h-3.5" />
          ) : (
            <ArrowDownRight className="w-3.5 h-3.5" />
          )}
          {item.impactoFinanceiro}
        </span>
      </div>

      <p className="font-mono-tabular text-xs font-medium text-[#475569] bg-[#F8FAFC] border border-[#E2E8F0] rounded px-2.5 py-1.5 inline-block">
        {item.variacaoHV}
      </p>

      <p className="text-sm text-[#334155] leading-relaxed">{item.descricao}</p>

      {item.recomendacao && (
        <div className="pt-3 border-t border-[#F1F5F9] text-xs leading-relaxed">
          <span className="font-semibold text-[#0F172A]">Recomendação Prática: </span>
          <span className="text-[#475569]">{item.recomendacao}</span>
        </div>
      )}
    </article>
  );
};

export const TabDestaques: React.FC<TabDestaquesProps> = ({ analysis }) => {
  const { destaquesPositivos, pontosAtencao } = analysis;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
      {/* Left Column: Positive Highlights */}
      <section className="space-y-4 flex flex-col">
        <div className="bg-white border border-[#E2E8F0] rounded-lg px-5 py-4 flex items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-bold text-[#0F172A]">
              Destaques Positivos (Alavancas de Valor)
            </h2>
            <p className="text-xs text-[#64748B] mt-0.5">
              Contas e indicadores com desempenho favorável e contribuição positiva ao resultado
            </p>
          </div>
          <TrendingUp className="w-5 h-5 text-[#059669] shrink-0" />
        </div>

        <div className="space-y-4 flex-1">
          {destaquesPositivos.map((item, idx) => (
            <HighlightCard key={`pos-${idx}`} item={item} variant="positive" />
          ))}
        </div>
      </section>

      {/* Right Column: Attention Points & Fragilities */}
      <section className="space-y-4 flex flex-col">
        <div className="bg-white border border-[#E2E8F0] rounded-lg px-5 py-4 flex items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-bold text-[#0F172A]">
              Pontos de Atenção & Fragilidades
            </h2>
            <p className="text-xs text-[#64748B] mt-0.5">
              Descasamentos, pressões de custo, risco de liquidez e ações corretivas sugeridas
            </p>
          </div>
          <AlertTriangle className="w-5 h-5 text-[#D97706] shrink-0" />
        </div>

        <div className="space-y-4 flex-1">
          {pontosAtencao.map((item, idx) => (
            <HighlightCard key={`att-${idx}`} item={item} variant="attention" />
          ))}
        </div>
      </section>
    </div>
  );
};
