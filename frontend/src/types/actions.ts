export type ActionStatus = 'suggested' | 'confirmed' | 'completed' | 'dismissed';

export type ExtractedBy = 'rules' | 'ai' | 'manual';

export type ActionBucket = 'overdue' | 'today' | 'upcoming' | 'unscheduled' | 'resolved';

export type ActionPriority = 'urgent' | 'high' | 'normal' | 'low';

export interface ConversationAction {
  id: string;
  owner_id: string;
  conversation_id: string;
  source_message_id: string;
  title: string;
  description?: string | null;
  due_at?: string | null;
  due_date_text?: string | null;
  extraction_confidence: number;
  status: ActionStatus;
  extracted_by: ExtractedBy;
  created_at: string;
  updated_at: string;
  confirmed_at?: string | null;
  completed_at?: string | null;
}

export interface ActionSuggestion {
  title: string;
  description?: string | null;
  due_at?: string | null;
  due_date_text?: string | null;
  extraction_confidence: number;
  status: ActionStatus;
  extracted_by: ExtractedBy;
  id?: string;
}

export interface AnalyzeActionResponse {
  message_id: string;
  suggestions: ActionSuggestion[];
}

export interface ActionUpdatePayload {
  title?: string;
  due_at?: string;
  status?: 'confirmed' | 'completed' | 'dismissed';
}

export interface ConversationContact {
  id?: string;
  display_name?: string;
  phone_e164?: string | null;
  whatsapp_jid?: string | null;
}

export interface ConversationRecord {
  id: string;
  conversation_type?: 'contact' | 'group' | string;
  contact_id?: string | null;
  group_id?: string | null;
  title?: string | null;
  last_message_at?: string | null;
  updated_at?: string | null;
  contacts?: ConversationContact | null;
}

export interface MessageRecord {
  id: string;
  conversation_id: string;
  direction?: 'incoming' | 'outgoing' | 'inbound' | 'outbound' | string;
  sender_name?: string | null;
  sender_identifier?: string | null;
  body?: string | null;
  message_type?: string | null;
  message_timestamp?: string | null;
  created_at?: string | null;
}

export interface ActionEvidence {
  conversationTitle: string;
  contactName: string;
  phoneNumber?: string | null;
  sourceMessage?: MessageRecord | null;
  previousMessage?: MessageRecord | null;
  nextMessage?: MessageRecord | null;
  evidenceStatus: 'found' | 'outside_window' | 'unavailable' | 'loading';
}

export interface EnrichedAction extends ConversationAction {
  bucket: ActionBucket;
  priority: ActionPriority;
  priorityReason: string;
  evidence: ActionEvidence;
}
