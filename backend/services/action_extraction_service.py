import re
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional, Tuple


# Conservative English-language first pass. This intentionally prefers missed
# detections over noisy suggestions. Ambiguous relative dates are not converted
# into timestamps unless the message gives an unambiguous weekday/date.
_ACTION_PATTERNS = [
    (re.compile(r"\b(?:please\s+)?(?:send|share|submit|upload|deliver|forward)\s+(?:me\s+)?(?P<task>[^.!?\n]{2,180})", re.I), "task"),
    (re.compile(r"\b(?:remind|remember)\s+(?:me\s+)?to\s+(?P<task>[^.!?\n]{2,180})", re.I), "reminder"),
    (re.compile(r"\b(?:don't forget|do not forget)\s+to\s+(?P<task>[^.!?\n]{2,180})", re.I), "reminder"),
    (re.compile(r"\b(?:i will|i'll|i shall|i can)\s+(?P<task>[^.!?\n]{2,180})", re.I), "commitment"),
    (re.compile(r"\b(?:you will|you'll|you need to|you have to|please)\s+(?P<task>[^.!?\n]{2,180})", re.I), "request"),
]

_WEEKDAYS = {
    "monday": 0, "tuesday": 1, "wednesday": 2, "thursday": 3,
    "friday": 4, "saturday": 5, "sunday": 6,
}


def _extract_due_date(text: str, now: datetime) -> Tuple[Optional[str], Optional[str]]:
    lower = text.lower()
    if re.search(r"\b(today|tonight)\b", lower):
        due = now.replace(hour=23, minute=59, second=0, microsecond=0)
        return due.isoformat(), "today"
    if re.search(r"\btomorrow\b", lower):
        due = (now + timedelta(days=1)).replace(hour=23, minute=59, second=0, microsecond=0)
        return due.isoformat(), "tomorrow"

    for day, weekday in _WEEKDAYS.items():
        if re.search(rf"\b{day}\b", lower):
            delta = (weekday - now.weekday()) % 7
            if delta == 0:
                delta = 7
            due = (now + timedelta(days=delta)).replace(hour=23, minute=59, second=0, microsecond=0)
            return due.isoformat(), day.title()

    match = re.search(r"\b(\d{1,2})\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b", lower)
    if match:
        month_names = {name: idx for idx, name in enumerate(
            ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"], 1
        )}
        try:
            due = datetime(now.year, month_names[match.group(2)], int(match.group(1)), 23, 59, tzinfo=now.tzinfo)
            if due.date() < now.date():
                due = due.replace(year=now.year + 1)
            return due.isoformat(), match.group(0)
        except ValueError:
            return None, match.group(0)

    # Recognize a deadline reference without pretending we know its calendar date.
    if re.search(r"\b(by|before|until)\s+(end of (?:the )?(?:day|week|month)|eod|eow)\b", lower):
        phrase = re.search(r"\b(?:by|before|until)\s+(?:end of (?:the )?(?:day|week|month)|eod|eow)\b", lower)
        return None, phrase.group(0) if phrase else None
    return None, None


def extract_action_candidates(message_text: str, now: Optional[datetime] = None) -> List[Dict[str, Any]]:
    """Extract conservative task suggestions from one message; never performs actions."""
    text = (message_text or "").strip()
    if not text or len(text) > 5000:
        return []
    reference_now = now or datetime.now(timezone.utc)
    candidates: List[Dict[str, Any]] = []

    for pattern, kind in _ACTION_PATTERNS:
        for match in pattern.finditer(text):
            task = re.split(r"\b(?:by|before|on)\s+(?:today|tomorrow|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b", match.group("task"), maxsplit=1, flags=re.I)[0]
            task = re.sub(r"\s+", " ", task).strip(" ,;:-")
            if len(task) < 3:
                continue
            # Avoid treating generic chat as a task.
            if task.lower() in {"it", "that", "this", "something", "anything"}:
                continue
            due_at, due_text = _extract_due_date(text, reference_now)
            confidence = 0.82 if kind in {"reminder", "commitment"} else 0.72
            candidates.append({
                "title": task[:240],
                "description": f"Detected as a {kind} in a conversation message.",
                "due_at": due_at,
                "due_date_text": due_text,
                "extraction_confidence": confidence,
                "status": "suggested",
                "extracted_by": "rules",
            })

    # Deduplicate identical title suggestions from overlapping patterns.
    unique: Dict[str, Dict[str, Any]] = {}
    for candidate in candidates:
        key = candidate["title"].casefold()
        if key not in unique or candidate["extraction_confidence"] > unique[key]["extraction_confidence"]:
            unique[key] = candidate
    return list(unique.values())
