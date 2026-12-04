
import re

from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional, Tuple


_ACTION_VERBS = (
    "send|share|submit|upload|deliver|forward"
)

_ACTION_PATTERNS = [
    (
        re.compile(
            r"\b(?:remind|remember)\s+(?:me\s+)?to\s+"
            r"(?P<task>[^.!?\n]{2,180})",
            re.I,
        ),
        "reminder",
    ),
    (
        re.compile(
            r"\b(?:don't forget|do not forget)\s+to\s+"
            r"(?P<task>[^.!?\n]{2,180})",
            re.I,
        ),
        "reminder",
    ),
    (
        re.compile(
            rf"\b(?:please\s+)?(?:{_ACTION_VERBS})"
            r"\s+(?:me\s+)?(?P<task>[^.!?\n]{2,180})",
            re.I,
        ),
        "task",
    ),
    (
        re.compile(
            r"\b(?:i will|i'll|i shall)\s+"
            r"(?P<task>[^.!?\n]{2,180})",
            re.I,
        ),
        "commitment",
    ),
    (
        re.compile(
            r"\b(?:you will|you'll|you need to|you have to)\s+"
            r"(?P<task>[^.!?\n]{2,180})",
            re.I,
        ),
        "request",
    ),
]

_WEEKDAYS = {
    "monday": 0,
    "tuesday": 1,
    "wednesday": 2,
    "thursday": 3,
    "friday": 4,
    "saturday": 5,
    "sunday": 6,
}


def _extract_due_date(
    text: str,
    now: datetime,
) -> Tuple[Optional[str], Optional[str]]:
    """Extract an explicitly mentioned deadline."""

    normalized = text.lower()

    if re.search(r"\b(today|tonight|end of day|eod)\b", normalized):
        due = now.replace(
            hour=23, minute=59, second=0, microsecond=0
        )
        return due.isoformat(), "today"

    if re.search(r"\btomorrow\b", normalized):
        due = (now + timedelta(days=1)).replace(
            hour=23, minute=59, second=0, microsecond=0
        )
        return due.isoformat(), "tomorrow"

    for day_name, weekday in _WEEKDAYS.items():
        if re.search(rf"\b{day_name}\b", normalized):
            days_ahead = (weekday - now.weekday()) % 7

            if days_ahead == 0:
                days_ahead = 7

            due = (now + timedelta(days=days_ahead)).replace(
                hour=23, minute=59, second=0, microsecond=0
            )
            return due.isoformat(), day_name

    date_match = re.search(
        r"\b(\d{1,2})\s+"
        r"(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)"
        r"[a-z]*\b",
        normalized,
    )

    if date_match:
        day = int(date_match.group(1))
        month = date_match.group(2)

        try:
            due = datetime.strptime(
                f"{day} {month} {now.year}",
                "%d %b %Y",
            ).replace(tzinfo=now.tzinfo)

            if due.date() < now.date():
                due = due.replace(year=now.year + 1)

            due = due.replace(
                hour=23, minute=59, second=0, microsecond=0
            )

            return due.isoformat(), date_match.group(0)

        except ValueError:
            pass

    return None, None


def _clean_task(task: str) -> str:
    """Clean extracted task titles."""

    task = re.sub(
        r"\b(?:by|before|on)\s+"
        r"(?:today|tonight|tomorrow|monday|tuesday|wednesday|"
        r"thursday|friday|saturday|sunday)\b",
        "",
        task,
        flags=re.I,
    )

    task = re.sub(
        r"\b(?:today|tonight|tomorrow|end of day|eod)\b",
        "",
        task,
        flags=re.I,
    )

    task = re.sub(r"\s+", " ", task).strip(" ,;:-")

    task = re.sub(
        r"^(?:me\s+)?the\s+",
        "",
        task,
        flags=re.I,
    )

    task = re.sub(
        rf"^(?:{_ACTION_VERBS})\s+",
        "",
        task,
        flags=re.I,
    )

    task = re.sub(
        r"^(?:me\s+)?the\s+",
        "",
        task,
        flags=re.I,
    )

    return task.strip(" ,;:-")


def _split_coordinated_tasks(task: str) -> List[str]:
    """Split simple coordinated actions into separate suggestions."""

    parts = re.split(
        rf"\s+and\s+(?=(?:{_ACTION_VERBS})\b)",
        task,
        flags=re.I,
    )

    return [part.strip() for part in parts if part.strip()]


def extract_action_candidates(
    text: str,
    now: Optional[datetime] = None,
) -> List[Dict[str, Any]]:
    """
    Extract possible tasks, reminders, and commitments.

    Suggestions require user review.
    No action is automatically confirmed or executed.
    """

    if not isinstance(text, str) or not text.strip():
        return []

    text = text.strip()

    if len(text) > 5000:
        return []

    reference_now = now or datetime.now(timezone.utc)

    candidates: List[Dict[str, Any]] = []
    seen_tasks = set()
    matched_spans = []

    for pattern, action_type in _ACTION_PATTERNS:
        for match in pattern.finditer(text):

            if any(
                match.start() < end and match.end() > start
                for start, end in matched_spans
            ):
                continue

            raw_task = match.group("task")

            shared_due_at, shared_due_text = _extract_due_date(
                raw_task,
                reference_now,
            )

            task_parts = _split_coordinated_tasks(raw_task)

            for raw_part in task_parts:

                due_at, due_text = _extract_due_date(
                    raw_part,
                    reference_now,
                )

                if due_at is None:
                    due_at = shared_due_at
                    due_text = shared_due_text

                task = _clean_task(raw_part)

                if len(task) < 3:
                    continue

                normalized_task = task.casefold()

                if normalized_task in seen_tasks:
                    continue

                seen_tasks.add(normalized_task)

                confidence = (
                    0.82
                    if action_type in {"reminder", "commitment"}
                    else 0.72
                )

                candidates.append({
                    "title": task,
                    "description": None,
                    "due_at": due_at,
                    "due_date_text": due_text,
                    "extraction_confidence": confidence,
                    "status": "suggested",
                    "extracted_by": "rules",
                })

            matched_spans.append((match.start(), match.end()))

    return candidates
def test_coordinated_actions_create_separate_suggestions():
    results = extract_action_candidates(
        "Please send the report and submit the assignment by Friday.",
        now=NOW,
    )

    assert len(results) == 2
    assert results[0]["title"] == "report"
    assert results[1]["title"] == "assignment"
    assert results[0]["due_date_text"] == "friday"
    assert results[1]["due_date_text"] == "friday"
