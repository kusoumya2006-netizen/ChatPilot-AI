-- Conversation-to-Action Tracker: additive schema
-- Stores user-reviewed task suggestions extracted from existing conversation messages.
-- No existing tables or message records are modified.

BEGIN;

CREATE TABLE IF NOT EXISTS public.conversation_actions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  conversation_id uuid NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  source_message_id uuid NOT NULL REFERENCES public.messages(id) ON DELETE CASCADE,
  title text NOT NULL CHECK (length(trim(title)) BETWEEN 1 AND 240),
  description text,
  due_at timestamptz,
  due_date_text text,
  extraction_confidence numeric(4,3) NOT NULL DEFAULT 0
    CHECK (extraction_confidence >= 0 AND extraction_confidence <= 1),
  status text NOT NULL DEFAULT 'suggested'
    CHECK (status IN ('suggested', 'confirmed', 'completed', 'dismissed')),
  extracted_by text NOT NULL DEFAULT 'rules'
    CHECK (extracted_by IN ('rules', 'ai', 'manual')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  confirmed_at timestamptz,
  completed_at timestamptz,
  UNIQUE (owner_id, source_message_id, title)
);

CREATE INDEX IF NOT EXISTS idx_conversation_actions_owner_status_due
  ON public.conversation_actions(owner_id, status, due_at);

CREATE INDEX IF NOT EXISTS idx_conversation_actions_conversation_created
  ON public.conversation_actions(conversation_id, created_at DESC);

ALTER TABLE public.conversation_actions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS conversation_actions_owner_select ON public.conversation_actions;
CREATE POLICY conversation_actions_owner_select
  ON public.conversation_actions FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = owner_id);

DROP POLICY IF EXISTS conversation_actions_owner_insert ON public.conversation_actions;
CREATE POLICY conversation_actions_owner_insert
  ON public.conversation_actions FOR INSERT TO authenticated
  WITH CHECK ((SELECT auth.uid()) = owner_id);

DROP POLICY IF EXISTS conversation_actions_owner_update ON public.conversation_actions;
CREATE POLICY conversation_actions_owner_update
  ON public.conversation_actions FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = owner_id)
  WITH CHECK ((SELECT auth.uid()) = owner_id);

DROP POLICY IF EXISTS conversation_actions_owner_delete ON public.conversation_actions;
CREATE POLICY conversation_actions_owner_delete
  ON public.conversation_actions FOR DELETE TO authenticated
  USING ((SELECT auth.uid()) = owner_id);

REVOKE ALL ON public.conversation_actions FROM anon, public;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.conversation_actions TO authenticated;
GRANT ALL ON public.conversation_actions TO service_role;

COMMIT;
