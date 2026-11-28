import React, { useState } from 'react';
import {
  CheckCircle2,
  AlertTriangle,
  AlertOctagon,
  HelpCircle,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import type {
  FinancialAnalysisResult,
  IndicatorCategory,
  IndicatorStatus,
  IndicadorItem,
} from '../types/financial';
import { formatIndicatorValue } from '../utils/formatters';

interface TabIndicadoresProps {
  analysis: FinancialAnalysisResult;
}

const CATEGORIES: {
  key: IndicatorCategory;
  subtitle: string;
}[] = [
  {
    key: 'Liquidez & Capital de Giro',
    subtitle: 'Capacidade de pagamento no curto prazo e folga financeira operacional',
  },
  {
    key: 'Estrutura de Capital & Endividamento',
    subtitle: 'Composição das fontes de financiamento, perfil de prazos e alavancagem',
  },
  {
    key: 'Rentabilidade & Retorno',
    subtitle: 'Eficiência operacional, margens de resultado e remuneração do capital',
  },
];

function getStatusBadge(status: IndicatorStatus) {
  switch (status) {
    case 'Saudável':
      return {
        text: 'text-[#059669]',
        bg: 'bg-[#ECFDF5]',
        border: 'border-[#A7F3D0]',
        Icon: CheckCircle2,
      };
    case 'Atenção':
      return {
        text: 'text-[#D97706]',
        bg: 'bg-[#FFFBEB]',
        border: 'border-[#FDE68A]',
        Icon: AlertTriangle,
      };
    case 'Crítico':
      return {
        text: 'text-[#DC2626]',
        bg: 'bg-[#FEF2F2]',
        border: 'border-[#FECACA]',
        Icon: AlertOctagon,
      };
    case 'Indisponível':
      return {
        text: 'text-[#64748B]',
        bg: 'bg-[#F8FAFC]',
        border: 'border-[#E2E8F0]',
        Icon: HelpCircle,
      };
  }
}

const IndicatorCard: React.FC<{ item: IndicadorItem }> = ({ item }) => {
  const [showMemory, setShowMemory] = useState(false);
  const badge = getStatusBadge(item.status);
  const Icon = badge.Icon;

  return (
    <article className="bg-white border border-[#E2E8F0] rounded-lg p-5 flex flex-col justify-between gap-4">
      <div className="space-y-3">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-display text-sm font-semibold text-[#0F172A] leading-snug">
            {item.nome}
          </h3>
          <span
            className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold rounded-md border whitespace-nowrap shrink-0 ${badge.text} ${badge.bg} ${badge.border}`}
          >
            <Icon className="w-3 h-3" />
            {item.status}
          </span>
        </div>

        <p
          className={`font-mono-tabular text-2xl font-bold tracking-tight ${
            item.valor === null ? 'text-[#94A3B8] text-lg' : 'text-[#0F172A]'
          }`}
        >
          {formatIndicatorValue(item.valor, item.unidade)}
        </p>

        <p className="text-xs leading-relaxed text-[#475569]">{item.interpretacao}</p>
      </div>

      <div className="pt-3 border-t border-[#F1F5F9]">
        <button
          type="button"
          onClick={() => setShowMemory((prev) => !prev)}
          aria-expanded={showMemory}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#475569] hover:text-[#0F172A] transition-colors cursor-pointer"
        >
          <span>Ver memória de cálculo</span>
          {showMemory ? (
            <ChevronUp className="w-3.5 h-3.5" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5" />
          )}
        </button>

        {showMemory && (
          <div className="mt-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-md p-3 space-y-2 text-[11px]">
            <div>
              <span className="font-semibold text-[#64748B] block">Fórmula:</span>
              <span className="font-mono-tabular text-[#0F172A] break-words">{item.formula}</span>
            </div>
            <div className="pt-1.5 border-t border-[#E2E8F0]">
              <span className="font-semibold text-[#64748B] block">Substituição Numérica:</span>
              <span className="font-mono-tabular text-[#0F172A] break-words">
                {item.substituicaoNumerica}
              </span>
            </div>
          </div>
        )}
      </div>
    </article>
  );
};

export const TabIndicadores: React.FC<TabIndicadoresProps> = ({ analysis }) => {
  const { indicadores } = analysis;

  return (
    <div className="space-y-10">
      {CATEGORIES.map((category) => {
        const items = indicadores.filter((ind) => ind.categoria === category.key);
        if (items.length === 0) return null;

        return (
          <section key={category.key} className="space-y-4">
            <div className="border-b border-[#E2E8F0] pb-3">
              <h2 className="font-display text-lg font-bold text-[#0F172A]">
                {category.key}
              </h2>
              <p className="text-xs text-[#64748B] mt-0.5">{category.subtitle}</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 items-stretch">
              {items.map((item, idx) => (
                <IndicatorCard key={`${item.id}-${idx}`} item={item} />
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
};
