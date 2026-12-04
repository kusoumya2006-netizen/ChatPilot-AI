from typing import Any, Dict, List, Optional
from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel, Field
from database import get_supabase
from config import settings
from services.action_extraction_service import extract_action_candidates

router = APIRouter(prefix="/api/actions", tags=["conversation-actions"])


class AnalyzeMessageRequest(BaseModel):
    message_id: str
    # Dry-run by default. Persistence requires an explicit request.
    persist_suggestions: bool = False


class UpdateActionRequest(BaseModel):
    title: Optional[str] = Field(default=None, min_length=1, max_length=240)
    due_at: Optional[str] = None
    status: Optional[str] = None


@router.post("/analyze")
async def analyze_message(req: AnalyzeMessageRequest):
    sb = get_supabase()
    owner_id = settings.DEFAULT_OWNER_ID
    message_res = (
        sb.table("messages")
        .select("id, owner_id, conversation_id, direction, body, message_type, created_at")
        .eq("id", req.message_id)
        .eq("owner_id", owner_id)
        .limit(1)
        .execute()
    )
    if not message_res.data:
        raise HTTPException(status_code=404, detail="Message not found")

    message = message_res.data[0]
    if message.get("message_type") == "media_placeholder" or not (message.get("body") or "").strip():
        return {"message_id": req.message_id, "suggestions": []}

    candidates = extract_action_candidates(message["body"])
    if not req.persist_suggestions or not candidates:
        return {"message_id": req.message_id, "suggestions": candidates}

    saved: List[Dict[str, Any]] = []
    for candidate in candidates:
        row = {
            **candidate,
            "owner_id": owner_id,
            "conversation_id": message["conversation_id"],
            "source_message_id": message["id"],
        }
        try:
            insert_res = sb.table("conversation_actions").insert(row).execute()
            if insert_res.data:
                saved.extend(insert_res.data)
        except Exception as exc:
            # A duplicate suggestion is not a fatal failure. Surface other errors.
            error_text = str(exc).lower()
            if "duplicate" not in error_text and "23505" not in error_text:
                raise HTTPException(status_code=500, detail="Could not save action suggestions")
    return {"message_id": req.message_id, "suggestions": saved}


@router.get("")
async def list_actions(
    status: Optional[str] = Query(default=None, pattern="^(suggested|confirmed|completed|dismissed)$"),
    conversation_id: Optional[str] = None,
):
    sb = get_supabase()
    query = (
        sb.table("conversation_actions")
        .select("*")
        .eq("owner_id", settings.DEFAULT_OWNER_ID)
        .order("created_at", desc=True)
        .limit(200)
    )
    if status:
        query = query.eq("status", status)
    if conversation_id:
        query = query.eq("conversation_id", conversation_id)
    result = query.execute()
    return result.data or []


@router.patch("/{action_id}")
async def update_action(action_id: str, req: UpdateActionRequest):
    allowed_statuses = {"confirmed", "completed", "dismissed"}
    if req.status is not None and req.status not in allowed_statuses:
        raise HTTPException(status_code=400, detail="Invalid action status")

    updates: Dict[str, Any] = {}
    if req.title is not None:
        updates["title"] = req.title.strip()
    if req.due_at is not None:
        updates["due_at"] = req.due_at
    if req.status is not None:
        updates["status"] = req.status
        if req.status == "confirmed":
            from datetime import datetime, timezone
            updates["confirmed_at"] = datetime.now(timezone.utc).isoformat()
        elif req.status == "completed":
            from datetime import datetime, timezone
            updates["completed_at"] = datetime.now(timezone.utc).isoformat()

    if not updates:
        raise HTTPException(status_code=400, detail="No updates supplied")

    result = (
        get_supabase().table("conversation_actions")
        .update(updates)
        .eq("id", action_id)
        .eq("owner_id", settings.DEFAULT_OWNER_ID)
        .execute()
    )
    if not result.data:
        raise HTTPException(status_code=404, detail="Action not found")
    return result.data[0]


@router.delete("/{action_id}")
async def delete_action(action_id: str):
    result = (
        get_supabase().table("conversation_actions")
        .delete()
        .eq("id", action_id)
        .eq("owner_id", settings.DEFAULT_OWNER_ID)
        .execute()
    )
    if not result.data:
        raise HTTPException(status_code=404, detail="Action not found")
    return {"success": True, "id": action_id}
