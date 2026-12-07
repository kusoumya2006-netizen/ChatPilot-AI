# ChatPilot AI

<p align="center">
  <strong>A personal AI workspace for conversations, context, and follow-through.</strong>
  <br />
  Turn conversations into clearer replies, useful context, and trackable commitments.
  <br /><br />
  <a href="https://chatpilot-ai-jade.vercel.app/"><strong>Open Live Demo →</strong></a>
</p>

<p align="center">
  <img alt="React" src="https://img.shields.io/badge/React-19-20232A?logo=react" />
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-7-3178C6?logo=typescript&logoColor=white" />
  <img alt="Vite" src="https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white" />
  <img alt="Python" src="https://img.shields.io/badge/Python-3.12-3776AB?logo=python&logoColor=white" />
  <img alt="FastAPI" src="https://img.shields.io/badge/FastAPI-Backend-009688?logo=fastapi&logoColor=white" />
  <img alt="Supabase" src="https://img.shields.io/badge/Supabase-Data%20%26%20Auth-3FCF8E?logo=supabase&logoColor=white" />
</p>

---

## Overview

ChatPilot AI is a personal WhatsApp-focused assistant designed to understand communication context and help people respond in a way that feels like them. It learns patterns from historical conversations, keeps context separated by contact or group, and supports a review-first reply workflow.

This repository is an independently maintained copy of the original project. The original creator and source project are credited below.

## Product capabilities

| Area | What it does |
| --- | --- |
| **Writing style intelligence** | Uses patterns such as language, tone, slang, sentence length, and formality to support more personal replies. |
| **Contact-aware memory** | Keeps facts and conversation context organized by contact and group. |
| **Multi-provider AI** | Supports Groq, Google Gemini, and OpenRouter integrations. |
| **Reply review workflow** | Lets users inspect, edit, approve, or reject generated drafts before sending. |
| **Chat importer** | Imports WhatsApp .txt exports for analysis and context extraction. |
| **Safety guardrails** | Applies protective handling to sensitive information such as credentials and financial details. |
| **Conversation simulator** | Provides a local workflow for testing message arrival and draft review. |
| **Conversation-to-Action Tracker** | Identifies potential tasks and commitments in conversations and presents them as reviewable actions. |
| **Commitment Radar** | Organizes tracked commitments by due status, including due today, upcoming, and overdue. |

## Why the Conversation-to-Action layer?

Conversations often contain work that is easy to forget: a promised follow-up, a request, or a deadline. The tracker is designed to surface those possible commitments without silently treating every message as a confirmed task.

The workflow is review-first: users can inspect the extracted context and decide what should be tracked.

## Architecture at a glance

```text
┌──────────────────────────────────────┐
│          React + TypeScript          │
│          Vite · Tailwind CSS         │
│                                      │
│  Chat · Reply Inbox · Action Tracker │
│  Commitment Radar · Settings        │
└──────────────────┬───────────────────┘
                   │ HTTP API
┌──────────────────▼───────────────────┐
│               FastAPI                │
│                                      │
│  API routes · Auth checks · Actions  │
└──────────────────┬───────────────────┘
                   │
┌──────────────────▼───────────────────┐
│        Supabase / PostgreSQL         │
│       Authentication + Data          │
└──────────────────────────────────────┘

AI provider integrations: Groq · Google Gemini · OpenRouter
```

The frontend and backend are separate application layers. The action endpoints use verified user identity for access control and ownership checks. AI provider availability depends on the corresponding provider configuration.

## Technology

| Layer | Technologies |
| --- | --- |
| Frontend | React 19, TypeScript, Vite, Tailwind CSS, Lucide |
| Backend | Python, FastAPI, Pydantic, HTTPX |
| Authentication & data | Supabase SDK, Supabase PostgreSQL |
| AI integrations | Groq, Google Gemini, OpenRouter |
| Desktop integration | Tauri 2 |

## Run locally

### Prerequisites

- Node.js compatible with the Vite version in frontend/package.json
- Python 3.12 recommended
- Access to the Supabase project and any AI providers you intend to use

### 1. Clone the repository

```bash
git clone https://github.com/kusoumya2006-netizen/ChatPilot-AI.git
cd ChatPilot-AI
```

### 2. Start the backend

```bash
cd backend
python -m venv .venv
```

Activate the virtual environment:

```bash
# macOS / Linux
source .venv/bin/activate

# Windows PowerShell
.venv\Scripts\Activate.ps1
```

Install dependencies and start the API:

```bash
python -m pip install -r requirements.txt
uvicorn main:app --host 127.0.0.1 --port 8000 --reload
```

### 3. Start the frontend

In a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Open the local URL printed by Vite (typically http://localhost:5173).

### Configuration

Configure Supabase and AI-provider credentials using the environment variables expected by the application. Keep secrets in local environment files or your deployment platform's secret manager.

**Never commit API keys, access tokens, service-role keys, or private environment files.**

## Quality checks

Run frontend checks from frontend/:

```bash
npm run build
npm run lint
```

Run backend tests from the repository root after installing the backend dependencies:

```bash
python -m pytest
```

The action-authentication test suite has previously reported 27 passing tests. Test results can change as the code evolves; run the checks locally before submitting changes.

## Security principles

- Authenticate requests before accessing protected action data.
- Derive ownership from the verified user identity, not from a client-supplied owner ID.
- Keep one user's action records isolated from another user's records.
- Keep credentials and secrets out of source control.
- Treat generated actions as suggestions for user review, not as automatically confirmed commitments.

## Current scope

This repository is an actively evolving project. The live frontend is available at the demo link above; backend-dependent features require the corresponding backend service and provider configuration to be available.

## Contributing

Contributions should be focused and reviewable.

1. Create a feature branch from the appropriate base.
2. Keep changes scoped to one concern.
3. Run the relevant build, lint, and test commands.
4. Describe the user-visible change and verification performed in the pull request.
5. Never include secrets, personal chat exports, or private user data in commits or screenshots.

## Attribution

- **Original creator:** [Thoufikur Rahaman](https://github.com/THOUFIKUR)
- **Original project:** [THOUFIKUR/CHATPILOT-AI](https://github.com/THOUFIKUR/CHATPILOT-AI)
- **Independent repository maintained by:** Soumya K

The original project and its authorship remain credited to Thoufikur Rahaman. This repository documents independent maintenance and additional work; it does not claim authorship of the original project.
