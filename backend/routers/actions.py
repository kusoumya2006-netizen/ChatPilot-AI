
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field

from auth_dependencies import get_current_user
from database import get_supabase
from services.action_extraction_service import extract_action_candidates


router = APIRouter(
    prefix="/api/actions",
    tags=["conversation-actions"],
)


class AnalyzeMessageRequest(BaseModel):
    message_id: str
    # Dry-run by default. Persistence requires an explicit request.
    persist_suggestions: bool = False


class UpdateActionRequest(BaseModel):
    title: Optional[str] = Field(default=None, min_length=1, max_length=240)
    due_at: Optional[str] = None
    status: Optional[str] = None


def validate_due_at(value: str) -> str:
    """Validate an ISO-8601 datetime and return its normalized representation."""
    try:
        parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
    except (ValueError, AttributeError):
        raise HTTPException(
            status_code=400,
            detail="due_at must be a valid ISO-8601 datetime",
        )

    if parsed.tzinfo is None:
        raise HTTPException(
            status_code=400,
            detail="due_at must include a timezone",
        )

    return parsed.isoformat()


@router.post("/analyze")
async def analyze_message(
    req: AnalyzeMessageRequest,
    current_user=Depends(get_current_user),
):
    sb = get_supabase()
    owner_id = str(current_user.id)

    message_res = (
        sb.table("messages")
        .select(
            "id, owner_id, conversation_id, direction, body, "
            "message_type, created_at"
        )
        .eq("id", req.message_id)
        .eq("owner_id", owner_id)
        .limit(1)
        .execute()
    )

    if not message_res.data:
        raise HTTPException(status_code=404, detail="Message not found")

    message = message_res.data[0]
    if message.get("owner_id") is not None and str(message["owner_id"]) != owner_id:
        raise HTTPException(status_code=404, detail="Message not found")

    if (
        message.get("message_type") == "media_placeholder"
        or not (message.get("body") or "").strip()
    ):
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
            insert_res = (
                sb.table("conversation_actions")
                .insert(row)
                .execute()
            )

            if insert_res.data:
                saved.extend(insert_res.data)

        except Exception as exc:
            # Duplicate suggestions are not fatal.
            error_text = str(exc).lower()

            if "duplicate" not in error_text and "23505" not in error_text:
                raise HTTPException(
                    status_code=500,
                    detail="Could not save action suggestions",
                )

    return {"message_id": req.message_id, "suggestions": saved}


@router.get("")
async def list_actions(
    status: Optional[str] = Query(
        default=None,
        pattern="^(suggested|confirmed|completed|dismissed)$",
    ),
    conversation_id: Optional[str] = None,
    current_user=Depends(get_current_user),
):
    sb = get_supabase()

    query = (
        sb.table("conversation_actions")
        .select("*")
        .eq("owner_id", str(current_user.id))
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
async def update_action(
    action_id: str,
    req: UpdateActionRequest,
    current_user=Depends(get_current_user),
):
    allowed_statuses = {"confirmed", "completed", "dismissed"}

    if req.status is not None and req.status not in allowed_statuses:
        raise HTTPException(
            status_code=400,
            detail="Invalid action status",
        )

    updates: Dict[str, Any] = {}

    if req.title is not None:
        title = req.title.strip()

        if not title:
            raise HTTPException(
                status_code=400,
                detail="Title cannot be empty",
            )

        updates["title"] = title

    if req.due_at is not None:
        updates["due_at"] = validate_due_at(req.due_at)

    if req.status is not None:
        updates["status"] = req.status

        if req.status == "confirmed":
            updates["confirmed_at"] = datetime.now(
                timezone.utc
            ).isoformat()

        elif req.status == "completed":
            updates["completed_at"] = datetime.now(
                timezone.utc
            ).isoformat()

    if not updates:
        raise HTTPException(
            status_code=400,
            detail="No updates supplied",
        )

    updates["updated_at"] = datetime.now(timezone.utc).isoformat()

    result = (
        get_supabase()
        .table("conversation_actions")
        .update(updates)
        .eq("id", action_id)
        .eq("owner_id", str(current_user.id))
        .execute()
    )

    if not result.data:
        raise HTTPException(
            status_code=404,
            detail="Action not found",
        )

    return result.data[0]


@router.delete("/{action_id}")
async def delete_action(
    action_id: str,
    current_user=Depends(get_current_user),
):
    result = (
        get_supabase()
        .table("conversation_actions")
        .delete()
        .eq("id", action_id)
        .eq("owner_id", str(current_user.id))
        .execute()
    )

    if not result.data:
        raise HTTPException(
            status_code=404,
            detail="Action not found",
        )

    return {"success": True, "id": action_id}
