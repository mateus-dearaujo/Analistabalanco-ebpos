import React from 'react';
import { ShieldCheck, AlertTriangle, AlertOctagon, Flame } from 'lucide-react';
import type { FinancialAnalysisResult, RiskLevel } from '../types/financial';

interface TabResumoExecutivoProps {
  analysis: FinancialAnalysisResult;
}

function getRiskStyle(nivel: RiskLevel) {
  switch (nivel) {
    case 'Baixo':
      return {
        text: 'text-[#059669]',
        bg: 'bg-[#ECFDF5]',
        border: 'border-[#A7F3D0]',
        Icon: ShieldCheck,
      };
    case 'Moderado':
      return {
        text: 'text-[#D97706]',
        bg: 'bg-[#FFFBEB]',
        border: 'border-[#FDE68A]',
        Icon: AlertTriangle,
      };
    case 'Elevado':
      return {
        text: 'text-[#EA580C]',
        bg: 'bg-[#FFF7ED]',
        border: 'border-[#FED7AA]',
        Icon: AlertOctagon,
      };
    case 'Crítico':
      return {
        text: 'text-[#DC2626]',
        bg: 'bg-[#FEF2F2]',
        border: 'border-[#FECACA]',
        Icon: Flame,
      };
  }
}

export const TabResumoExecutivo: React.FC<TabResumoExecutivoProps> = ({ analysis }) => {
  const { resumoExecutivo, classificacaoRiscos } = analysis;
  const { quadroConclusao } = resumoExecutivo;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left Column: 3-Paragraph Executive Diagnosis + Executive Conclusion Grid */}
        <div className="lg:col-span-7 flex flex-col gap-6">
          <div className="bg-white border border-[#E2E8F0] rounded-lg p-6 sm:p-7 space-y-5 flex-1">
            <div className="border-b border-[#F1F5F9] pb-4">
              <p className="text-xs font-medium text-[#64748B]">
                Parecer para Tomada de Decisão
              </p>
              <h2 className="font-display text-xl font-bold text-[#0F172A] mt-0.5">
                Diagnóstico Executivo em 3 Parágrafos
              </h2>
            </div>

            <div className="space-y-5 text-[15px] leading-[1.68] text-[#1E293B]">
              <div className="space-y-1.5">
                <h3 className="text-xs font-semibold text-[#64748B]">
                  1. Saúde Operacional e Eficiência de Margens
                </h3>
                <p>{resumoExecutivo.paragrafo1Operacional}</p>
              </div>

              <div className="pt-4 border-t border-[#F1F5F9] space-y-1.5">
                <h3 className="text-xs font-semibold text-[#64748B]">
                  2. Equilíbrio Financeiro, Liquidez e Endividamento
                </h3>
                <p>{resumoExecutivo.paragrafo2Equilibrio}</p>
              </div>

              <div className="pt-4 border-t border-[#F1F5F9] space-y-1.5">
                <h3 className="text-xs font-semibold text-[#64748B]">
                  3. Veredito Gerencial e Prioridade de Ação
                </h3>
                <p className="font-medium text-[#0F172A]">{resumoExecutivo.paragrafo3Veredito}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Risk Classification Panel */}
        <div className="lg:col-span-5 flex flex-col">
          <div className="bg-white border border-[#E2E8F0] rounded-lg p-6 space-y-4 flex-1">
            <div className="border-b border-[#F1F5F9] pb-4">
              <p className="text-xs font-medium text-[#64748B]">Matriz Multidimensional</p>
              <h2 className="font-display text-lg font-bold text-[#0F172A] mt-0.5">
                Classificação de Riscos
              </h2>
            </div>

            <div className="divide-y divide-[#F1F5F9]">
              {classificacaoRiscos.map((risco) => {
                const style = getRiskStyle(risco.nivel);
                const Icon = style.Icon;
                return (
                  <div key={risco.dimensao} className="py-3.5 first:pt-1 last:pb-1 space-y-1.5">
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-sm font-semibold text-[#0F172A]">
                        {risco.dimensao}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 text-xs font-semibold rounded-md border whitespace-nowrap shrink-0 ${style.text} ${style.bg} ${style.border}`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        {risco.nivel}
                      </span>
                    </div>
                    <p className="text-xs leading-relaxed text-[#475569]">{risco.justificativa}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Full-Width Executive Conclusion Grid */}
      <section className="bg-white border border-[#E2E8F0] rounded-lg p-6">
        <div className="pb-4 mb-5 border-b border-[#F1F5F9]">
          <h2 className="font-display text-base font-bold text-[#0F172A]">
            Quadro de Conclusão Executiva
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          <div className="space-y-1.5">
            <p className="text-xs font-semibold text-[#64748B]">Situação Atual</p>
            <p className="text-sm text-[#0F172A] leading-relaxed font-medium">
              {quadroConclusao.situacaoAtual}
            </p>
          </div>

          <div className="space-y-1.5 sm:border-l sm:border-[#F1F5F9] sm:pl-6">
            <p className="text-xs font-semibold text-[#D97706]">Principal Problema</p>
            <p className="text-sm text-[#0F172A] leading-relaxed">
              {quadroConclusao.principalProblema}
            </p>
          </div>

          <div className="space-y-1.5 lg:border-l lg:border-[#F1F5F9] lg:pl-6">
            <p className="text-xs font-semibold text-[#DC2626]">Principal Risco</p>
            <p className="text-sm text-[#0F172A] leading-relaxed">
              {quadroConclusao.principalRisco}
            </p>
          </div>

          <div className="space-y-1.5 sm:border-l sm:border-[#F1F5F9] sm:pl-6">
            <p className="text-xs font-semibold text-[#059669]">Prioridade de Correção</p>
            <p className="text-sm text-[#0F172A] leading-relaxed font-medium">
              {quadroConclusao.prioridadeCorrecao}
            </p>
          </div>
        </div>
      </section>
    </div>
  );
};
