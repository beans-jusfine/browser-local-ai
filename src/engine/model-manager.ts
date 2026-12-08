export const MODEL = {
  id: "Qwen3-0.6B-q4f16_1-MLC",
  name: "Qwen3 0.6B",
  quantization: "4-bit",
  estimatedMemory: "about 1.4 GB GPU memory",
  context: "4K model context; app generation is capped to keep memory use modest",
} as const;

export type EngineEvent =
  | { type: "progress"; progress: number; text: string }
  | { type: "ready" }
  | { type: "token"; id: string; conversationId: string; content: string }
  | { type: "complete"; id: string; conversationId: string }
  | { type: "error"; id?: string; message: string };

export function createAIWorker(): Worker {
  return new Worker(new URL("./ai.worker.ts", import.meta.url), { type: "module" });
}