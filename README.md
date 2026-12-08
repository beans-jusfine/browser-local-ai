# Browser Local AI

A lightweight, browser-native local AI assistant. The product name is intentionally undecided.

## Goals

- Run language models on-device in the browser; no cloud inference API.
- Prioritize low memory use for devices with 4 GB RAM.
- Provide an adaptive light/dark interface.
- Keep conversations and preferences in browser storage.
- Make model support and hardware limitations visible rather than pretending every device is compatible.

## Current model

The app uses **SmolLM2 360M Instruct**, quantized to 4-bit (`SmolLM2-360M-Instruct-q4f32_1-MLC`) through WebLLM. MLC lists an estimated GPU memory requirement of about 580 MB. This is substantially smaller than the previous Qwen3 0.6B model, but it is a very small language model and will be less capable than larger models. Actual performance depends on the Chromebook's GPU, browser, and available memory.

The app configures a 2K context window and caps response length to reduce resource use.

## Development

Requirements: Node.js 20+ and npm.

```sh
npm install
npm run dev
```

Open the local URL printed by Vite.

## Privacy

The app does not include analytics, accounts, or a remote AI API. Initial model downloads require an internet connection; cached model assets may be reused offline where the browser and runtime permit it.

## Hardware note

A 4 GB Chromebook is a constrained target. GPU availability, browser memory limits, and model weight format all affect whether inference is practical. The app reports capability rather than guaranteeing that a particular model will fit.
