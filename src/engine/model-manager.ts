export const MODEL = {
  id: "SmolLM2-360M-Instruct-q4f32_1-MLC",
  name: "SmolLM2 360M",
  quantization: "4-bit",
  estimatedMemory: "about 580 MB GPU memory",
  context: "4K model context; app uses a 2K context window for lower memory use",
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