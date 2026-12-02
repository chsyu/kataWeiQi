import {
  buildLearnLlmPayload,
  buildRuleCoachSummary,
  parseLlmNarrativeText,
} from './learnCoach';
import type {
  LearnCoachSummary,
  LearnPeriodMetrics,
  StudySession,
} from './learnTypes';
import type { UiLanguage } from './uiText';

export type LearnLlmPrepareResult =
  | { ok: true; releasedEngine: boolean }
  | { ok: false; reason: string };

export type LearnLlmGenerateArgs = {
  metrics: LearnPeriodMetrics;
  recentSessions: StudySession[];
  lang?: UiLanguage;
  /** 呼叫端應先停止分析並盡量釋放引擎記憶體。 */
  prepareEngine?: () => Promise<LearnLlmPrepareResult> | LearnLlmPrepareResult;
  /** 注入測試用生成器；未提供則嘗試本機 WebLLM。 */
  generateText?: (prompt: string) => Promise<string>;
};

let webLlmEngine: { chat: { completions: { create: (args: Record<string, unknown>) => Promise<{ choices?: Array<{ message?: { content?: string } }> }> } }; unload?: () => Promise<void> } | null = null;
let webLlmLoadError: string | null = null;

function buildPrompt(payload: Record<string, unknown>, lang: UiLanguage): string {
  const json = JSON.stringify(payload);
  if (lang === 'en') {
    return [
      'You are a concise Go (Weiqi) coach. Using ONLY the JSON stats below, write 3 short paragraphs in English about the player\'s recent progress, weaknesses, and what to practice next.',
      'Do not invent game moves. Do not output markdown headings. One paragraph per line.',
      json,
    ].join('\n');
  }
  return [
    '你是簡潔的圍棋教練。只根據下列 JSON 指標，用繁體中文寫 3 段短評：近期進步、弱點相位、下一步該練什麼。',
    '禁止捏造具體著手。不要輸出標題。每段一行。',
    json,
  ].join('\n');
}

/**
 * 嘗試以 WebLLM 載入 ≤0.5B 級模型。失敗時留下原因供 UI 顯示。
 * 使用動態 import，套件未安裝時自動降級。
 */
export async function ensureWebLlmEngine(): Promise<{ ok: true } | { ok: false; reason: string }> {
  if (webLlmEngine) return { ok: true };
  if (webLlmLoadError) return { ok: false, reason: webLlmLoadError };
  try {
    // 套件為可選依賴：字串變數 + vite-ignore，避免未安裝時建置失敗。
    const moduleId = '@mlc-ai/web-llm';
    const mod: { CreateMLCEngine?: (model: string, opts?: Record<string, unknown>) => Promise<typeof webLlmEngine> } =
      await import(/* @vite-ignore */ moduleId);
    const CreateMLCEngine = mod.CreateMLCEngine;
    if (!CreateMLCEngine) {
      webLlmLoadError = 'WebLLM CreateMLCEngine unavailable';
      return { ok: false, reason: webLlmLoadError };
    }
    // 極小模型優先；實際可用性依裝置與目錄而定。
    const modelId = 'SmolLM2-360M-Instruct-q4f16_1-MLC';
    webLlmEngine = await CreateMLCEngine(modelId, { logLevel: 'error' });
    return { ok: true };
  } catch (error) {
    webLlmLoadError =
      error instanceof Error ? error.message : '本機語言模型無法載入';
    return { ok: false, reason: webLlmLoadError };
  }
}

export async function unloadWebLlmEngine(): Promise<void> {
  try {
    await webLlmEngine?.unload?.();
  } catch {
    // ignore
  }
  webLlmEngine = null;
}

async function defaultGenerateText(prompt: string): Promise<string> {
  const ready = await ensureWebLlmEngine();
  if (!ready.ok || !webLlmEngine) {
    throw new Error(ready.ok ? 'engine missing' : ready.reason);
  }
  const response = await webLlmEngine.chat.completions.create({
    messages: [{ role: 'user', content: prompt }],
    temperature: 0.4,
    max_tokens: 220,
  });
  const content = response.choices?.[0]?.message?.content;
  if (!content?.trim()) throw new Error('empty LLM response');
  return content;
}

/**
 * 產生學習敘事摘要：先準備引擎（建議卸載 KataGo），再嘗試本機 LLM，失敗回退規則教練。
 */
export async function generateLearnNarrative(
  args: LearnLlmGenerateArgs,
): Promise<{ summary: LearnCoachSummary; usedLlm: boolean; error?: string }> {
  const lang = args.lang ?? 'zh-TW';
  const rule = buildRuleCoachSummary({
    metrics: args.metrics,
    recentSessions: args.recentSessions,
    lang,
  });

  let prepareError: string | undefined;
  if (args.prepareEngine) {
    try {
      const prepared = await args.prepareEngine();
      if (!prepared.ok) prepareError = prepared.reason;
    } catch (error) {
      prepareError = error instanceof Error ? error.message : 'engine prepare failed';
    }
  }

  const payload = buildLearnLlmPayload({
    metrics: args.metrics,
    recentSessions: args.recentSessions,
    lang,
  });
  const prompt = buildPrompt(payload, lang);

  try {
    const generate = args.generateText ?? defaultGenerateText;
    const text = await generate(prompt);
    return {
      summary: parseLlmNarrativeText(text, args.metrics.days, rule),
      usedLlm: true,
    };
  } catch (error) {
    const message =
      prepareError ||
      (error instanceof Error ? error.message : '本機模型不可用');
    return {
      summary: {
        ...rule,
        paragraphs: [
          ...(lang === 'en'
            ? [`On-device narrative unavailable (${message}). Showing structured coach instead.`]
            : [`本機敘事摘要不可用（${message}）。以下改顯示結構化教練摘要。`]),
          ...rule.paragraphs,
        ],
      },
      usedLlm: false,
      error: message,
    };
  }
}

export function getWebLlmLoadError(): string | null {
  return webLlmLoadError;
}

/** 測試用重置。 */
export function resetLearnLlmStateForTests(): void {
  webLlmEngine = null;
  webLlmLoadError = null;
}
