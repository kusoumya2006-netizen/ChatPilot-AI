# ChatPilot AI — Independent Repository

**Maintained by:** Soumya K  
**Original creator:** Thoufikur Rahaman  
**Original project:** [THOUFIKUR/CHATPILOT-AI](https://github.com/THOUFIKUR/CHATPILOT-AI)

## Live Demo

[ChatPilot AI — Production](https://chatpilot-ai-jade.vercel.app/)

This is an independent copy maintained by Soumya K. The original project and its authorship remain credited to Thoufikur Rahaman.

## Contribution Focus

**Planned contribution by Soumya K: Conversation-to-Action Tracker**

A feature to identify potential tasks, commitments, and deadlines in conversations, then present them as suggested trackable actions for the user to review and confirm.

The initial contribution will focus on improving the existing Windows and Android experience. Apple-platform support is not part of this scope; iOS compatibility involves platform-specific constraints and is being deferred.

---

**ChatPilot AI** is a Windows-first personal WhatsApp AI assistant designed to learn your individual communication style from historical conversations, maintain separate memory for every contact and group, understand incoming WhatsApp messages, and generate tailored, authentic replies.

---

## 🌟 Key Features

- **Personalized Writing Style Learning**: Automatically analyzes outgoing messages for language (Tamil, Tanglish, English), slang (`da`, `bro`, `machi`, etc.), sentence length, and formality.
- **Isolated Memory per Contact**: Maintains distinct facts, context summaries, and history for each contact and group without cross-contamination.
- **Multi-Provider AI Engine**: Integrated with **Groq**, **Google Gemini**, and **OpenRouter** with dynamic latency tracking, priority fallbacks, and cost monitoring.
- **Reply Inbox with Review Flow**: Manual review with 1-click **Approve & Send**, inline draft editing, or rejection.
- **WhatsApp Historical Chat Importer**: Import `.txt` WhatsApp chat exports, identify your sender name, preview statistics, and extract memory and writing samples.
- **Security & Safety Guardrails**: Hard safety blocks on OTPs, passwords, ATM/UPI PINs, bank transactions, and sensitive personal data.
- **Interactive Windows Simulator**: Test message arrival, AI generation, and draft approval locally before connecting to live devices.

---

## 🛠️ Tech Stack

- **Frontend**: React 18, TypeScript, Vite, Tailwind CSS, Lucide Icons
- **Backend**: Python 3.12, FastAPI, Pydantic, HTTPX, Supabase SDK
- **Database**: Supabase PostgreSQL (15 dedicated tables)
- **AI Providers**: Groq API, Google Gemini API, OpenRouter API

---

## 🚀 Quick Start (Windows)

1. **Backend**:
   ```powershell
   cd "D:\CHATPILOT AI\backend"
   python -m pip install -r requirements.txt
   uvicorn main:app --host 127.0.0.1 --port 8000 --reload
   ```

2. **Frontend**:
   ```powershell
   cd "D:\CHATPILOT AI\frontend"
   npm install
   npm run dev
   ```

3. Open your browser at `http://127.0.0.1:5173`.

## Original Project & Attribution

**Original Creator:** Thoufikur Rahaman

ChatPilot AI was originally created by Thoufikur Rahaman. This repository preserves the original project, with future Apple-platform compatibility work intended as a separate contribution by Soumya.

All original work and intellectual contributions are credited to Thoufikur Rahaman.
