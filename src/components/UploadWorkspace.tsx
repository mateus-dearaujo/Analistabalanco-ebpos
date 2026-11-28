import React, { useRef, useState } from 'react';
import {
  Upload,
  FileSpreadsheet,
  AlertCircle,
  Loader2,
  ArrowRight,
  CheckCircle2,
} from 'lucide-react';
import { isSupportedFile } from '../utils/fileParser';

interface UploadWorkspaceProps {
  onFileSelected: (file: File) => void;
  onLoadSample: () => void;
  isLoading: boolean;
  loadingStage: string;
  error: string | null;
  onClearError: () => void;
}

export const UploadWorkspace: React.FC<UploadWorkspaceProps> = ({
  onFileSelected,
  onLoadSample,
  isLoading,
  loadingStage,
  error,
  onClearError,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const file = files[0];
    onClearError();
    if (!isSupportedFile(file)) {
      onFileSelected(file); // Let parent display clear unsupported error via parser
      return;
    }
    onFileSelected(file);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    if (!isLoading) setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (isLoading) return;
    handleFiles(e.dataTransfer.files);
  };

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-10 sm:py-14 space-y-14">
      {/* Hero + Upload Focal Anchor */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
        <div className="lg:col-span-6 space-y-5">
          <div className="flex items-center gap-2 text-xs font-medium text-[#64748B]">
            <span>CPC 00 & CPC 26</span>
            <span aria-hidden="true">·</span>
            <span>Metodologia Assaf Neto</span>
            <span aria-hidden="true">·</span>
            <span>Modelo Fleuriet</span>
          </div>

          <h1
            className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#0F172A] leading-[1.15]"
            style={{ textWrap: 'balance' }}
          >
            Análise fundamentalista de demonstrações contábeis em segundos.
          </h1>

          <p className="text-[15px] leading-relaxed text-[#475569] max-w-[54ch]">
            Envie o Balanço Patrimonial, DRE ou Balancete da sua empresa em PDF, planilha ou
            documento Word para extrair indicadores clássicos, diagnóstico executivo e simulações
            de sensibilidade financeira.
          </p>

          <div className="pt-2 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isLoading}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#0F172A] rounded-lg hover:bg-[#1E293B] disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Upload className="w-4 h-4" />
              Selecionar Demonstração
            </button>

            <button
              type="button"
              onClick={onLoadSample}
              disabled={isLoading}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-[#0F172A] bg-white border border-[#E2E8F0] rounded-lg hover:bg-[#F8FAFC] disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <FileSpreadsheet className="w-4 h-4 text-[#059669]" />
              Carregar Balanço de Exemplo
            </button>
          </div>
        </div>

        {/* Drag-and-drop Zone */}
        <div className="lg:col-span-6">
          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            onClick={() => {
              if (!isLoading) fileInputRef.current?.click();
            }}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if ((e.key === 'Enter' || e.key === ' ') && !isLoading) {
                e.preventDefault();
                fileInputRef.current?.click();
              }
            }}
            aria-label="Área para envio de demonstrações financeiras"
            className={`relative bg-white border rounded-xl p-8 sm:p-10 text-center transition-colors cursor-pointer ${
              isDragging
                ? 'border-[#0F172A] bg-[#F1F5F9]'
                : 'border-[#E2E8F0] hover:border-[#94A3B8]'
            } ${isLoading ? 'pointer-events-none opacity-90' : ''}`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.xlsx,.xls,.csv,.docx"
              className="hidden"
              onChange={(e) => {
                handleFiles(e.target.files);
                e.target.value = '';
              }}
            />

            {isLoading ? (
              <div className="py-6 space-y-4">
                <div className="w-11 h-11 mx-auto rounded-lg bg-[#F1F5F9] border border-[#E2E8F0] flex items-center justify-center text-[#0F172A]">
                  <Loader2 className="w-5 h-5 animate-spin" />
                </div>
                <div className="space-y-1.5">
                  <p className="font-display text-base font-semibold text-[#0F172A]">
                    Processando demonstração financeira
                  </p>
                  <p className="text-sm text-[#475569]">{loadingStage}</p>
                </div>
                <div className="max-w-xs mx-auto pt-2 space-y-1.5 text-left text-xs text-[#64748B]">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#059669] shrink-0" />
                    <span>Auditoria de contas e padronização monetária</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#059669] shrink-0" />
                    <span>Cálculo de liquidez, endividamento e rentabilidade</span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="py-4 space-y-4">
                <div className="w-11 h-11 mx-auto rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-center text-[#0F172A]">
                  <Upload className="w-5 h-5" />
                </div>

                <div className="space-y-1.5">
                  <p className="font-display text-base font-semibold text-[#0F172A]">
                    Arraste e solte o arquivo aqui, ou clique para buscar
                  </p>
                  <p className="text-sm text-[#64748B]">
                    Aceita Balanço Patrimonial, DRE e Balancetes comparativos ou de exercício único
                  </p>
                </div>

                <div
                  id="formatos"
                  className="pt-3 border-t border-[#F1F5F9] flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs font-medium text-[#475569]"
                >
                  <span>.PDF (Leitura Multimodal)</span>
                  <span aria-hidden="true" className="text-[#CBD5E1]">
                    ·
                  </span>
                  <span>.XLSX / .XLS</span>
                  <span aria-hidden="true" className="text-[#CBD5E1]">
                    ·
                  </span>
                  <span>.CSV</span>
                  <span aria-hidden="true" className="text-[#CBD5E1]">
                    ·
                  </span>
                  <span>.DOCX</span>
                </div>
              </div>
            )}
          </div>

          {error && (
            <div
              role="alert"
              className="mt-4 bg-white border border-[#FECACA] rounded-lg p-4 flex items-start gap-3"
            >
              <AlertCircle className="w-4 h-4 text-[#DC2626] shrink-0 mt-0.5" />
              <div className="flex-1 text-sm text-[#0F172A]">
                <p className="font-semibold text-[#DC2626]">Falha ao processar o arquivo</p>
                <p className="text-[#475569] mt-0.5">{error}</p>
              </div>
              <button
                type="button"
                onClick={onClearError}
                className="text-xs font-medium text-[#64748B] hover:text-[#0F172A] cursor-pointer"
              >
                Fechar
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Methodology & Analytical Architecture Overview */}
      <section
        id="metodologia"
        className="pt-8 border-t border-[#E2E8F0] grid grid-cols-1 md:grid-cols-3 gap-6"
      >
        <div id="modulos" className="bg-white border border-[#E2E8F0] rounded-lg p-6 space-y-2">
          <p className="text-xs font-semibold text-[#64748B]">01. Auditoria & Precisão</p>
          <h2 className="font-display text-base font-semibold text-[#0F172A]">
            Rigor Contábil sem Alucinações
          </h2>
          <p className="text-sm text-[#475569] leading-relaxed">
            Contas ausentes (como Estoques ou Despesas Financeiras) são sinalizadas na barra de
            auditoria e isoladas nos cálculos, preservando a confiabilidade técnica do parecer.
          </p>
        </div>

        <div className="bg-white border border-[#E2E8F0] rounded-lg p-6 space-y-2">
          <p className="text-xs font-semibold text-[#64748B]">02. Diagnóstico Fundamentalista</p>
          <h2 className="font-display text-base font-semibold text-[#0F172A]">
            13 Indicadores com Memória de Cálculo
          </h2>
          <p className="text-sm text-[#475569] leading-relaxed">
            Cobertura integral de Liquidez, Estrutura de Capital e Rentabilidade com exibição da
            fórmula literal e substituição numérica direta do balanço analisado.
          </p>
        </div>

        <div className="bg-white border border-[#E2E8F0] rounded-lg p-6 space-y-2">
          <p className="text-xs font-semibold text-[#64748B]">03. Estresse Financeiro</p>
          <h2 className="font-display text-base font-semibold text-[#0F172A]">
            Simulador Determinístico em Tempo Real
          </h2>
          <p className="text-sm text-[#475569] leading-relaxed">
            Projete variações de receita, elasticidade de custos fixos/variáveis, choques de juros
            (CDI) e amortização de dívida com recálculo instantâneo da cobertura de juros.
          </p>
        </div>
      </section>

      {/* Quick Classroom CTA Strip */}
      <section className="bg-white border border-[#E2E8F0] rounded-lg px-6 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-0.5">
          <h3 className="font-display text-sm font-semibold text-[#0F172A]">
            Teste imediato em sala de aula ou reunião executiva
          </h3>
          <p className="text-xs text-[#64748B]">
            Carregue o balanço comparativo 2024 vs 2025 da Indústria e Comércio Horizonte S.A. para
            explorar todas as abas analíticas.
          </p>
        </div>
        <button
          type="button"
          onClick={onLoadSample}
          disabled={isLoading}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0F172A] hover:text-[#059669] transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          Executar análise de exemplo
          <ArrowRight className="w-4 h-4" />
        </button>
      </section>
    </div>
  );
};
