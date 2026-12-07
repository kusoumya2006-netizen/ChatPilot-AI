<p align="center">
  <img src="assets/readme-hero.svg" alt="ChatPilot AI — Your conversations, with clarity" width="100%" />
</p>

<p align="center">
  <a href="https://chatpilot-ai-jade.vercel.app/"><strong>✦ EXPLORE THE LIVE DEMO</strong></a>
  &nbsp; · &nbsp;
  <a href="#-what-it-does">Features</a>
  &nbsp; · &nbsp;
  <a href="#-get-started">Get started</a>
  &nbsp; · &nbsp;
  <a href="docs/ARCHITECTURE.md">Architecture</a>
</p>

<p align="center">
  <img alt="React 19" src="https://img.shields.io/badge/React-19-171717?style=flat-square&logo=react&logoColor=61DAFB" />
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-171717?style=flat-square&logo=typescript&logoColor=3178C6" />
  <img alt="Vite" src="https://img.shields.io/badge/Vite-171717?style=flat-square&logo=vite&logoColor=646CFF" />
  <img alt="FastAPI" src="https://img.shields.io/badge/FastAPI-171717?style=flat-square&logo=fastapi&logoColor=009688" />
  <img alt="Supabase" src="https://img.shields.io/badge/Supabase-171717?style=flat-square&logo=supabase&logoColor=3FCF8E" />
</p>

---

## The idea

**ChatPilot AI helps turn everyday conversations into something you can actually act on.**

It is a WhatsApp-focused personal AI assistant built around two things people often struggle to keep together: *how they communicate* and *what they have committed to do*.

It learns communication patterns from historical chats, supports context-aware reply drafting, and brings possible tasks and promises into a reviewable action workflow.

> Not just another reply generator. A little more clarity between “I'll do it” and actually doing it.

## ✦ What it does

<table>
  <tr>
    <td width="50%" valign="top">
      <h3>01 / Your voice, understood</h3>
      Learn patterns in language, tone, slang, sentence length, and formality to help generated replies feel more personal.
    </td>
    <td width="50%" valign="top">
      <h3>02 / Context that stays in context</h3>
      Keep facts and conversation history organized separately for each contact and group.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>03 / Replies with you in control</h3>
      Review generated drafts, edit them, approve them, or reject them. The workflow is designed around human review.
    </td>
    <td width="50%" valign="top">
      <h3>04 / Conversations → Actions</h3>
      Surface possible tasks, promises, and deadlines from conversations as suggestions you can inspect and track.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>05 / Commitment Radar</h3>
      See tracked work by urgency: due today, upcoming, and overdue. Keep the next step visible.
    </td>
    <td width="50%" valign="top">
      <h3>06 / AI that fits your workflow</h3>
      Integrations for Groq, Google Gemini, and OpenRouter, plus a local conversation simulator for testing.
    </td>
  </tr>
</table>

## ✦ Engineering highlights

A look under the hood at the work that makes ChatPilot more than a chat interface.

<table>
  <tr>
    <td width="50%" valign="top">
      <h3>01 / Conversation intelligence</h3>
      Context-aware extraction identifies possible tasks, commitments, and deadlines from conversation content. Detected items remain suggestions until a person reviews them.
    </td>
    <td width="50%" valign="top">
      <h3>02 / Secure action APIs</h3>
      Protected FastAPI endpoints verify Supabase access tokens and derive record ownership from the authenticated identity.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>03 / Owner-level isolation</h3>
      Action access is scoped to the authenticated user. Client-supplied identity is not treated as proof of ownership.
    </td>
    <td width="50%" valign="top">
      <h3>04 / Commitment Radar</h3>
      A focused workflow for reviewing and tracking due-today, upcoming, and overdue commitments, with confirm, complete, and dismiss actions.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>05 / Human-in-the-loop design</h3>
      Extracted actions are reviewable. The user decides what becomes a commitment instead of silently turning conversation text into tasks.
    </td>
    <td width="50%" valign="top">
      <h3>06 / Testable boundaries</h3>
      Authentication and ownership behavior have dedicated backend tests, keeping important security expectations explicit.
    </td>
  </tr>
</table>

### Selected implementation work

| Area | What was implemented |
|:--|:--|
| Backend security | Supabase bearer-token verification for action endpoints |
| Authorization | User ownership derived from verified identity; cross-user access isolation |
| Action workflow | Reviewable conversation-derived task and commitment suggestions |
| Product UI | Action Tracker and Commitment Radar experiences |
| Validation | Dedicated action-authentication test coverage |

<sub>Implementation details and current verification results may evolve; run the repository checks against the branch you are using.</sub>

## ↳ From chat to follow-through

```text
  A conversation happens
          │
          ▼
  A possible commitment is detected
          │
          ▼
  You review the message and context
          │
          ▼
  Confirm it as an action
          │
          ▼
  Track it in Commitment Radar
```

**The important bit:** an extracted task is a suggestion, not an automatic promise. You stay in control of what becomes a tracked commitment.

## ⚙ Built with

| Frontend | Backend & data | AI integrations |
|:--|:--|:--|
| React 19 | Python · FastAPI | Groq |
| TypeScript · Vite | Supabase · PostgreSQL | Google Gemini |
| Tailwind CSS · Lucide | Pydantic · HTTPX | OpenRouter |
| Tauri 2 | Supabase Auth | |

## 🚀 Get started

### Requirements
- Node.js (use a version compatible with the Vite toolchain)
- Python 3.12 recommended
- Supabase project credentials and any AI-provider keys required by your setup

### 1. Clone

```bash
git clone https://github.com/kusoumya2006-netizen/ChatPilot-AI.git
cd ChatPilot-AI
```

### 2. Backend

```bash
cd backend
python -m venv .venv
```

Activate the environment:

```bash
# macOS / Linux
source .venv/bin/activate

# Windows PowerShell
.venv\Scripts\Activate.ps1
```

Then install and run:

```bash
python -m pip install -r requirements.txt
uvicorn main:app --host 127.0.0.1 --port 8000 --reload
```

### 3. Frontend

Open a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Open the local address printed by Vite (usually `http://localhost:5173`).

### 4. Configure your environment

Add the Supabase and AI-provider credentials expected by the application to your local environment configuration.

**Keep secrets out of Git.** Never commit API keys, access tokens, Supabase service-role keys, private environment files, or personal chat exports.

## 🧪 Quality checks

From `frontend/`:

```bash
npm run lint
npm run build
```

From the repository root, with backend dependencies installed:

```bash
python -m pytest
```

The action-authentication suite previously reported 27 passing tests. Run the checks against your current checkout before relying on that result.

## 🔐 Built with care

- Protected action endpoints verify the user's Supabase access token.
- Action ownership is based on the authenticated identity, not a client-supplied user ID.
- Users should only be able to access their own action records.
- Sensitive credentials and private conversation data should never be committed.
- Suggested actions remain subject to user review.

## Project notes

This is an independently maintained repository based on the original project. The live demo showcases the deployed frontend; features that depend on backend services require the relevant services and provider configuration.

- [Architecture overview](docs/ARCHITECTURE.md)
- [Contribution guide](CONTRIBUTING.md)

## Credits

Originally created by **[Thoufikur Rahaman](https://github.com/THOUFIKUR)**.

Original repository: [THOUFIKUR/CHATPILOT-AI](https://github.com/THOUFIKUR/CHATPILOT-AI)

This independent repository is maintained by **Soumya K**. Original authorship and contributions remain credited to the original creator.
