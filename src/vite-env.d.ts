/// <reference types="vite/client" />

declare module '*.sgf?raw' {
  const content: string;
  export default content;
}

declare const __APP_VERSION__: string;
declare const __APP_COMMIT__: string;
declare const __APP_COMMIT_DATE__: string;

/** 可選本機 LLM 套件；未安裝時學習模式會降級為結構化教練。 */
declare module '@mlc-ai/web-llm' {
  export function CreateMLCEngine(
    model: string,
    opts?: Record<string, unknown>,
  ): Promise<{
    chat: {
      completions: {
        create: (args: Record<string, unknown>) => Promise<{
          choices?: Array<{ message?: { content?: string } }>;
        }>;
      };
    };
    unload?: () => Promise<void>;
  }>;
}
