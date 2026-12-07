# Architecture Notes

This document describes the current high-level application boundaries. It is intentionally concise; implementation details should be verified against the relevant source modules.

## System boundaries

- **Frontend:** React and TypeScript application built with Vite. It contains the chat experience, reply workflows, settings, and the conversation action-tracking interface.
- **Backend:** FastAPI application exposing HTTP endpoints and coordinating protected application operations.
- **Identity and persistence:** Supabase provides authentication and PostgreSQL-backed data services.
- **AI providers:** Groq, Google Gemini, and OpenRouter are supported integrations. Provider use depends on valid runtime configuration.

## Conversation-to-Action flow

1. A conversation is processed to identify a possible task, commitment, or deadline.
2. The result is presented as a suggestion rather than silently treated as a confirmed commitment.
3. The user reviews the evidence and decides whether to track the action.
4. Tracked actions can be organized by due status in Commitment Radar.
5. Protected action operations must be scoped to the authenticated user.

## Authentication and ownership

Protected action endpoints verify the Supabase access token and use the verified user identity for ownership checks. Client-provided ownership identifiers must not be trusted as authorization.

Expected behavior:
- Missing or invalid credentials are rejected.
- A user can access only their own action records.
- Authentication-provider failures are surfaced as service errors rather than treated as successful authentication.

## Design principles

- **Review before commitment:** extracted actions remain suggestions until the user confirms them.
- **Least privilege:** every protected data operation is scoped to the authenticated user.
- **Separation of concerns:** UI presentation, API orchestration, authentication, and persistence remain distinct responsibilities.
- **Privacy-conscious defaults:** avoid logging message contents or credentials unnecessarily.

## Change this document when

Update this overview when a change materially alters the frontend/backend boundary, authentication flow, action lifecycle, persistence model, or AI-provider integration.
