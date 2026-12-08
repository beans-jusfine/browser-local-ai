# Browser Local AI

A lightweight, browser-native local AI assistant. The product name is intentionally undecided.

## Goals

- Run language models on-device in the browser; no cloud inference API.
- Prioritize low memory use for devices with 4 GB RAM.
- Provide an adaptive light/dark interface.
- Keep conversations and preferences in browser storage.
- Make model support and hardware limitations visible rather than pretending every device is compatible.

## Development

Requirements: Node.js 20+ and npm.

```sh
npm install
npm run dev
```

Open the local URL printed by Vite.

## Current status

The first milestone is a lightweight chat shell with browser capability diagnostics and local conversation persistence. Model inference is deliberately isolated behind an engine adapter and will be enabled only after validating a compatible small model on target hardware.

## Privacy

The app does not include analytics, accounts, or a remote AI API. Initial model downloads require an internet connection; cached model assets may be reused offline where the browser and runtime permit it.

## Hardware note

A 4 GB Chromebook is a constrained target. GPU availability, browser memory limits, and model weight format all affect whether inference is practical. The app reports capability rather than guaranteeing that a particular model will fit.
