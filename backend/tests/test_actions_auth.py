import sys
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import MagicMock, patch

import pytest
from fastapi import Depends, FastAPI
from fastapi.testclient import TestClient
from supabase_auth.errors import AuthApiError, AuthInvalidJwtError, AuthRetryableError

BACKEND_DIR = str(Path(__file__).resolve().parents[1])
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

from auth_dependencies import get_current_user
from config import settings
from routers import actions


@pytest.fixture
def app():
    application = FastAPI()
    application.include_router(actions.router)
    return application


@pytest.fixture
def client(app):
    app.dependency_overrides[get_current_user] = lambda: SimpleNamespace(
        id="user-a"
    )

    yield TestClient(app)

    app.dependency_overrides.clear()


@pytest.mark.parametrize(
    ("method", "path", "json_body"),
    [
        ("get", "/api/actions", None),
        ("post", "/api/actions/analyze", {"message_id": "message-123"}),
        ("patch", "/api/actions/action-123", {"status": "confirmed"}),
        ("delete", "/api/actions/action-123", None),
    ],
)
def test_missing_token_is_rejected(app, method, path, json_body):
    test_client = TestClient(app)
    kwargs = {"json": json_body} if json_body is not None else {}
    response = getattr(test_client, method)(path, **kwargs)

    assert response.status_code == 401
    assert response.json()["detail"] == "Authentication required"


def test_blank_bearer_token_is_rejected(app):
    response = TestClient(app).get(
        "/api/actions",
        headers={"Authorization": "Bearer    "},
    )

    assert response.status_code == 401
    assert response.json()["detail"] == "Authentication required"


def test_invalid_token_is_rejected():
    with patch("auth_dependencies.create_client") as create_client:
        auth_client = create_client.return_value
        auth_client.auth.get_user.return_value = SimpleNamespace(user=None)

        test_app = FastAPI()

        @test_app.get("/protected")
        def protected(user=Depends(get_current_user)):
            return {"user_id": str(user.id)}

        response = TestClient(test_app).get(
            "/protected",
            headers={"Authorization": "Bearer invalid-token"},
        )

    assert response.status_code == 401
    assert response.json()["detail"] == "Invalid or expired access token"


@pytest.mark.parametrize(
    "auth_error",
    [
        AuthApiError("invalid JWT", 401, "bad_jwt"),
        AuthApiError("token expired", 403, "invalid_jwt"),
        AuthInvalidJwtError("malformed jwt"),
    ],
)
def test_supabase_auth_rejection_returns_401(auth_error):
    with patch("auth_dependencies.create_client") as create_client:
        auth_client = create_client.return_value
        auth_client.auth.get_user.side_effect = auth_error

        test_app = FastAPI()

        @test_app.get("/protected")
        def protected(user=Depends(get_current_user)):
            return {"user_id": str(user.id)}

        response = TestClient(test_app).get(
            "/protected",
            headers={"Authorization": "Bearer expired-token"},
        )

    assert response.status_code == 401
    assert response.json()["detail"] == "Invalid or expired access token"


@pytest.mark.parametrize(
    "service_error",
    [
        AuthRetryableError("upstream timeout", 503),
        AuthApiError("internal auth error", 500, "unexpected_failure"),
        RuntimeError("connection refused"),
    ],
)
def test_verification_service_failure_fails_closed(service_error):
    with patch("auth_dependencies.create_client") as create_client:
        auth_client = create_client.return_value
        auth_client.auth.get_user.side_effect = service_error

        test_app = FastAPI()

        @test_app.get("/protected")
        def protected(user=Depends(get_current_user)):
            return {"user_id": str(user.id)}

        response = TestClient(test_app).get(
            "/protected",
            headers={"Authorization": "Bearer valid-token"},
        )

    assert response.status_code == 503
    assert response.json()["detail"] == "Authentication service temporarily unavailable"


def test_valid_token_returns_verified_user_without_service_role_key():
    verified_user = SimpleNamespace(id="verified-user")

    with patch("auth_dependencies.create_client") as create_client:
        auth_client = create_client.return_value
        auth_client.auth.get_user.return_value = SimpleNamespace(
            user=verified_user
        )

        test_app = FastAPI()

        @test_app.get("/protected")
        def protected(user=Depends(get_current_user)):
            return {"user_id": str(user.id)}

        response = TestClient(test_app).get(
            "/protected",
            headers={"Authorization": "Bearer valid-token"},
        )

    assert response.status_code == 200
    assert response.json() == {"user_id": "verified-user"}
    create_client.assert_called_once_with(
        settings.SUPABASE_URL,
        settings.SUPABASE_PUBLISHABLE_KEY,
    )
    assert create_client.call_args.args[1] != settings.SUPABASE_SECRET_KEY
    auth_client.auth.get_user.assert_called_once_with("valid-token")


def test_list_actions_filters_by_authenticated_user(client, monkeypatch):
    mock_supabase = MagicMock()
    monkeypatch.setattr(actions, "get_supabase", lambda: mock_supabase)

    builder = mock_supabase.table.return_value.select.return_value
    owner_filter = builder.eq.return_value

    owner_filter.order.return_value.limit.return_value.execute.return_value = (
        SimpleNamespace(data=[])
    )

    response = client.get("/api/actions")

    assert response.status_code == 200
    assert response.json() == []
    mock_supabase.table.assert_called_once_with("conversation_actions")
    builder.eq.assert_called_once_with("owner_id", "user-a")


def test_analyze_message_filters_source_by_authenticated_user(
    client, monkeypatch
):
    mock_supabase = MagicMock()
    monkeypatch.setattr(actions, "get_supabase", lambda: mock_supabase)

    select_builder = mock_supabase.table.return_value.select.return_value
    id_filter = select_builder.eq.return_value

    id_filter.eq.return_value.limit.return_value.execute.return_value = (
        SimpleNamespace(data=[])
    )

    response = client.post(
        "/api/actions/analyze",
        json={"message_id": "message-123"},
    )

    assert response.status_code == 404
    mock_supabase.table.assert_called_once_with("messages")
    select_builder.eq.assert_called_once_with("id", "message-123")
    id_filter.eq.assert_called_once_with("owner_id", "user-a")


def test_analyze_message_persists_with_authenticated_owner_id(
    client, monkeypatch
):
    mock_supabase = MagicMock()
    monkeypatch.setattr(actions, "get_supabase", lambda: mock_supabase)

    messages_table = MagicMock()
    actions_table = MagicMock()

    def table_router(name):
        if name == "messages":
            return messages_table
        if name == "conversation_actions":
            return actions_table
        raise AssertionError(f"Unexpected table: {name}")

    mock_supabase.table.side_effect = table_router

    select_builder = messages_table.select.return_value
    id_filter = select_builder.eq.return_value
    id_filter.eq.return_value.limit.return_value.execute.return_value = (
        SimpleNamespace(
            data=[
                {
                    "id": "message-123",
                    "owner_id": "user-a",
                    "conversation_id": "conv-1",
                    "direction": "inbound",
                    "body": "Please send me the report by tomorrow.",
                    "message_type": "text",
                    "created_at": "2026-12-04T10:00:00+00:00",
                }
            ]
        )
    )

    inserted_rows = []

    def capture_insert(row):
        inserted_rows.append(row)
        insert_exec = MagicMock()
        insert_exec.execute.return_value = SimpleNamespace(data=[{**row, "id": "act-1"}])
        return insert_exec

    actions_table.insert.side_effect = capture_insert

    response = client.post(
        "/api/actions/analyze",
        json={
            "message_id": "message-123",
            "persist_suggestions": True,
            "owner_id": "spoofed-user",
        },
    )

    assert response.status_code == 200
    assert len(inserted_rows) == 1
    assert inserted_rows[0]["owner_id"] == "user-a"
    assert inserted_rows[0]["conversation_id"] == "conv-1"
    assert inserted_rows[0]["source_message_id"] == "message-123"


def test_update_action_filters_by_authenticated_user(client, monkeypatch):
    mock_supabase = MagicMock()
    monkeypatch.setattr(actions, "get_supabase", lambda: mock_supabase)

    builder = mock_supabase.table.return_value.update.return_value
    id_filter = builder.eq.return_value

    id_filter.eq.return_value.execute.return_value = SimpleNamespace(data=[])

    response = client.patch(
        "/api/actions/action-123",
        json={"status": "confirmed"},
    )

    assert response.status_code == 404
    mock_supabase.table.assert_called_once_with("conversation_actions")
    builder.eq.assert_called_once_with("id", "action-123")
    id_filter.eq.assert_called_once_with("owner_id", "user-a")


def test_delete_action_filters_by_authenticated_user(client, monkeypatch):
    mock_supabase = MagicMock()
    monkeypatch.setattr(actions, "get_supabase", lambda: mock_supabase)

    builder = mock_supabase.table.return_value.delete.return_value
    id_filter = builder.eq.return_value

    id_filter.eq.return_value.execute.return_value = SimpleNamespace(data=[])

    response = client.delete("/api/actions/action-123")

    assert response.status_code == 404
    mock_supabase.table.assert_called_once_with("conversation_actions")
    builder.eq.assert_called_once_with("id", "action-123")
    id_filter.eq.assert_called_once_with("owner_id", "user-a")
