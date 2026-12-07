from datetime import datetime, timezone

from backend.services.action_extraction_service import extract_action_candidates


NOW = datetime(2026, 12, 4, 10, 0, tzinfo=timezone.utc)


def test_send_request_creates_one_suggestion():
    results = extract_action_candidates(
        "Please send me the report by tomorrow.",
        now=NOW,
    )
    assert len(results) == 1
    assert "report" in results[0]["title"].lower()
    assert results[0]["due_date_text"] == "tomorrow"


def test_reminder_creates_one_suggestion():
    results = extract_action_candidates(
        "Remember to submit the assignment today.",
        now=NOW,
    )
    assert len(results) == 1
    assert "assignment" in results[0]["title"].lower()
    assert results[0]["due_date_text"] == "today"


def test_clear_commitment_is_detected():
    results = extract_action_candidates(
        "I'll finish the documentation on Friday.",
        now=NOW,
    )
    assert len(results) == 1
    assert "documentation" in results[0]["title"].lower()


def test_casual_offer_is_not_a_task():
    results = extract_action_candidates(
        "I can help you with that.",
        now=NOW,
    )
    assert results == []


def test_normal_conversation_is_not_a_task():
    assert extract_action_candidates("Hello, how are you?", now=NOW) == []


def test_empty_message_is_ignored():
    assert extract_action_candidates("", now=NOW) == []
def test_multiple_tasks_keep_individual_deadlines():
    results = extract_action_candidates(
        "Please send the report tomorrow. "
        "Please submit the assignment by Friday.",
        now=NOW,
    )

    assert len(results) == 2
    assert results[0]["due_date_text"] == "tomorrow"
    assert results[1]["due_date_text"] == "friday"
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
def test_reminder_with_embedded_action_verb_creates_one_suggestion():
    results = extract_action_candidates(
        "Remind me to submit the report by Friday.",
        now=NOW,
    )

    assert len(results) == 1
    assert results[0]["title"] == "report"
    assert results[0]["due_date_text"] == "friday"
    assert results[0]["extraction_confidence"] == 0.82