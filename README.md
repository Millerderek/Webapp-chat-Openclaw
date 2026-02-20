# OpenClaw Voice Chat Webapp

A lightweight browser UI to chat with an OpenClaw assistant powered by **Gemini** for chat responses, with optional **ElevenLabs** text-to-speech and speech-to-text.

## GitHub-ready project structure

```text
.
├── .github/
│   └── workflows/
│       └── ci.yml
├── src/
│   ├── app.js
│   ├── openclaw.js
│   └── styles.css
├── .gitignore
├── index.html
├── LICENSE
└── README.md
```

## GitHub collaboration files

This repository now includes:

- Issue templates for bug reports and feature requests in `.github/ISSUE_TEMPLATE/`
- A pull request template at `.github/pull_request_template.md`

> Note: Update `.github/ISSUE_TEMPLATE/config.yml` discussion URL to your real repository path.

## Features

- Gemini chat completion (`generateContent`) with model selection
- ElevenLabs TTS playback for assistant responses
- ElevenLabs STT from mic recording
- Browser SpeechRecognition fallback when no ElevenLabs key is provided
- Browser speech synthesis fallback when no ElevenLabs key/voice is provided

## Run locally

```bash
python3 -m http.server 4173
```

Open `http://localhost:4173` in your browser.

## Usage

1. Enter your Gemini API key.
2. (Optional) Enter ElevenLabs API key and voice ID.
3. Type a message or click **Voice input**.
4. Toggle **Auto speak assistant replies** to hear responses automatically.

## How OpenClaw bot behavior is implemented in this webapp

The "OpenClaw bot" in this project is implemented as a **prompted Gemini chat loop** in the browser:

1. `state.messages` starts with a system instruction that defines OpenClaw as concise, friendly, and practical.
2. Every user message is appended to `state.messages` and rendered in the chat UI.
3. `callGemini()` transforms conversation messages into Gemini `contents` and sends them to `models/{model}:generateContent`.
4. Gemini's reply is added back as an `assistant` message and can be auto-spoken.
5. Voice input is recorded with `MediaRecorder`; transcription uses ElevenLabs STT when configured, otherwise browser SpeechRecognition fallback.
6. Voice output uses ElevenLabs TTS when configured, otherwise browser `speechSynthesis` fallback.

In short: there is no separate server-side OpenClaw runtime here; the browser orchestrates prompts, model calls, and voice I/O.

The OpenClaw behavior implementation now lives in `src/openclaw.js`, while `src/app.js` handles UI and voice interactions.

> ⚠️ API keys are entered client-side and used directly by browser requests. For production deployments, route requests through your backend.
