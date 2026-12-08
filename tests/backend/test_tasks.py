"""
Tests for task API endpoints.
"""
import pytest

import main


@pytest.fixture(autouse=True)
def reset_tasks():
    """Tasks live in memory; keep each test isolated."""
    main.tasks.clear()
    yield
    main.tasks.clear()


def create_task(client, title="Review Q4 inventory", priority="high", dueDate="2025-10-08"):
    response = client.post("/api/tasks", json={"title": title, "priority": priority, "dueDate": dueDate})
    assert response.status_code == 201
    return response.json()


class TestTaskEndpoints:
    """Test suite for task endpoints."""

    def test_get_all_tasks_empty(self, client):
        """Test that the API starts with no tasks (mock tasks live in the client)."""
        response = client.get("/api/tasks")
        assert response.status_code == 200
        assert response.json() == []

    def test_create_task(self, client):
        """Test creating a task."""
        task = create_task(client)
        assert task["title"] == "Review Q4 inventory"
        assert task["priority"] == "high"
        assert task["dueDate"] == "2025-10-08"
        assert task["status"] == "pending"

    def test_task_ids_do_not_collide_with_mock_tasks(self, client):
        """Test that API task ids stay above the client mock task ids (1-4)."""
        first = create_task(client)
        second = create_task(client, title="Second")
        assert first["id"] > 4
        assert second["id"] > first["id"]

    def test_get_all_tasks_newest_first(self, client):
        """Test that tasks are listed newest first."""
        first = create_task(client, title="First")
        second = create_task(client, title="Second")

        data = client.get("/api/tasks").json()
        assert [t["id"] for t in data] == [second["id"], first["id"]]

    def test_toggle_task(self, client):
        """Test toggling a task to completed and back."""
        task = create_task(client)

        response = client.patch(f"/api/tasks/{task['id']}")
        assert response.status_code == 200
        assert response.json()["status"] == "completed"

        response = client.patch(f"/api/tasks/{task['id']}")
        assert response.json()["status"] == "pending"

    def test_delete_task(self, client):
        """Test deleting a task."""
        task = create_task(client)

        response = client.delete(f"/api/tasks/{task['id']}")
        assert response.status_code == 200
        assert response.json()["id"] == task["id"]
        assert client.get("/api/tasks").json() == []

    @pytest.mark.parametrize("method", ["patch", "delete"])
    def test_nonexistent_task(self, client, method):
        """Test toggling or deleting a task that doesn't exist."""
        response = getattr(client, method)("/api/tasks/99999")
        assert response.status_code == 404
        assert "not found" in response.json()["detail"].lower()

    @pytest.mark.parametrize("payload", [
        {"title": "", "priority": "high", "dueDate": "2025-10-08"},
        {"title": "No due date", "priority": "high"},
        {"title": "Bad priority", "priority": "urgent", "dueDate": "2025-10-08"},
    ])
    def test_create_task_invalid_input(self, client, payload):
        """Test validation of title, due date and priority."""
        response = client.post("/api/tasks", json=payload)
        assert response.status_code == 422
