import React, { useState } from 'react';
import {
  CheckCircle2,
  AlertCircle,
  Eye,
  EyeOff,
  Loader2,
  ShieldCheck,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import type { OpenRouterFallbackConfig } from '../types/financial';

interface TabFallbackOpenRouterProps {
  config: OpenRouterFallbackConfig;
  onChange: React.Dispatch<React.SetStateAction<OpenRouterFallbackConfig>>;
  onBackToWorkspace?: () => void;
  hasAnalysis: boolean;
}

const RECOMMENDED_MODELS: { id: string; label: string; note: string }[] = [
  {
    id: 'openai/gpt-4o-mini',
    label: 'GPT-4o Mini',
    note: 'Rápido e econômico para JSON estruturado',
  },
  {
    id: 'anthropic/claude-3.5-sonnet',
    label: 'Claude 3.5 Sonnet',
    note: 'Alta precisão analítica e síntese executiva',
  },
  {
    id: 'deepseek/deepseek-chat-v3-0324',
    label: 'DeepSeek V3',
    note: 'Excelente custo-benefício em matemática financeira',
  },
  {
    id: 'openai/gpt-4o',
    label: 'GPT-4o',
    note: 'Modelo multimodal completo via OpenRouter',
  },
  {
    id: 'meta-llama/llama-3.3-70b-instruct',
    label: 'Llama 3.3 70B',
    note: 'Modelo aberto de alta capacidade',
  },
];

interface TestConnectionResult {
  ok: boolean;
  label?: string;
  limitRemaining?: number | null;
  isFreeTier?: boolean;
  error?: string;
}

export const TabFallbackOpenRouter: React.FC<TabFallbackOpenRouterProps> = ({
  config,
  onChange,
  onBackToWorkspace,
  hasAnalysis,
}) => {
  const [showKey, setShowKey] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [testResult, setTestResult] = useState<TestConnectionResult | null>(null);

  const isKeyConfigured = config.apiKey.trim().length >= 8;
  const isReady = config.enabled && isKeyConfigured && config.model.trim().length >= 3;

  const handleTestConnection = async () => {
    setIsTesting(true);
    setTestResult(null);
    try {
      const res = await fetch('/api/openrouter/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          apiKey: config.apiKey,
          model: config.model,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setTestResult({
          ok: false,
          error:
            data && typeof data.error === 'string'
              ? data.error
              : `Falha ao validar conexão (HTTP ${res.status}).`,
        });
        return;
      }
      setTestResult({
        ok: true,
        label: data?.label,
        limitRemaining: data?.limitRemaining,
        isFreeTier: data?.isFreeTier,
      });
    } catch (err: unknown) {
      setTestResult({
        ok: false,
        error: err instanceof Error ? err.message : 'Erro de rede ao testar a OpenRouter.',
      });
    } finally {
      setIsTesting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: OpenRouter Fallback Configuration Form */}
        <section className="lg:col-span-7 bg-white border border-[#E2E8F0] rounded-lg p-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#F1F5F9] pb-4">
            <div>
              <p className="text-xs font-medium text-[#64748B]">
                Camada de Contingência · Padrão OpenRouter API
              </p>
              <h2 className="font-display text-lg font-bold text-[#0F172A] mt-0.5">
                Configuração de Fallback Secundário
              </h2>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={config.enabled}
              onClick={() => onChange((prev) => ({ ...prev, enabled: !prev.enabled }))}
              className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-md border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                config.enabled
                  ? 'text-[#059669] bg-[#ECFDF5] border-[#A7F3D0]'
                  : 'text-[#475569] bg-[#F8FAFC] border-[#E2E8F0] hover:text-[#0F172A]'
              }`}
            >
              {config.enabled ? (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Fallback Ativado
                </>
              ) : (
                <>
                  <RefreshCw className="w-3.5 h-3.5" />
                  Fallback Desativado
                </>
              )}
            </button>
          </div>

          {/* 1. OpenRouter API Key */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="openrouter-key" className="text-xs font-semibold text-[#0F172A]">
                Chave de Acesso OpenRouter (API Key)
              </label>
              {config.apiKey && (
                <button
                  type="button"
                  onClick={() => {
                    onChange((prev) => ({ ...prev, apiKey: '' }));
                    setTestResult(null);
                  }}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-[#64748B] hover:text-[#DC2626] cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                  Limpar chave
                </button>
              )}
            </div>

            <div className="relative flex items-center">
              <input
                id="openrouter-key"
                type={showKey ? 'text' : 'password'}
                value={config.apiKey}
                onChange={(e) => {
                  onChange((prev) => ({ ...prev, apiKey: e.target.value }));
                  setTestResult(null);
                }}
                placeholder="sk-or-v1-..."
                autoComplete="off"
                spellCheck={false}
                className="w-full pr-10 pl-3.5 py-2.5 text-xs font-mono-tabular text-[#0F172A] bg-[#F8FAFC] border border-[#E2E8F0] rounded-md focus:outline-none focus:border-[#0F172A]"
              />
              <button
                type="button"
                onClick={() => setShowKey((prev) => !prev)}
                aria-label={showKey ? 'Ocultar chave' : 'Mostrar chave'}
                className="absolute right-2.5 p-1 text-[#64748B] hover:text-[#0F172A] cursor-pointer"
              >
                {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            <p className="text-[11px] text-[#64748B]">
              Mantida exclusivamente na memória desta sessão e enviada via proxy seguro no servidor
              apenas quando o fallback for acionado.
            </p>
          </div>

          {/* 2. Model Selection */}
          <div className="space-y-2.5 pt-3 border-t border-[#F1F5F9]">
            <label htmlFor="openrouter-model" className="text-xs font-semibold text-[#0F172A] block">
              Modelo de IA Secundário (Slug OpenRouter)
            </label>

            <input
              id="openrouter-model"
              type="text"
              value={config.model}
              onChange={(e) => onChange((prev) => ({ ...prev, model: e.target.value }))}
              placeholder="ex: openai/gpt-4o-mini ou anthropic/claude-3.5-sonnet"
              className="w-full px-3.5 py-2.5 text-xs font-mono-tabular text-[#0F172A] bg-[#F8FAFC] border border-[#E2E8F0] rounded-md focus:outline-none focus:border-[#0F172A]"
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
              {RECOMMENDED_MODELS.map((m) => {
                const selected = config.model.trim() === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onChange((prev) => ({ ...prev, model: m.id }))}
                    className={`text-left p-2.5 rounded-md border transition-colors cursor-pointer ${
                      selected
                        ? 'bg-[#F8FAFC] border-[#0F172A]'
                        : 'bg-white border-[#E2E8F0] hover:border-[#94A3B8]'
                    }`}
                  >
                    <p className="text-xs font-semibold text-[#0F172A]">{m.label}</p>
                    <p className="font-mono-tabular text-[11px] text-[#64748B] truncate">{m.id}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3. Inference Parameters */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-3 border-t border-[#F1F5F9]">
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="openrouter-temp" className="font-semibold text-[#0F172A]">
                  Temperatura
                </label>
                <span className="font-mono-tabular font-semibold text-[#0F172A]">
                  {config.temperature.toFixed(2)}
                </span>
              </div>
              <input
                id="openrouter-temp"
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={config.temperature}
                onChange={(e) =>
                  onChange((prev) => ({ ...prev, temperature: Number(e.target.value) }))
                }
                className="w-full finsight-slider"
              />
              <p className="text-[11px] text-[#64748B]">
                Recomendado 0.00 a 0.20 para máxima precisão numérica contábil.
              </p>
            </div>

            <div className="space-y-2">
              <label htmlFor="openrouter-tokens" className="text-xs font-semibold text-[#0F172A] block">
                Limite de Tokens de Saída (max_tokens)
              </label>
              <select
                id="openrouter-tokens"
                value={config.maxTokens}
                onChange={(e) =>
                  onChange((prev) => ({ ...prev, maxTokens: Number(e.target.value) }))
                }
                className="w-full px-3 py-2 text-xs font-mono-tabular text-[#0F172A] bg-[#F8FAFC] border border-[#E2E8F0] rounded-md focus:outline-none focus:border-[#0F172A]"
              >
                <option value={4096}>4.096 tokens</option>
                <option value={8192}>8.192 tokens (Recomendado)</option>
                <option value={12288}>12.288 tokens</option>
                <option value={16384}>16.384 tokens</option>
              </select>
              <p className="text-[11px] text-[#64748B]">
                Garante espaço suficiente para o JSON completo dos 13 indicadores e AH/AV.
              </p>
            </div>
          </div>

          {/* 4. Simulation / Test Mode + Verify Connection */}
          <div className="pt-4 border-t border-[#F1F5F9] space-y-4">
            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={config.simulatePrimaryFailure}
                onChange={(e) =>
                  onChange((prev) => ({ ...prev, simulatePrimaryFailure: e.target.checked }))
                }
                className="mt-0.5 rounded border-[#CBD5E1] text-[#0F172A] focus:ring-[#0F172A]"
              />
              <span className="text-xs text-[#334155] leading-relaxed">
                <strong className="font-semibold text-[#0F172A]">
                  Modo de teste de contingência:
                </strong>{' '}
                simular falha na IA principal na próxima análise para validar o acionamento
                automático da OpenRouter.
              </span>
            </label>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={handleTestConnection}
                disabled={isTesting || !isKeyConfigured}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#0F172A] rounded-md hover:bg-[#1E293B] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                {isTesting ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Validando chave...
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-3.5 h-3.5" />
                    Testar Conexão OpenRouter
                  </>
                )}
              </button>

              {onBackToWorkspace && (
                <button
                  type="button"
                  onClick={onBackToWorkspace}
                  className="px-4 py-2 text-xs font-semibold text-[#0F172A] bg-[#F8FAFC] border border-[#E2E8F0] rounded-md hover:bg-[#F1F5F9] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  {hasAnalysis ? 'Voltar ao Relatório' : 'Ir para Envio de Arquivo'}
                </button>
              )}
            </div>

            {testResult && (
              <div
                role="status"
                className={`p-3.5 rounded-md border flex items-start gap-2.5 text-xs ${
                  testResult.ok
                    ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]'
                    : 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
                }`}
              >
                {testResult.ok ? (
                  <CheckCircle2 className="w-4 h-4 text-[#059669] shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-[#DC2626] shrink-0 mt-0.5" />
                )}
                <div className="space-y-0.5">
                  {testResult.ok ? (
                    <>
                      <p className="font-semibold">
                        Conexão OpenRouter validada ({testResult.label || 'Chave ativa'})
                      </p>
                      <p className="font-mono-tabular">
                        Modelo selecionado: {config.model}
                        {testResult.limitRemaining !== null &&
                        testResult.limitRemaining !== undefined
                          ? ` · Saldo/limite restante: $${Number(testResult.limitRemaining).toFixed(2)}`
                          : testResult.isFreeTier
                          ? ' · Tier gratuito'
                          : ''}
                      </p>
                    </>
                  ) : (
                    <>
                      <p className="font-semibold">Não foi possível validar a OpenRouter</p>
                      <p>{testResult.error}</p>
                    </>
                  )}
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Right Column: Resilience Architecture & Current State Summary */}
        <aside className="lg:col-span-5 space-y-6">
          <div className="bg-white border border-[#E2E8F0] rounded-lg p-6 space-y-4">
            <div className="border-b border-[#F1F5F9] pb-3">
              <h3 className="font-display text-base font-bold text-[#0F172A]">
                Estado da Camada de Contingência
              </h3>
            </div>

            <div className="divide-y divide-[#F1F5F9] text-xs">
              <div className="py-2.5 flex items-center justify-between gap-3">
                <span className="text-[#64748B]">Status do Fallback</span>
                <span
                  className={`font-semibold ${
                    isReady ? 'text-[#059669]' : 'text-[#D97706]'
                  }`}
                >
                  {isReady
                    ? 'Pronto para contingência automática'
                    : config.enabled
                    ? 'Aguardando chave e modelo válidos'
                    : 'Desativado'}
                </span>
              </div>

              <div className="py-2.5 flex items-center justify-between gap-3">
                <span className="text-[#64748B]">IA Principal</span>
                <span className="font-mono-tabular font-medium text-[#0F172A]">
                  Gemini (Padrão)
                </span>
              </div>

              <div className="py-2.5 flex items-center justify-between gap-3">
                <span className="text-[#64748B]">IA Secundária (Fallback)</span>
                <span className="font-mono-tabular font-medium text-[#0F172A] truncate max-w-[210px]">
                  {config.model.trim() || 'Não definido'}
                </span>
              </div>

              <div className="py-2.5 flex items-center justify-between gap-3">
                <span className="text-[#64748B]">Chave OpenRouter</span>
                <span className="font-mono-tabular font-medium text-[#0F172A]">
                  {isKeyConfigured ? 'Configurada em memória' : 'Não informada'}
                </span>
              </div>
            </div>
          </div>

          <div className="bg-white border border-[#E2E8F0] rounded-lg p-6 space-y-4">
            <h3 className="font-display text-sm font-bold text-[#0F172A]">
              Como funciona a recuperação automática
            </h3>
            <ol className="space-y-3 text-xs text-[#475569] leading-relaxed list-decimal pl-4">
              <li>
                <strong className="text-[#0F172A]">Execução primária:</strong> toda demonstração
                enviada é processada inicialmente pela IA principal com schema contábil estrito.
              </li>
              <li>
                <strong className="text-[#0F172A]">Detecção transparente:</strong> em caso de
                erro de execução, indisponibilidade (503), cota excedida (429) ou falha de
                julgamento estruturado, o servidor redireciona automaticamente para a OpenRouter.
              </li>
              <li>
                <strong className="text-[#0F172A]">Experiência contínua:</strong> os dados
                retornam padronizados no mesmo contrato JSON para todas as abas (Resumo,
                Indicadores, Destaques, Simulador e Exportação PDF), indicando discretamente na
                faixa de auditoria qual provedor respondeu.
              </li>
            </ol>
          </div>
        </aside>
      </div>
    </div>
  );
};
