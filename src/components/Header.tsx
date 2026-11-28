import React from 'react';

export type ActiveTab = 'resumo' | 'indicadores' | 'destaques' | 'simulador' | 'fallback';

interface HeaderProps {
  hasAnalysis: boolean;
  activeTab: ActiveTab;
  preAnalysisView: 'upload' | 'fallback';
  onSelectPreAnalysisView: (view: 'upload' | 'fallback') => void;
  onSelectTab: (tab: ActiveTab) => void;
  onReset: () => void;
  onLoadSample: () => void;
  isLoading: boolean;
}

const TAB_ITEMS: { id: ActiveTab; label: string }[] = [
  { id: 'resumo', label: 'Resumo Executivo' },
  { id: 'indicadores', label: 'Indicadores' },
  { id: 'destaques', label: 'Destaques e Riscos' },
  { id: 'simulador', label: 'Simulador' },
  { id: 'fallback', label: 'Fallback IA' },
];

export const Header: React.FC<HeaderProps> = ({
  hasAnalysis,
  activeTab,
  preAnalysisView,
  onSelectPreAnalysisView,
  onSelectTab,
  onReset,
  onLoadSample,
  isLoading,
}) => {
  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-[#E2E8F0]">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Brand wordmark (single line, no attached pills) */}
        <button
          type="button"
          onClick={onReset}
          className="text-left font-display text-lg font-bold tracking-tight text-[#0F172A] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0F172A]"
        >
          FinSight Contábil AI
        </button>

        {/* Zone 2: Concise single-line navigation */}
        <nav className="hidden md:flex items-center gap-6" aria-label="Navegação principal">
          {hasAnalysis ? (
            TAB_ITEMS.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className={`py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                    isActive
                      ? 'text-[#0F172A] border-[#0F172A]'
                      : 'text-[#64748B] border-transparent hover:text-[#0F172A]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })
          ) : (
            <>
              <button
                type="button"
                onClick={() => onSelectPreAnalysisView('upload')}
                className={`py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                  preAnalysisView === 'upload'
                    ? 'text-[#0F172A] border-[#0F172A]'
                    : 'text-[#64748B] border-transparent hover:text-[#0F172A]'
                }`}
              >
                Analisador
              </button>
              <a
                href="#metodologia"
                onClick={() => onSelectPreAnalysisView('upload')}
                className="text-sm font-medium text-[#64748B] hover:text-[#0F172A] transition-colors whitespace-nowrap shrink-0"
              >
                Metodologia
              </a>
              <a
                href="#formatos"
                onClick={() => onSelectPreAnalysisView('upload')}
                className="text-sm font-medium text-[#64748B] hover:text-[#0F172A] transition-colors whitespace-nowrap shrink-0"
              >
                Formatos Aceitos
              </a>
              <button
                type="button"
                onClick={() => onSelectPreAnalysisView('fallback')}
                className={`py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                  preAnalysisView === 'fallback'
                    ? 'text-[#0F172A] border-[#0F172A]'
                    : 'text-[#64748B] border-transparent hover:text-[#0F172A]'
                }`}
              >
                Fallback OpenRouter
              </button>
            </>
          )}
        </nav>

        {/* Zone 3: Primary action */}
        <div className="flex items-center shrink-0">
          {hasAnalysis ? (
            <button
              type="button"
              onClick={onReset}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#0F172A] rounded-lg hover:bg-[#1E293B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Nova Análise
            </button>
          ) : (
            <button
              type="button"
              onClick={onLoadSample}
              disabled={isLoading}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#0F172A] rounded-lg hover:bg-[#1E293B] disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Carregar Exemplo
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
