import { CreateMLCEngine } from "@mlc-ai/web-llm";

const MODEL_ID = "Qwen3-0.6B-q4f16_1-MLC";
type WorkerRequest =
  | { type: "load" }
  | { type: "chat"; id: string; conversationId: string; messages: Array<{ role: "user" | "assistant" | "system"; content: string }> };

let engine: Awaited<ReturnType<typeof CreateMLCEngine>> | null = null;
let loading: Promise<void> | null = null;

self.onmessage = async (event: MessageEvent<WorkerRequest>) => {
  const request = event.data;
  if (request.type === "load") {
    if (engine) {
      self.postMessage({ type: "ready" });
      return;
    }
    if (!loading) {
      loading = (async () => {
        engine = await CreateMLCEngine(
          MODEL_ID,
          {
            initProgressCallback: (progress) => {
              self.postMessage({ type: "progress", progress: progress.progress, text: progress.text });
            },
          },
          // Smaller KV cache allocation for low-memory Chromebooks.
          { context_window_size: 2048 },
        );
      })();
    }
    try {
      await loading;
      self.postMessage({ type: "ready" });
    } catch (error) {
      loading = null;
      self.postMessage({ type: "error", message: error instanceof Error ? error.message : "Model initialization failed." });
    }
    return;
  }

  if (request.type === "chat") {
    if (!engine) {
      self.postMessage({ type: "error", message: "The model is not loaded yet." });
      return;
    }
    try {
      const result = await engine.chat.completions.create({
        messages: request.messages,
        temperature: 0.6,
        top_p: 0.85,
        max_tokens: 160,
        enable_thinking: false,
        stream: true,
      });
      for await (const chunk of result) {
        const content = chunk.choices[0]?.delta?.content;
        if (content) self.postMessage({ type: "token", id: request.id, conversationId: request.conversationId, content });
      }
      self.postMessage({ type: "complete", id: request.id, conversationId: request.conversationId });
    } catch (error) {
      self.postMessage({ type: "error", id: request.id, message: error instanceof Error ? error.message : "Generation failed." });
    }
  }
};
