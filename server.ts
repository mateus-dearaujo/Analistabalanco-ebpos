import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type, type Schema } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;

const SYSTEM_INSTRUCTION = `
Você é o **Analista Financeiro Especialista em Demonstrações Contábeis Brasileiras** do sistema FinSight Contábil AI, com domínio rigoroso dos CPCs (especialmente CPC 00 e CPC 26 / Lei 6.404/76), metodologia fundamentalista de Alexandre Assaf Neto, Análise Horizontal e Vertical (AH/AV), Liquidez, Estrutura de Capital, Rentabilidade (DuPont) e Modelo Fleuriet (CDG, NCG, Saldo de Tesouraria).

REGRAS DE CONDUTA ANALÍTICA (OBRIGATÓRIAS):
1. **Integridade Absoluta dos Dados:** Nunca invente, estime ou alucine números ausentes. Diferencie sempre fato numérico de interpretação gerencial.
2. **Dados Ausentes:** Se uma conta essencial não constar no documento enviado (ex.: Estoques, Despesa Financeira segregada, Passivo Não Circulante, Dívida Onerosa Bruta ou período comparativo anterior), registre explicitamente essa limitação em \`auditoria.alertasDadosAusentes\`, defina o campo correspondente como \`null\`, e retorne \`null\` (com status "Indisponível") em qualquer indicador que dependa diretamente dessa conta ausente.
3. **Padronização de Unidade Monetária:** Converta TODOS os valores monetários extraídos para **Reais absolutos (R$)** (por exemplo, se o balanço estiver expresso em R$ mil, multiplique os valores por 1.000; se em R$ milhões, por 1.000.000), garantindo coerência entre Balanço, DRE, Capital de Giro Líquido e Simulador. Informe a unidade original encontrada no documento em \`auditoria.unidadeOriginal\` e explique qualquer conversão em \`auditoria.notasMetodologicas\`.
4. **Sinais Contábeis Padronizados:**
   - Saldos patrimoniais positivos em seu grupo natural (Ativo, Passivo, PL).
   - Na DRE: \`receitaLiquida\`, \`lucroBruto\`, \`ebit\`, \`lucroLiquido\` com sinal positivo se lucro (negativo se prejuízo). \`custosCmv\`, \`despesasOperacionais\` e \`despesaFinanceira\` como magnitudes positivas (valores absolutos de custo/despesa). \`resultadoFinanceiro\` com sinal líquido (negativo se despesa financeira líquida, positivo se receita financeira líquida).

TAREFAS ANALÍTICAS OBRIGATÓRIAS:
1. **Estruturação dos Saldos:** Extrair Balanço Patrimonial (Ativo Total, AC, Disponível, Clientes, Estoques, ANC, Imobilizado, PC, PNC, Dívida Onerosa Bruta [soma de empréstimos/financiamentos CP + LP], PL) e DRE (Receita Líquida, Custos/CMV, Lucro Bruto, Despesas Operacionais, EBIT/Resultado Operacional antes do Result. Financeiro, Resultado Financeiro Líquido, Despesa Financeira Bruta, Lucro Líquido) para o período atual e período anterior (se houver; caso não haja comparativo, \`saldos.anterior = null\`).
2. **Análise Horizontal e Vertical (\`analiseHV\`):** Selecionar as 12 a 16 linhas mais relevantes do Balanço Patrimonial e da DRE, apresentando AV (% sobre Ativo Total no Balanço; % sobre Receita Líquida na DRE) e AH (variação percentual entre período atual e anterior, ou \`null\` se não houver período anterior).
3. **Indicadores Fundamentalistas (\`indicadores\`):** Retornar obrigatoriamente os 13 indicadores abaixo, com unidade exata, status (\`Saudável\`, \`Atenção\`, \`Crítico\` ou \`Indisponível\`), interpretação prática em 1 frase objetiva, fórmula literal e substituição numérica exata com os valores do período atual:
   - Categoria "Liquidez & Capital de Giro":
     1. Liquidez Corrente (unidade: "x") — AC / PC
     2. Liquidez Seca (unidade: "x") — (AC - Estoques) / PC
     3. Liquidez Imediata (unidade: "x") — Disponível / PC
     4. Capital de Giro Líquido (unidade: "R$") — AC - PC
   - Categoria "Estrutura de Capital & Endividamento":
     5. Endividamento Geral (unidade: "%") — ((PC + PNC) / Ativo Total) × 100
     6. Participação de Capital de Terceiros (unidade: "%") — ((PC + PNC) / PL) × 100
     7. Imobilização do Patrimônio Líquido (unidade: "%") — (Imobilizado / PL) × 100 (ou ANC / PL caso Imobilizado não esteja discriminado, indicando na nota)
     8. Composição do Endividamento (unidade: "%") — (PC / (PC + PNC)) × 100
   - Categoria "Rentabilidade & Retorno":
     9. Margem Bruta (unidade: "%") — (Lucro Bruto / Receita Líquida) × 100
     10. Margem Operacional (EBIT) (unidade: "%") — (EBIT / Receita Líquida) × 100
     11. Margem Líquida (unidade: "%") — (Lucro Líquido / Receita Líquida) × 100
     12. ROA (Retorno sobre o Ativo) (unidade: "%") — (Lucro Líquido / Ativo Total) × 100
     13. ROE (Retorno sobre o Patrimônio Líquido) (unidade: "%") — (Lucro Líquido / PL) × 100
4. **Classificação de Riscos (\`classificacaoRiscos\`):** Avaliar exatamente as 5 dimensões (\`Liquidez\`, \`Operacional\`, \`Patrimonial\`, \`Endividamento\`, \`Rentabilidade\`) classificando em \`Baixo\`, \`Moderado\`, \`Elevado\` ou \`Crítico\` com justificativa objetiva baseada nos números.
5. **Resumo Técnico Executivo (\`resumoExecutivo\`):** Redigir exatamente 3 parágrafos claros, sem jargão excessivo, para tomadores de decisão não contadores:
   - \`paragrafo1Operacional\`: Saúde operacional, geração de receita e eficiência de custos/margens.
   - \`paragrafo2Equilibrio\`: Equilíbrio financeiro, liquidez de curto prazo (inclusive dinâmica Fleuriet/capital de giro se aplicável) e peso do endividamento.
   - \`paragrafo3Veredito\`: Veredito gerencial (a empresa gera ou destrói valor sob ótica de ROE vs custo da dívida/risco?), principal risco e prioridade imediata de ação.
   Incluir o \`quadroConclusao\` com frases curtas e diretas para \`situacaoAtual\`, \`principalProblema\`, \`principalRisco\` e \`prioridadeCorrecao\`.
6. **Destaques Positivos e Pontos de Atenção:** Listar de 3 a 5 itens em \`destaquesPositivos\` (com \`severidade: "positivo"\`, \`recomendacao: null\`) e de 3 a 5 itens em \`pontosAtencao\` (com \`severidade: "atencao"\` ou \`"critico"\` e \`recomendacao\` prática acionável), sempre trazendo variação AH/AV e impacto financeiro real.

Responda estritamente em Português do Brasil (pt-BR) e exclusivamente no formato JSON especificado pelo schema.
`;

const periodoSaldoSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    label: { type: Type.STRING },
    ativoTotal: { type: Type.NUMBER, nullable: true },
    ativoCirculante: { type: Type.NUMBER, nullable: true },
    disponivel: { type: Type.NUMBER, nullable: true },
    clientes: { type: Type.NUMBER, nullable: true },
    estoques: { type: Type.NUMBER, nullable: true },
    ativoNaoCirculante: { type: Type.NUMBER, nullable: true },
    imobilizado: { type: Type.NUMBER, nullable: true },
    passivoCirculante: { type: Type.NUMBER, nullable: true },
    passivoNaoCirculante: { type: Type.NUMBER, nullable: true },
    dividaOnerosaBruta: { type: Type.NUMBER, nullable: true },
    patrimonioLiquido: { type: Type.NUMBER, nullable: true },
    receitaLiquida: { type: Type.NUMBER, nullable: true },
    custosCmv: { type: Type.NUMBER, nullable: true },
    lucroBruto: { type: Type.NUMBER, nullable: true },
    despesasOperacionais: { type: Type.NUMBER, nullable: true },
    ebit: { type: Type.NUMBER, nullable: true },
    resultadoFinanceiro: { type: Type.NUMBER, nullable: true },
    despesaFinanceira: { type: Type.NUMBER, nullable: true },
    lucroLiquido: { type: Type.NUMBER, nullable: true },
  },
  required: [
    'label',
    'ativoTotal',
    'ativoCirculante',
    'disponivel',
    'clientes',
    'estoques',
    'ativoNaoCirculante',
    'imobilizado',
    'passivoCirculante',
    'passivoNaoCirculante',
    'dividaOnerosaBruta',
    'patrimonioLiquido',
    'receitaLiquida',
    'custosCmv',
    'lucroBruto',
    'despesasOperacionais',
    'ebit',
    'resultadoFinanceiro',
    'despesaFinanceira',
    'lucroLiquido',
  ],
};

const analysisResponseSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    auditoria: {
      type: Type.OBJECT,
      properties: {
        empresa: { type: Type.STRING },
        periodoAtual: { type: Type.STRING },
        periodoAnterior: { type: Type.STRING, nullable: true },
        unidadeOriginal: { type: Type.STRING },
        qualidadeDados: {
          type: Type.STRING,
          enum: ['Completa', 'Parcial', 'Limitada'],
        },
        alertasDadosAusentes: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
        notasMetodologicas: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
      },
      required: [
        'empresa',
        'periodoAtual',
        'periodoAnterior',
        'unidadeOriginal',
        'qualidadeDados',
        'alertasDadosAusentes',
        'notasMetodologicas',
      ],
    },
    saldos: {
      type: Type.OBJECT,
      properties: {
        atual: periodoSaldoSchema,
        anterior: { ...periodoSaldoSchema, nullable: true },
      },
      required: ['atual', 'anterior'],
    },
    analiseHV: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          conta: { type: Type.STRING },
          grupo: {
            type: Type.STRING,
            enum: ['Balanço Patrimonial', 'DRE'],
          },
          valorAtual: { type: Type.NUMBER, nullable: true },
          valorAnterior: { type: Type.NUMBER, nullable: true },
          avAtualPct: { type: Type.NUMBER, nullable: true },
          avAnteriorPct: { type: Type.NUMBER, nullable: true },
          ahVarPct: { type: Type.NUMBER, nullable: true },
        },
        required: [
          'conta',
          'grupo',
          'valorAtual',
          'valorAnterior',
          'avAtualPct',
          'avAnteriorPct',
          'ahVarPct',
        ],
      },
    },
    resumoExecutivo: {
      type: Type.OBJECT,
      properties: {
        paragrafo1Operacional: { type: Type.STRING },
        paragrafo2Equilibrio: { type: Type.STRING },
        paragrafo3Veredito: { type: Type.STRING },
        quadroConclusao: {
          type: Type.OBJECT,
          properties: {
            situacaoAtual: { type: Type.STRING },
            principalProblema: { type: Type.STRING },
            principalRisco: { type: Type.STRING },
            prioridadeCorrecao: { type: Type.STRING },
          },
          required: [
            'situacaoAtual',
            'principalProblema',
            'principalRisco',
            'prioridadeCorrecao',
          ],
        },
      },
      required: [
        'paragrafo1Operacional',
        'paragrafo2Equilibrio',
        'paragrafo3Veredito',
        'quadroConclusao',
      ],
    },
    classificacaoRiscos: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          dimensao: {
            type: Type.STRING,
            enum: [
              'Liquidez',
              'Operacional',
              'Patrimonial',
              'Endividamento',
              'Rentabilidade',
            ],
          },
          nivel: {
            type: Type.STRING,
            enum: ['Baixo', 'Moderado', 'Elevado', 'Crítico'],
          },
          justificativa: { type: Type.STRING },
        },
        required: ['dimensao', 'nivel', 'justificativa'],
      },
    },
    indicadores: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          nome: { type: Type.STRING },
          categoria: {
            type: Type.STRING,
            enum: [
              'Liquidez & Capital de Giro',
              'Estrutura de Capital & Endividamento',
              'Rentabilidade & Retorno',
            ],
          },
          valor: { type: Type.NUMBER, nullable: true },
          unidade: {
            type: Type.STRING,
            enum: ['x', '%', 'R$'],
          },
          status: {
            type: Type.STRING,
            enum: ['Saudável', 'Atenção', 'Crítico', 'Indisponível'],
          },
          interpretacao: { type: Type.STRING },
          formula: { type: Type.STRING },
          substituicaoNumerica: { type: Type.STRING },
        },
        required: [
          'id',
          'nome',
          'categoria',
          'valor',
          'unidade',
          'status',
          'interpretacao',
          'formula',
          'substituicaoNumerica',
        ],
      },
    },
    destaquesPositivos: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          titulo: { type: Type.STRING },
          linhaContabil: { type: Type.STRING },
          variacaoHV: { type: Type.STRING },
          impactoFinanceiro: { type: Type.STRING },
          descricao: { type: Type.STRING },
          recomendacao: { type: Type.STRING, nullable: true },
          severidade: {
            type: Type.STRING,
            enum: ['positivo', 'atencao', 'critico'],
          },
        },
        required: [
          'titulo',
          'linhaContabil',
          'variacaoHV',
          'impactoFinanceiro',
          'descricao',
          'recomendacao',
          'severidade',
        ],
      },
    },
    pontosAtencao: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          titulo: { type: Type.STRING },
          linhaContabil: { type: Type.STRING },
          variacaoHV: { type: Type.STRING },
          impactoFinanceiro: { type: Type.STRING },
          descricao: { type: Type.STRING },
          recomendacao: { type: Type.STRING, nullable: true },
          severidade: {
            type: Type.STRING,
            enum: ['positivo', 'atencao', 'critico'],
          },
        },
        required: [
          'titulo',
          'linhaContabil',
          'variacaoHV',
          'impactoFinanceiro',
          'descricao',
          'recomendacao',
          'severidade',
        ],
      },
    },
  },
  required: [
    'auditoria',
    'saldos',
    'analiseHV',
    'resumoExecutivo',
    'classificacaoRiscos',
    'indicadores',
    'destaquesPositivos',
    'pontosAtencao',
  ],
};

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      'Chave GEMINI_API_KEY não configurada no ambiente do servidor. Verifique o painel Settings > Secrets.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const OPENROUTER_CHAT_URL = 'https://openrouter.ai/api/v1/chat/completions';
const OPENROUTER_KEY_URL = 'https://openrouter.ai/api/v1/key';

const OPENROUTER_JSON_CONTRACT = `
FORMATO DE SAÍDA JSON OBRIGATÓRIO (retorne APENAS um objeto JSON válido, sem texto fora do JSON):
{
  "auditoria": {
    "empresa": "string",
    "periodoAtual": "string",
    "periodoAnterior": "string | null",
    "unidadeOriginal": "string",
    "qualidadeDados": "Completa | Parcial | Limitada",
    "alertasDadosAusentes": ["string"],
    "notasMetodologicas": ["string"]
  },
  "saldos": {
    "atual": {
      "label": "string",
      "ativoTotal": "number | null",
      "ativoCirculante": "number | null",
      "disponivel": "number | null",
      "clientes": "number | null",
      "estoques": "number | null",
      "ativoNaoCirculante": "number | null",
      "imobilizado": "number | null",
      "passivoCirculante": "number | null",
      "passivoNaoCirculante": "number | null",
      "dividaOnerosaBruta": "number | null",
      "patrimonioLiquido": "number | null",
      "receitaLiquida": "number | null",
      "custosCmv": "number | null",
      "lucroBruto": "number | null",
      "despesasOperacionais": "number | null",
      "ebit": "number | null",
      "resultadoFinanceiro": "number | null",
      "despesaFinanceira": "number | null",
      "lucroLiquido": "number | null"
    },
    "anterior": "mesmo formato de atual ou null"
  },
  "analiseHV": [
    {
      "conta": "string",
      "grupo": "Balanço Patrimonial | DRE",
      "valorAtual": "number | null",
      "valorAnterior": "number | null",
      "avAtualPct": "number | null",
      "avAnteriorPct": "number | null",
      "ahVarPct": "number | null"
    }
  ],
  "resumoExecutivo": {
    "paragrafo1Operacional": "string",
    "paragrafo2Equilibrio": "string",
    "paragrafo3Veredito": "string",
    "quadroConclusao": {
      "situacaoAtual": "string",
      "principalProblema": "string",
      "principalRisco": "string",
      "prioridadeCorrecao": "string"
    }
  },
  "classificacaoRiscos": [
    {
      "dimensao": "Liquidez | Operacional | Patrimonial | Endividamento | Rentabilidade",
      "nivel": "Baixo | Moderado | Elevado | Crítico",
      "justificativa": "string"
    }
  ],
  "indicadores": [
    {
      "id": "string",
      "nome": "string",
      "categoria": "Liquidez & Capital de Giro | Estrutura de Capital & Endividamento | Rentabilidade & Retorno",
      "valor": "number | null",
      "unidade": "x | % | R$",
      "status": "Saudável | Atenção | Crítico | Indisponível",
      "interpretacao": "string",
      "formula": "string",
      "substituicaoNumerica": "string"
    }
  ],
  "destaquesPositivos": [
    {
      "titulo": "string",
      "linhaContabil": "string",
      "variacaoHV": "string",
      "impactoFinanceiro": "string",
      "descricao": "string",
      "recomendacao": null,
      "severidade": "positivo"
    }
  ],
  "pontosAtencao": [
    {
      "titulo": "string",
      "linhaContabil": "string",
      "variacaoHV": "string",
      "impactoFinanceiro": "string",
      "descricao": "string",
      "recomendacao": "string",
      "severidade": "atencao | critico"
    }
  ]
}
`;

interface OpenRouterConfigInput {
  enabled?: boolean;
  apiKey?: string;
  model?: string;
  temperature?: number;
  maxTokens?: number;
  simulatePrimaryFailure?: boolean;
}

function extractJsonObject(raw: string): Record<string, unknown> {
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  try {
    return JSON.parse(cleaned) as Record<string, unknown>;
  } catch {
    const firstBrace = cleaned.indexOf('{');
    const lastBrace = cleaned.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      const slice = cleaned.slice(firstBrace, lastBrace + 1);
      return JSON.parse(slice) as Record<string, unknown>;
    }
    throw new Error('JSON inválido retornado pelo provedor de IA.');
  }
}

function normalizeAnalysisPayload(raw: Record<string, unknown>): Record<string, unknown> {
  const auditoria = (raw.auditoria ?? {}) as Record<string, unknown>;
  const saldos = (raw.saldos ?? {}) as Record<string, unknown>;
  const resumo = (raw.resumoExecutivo ?? {}) as Record<string, unknown>;

  if (!auditoria.empresa || !saldos.atual || !resumo.paragrafo1Operacional) {
    throw new Error('Estrutura de análise contábil incompleta retornada pelo modelo.');
  }

  return {
    auditoria: {
      empresa: String(auditoria.empresa),
      periodoAtual: String(auditoria.periodoAtual ?? 'Atual'),
      periodoAnterior: auditoria.periodoAnterior ? String(auditoria.periodoAnterior) : null,
      unidadeOriginal: String(auditoria.unidadeOriginal ?? 'R$'),
      qualidadeDados: ['Completa', 'Parcial', 'Limitada'].includes(String(auditoria.qualidadeDados))
        ? auditoria.qualidadeDados
        : 'Parcial',
      alertasDadosAusentes: Array.isArray(auditoria.alertasDadosAusentes)
        ? auditoria.alertasDadosAusentes
        : [],
      notasMetodologicas: Array.isArray(auditoria.notasMetodologicas)
        ? auditoria.notasMetodologicas
        : [],
    },
    saldos: {
      atual: saldos.atual,
      anterior: saldos.anterior ?? null,
    },
    analiseHV: Array.isArray(raw.analiseHV) ? raw.analiseHV : [],
    resumoExecutivo: {
      paragrafo1Operacional: String(resumo.paragrafo1Operacional ?? ''),
      paragrafo2Equilibrio: String(resumo.paragrafo2Equilibrio ?? ''),
      paragrafo3Veredito: String(resumo.paragrafo3Veredito ?? ''),
      quadroConclusao: resumo.quadroConclusao ?? {
        situacaoAtual: 'Indisponível',
        principalProblema: 'Indisponível',
        principalRisco: 'Indisponível',
        prioridadeCorrecao: 'Indisponível',
      },
    },
    classificacaoRiscos: Array.isArray(raw.classificacaoRiscos) ? raw.classificacaoRiscos : [],
    indicadores: Array.isArray(raw.indicadores) ? raw.indicadores : [],
    destaquesPositivos: Array.isArray(raw.destaquesPositivos) ? raw.destaquesPositivos : [],
    pontosAtencao: Array.isArray(raw.pontosAtencao) ? raw.pontosAtencao : [],
  };
}

function summarizePrimaryFailure(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes('Simulação')) return 'Teste manual de fallback acionado';
  if (msg.includes('503') || msg.includes('UNAVAILABLE') || msg.includes('high demand')) {
    return 'Indisponibilidade temporária na IA principal (503)';
  }
  if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')) {
    return 'Limite de requisições atingido na IA principal (429)';
  }
  if (msg.includes('403') || msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED')) {
    return 'Falha de autenticação na IA principal (403)';
  }
  if (msg.includes('404') || msg.includes('NOT_FOUND')) {
    return 'Modelo principal indisponível (404)';
  }
  return 'Erro de execução ou julgamento na IA principal';
}

async function callOpenRouterFallback(params: {
  apiKey: string;
  model: string;
  temperature: number;
  maxTokens: number;
  fileName: string;
  mode: 'pdf_inline' | 'text';
  base64Data?: string;
  extractedText?: string;
  promptInstruction: string;
}): Promise<Record<string, unknown>> {
  const {
    apiKey,
    model,
    temperature,
    maxTokens,
    fileName,
    mode,
    base64Data,
    extractedText,
    promptInstruction,
  } = params;

  const userContent =
    mode === 'pdf_inline'
      ? [
          { type: 'text', text: promptInstruction },
          {
            type: 'file',
            file: {
              filename: fileName,
              file_data: `data:application/pdf;base64,${base64Data}`,
            },
          },
        ]
      : `${promptInstruction}\n\n--- CONTEÚDO EXTRAÍDO DO DOCUMENTO ---\n${extractedText}`;

  const buildBody = (useResponseFormat: boolean) => {
    const body: Record<string, unknown> = {
      model,
      temperature,
      max_tokens: maxTokens,
      messages: [
        {
          role: 'system',
          content: `${SYSTEM_INSTRUCTION}\n\n${OPENROUTER_JSON_CONTRACT}`,
        },
        {
          role: 'user',
          content: userContent,
        },
      ],
    };

    if (useResponseFormat) {
      body.response_format = { type: 'json_object' };
    }

    if (mode === 'pdf_inline') {
      body.plugins = [
        {
          id: 'file-parser',
          pdf: {
            engine: 'pdf-text',
          },
        },
      ];
    }

    return body;
  };

  const referer = process.env.APP_URL || 'http://localhost:3000';
  const headers = {
    Authorization: `Bearer ${apiKey.trim()}`,
    'Content-Type': 'application/json',
    'HTTP-Referer': referer,
    'X-Title': 'FinSight Contabil AI',
  };

  let orResponse = await fetch(OPENROUTER_CHAT_URL, {
    method: 'POST',
    headers,
    body: JSON.stringify(buildBody(true)),
  });

  // Some OpenRouter models reject response_format: { type: 'json_object' } with 400; retry without it
  if (orResponse.status === 400) {
    const errPreview = await orResponse.text().catch(() => '');
    if (errPreview.toLowerCase().includes('response_format') || errPreview.toLowerCase().includes('json_object')) {
      orResponse = await fetch(OPENROUTER_CHAT_URL, {
        method: 'POST',
        headers,
        body: JSON.stringify(buildBody(false)),
      });
    } else {
      throw new Error(`OpenRouter retornou erro 400: ${errPreview.slice(0, 220)}`);
    }
  }

  if (!orResponse.ok) {
    const errText = await orResponse.text().catch(() => '');
    let errDetail = errText.slice(0, 220);
    try {
      const parsedErr = JSON.parse(errText);
      if (parsedErr?.error?.message) {
        errDetail = String(parsedErr.error.message);
      }
    } catch {
      // Keep raw snippet
    }
    throw new Error(`OpenRouter (${orResponse.status}): ${errDetail}`);
  }

  const orData = (await orResponse.json()) as {
    choices?: Array<{ message?: { content?: string | Array<{ type?: string; text?: string }> } }>;
  };

  const rawContent = orData?.choices?.[0]?.message?.content;
  const contentText =
    typeof rawContent === 'string'
      ? rawContent
      : Array.isArray(rawContent)
      ? rawContent.map((part) => part.text ?? '').join('')
      : '';

  if (!contentText.trim()) {
    throw new Error('O modelo de fallback OpenRouter retornou uma resposta vazia.');
  }

  const extracted = extractJsonObject(contentText);
  return normalizeAnalysisPayload(extracted);
}

async function createApp() {
  const app = express();
  app.use(express.json({ limit: '25mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok' });
  });

  app.post('/api/openrouter/test', async (req: Request, res: Response) => {
    try {
      const { apiKey, model } = (req.body ?? {}) as { apiKey?: unknown; model?: unknown };
      if (typeof apiKey !== 'string' || apiKey.trim().length < 8) {
        res.status(400).json({ error: 'Informe uma chave de API OpenRouter válida.' });
        return;
      }

      const keyCheck = await fetch(OPENROUTER_KEY_URL, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${apiKey.trim()}`,
        },
      });

      if (!keyCheck.ok) {
        const errBody = await keyCheck.text().catch(() => '');
        res.status(keyCheck.status === 401 || keyCheck.status === 403 ? 401 : 502).json({
          error:
            keyCheck.status === 401 || keyCheck.status === 403
              ? 'Chave de acesso OpenRouter inválida ou expirada.'
              : `Falha ao validar chave na OpenRouter (HTTP ${keyCheck.status}): ${errBody.slice(0, 140)}`,
        });
        return;
      }

      const keyInfo = (await keyCheck.json().catch(() => ({}))) as {
        data?: { label?: string; limit_remaining?: number | null; is_free_tier?: boolean };
      };

      res.json({
        ok: true,
        model: typeof model === 'string' && model.trim() ? model.trim() : null,
        label: keyInfo?.data?.label ?? 'Chave ativa',
        limitRemaining: keyInfo?.data?.limit_remaining ?? null,
        isFreeTier: Boolean(keyInfo?.data?.is_free_tier),
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Erro ao testar conexão com OpenRouter.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/analyze', async (req: Request, res: Response) => {
    try {
      const { fileName, mimeType, mode, base64Data, extractedText, fallbackConfig } = (req.body ?? {}) as {
        fileName?: unknown;
        mimeType?: unknown;
        mode?: unknown;
        base64Data?: unknown;
        extractedText?: unknown;
        fallbackConfig?: OpenRouterConfigInput;
      };

      if (typeof fileName !== 'string' || !fileName.trim()) {
        res.status(400).json({ error: 'Nome do arquivo é obrigatório.' });
        return;
      }

      if (mode !== 'pdf_inline' && mode !== 'text') {
        res.status(400).json({ error: 'Modo de envio inválido.' });
        return;
      }

      if (mode === 'pdf_inline' && (typeof base64Data !== 'string' || base64Data.length < 16)) {
        res.status(400).json({ error: 'Conteúdo Base64 do PDF inválido ou vazio.' });
        return;
      }

      if (mode === 'text' && (typeof extractedText !== 'string' || extractedText.trim().length < 20)) {
        res.status(400).json({ error: 'Texto extraído da demonstração contábil insuficiente para análise.' });
        return;
      }

      const promptInstruction = `Analise integralmente a demonstração financeira do arquivo "${fileName}". Extraia os dados patrimoniais e de resultado, execute Análise Horizontal/Vertical, calcule os 13 indicadores fundamentalistas com fórmulas e substituições numéricas, classifique os 5 riscos e redija o diagnóstico executivo em 3 parágrafos.`;

      const canUseFallback = Boolean(
        fallbackConfig &&
          fallbackConfig.enabled === true &&
          typeof fallbackConfig.apiKey === 'string' &&
          fallbackConfig.apiKey.trim().length >= 8 &&
          typeof fallbackConfig.model === 'string' &&
          fallbackConfig.model.trim().length >= 3
      );

      let primaryError: unknown = null;

      if (canUseFallback && fallbackConfig?.simulatePrimaryFailure) {
        primaryError = new Error('Simulação manual de falha na IA principal.');
      } else {
        try {
          const ai = getGeminiClient();

          const contents =
            mode === 'pdf_inline'
              ? {
                  parts: [
                    {
                      inlineData: {
                        mimeType: typeof mimeType === 'string' && mimeType ? mimeType : 'application/pdf',
                        data: base64Data as string,
                      },
                    },
                    { text: promptInstruction },
                  ],
                }
              : `${promptInstruction}\n\n--- CONTEÚDO EXTRAÍDO DO DOCUMENTO ---\n${extractedText}`;

          let response;
          const maxAttempts = 3;
          for (let attempt = 1; attempt <= maxAttempts; attempt++) {
            try {
              response = await ai.models.generateContent({
                model: 'gemini-4-hydrogen',
                contents,
                config: {
                  systemInstruction: SYSTEM_INSTRUCTION,
                  responseMimeType: 'application/json',
                  responseSchema: analysisResponseSchema,
                  thinkingConfig: {
                    thinkingLevel: ThinkingLevel.HIGH,
                  },
                },
              });
              break;
            } catch (apiErr: unknown) {
              const errMsg = apiErr instanceof Error ? apiErr.message : String(apiErr);
              const isTransient =
                errMsg.includes('503') ||
                errMsg.includes('UNAVAILABLE') ||
                errMsg.includes('high demand') ||
                errMsg.includes('ECONNRESET') ||
                errMsg.includes('ETIMEDOUT');
              if (!isTransient || attempt === maxAttempts) {
                throw apiErr;
              }
              const delayMs = 1500 * Math.pow(2, attempt - 1);
              await new Promise((resolve) => setTimeout(resolve, delayMs));
            }
          }

          const rawText = (response?.text ?? '').trim();
          if (!rawText) {
            throw new Error('O modelo retornou uma resposta vazia ao processar a demonstração financeira.');
          }

          const parsed = normalizeAnalysisPayload(extractJsonObject(rawText));
          res.json({
            ...parsed,
            metaIA: {
              provedor: 'Gemini',
              modelo: 'gemini-4-hydrogen',
              usouFallback: false,
              motivoFallback: null,
            },
          });
          return;
        } catch (err: unknown) {
          primaryError = err;
          console.warn('Falha na IA principal, verificando fallback OpenRouter...');
        }
      }

      // Automatic Fallback to OpenRouter when enabled and configured
      if (canUseFallback && fallbackConfig) {
        try {
          const temperature =
            typeof fallbackConfig.temperature === 'number'
              ? Math.min(1, Math.max(0, fallbackConfig.temperature))
              : 0.1;
          const maxTokens =
            typeof fallbackConfig.maxTokens === 'number'
              ? Math.min(32768, Math.max(2048, fallbackConfig.maxTokens))
              : 8192;

          const fallbackResult = await callOpenRouterFallback({
            apiKey: fallbackConfig.apiKey!,
            model: fallbackConfig.model!.trim(),
            temperature,
            maxTokens,
            fileName,
            mode,
            base64Data: typeof base64Data === 'string' ? base64Data : undefined,
            extractedText: typeof extractedText === 'string' ? extractedText : undefined,
            promptInstruction,
          });

          res.json({
            ...fallbackResult,
            metaIA: {
              provedor: 'OpenRouter',
              modelo: fallbackConfig.model!.trim(),
              usouFallback: true,
              motivoFallback: summarizePrimaryFailure(primaryError),
            },
          });
          return;
        } catch (fallbackErr: unknown) {
          const fallbackMsg =
            fallbackErr instanceof Error ? fallbackErr.message : 'Erro desconhecido na OpenRouter.';
          res.status(502).json({
            error: `A IA principal falhou (${summarizePrimaryFailure(primaryError)}) e o fallback OpenRouter também retornou erro: ${fallbackMsg}`,
          });
          return;
        }
      }

      // Propagate primary error if fallback is not configured
      const message =
        primaryError instanceof Error
          ? primaryError.message
          : 'Erro interno ao processar a demonstração contábil.';

      if (message.includes('API_KEY_INVALID') || message.includes('PERMISSION_DENIED') || message.includes('403')) {
        res.status(403).json({
          error:
            'Falha de autenticação na Gemini API. Verifique a chave configurada em Settings > Secrets ou ative o fallback OpenRouter.',
        });
        return;
      }

      if (message.includes('RESOURCE_EXHAUSTED') || message.includes('429')) {
        res.status(429).json({
          error:
            'Limite de requisições da API atingido no momento. Aguarde alguns segundos ou ative o fallback OpenRouter.',
        });
        return;
      }

      if (message.includes('503') || message.includes('UNAVAILABLE') || message.includes('high demand')) {
        res.status(503).json({
          error:
            'O serviço de análise está temporariamente com alta demanda (erro 503). Aguarde alguns instantes ou ative o fallback OpenRouter.',
        });
        return;
      }

      res.status(500).json({ error: message });
    } catch (err: unknown) {
      console.error('Erro em /api/analyze:', err);
      const message =
        err instanceof Error ? err.message : 'Erro interno ao processar a demonstração contábil.';
      res.status(500).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`FinSight Contábil AI server listening on http://localhost:${PORT}`);
  });
}

createApp();
