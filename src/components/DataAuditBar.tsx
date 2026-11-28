import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FileDown,
  Info,
} from 'lucide-react';
import type { FinancialAnalysisResult } from '../types/financial';
import { formatBRL, formatPercent } from '../utils/formatters';
import { exportAnalysisToPdf } from '../utils/pdfExporter';
import type { SimulatorParams } from '../utils/simulator';

interface DataAuditBarProps {
  analysis: FinancialAnalysisResult;
  simulatorParams?: SimulatorParams;
}

export const DataAuditBar: React.FC<DataAuditBarProps> = ({ analysis, simulatorParams }) => {
  const [showTable, setShowTable] = useState(false);
  const [exportedJustNow, setExportedJustNow] = useState(false);

  const handleExportPdf = () => {
    exportAnalysisToPdf(analysis, simulatorParams);
    setExportedJustNow(true);
    window.setTimeout(() => setExportedJustNow(false), 2200);
  };

  const { auditoria, saldos, analiseHV } = analysis;
  const atual = saldos.atual;
  const anterior = saldos.anterior;

  const calcYoY = (curr: number | null, prev: number | null | undefined): number | null => {
    if (curr === null || prev === null || prev === undefined || prev === 0) return null;
    return ((curr - prev) / Math.abs(prev)) * 100;
  };

  const ativoYoY = calcYoY(atual.ativoTotal, anterior?.ativoTotal);
  const receitaYoY = calcYoY(atual.receitaLiquida, anterior?.receitaLiquida);
  const lucroYoY = calcYoY(atual.lucroLiquido, anterior?.lucroLiquido);

  const hasAlerts = auditoria.alertasDadosAusentes.length > 0;

  return (
    <section
      aria-label="Faixa de Conferência de Dados Extraídos"
      className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden"
    >
      {/* Main Audit Strip */}
      <div className="px-5 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        {/* Left: Entity & Period Metadata */}
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-display text-lg font-bold text-[#0F172A] truncate">
              {auditoria.empresa}
            </h1>
            <span
              className={`inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-md border ${
                auditoria.qualidadeDados === 'Completa'
                  ? 'text-[#059669] bg-[#ECFDF5] border-[#A7F3D0]'
                  : auditoria.qualidadeDados === 'Parcial'
                  ? 'text-[#D97706] bg-[#FFFBEB] border-[#FDE68A]'
                  : 'text-[#DC2626] bg-[#FEF2F2] border-[#FECACA]'
              }`}
            >
              {auditoria.qualidadeDados === 'Completa' ? (
                <CheckCircle2 className="w-3 h-3" />
              ) : (
                <AlertTriangle className="w-3 h-3" />
              )}
              Base {auditoria.qualidadeDados}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B]">
            <span>
              Exercício: <strong className="text-[#0F172A] font-medium">{auditoria.periodoAtual}</strong>
              {auditoria.periodoAnterior ? ` vs. ${auditoria.periodoAnterior}` : ' (período único)'}
            </span>
            <span aria-hidden="true">·</span>
            <span>Unidade original: {auditoria.unidadeOriginal}</span>
            <span aria-hidden="true">·</span>
            <span>Valores exibidos em R$ absolutos</span>
            {analysis.metaIA && (
              <>
                <span aria-hidden="true">·</span>
                <span>
                  Motor: <strong className="text-[#0F172A] font-medium">{analysis.metaIA.provedor}</strong> ({analysis.metaIA.modelo})
                </span>
              </>
            )}
          </div>
        </div>

        {/* Right: Key Extracted Anchor Metrics + Expand Button */}
        <div className="flex flex-wrap items-center gap-6 shrink-0">
          <div>
            <p className="text-[11px] font-medium text-[#64748B]">Ativo Total</p>
            <div className="flex items-baseline gap-1.5">
              <span className="font-mono-tabular text-sm font-semibold text-[#0F172A]">
                {formatBRL(atual.ativoTotal, true)}
              </span>
              {ativoYoY !== null && (
                <span
                  className={`font-mono-tabular text-[11px] font-medium ${
                    ativoYoY >= 0 ? 'text-[#059669]' : 'text-[#DC2626]'
                  }`}
                >
                  {formatPercent(ativoYoY, true)}
                </span>
              )}
            </div>
          </div>

          <div className="h-7 w-px bg-[#E2E8F0] hidden sm:block" />

          <div>
            <p className="text-[11px] font-medium text-[#64748B]">Receita Líquida</p>
            <div className="flex items-baseline gap-1.5">
              <span className="font-mono-tabular text-sm font-semibold text-[#0F172A]">
                {formatBRL(atual.receitaLiquida, true)}
              </span>
              {receitaYoY !== null && (
                <span
                  className={`font-mono-tabular text-[11px] font-medium ${
                    receitaYoY >= 0 ? 'text-[#059669]' : 'text-[#DC2626]'
                  }`}
                >
                  {formatPercent(receitaYoY, true)}
                </span>
              )}
            </div>
          </div>

          <div className="h-7 w-px bg-[#E2E8F0] hidden sm:block" />

          <div>
            <p className="text-[11px] font-medium text-[#64748B]">Lucro Líquido</p>
            <div className="flex items-baseline gap-1.5">
              <span
                className={`font-mono-tabular text-sm font-semibold ${
                  (atual.lucroLiquido ?? 0) < 0 ? 'text-[#DC2626]' : 'text-[#0F172A]'
                }`}
              >
                {formatBRL(atual.lucroLiquido, true)}
              </span>
              {lucroYoY !== null && (
                <span
                  className={`font-mono-tabular text-[11px] font-medium ${
                    lucroYoY >= 0 ? 'text-[#059669]' : 'text-[#DC2626]'
                  }`}
                >
                  {formatPercent(lucroYoY, true)}
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowTable((prev) => !prev)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0F172A] bg-[#F8FAFC] border border-[#E2E8F0] rounded-md hover:bg-[#F1F5F9] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {showTable ? 'Ocultar AH/AV' : 'Conferir Saldos & AH/AV'}
              {showTable ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>

            <button
              type="button"
              onClick={handleExportPdf}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-md border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                exportedJustNow
                  ? 'text-[#059669] bg-[#ECFDF5] border-[#A7F3D0]'
                  : 'text-white bg-[#0F172A] border-[#0F172A] hover:bg-[#1E293B]'
              }`}
            >
              {exportedJustNow ? (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  PDF Exportado
                </>
              ) : (
                <>
                  <FileDown className="w-3.5 h-3.5" />
                  Exportar PDF
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Fallback Execution Notice (if secondary OpenRouter AI stepped in) */}
      {analysis.metaIA?.usouFallback && (
        <div className="px-5 py-2.5 bg-[#ECFDF5] border-t border-[#A7F3D0] flex items-start gap-2.5 text-xs text-[#065F46]">
          <CheckCircle2 className="w-4 h-4 text-[#059669] shrink-0 mt-0.5" />
          <div>
            <span className="font-semibold">Contingência automática concluída via OpenRouter: </span>
            <span>
              {analysis.metaIA.motivoFallback ? `${analysis.metaIA.motivoFallback}. ` : ''}
              O modelo secundário ({analysis.metaIA.modelo}) assumiu o julgamento sem interrupção.
            </span>
          </div>
        </div>
      )}

      {/* Missing Data Alerts Strip (if any) */}
      {hasAlerts && (
        <div className="px-5 py-2.5 bg-[#FFFBEB] border-t border-[#FDE68A] flex items-start gap-2.5 text-xs text-[#92400E]">
          <AlertTriangle className="w-4 h-4 text-[#D97706] shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <span className="font-semibold">Alertas de Auditoria de Dados: </span>
            <span>{auditoria.alertasDadosAusentes.join(' · ')}</span>
          </div>
        </div>
      )}

      {/* Collapsible Extracted Balances + Horizontal & Vertical Analysis Table */}
      {showTable && (
        <div className="border-t border-[#E2E8F0] bg-[#F8FAFC] p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-sm font-semibold text-[#0F172A]">
                Conferência Contábil: Análise Horizontal (AH) e Vertical (AV)
              </h2>
              <p className="text-xs text-[#64748B]">
                AV calculada sobre Ativo Total (Balanço) e sobre Receita Líquida (DRE).
              </p>
            </div>
            {auditoria.notasMetodologicas.length > 0 && (
              <div className="flex items-center gap-1.5 text-xs text-[#475569]">
                <Info className="w-3.5 h-3.5 text-[#64748B] shrink-0" />
                <span>{auditoria.notasMetodologicas[0]}</span>
              </div>
            )}
          </div>

          <div className="bg-white border border-[#E2E8F0] rounded-lg overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] font-semibold">
                  <th className="py-2.5 px-4">Conta Contábil</th>
                  <th className="py-2.5 px-3">Grupo</th>
                  <th className="py-2.5 px-3 text-right">
                    {auditoria.periodoAtual} (R$)
                  </th>
                  <th className="py-2.5 px-3 text-right">AV Atual</th>
                  {auditoria.periodoAnterior && (
                    <>
                      <th className="py-2.5 px-3 text-right">
                        {auditoria.periodoAnterior} (R$)
                      </th>
                      <th className="py-2.5 px-3 text-right">AV Ant.</th>
                      <th className="py-2.5 px-4 text-right">AH (%)</th>
                    </>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {analiseHV.map((row, idx) => (
                  <tr key={`${row.conta}-${idx}`} className="hover:bg-[#F8FAFC] transition-colors">
                    <td className="py-2.5 px-4 font-medium text-[#0F172A]">{row.conta}</td>
                    <td className="py-2.5 px-3 text-[#64748B] whitespace-nowrap">{row.grupo}</td>
                    <td className="py-2.5 px-3 text-right font-mono-tabular text-[#0F172A]">
                      {formatBRL(row.valorAtual)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono-tabular text-[#475569]">
                      {formatPercent(row.avAtualPct)}
                    </td>
                    {auditoria.periodoAnterior && (
                      <>
                        <td className="py-2.5 px-3 text-right font-mono-tabular text-[#475569]">
                          {formatBRL(row.valorAnterior)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono-tabular text-[#64748B]">
                          {formatPercent(row.avAnteriorPct)}
                        </td>
                        <td
                          className={`py-2.5 px-4 text-right font-mono-tabular font-medium ${
                            row.ahVarPct === null
                              ? 'text-[#64748B]'
                              : row.ahVarPct >= 0
                              ? 'text-[#059669]'
                              : 'text-[#DC2626]'
                          }`}
                        >
                          {formatPercent(row.ahVarPct, true)}
                        </td>
                      </>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
};
