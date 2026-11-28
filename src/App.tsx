import { useEffect, useState } from 'react';
import { Header, type ActiveTab } from './components/Header';
import { UploadWorkspace } from './components/UploadWorkspace';
import { DataAuditBar } from './components/DataAuditBar';
import { TabResumoExecutivo } from './components/TabResumoExecutivo';
import { TabIndicadores } from './components/TabIndicadores';
import { TabDestaques } from './components/TabDestaques';
import { TabSimulador } from './components/TabSimulador';
import { TabFallbackOpenRouter } from './components/TabFallbackOpenRouter';
import { parseFinancialFile } from './utils/fileParser';
import { DEFAULT_SIMULATOR_PARAMS, type SimulatorParams } from './utils/simulator';
import { SAMPLE_COMPANY_NAME, SAMPLE_STATEMENT_TEXT } from './data/sampleStatements';
import type {
  AnalyzeRequestPayload,
  FinancialAnalysisResult,
  OpenRouterFallbackConfig,
} from './types/financial';

const TABS: { id: ActiveTab; label: string }[] = [
  { id: 'resumo', label: '1. Resumo Técnico Executivo' },
  { id: 'indicadores', label: '2. Indicadores Fundamentalistas' },
  { id: 'destaques', label: '3. Destaques e Atenção' },
  { id: 'simulador', label: '4. Simulador de Sensibilidade' },
  { id: 'fallback', label: '5. Fallback OpenRouter' },
];

const PREFS_STORAGE_KEY = 'finsight_openrouter_prefs_v1';

const DEFAULT_FALLBACK_CONFIG: OpenRouterFallbackConfig = {
  enabled: false,
  apiKey: '',
  model: 'openai/gpt-4o-mini',
  temperature: 0.1,
  maxTokens: 8192,
  simulatePrimaryFailure: false,
};

function loadSavedFallbackPrefs(): OpenRouterFallbackConfig {
  try {
    const raw = window.localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return DEFAULT_FALLBACK_CONFIG;
    const parsed = JSON.parse(raw) as Partial<OpenRouterFallbackConfig>;
    return {
      enabled: Boolean(parsed.enabled),
      apiKey: '', // Never persist secret API keys in localStorage
      model: typeof parsed.model === 'string' && parsed.model.trim() ? parsed.model : DEFAULT_FALLBACK_CONFIG.model,
      temperature:
        typeof parsed.temperature === 'number' && parsed.temperature >= 0 && parsed.temperature <= 1
          ? parsed.temperature
          : DEFAULT_FALLBACK_CONFIG.temperature,
      maxTokens:
        typeof parsed.maxTokens === 'number' && parsed.maxTokens >= 2048
          ? parsed.maxTokens
          : DEFAULT_FALLBACK_CONFIG.maxTokens,
      simulatePrimaryFailure: false,
    };
  } catch {
    return DEFAULT_FALLBACK_CONFIG;
  }
}

export default function App() {
  const [analysis, setAnalysis] = useState<FinancialAnalysisResult | null>(null);
  const [activeTab, setActiveTab] = useState<ActiveTab>('resumo');
  const [preAnalysisView, setPreAnalysisView] = useState<'upload' | 'fallback'>('upload');
  const [simulatorParams, setSimulatorParams] = useState<SimulatorParams>(DEFAULT_SIMULATOR_PARAMS);
  const [openRouterConfig, setOpenRouterConfig] = useState<OpenRouterFallbackConfig>(loadSavedFallbackPrefs);
  const [isLoading, setIsLoading] = useState(false);
  const [loadingStage, setLoadingStage] = useState('');
  const [error, setError] = useState<string | null>(null);

  // Persist non-sensitive OpenRouter model/parameter preferences only (never the API key)
  useEffect(() => {
    try {
      const nonSecretPrefs = {
        enabled: openRouterConfig.enabled,
        model: openRouterConfig.model,
        temperature: openRouterConfig.temperature,
        maxTokens: openRouterConfig.maxTokens,
      };
      window.localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(nonSecretPrefs));
    } catch {
      // Ignore storage errors
    }
  }, [
    openRouterConfig.enabled,
    openRouterConfig.model,
    openRouterConfig.temperature,
    openRouterConfig.maxTokens,
  ]);

  const isFallbackReady =
    openRouterConfig.enabled &&
    openRouterConfig.apiKey.trim().length >= 8 &&
    openRouterConfig.model.trim().length >= 3;

  const runAnalysisRequest = async (payload: AnalyzeRequestPayload) => {
    setIsLoading(true);
    setError(null);
    setPreAnalysisView('upload');
    try {
      setLoadingStage(
        isFallbackReady
          ? `Analisando "${payload.fileName}" (contingência OpenRouter ativa)...`
          : `Analisando "${payload.fileName}" com metodologia CPC / Assaf Neto...`
      );
      const res = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...payload,
          fallbackConfig: isFallbackReady ? openRouterConfig : undefined,
        }),
      });

      const data = await res.json().catch(() => null);
      if (!res.ok) {
        let msg = `Erro no servidor ao analisar o documento (HTTP ${res.status}).`;
        if (data && typeof data.error === 'string') {
          msg = data.error;
        } else if (res.status === 413) {
          msg =
            'O arquivo PDF enviado excedeu o limite de tamanho da requisição (4,5 MB na Vercel). Converta ou reduza o PDF, ou envie os dados em Excel (.xlsx) / CSV.';
        } else if (res.status === 504) {
          msg =
            'O tempo limite de processamento no servidor expirou (HTTP 504). Tente novamente ou utilize um arquivo menor.';
        }
        throw new Error(msg);
      }

      setAnalysis(data as FinancialAnalysisResult);
      setSimulatorParams(DEFAULT_SIMULATOR_PARAMS);
      setActiveTab('resumo');
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Erro inesperado ao processar a demonstração financeira.';
      setError(msg);
    } finally {
      setIsLoading(false);
      setLoadingStage('');
    }
  };

  const handleFileSelected = async (file: File) => {
    setError(null);
    setIsLoading(true);
    setLoadingStage(`Lendo e estruturando "${file.name}"...`);

    try {
      const payload = await parseFinancialFile(file);
      await runAnalysisRequest(payload);
    } catch (err: unknown) {
      setIsLoading(false);
      setLoadingStage('');
      const msg =
        err instanceof Error
          ? err.message
          : 'Não foi possível ler o arquivo selecionado.';
      setError(msg);
    }
  };

  const handleLoadSample = async () => {
    await runAnalysisRequest({
      fileName: `${SAMPLE_COMPANY_NAME}.md`,
      mimeType: 'text/markdown',
      mode: 'text',
      extractedText: SAMPLE_STATEMENT_TEXT,
    });
  };

  const handleReset = () => {
    setAnalysis(null);
    setActiveTab('resumo');
    setPreAnalysisView('upload');
    setSimulatorParams(DEFAULT_SIMULATOR_PARAMS);
    setError(null);
    setIsLoading(false);
    setLoadingStage('');
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#0F172A]">
      <Header
        hasAnalysis={analysis !== null}
        activeTab={activeTab}
        preAnalysisView={preAnalysisView}
        onSelectPreAnalysisView={setPreAnalysisView}
        onSelectTab={setActiveTab}
        onReset={handleReset}
        onLoadSample={handleLoadSample}
        isLoading={isLoading}
      />

      <main className="flex-1">
        {!analysis ? (
          <>
            {/* Mobile-friendly view switch between Upload and OpenRouter Fallback Config */}
            <div className="max-w-[1200px] mx-auto px-4 sm:px-6 pt-6 md:hidden">
              <div className="flex items-center gap-1 p-1 bg-[#F1F5F9] border border-[#E2E8F0] rounded-lg">
                <button
                  type="button"
                  onClick={() => setPreAnalysisView('upload')}
                  className={`flex-1 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                    preAnalysisView === 'upload'
                      ? 'bg-white text-[#0F172A] shadow-xs border border-[#E2E8F0]'
                      : 'text-[#64748B]'
                  }`}
                >
                  Analisador
                </button>
                <button
                  type="button"
                  onClick={() => setPreAnalysisView('fallback')}
                  className={`flex-1 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                    preAnalysisView === 'fallback'
                      ? 'bg-white text-[#0F172A] shadow-xs border border-[#E2E8F0]'
                      : 'text-[#64748B]'
                  }`}
                >
                  Fallback OpenRouter
                </button>
              </div>
            </div>

            {preAnalysisView === 'fallback' ? (
              <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8">
                <TabFallbackOpenRouter
                  config={openRouterConfig}
                  onChange={setOpenRouterConfig}
                  onBackToWorkspace={() => setPreAnalysisView('upload')}
                  hasAnalysis={false}
                />
              </div>
            ) : (
              <UploadWorkspace
                onFileSelected={handleFileSelected}
                onLoadSample={handleLoadSample}
                isLoading={isLoading}
                loadingStage={loadingStage}
                error={error}
                onClearError={() => setError(null)}
              />
            )}
          </>
        ) : (
          <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
            {/* Extracted Data Audit Bar */}
            <DataAuditBar analysis={analysis} simulatorParams={simulatorParams} />

            {/* 5-Tab Workspace Navigation */}
            <div
              role="tablist"
              aria-label="Módulos de Análise Fundamentalista e IA"
              className="flex items-center gap-1 p-1 bg-[#F1F5F9] border border-[#E2E8F0] rounded-lg overflow-x-auto"
            >
              {TABS.map((tab) => {
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setActiveTab(tab.id)}
                    className={`flex-1 min-w-fit px-4 py-2 text-xs sm:text-sm font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isActive
                        ? 'bg-white text-[#0F172A] shadow-xs border border-[#E2E8F0]'
                        : 'text-[#64748B] hover:text-[#0F172A] border border-transparent'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {/* Active Tab Panel */}
            <div role="tabpanel">
              {activeTab === 'resumo' && <TabResumoExecutivo analysis={analysis} />}
              {activeTab === 'indicadores' && <TabIndicadores analysis={analysis} />}
              {activeTab === 'destaques' && <TabDestaques analysis={analysis} />}
              {activeTab === 'simulador' && (
                <TabSimulador
                  analysis={analysis}
                  params={simulatorParams}
                  setParams={setSimulatorParams}
                />
              )}
              {activeTab === 'fallback' && (
                <TabFallbackOpenRouter
                  config={openRouterConfig}
                  onChange={setOpenRouterConfig}
                  onBackToWorkspace={() => setActiveTab('resumo')}
                  hasAnalysis={true}
                />
              )}
            </div>
          </div>
        )}
      </main>

      <footer className="border-t border-[#E2E8F0] bg-white mt-12">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#64748B]">
          <span>FinSight Contábil AI · Metodologia CPC 00/26 e Análise Fundamentalista</span>
          <span>Uso analítico e educacional · Verifique sempre os saldos na faixa de auditoria</span>
        </div>
      </footer>
    </div>
  );
}
