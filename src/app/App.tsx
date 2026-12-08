import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowUp, Check, ChevronDown, Cpu, Menu, Moon, Plus, Settings2,
  ShieldCheck, Sun, Trash2, Wifi, X, Zap,
} from "lucide-react";
import type { Conversation, Message } from "../types";
import { deleteConversation, getConversations, saveConversation } from "../storage/conversations";
import { detectCapabilities, formatBytes, type BrowserCapabilities } from "../engine/capabilities";
import { createAIWorker, MODEL, type EngineEvent } from "../engine/model-manager";

const makeId = () => crypto.randomUUID();
const freshConversation = (): Conversation => ({ id: makeId(), title: "New conversation", messages: [], updatedAt: Date.now() });

export default function App() {
  const [theme, setTheme] = useState<"light" | "dark">(() => {
    const saved = localStorage.getItem("theme");
    return saved === "dark" || saved === "light" ? saved : matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  });
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeId, setActiveId] = useState("");
  const [input, setInput] = useState("");
  const [capabilities, setCapabilities] = useState<BrowserCapabilities | null>(null);
  const [engineStatus, setEngineStatus] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [progress, setProgress] = useState(0);
  const [progressText, setProgressText] = useState("Waiting to initialize");
  const [error, setError] = useState("");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [busy, setBusy] = useState(false);
  const [workerInstance, setWorkerInstance] = useState<Worker | null>(null);
  const workerRef = useRef<Worker | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const active = conversations.find((item) => item.id === activeId);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("theme", theme);
  }, [theme]);

  useEffect(() => {
    detectCapabilities().then(setCapabilities);
    getConversations().then((items) => {
      if (items.length) {
        setConversations(items);
        setActiveId(items[0].id);
      } else {
        const first = freshConversation();
        setConversations([first]);
        setActiveId(first.id);
      }
    }).catch(() => {
      const first = freshConversation();
      setConversations([first]);
      setActiveId(first.id);
    });
    return () => workerRef.current?.terminate();
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [active?.messages.length, busy]);

  useEffect(() => {
    if (!workerInstance) return;
    const worker = workerInstance;
    const handleMessage = (event: MessageEvent<EngineEvent>) => {
      const data = event.data;
      if (data.type === "progress") {
        setProgress(data.progress);
        setProgressText(data.text);
      } else if (data.type === "ready") {
        setEngineStatus("ready");
        setProgress(1);
        setProgressText("Model ready");
      } else if (data.type === "error") {
        if (!data.id) setEngineStatus("error");
        setError(data.message);
        setBusy(false);
      } else if (data.type === "token") {
        setConversations((items) => items.map((conversation) => conversation.id !== data.conversationId ? conversation : {
          ...conversation,
          messages: conversation.messages.map((message) => message.id === data.id ? { ...message, content: message.content + data.content } : message),
          updatedAt: Date.now(),
        }));
      } else if (data.type === "complete") {
        setBusy(false);
        setConversations((items) => {
          const updated = items.find((conversation) => conversation.id === data.conversationId);
          if (updated) void saveConversation(updated);
          return items;
        });
      }
    };
    worker.addEventListener("message", handleMessage);
    worker.postMessage({ type: "load" });
    return () => worker.removeEventListener("message", handleMessage);
  }, [workerInstance]);

  const sorted = useMemo(() => [...conversations].sort((a, b) => b.updatedAt - a.updatedAt), [conversations]);

  function newChat() {
    const conversation = freshConversation();
    setConversations((items) => [conversation, ...items]);
    setActiveId(conversation.id);
    setInput("");
    setSidebarOpen(false);
  }

  async function removeChat(id: string) {
    await deleteConversation(id).catch(() => undefined);
    const remaining = conversations.filter((item) => item.id !== id);
    if (!remaining.length) {
      const next = freshConversation();
      setConversations([next]);
      setActiveId(next.id);
    } else {
      setConversations(remaining);
      if (activeId === id) setActiveId(remaining[0].id);
    }
  }

  function ensureWorker() {
    if (!workerRef.current) {
      const worker = createAIWorker();
      workerRef.current = worker;
      setWorkerInstance(worker);
      setEngineStatus("loading");
      setProgressText("Preparing local model");
    } else if (engineStatus === "idle" || engineStatus === "error") {
      workerRef.current.postMessage({ type: "load" });
      setEngineStatus("loading");
    }
  }

  function startModel() {
    setError("");
    if (!capabilities?.webgpu) {
      setError("WebGPU is unavailable in this browser session. Try an updated Chrome browser with hardware acceleration enabled.");
      return;
    }
    ensureWorker();
  }

  function sendMessage() {
    const content = input.trim();
    if (!content || busy || !active) return;
    if (engineStatus !== "ready") {
      setError("Load the local model before sending a message.");
      return;
    }
    const userMessage: Message = { id: makeId(), role: "user", content, createdAt: Date.now() };
    const assistantMessage: Message = { id: makeId(), role: "assistant", content: "", createdAt: Date.now() };
    const updated: Conversation = {
      ...active,
      title: active.messages.length ? active.title : content.slice(0, 42),
      messages: [...active.messages, userMessage, assistantMessage],
      updatedAt: Date.now(),
    };
    setConversations((items) => [updated, ...items.filter((item) => item.id !== updated.id)]);
    setInput("");
    setBusy(true);
    setError("");
    void saveConversation(updated);
    workerRef.current?.postMessage({
      type: "chat",
      id: assistantMessage.id,
      conversationId: active.id,
      // Keep the prompt small so the 2K context window stays usable on 4 GB devices.
      messages: updated.messages
        .filter((message) => message.content)
        .slice(-6)
        .map(({ role, content: text }) => ({ role, content: text.slice(-2500) })),
    });
  }

  return (
    <div className="app-shell">
      <aside className={`sidebar ${sidebarOpen ? "sidebar-open" : "sidebar-closed"}`}>
        <div className="brand-row">
          <div className="brand-mark"><span /></div>
          <span className="brand-name">Local AI</span>
          <button className="icon-button sidebar-close" onClick={() => setSidebarOpen(false)} aria-label="Close sidebar"><X size={17} /></button>
        </div>
        <button className="new-chat" onClick={newChat}><Plus size={17} strokeWidth={2.2} /> New conversation <span>⌘ K</span></button>
        <div className="sidebar-label">RECENT</div>
        <div className="conversation-list">
          {sorted.map((conversation) => (
            <div className={`conversation-row ${conversation.id === activeId ? "selected" : ""}`} key={conversation.id}>
              <button className="conversation-select" onClick={() => { setActiveId(conversation.id); setSidebarOpen(false); }}>
                <span>{conversation.title}</span>
              </button>
              <button className="conversation-delete" onClick={() => void removeChat(conversation.id)} aria-label="Delete conversation"><Trash2 size={14} /></button>
            </div>
          ))}
        </div>
        <div className="sidebar-bottom">
          <div className="privacy-note"><ShieldCheck size={16} /><span>Private by design</span></div>
          <button className="settings-link" onClick={() => setSettingsOpen(true)}><Settings2 size={17} /> Settings</button>
        </div>
      </aside>

      <main className="main-panel">
        <header className="topbar">
          <div className="topbar-left">
            <button className="icon-button menu-button" onClick={() => setSidebarOpen(!sidebarOpen)} aria-label="Toggle sidebar"><Menu size={19} /></button>
            <div className="model-selector"><span className={`status-dot ${engineStatus === "ready" ? "online" : ""}`} /><span>{MODEL.name}</span><ChevronDown size={14} /></div>
          </div>
          <div className="topbar-right">
            <span className="local-indicator"><span /> Runs on this device</span>
            <button className="icon-button" onClick={() => setTheme(theme === "light" ? "dark" : "light")} aria-label="Toggle color theme">{theme === "light" ? <Moon size={17} /> : <Sun size={17} />}</button>
          </div>
        </header>

        <section className={`chat-area ${active?.messages.length ? "has-messages" : ""}`}>
          {active?.messages.length ? (
            <div className="message-thread">
              {active.messages.map((message) => (
                <article className={`message message-${message.role}`} key={message.id}>
                  <div className="message-avatar">{message.role === "assistant" ? <div className="mini-mark"><span /></div> : "Y"}</div>
                  <div className="message-body">
                    <div className="message-author">{message.role === "assistant" ? "Assistant" : "You"}</div>
                    <div className="message-content">{message.content || (busy ? <span className="typing">Thinking<span>.</span><span>.</span><span>.</span></span> : "")}</div>
                  </div>
                </article>
              ))}
              <div ref={bottomRef} />
            </div>
          ) : (
            <div className="welcome">
              <div className="welcome-mark"><span /></div>
              <div className="eyebrow">A QUIETER KIND OF AI</div>
              <h1>Intelligence, <em>kept close.</em></h1>
              <p>A personal assistant that runs on your device.<br />Your conversations stay yours.</p>
              <div className="welcome-actions">
                <button className="primary-button" onClick={startModel} disabled={engineStatus === "loading" || engineStatus === "ready"}>
                  {engineStatus === "loading" ? <><span className="spinner" /> Loading model</> : engineStatus === "ready" ? <><Check size={16} /> Model ready</> : <><Zap size={16} /> Load local model</>}
                </button>
                <span className="model-caption">SmolLM2 · 360M · 4-bit</span>
              </div>
              {engineStatus === "loading" && <div className="load-progress"><div><span style={{ width: `${Math.round(progress * 100)}%` }} /></div><small>{progressText} · {Math.round(progress * 100)}%</small></div>}
              <div className="feature-line"><span><ShieldCheck size={14} /> On-device</span><i /><span><Wifi size={14} /> Offline after download</span><i /><span><Cpu size={14} /> WebGPU</span></div>
            </div>
          )}
        </section>

        <div className="composer-wrap">
          {error && <div className="inline-error"><span>{error}</span><button onClick={() => setError("")} aria-label="Dismiss error"><X size={14} /></button></div>}
          <div className="composer">
            <textarea value={input} onChange={(event) => setInput(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); sendMessage(); } }} placeholder="Message your assistant…" rows={1} disabled={engineStatus !== "ready"} />
            <button className="send-button" onClick={sendMessage} disabled={!input.trim() || busy || engineStatus !== "ready"} aria-label="Send message"><ArrowUp size={18} /></button>
          </div>
          <div className="composer-footer"><span>{engineStatus === "ready" ? "Model loaded locally" : "Load the model to begin chatting"}</span><span>Enter to send · Shift + Enter for new line</span></div>
        </div>
      </main>

      {settingsOpen && (
        <div className="modal-backdrop" onClick={() => setSettingsOpen(false)}>
          <section className="settings-modal" onClick={(event) => event.stopPropagation()}>
            <div className="modal-heading"><div><div className="eyebrow">PREFERENCES</div><h2>Settings</h2></div><button className="icon-button" onClick={() => setSettingsOpen(false)} aria-label="Close settings"><X size={18} /></button></div>
            <div className="setting-section"><h3>Appearance</h3><p>Choose a theme or follow your system preference.</p><div className="theme-options"><button className={theme === "light" ? "active" : ""} onClick={() => setTheme("light")}><Sun size={16} /> Light</button><button className={theme === "dark" ? "active" : ""} onClick={() => setTheme("dark")}><Moon size={16} /> Dark</button></div></div>
            <div className="setting-section"><h3>Browser capabilities</h3>
              <div className="diagnostic-row"><span>WebGPU</span><strong className={capabilities?.webgpu ? "good" : "bad"}>{capabilities ? capabilities.webgpu ? "Available" : "Unavailable" : "Checking…"}</strong></div>
              <div className="diagnostic-row"><span>IndexedDB</span><strong>{capabilities?.indexedDB ? "Available" : "Unavailable"}</strong></div>
              <div className="diagnostic-row"><span>Reported device memory</span><strong>{capabilities?.deviceMemory ? `${capabilities.deviceMemory} GB` : "Not exposed by browser"}</strong></div>
              <div className="diagnostic-row"><span>Logical CPU threads</span><strong>{capabilities?.hardwareConcurrency ?? "—"}</strong></div>
              <div className="diagnostic-row"><span>Browser storage quota</span><strong>{formatBytes(capabilities?.storageQuota)}</strong></div>
            </div>
            <div className="setting-section"><h3>Local model</h3><p>{MODEL.name} · {MODEL.quantization} · {MODEL.context}</p><button className="secondary-button" onClick={startModel} disabled={engineStatus === "loading" || engineStatus === "ready"}>{engineStatus === "ready" ? "Loaded" : "Load model"}</button></div>
            <div className="modal-footnote"><ShieldCheck size={15} /> Conversations are stored in this browser only.</div>
          </section>
        </div>
      )}
    </div>
  );
}