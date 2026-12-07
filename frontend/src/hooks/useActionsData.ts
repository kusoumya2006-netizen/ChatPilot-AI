import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../lib/api';
import {
  classifyActionBucket,
  computeActionPriority,
  getConversationDisplayName,
} from '../lib/actionUtils';
import type {
  ActionEvidence,
  ActionUpdatePayload,
  ConversationAction,
  ConversationRecord,
  EnrichedAction,
  MessageRecord,
} from '../types/actions';

export interface FeedbackNotice {
  type: 'success' | 'error' | 'info';
  message: string;
}

export function useActionsData() {
  const [rawActions, setRawActions] = useState<ConversationAction[]>([]);
  const [conversations, setConversations] = useState<ConversationRecord[]>([]);
  const [messagesByConv, setMessagesByConv] = useState<Record<string, MessageRecord[]>>({});
  const [loadedConvIds, setLoadedConvIds] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busyActionId, setBusyActionId] = useState<string | null>(null);
  const [notice, setNotice] = useState<FeedbackNotice | null>(null);

  const [clockNow, setClockNow] = useState(() => Date.now());
  const inFlightConvFetches = useRef<Record<string, Promise<MessageRecord[]>>>({});

  const showNotice = useCallback((type: FeedbackNotice['type'], message: string) => {
    setNotice({ type, message });
  }, []);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 4000);
    return () => clearTimeout(t);
  }, [notice]);

  const fetchConversationMessages = useCallback(async (conversationId: string): Promise<MessageRecord[]> => {
    if (!conversationId) return [];
    const existingPromise = inFlightConvFetches.current[conversationId];
    if (existingPromise) {
      return existingPromise;
    }

    const promise = api
      .getMessages(conversationId)
      .then((msgs) => {
        const list = Array.isArray(msgs) ? msgs : [];
        setMessagesByConv((prev) => ({ ...prev, [conversationId]: list }));
        setLoadedConvIds((prev) => ({ ...prev, [conversationId]: true }));
        return list;
      })
      .catch(() => {
        setLoadedConvIds((prev) => ({ ...prev, [conversationId]: true }));
        return [];
      })
      .finally(() => {
        delete inFlightConvFetches.current[conversationId];
      });

    inFlightConvFetches.current[conversationId] = promise;
    return promise;
  }, []);

  const loadAll = useCallback(
    async (silent = false) => {
      if (silent) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError(null);

      try {
        const [actionsRes, convsRes] = await Promise.all([
          api.getActions(),
          api.getConversations().catch(() => []),
        ]);

        const actionList = Array.isArray(actionsRes) ? actionsRes : [];
        const convList = Array.isArray(convsRes) ? convsRes : [];

        setRawActions(actionList);
        setConversations(convList);
        setClockNow(Date.now());

        const uniqueConvIds = Array.from(
          new Set(actionList.map((a) => a.conversation_id).filter(Boolean))
        );

        await Promise.all(uniqueConvIds.map((cid) => fetchConversationMessages(cid)));
      } catch (err: any) {
        setError(err?.message || 'Unable to load actions. Please check authentication and backend status.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [fetchConversationMessages]
  );

  useEffect(() => {
    loadAll(false);
  }, [loadAll]);

  const conversationMap = useMemo(() => {
    const map: Record<string, ConversationRecord> = {};
    for (const conv of conversations) {
      if (conv?.id) map[conv.id] = conv;
    }
    return map;
  }, [conversations]);

  const actions: EnrichedAction[] = useMemo(() => {
    const now = new Date(clockNow);
    return rawActions.map((action) => {
      const bucket = classifyActionBucket(action, now);
      const { priority, reason } = computeActionPriority(action, bucket, now);
      const conv = conversationMap[action.conversation_id];
      const contactName = getConversationDisplayName(conv);
      const conversationTitle = conv?.title || contactName;
      const convMsgs = messagesByConv[action.conversation_id];
      const hasLoadedConv = Boolean(loadedConvIds[action.conversation_id]);

      let evidence: ActionEvidence = {
        conversationTitle,
        contactName,
        phoneNumber: conv?.contacts?.phone_e164 || null,
        sourceMessage: null,
        previousMessage: null,
        nextMessage: null,
        evidenceStatus: hasLoadedConv ? 'unavailable' : 'loading',
      };

      if (Array.isArray(convMsgs)) {
        const idx = convMsgs.findIndex((m) => m.id === action.source_message_id);
        if (idx !== -1) {
          evidence = {
            ...evidence,
            sourceMessage: convMsgs[idx],
            previousMessage: idx > 0 ? convMsgs[idx - 1] : null,
            nextMessage: idx < convMsgs.length - 1 ? convMsgs[idx + 1] : null,
            evidenceStatus: 'found',
          };
        } else if (hasLoadedConv) {
          evidence = {
            ...evidence,
            evidenceStatus: convMsgs.length > 0 ? 'outside_window' : 'unavailable',
          };
        }
      }

      return {
        ...action,
        bucket,
        priority,
        priorityReason: reason,
        evidence,
      };
    });
  }, [rawActions, conversationMap, messagesByConv, loadedConvIds, clockNow]);

  const counts = useMemo(() => {
    const c = {
      total: actions.length,
      overdue: 0,
      today: 0,
      upcoming: 0,
      unscheduled: 0,
      resolved: 0,
      suggested: 0,
      confirmed: 0,
      completed: 0,
      dismissed: 0,
      open: 0,
    };
    for (const a of actions) {
      c[a.bucket] += 1;
      c[a.status] += 1;
      if (a.status === 'suggested' || a.status === 'confirmed') {
        c.open += 1;
      }
    }
    return c;
  }, [actions]);

  const patchAction = useCallback(
    async (actionId: string, payload: ActionUpdatePayload, successMsg?: string) => {
      setBusyActionId(actionId);
      try {
        const updated = await api.updateAction(actionId, payload);
        setRawActions((prev) =>
          prev.map((item) => (item.id === actionId ? { ...item, ...updated } : item))
        );
        if (successMsg) showNotice('success', successMsg);
        return updated;
      } catch (err: any) {
        const msg = err?.message || 'Failed to update action';
        showNotice('error', msg);
        throw err;
      } finally {
        setBusyActionId(null);
      }
    },
    [showNotice]
  );

  const confirmAction = useCallback(
    (actionId: string) =>
      patchAction(actionId, { status: 'confirmed' }, 'Commitment confirmed.'),
    [patchAction]
  );

  const completeAction = useCallback(
    (actionId: string) =>
      patchAction(actionId, { status: 'completed' }, 'Commitment marked completed.'),
    [patchAction]
  );

  const dismissAction = useCallback(
    (actionId: string) =>
      patchAction(actionId, { status: 'dismissed' }, 'Commitment dismissed.'),
    [patchAction]
  );

  const updateActionDetails = useCallback(
    (actionId: string, payload: ActionUpdatePayload) =>
      patchAction(actionId, payload, 'Action details updated.'),
    [patchAction]
  );

  const removeAction = useCallback(
    async (actionId: string) => {
      setBusyActionId(actionId);
      try {
        await api.deleteAction(actionId);
        setRawActions((prev) => prev.filter((item) => item.id !== actionId));
        showNotice('success', 'Action deleted.');
      } catch (err: any) {
        showNotice('error', err?.message || 'Failed to delete action');
        throw err;
      } finally {
        setBusyActionId(null);
      }
    },
    [showNotice]
  );

  const analyzeMessageDryRun = useCallback(async (messageId: string) => {
    return api.analyzeMessageForActions(messageId, false);
  }, []);

  const persistMessageSuggestions = useCallback(
    async (messageId: string) => {
      const res = await api.analyzeMessageForActions(messageId, true);
      const saved = Array.isArray(res?.suggestions) ? res.suggestions : [];
      await loadAll(true);
      if (saved.length > 0) {
        showNotice(
          'success',
          `Saved ${saved.length} action suggestion${saved.length === 1 ? '' : 's'} to tracker.`
        );
      } else {
        showNotice(
          'info',
          'Suggestions already exist in tracker or none were saved.'
        );
      }
      return res;
    },
    [loadAll, showNotice]
  );

  return {
    actions,
    conversations,
    messagesByConv,
    counts,
    loading,
    refreshing,
    error,
    busyActionId,
    notice,
    setNotice,
    refresh: () => loadAll(true),
    fetchConversationMessages,
    confirmAction,
    completeAction,
    dismissAction,
    updateActionDetails,
    removeAction,
    analyzeMessageDryRun,
    persistMessageSuggestions,
  };
}
