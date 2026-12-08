"""
Tests for purchase order API endpoints.
"""
import pytest

import main


@pytest.fixture(autouse=True)
def reset_purchase_orders():
    """Purchase orders live in memory; keep each test isolated."""
    saved = list(main.purchase_orders)
    main.purchase_orders.clear()
    yield
    main.purchase_orders.clear()
    main.purchase_orders.extend(saved)


def po_payload(backlog_item_id="1", **overrides):
    payload = {
        "backlog_item_id": backlog_item_id,
        "supplier_name": "Acme Filters",
        "quantity": 350,
        "unit_cost": 12.5,
        "expected_delivery_date": "2025-12-20",
        "notes": "Expedite",
    }
    payload.update(overrides)
    return payload


class TestPurchaseOrderEndpoints:
    """Test suite for purchase order endpoints."""

    def test_create_purchase_order(self, client):
        """Test creating a purchase order for a backlog item."""
        response = client.post("/api/purchase-orders", json=po_payload())
        assert response.status_code == 201

        po = response.json()
        assert po["id"].startswith("PO-")
        assert po["backlog_item_id"] == "1"
        assert po["supplier_name"] == "Acme Filters"
        assert po["quantity"] == 350
        assert po["status"] == "Pending"
        assert "T" in po["created_date"]

    def test_get_purchase_order_by_backlog_item(self, client):
        """Test fetching the purchase order of a backlog item."""
        created = client.post("/api/purchase-orders", json=po_payload()).json()

        response = client.get("/api/purchase-orders/1")
        assert response.status_code == 200
        assert response.json() == created

    def test_get_nonexistent_purchase_order(self, client):
        """Test fetching a purchase order for an item without one."""
        response = client.get("/api/purchase-orders/1")
        assert response.status_code == 404
        assert "not found" in response.json()["detail"].lower()

    def test_create_purchase_order_unknown_backlog_item(self, client):
        """Test that a PO for an unknown backlog item is rejected."""
        response = client.post("/api/purchase-orders", json=po_payload("nonexistent-999"))
        assert response.status_code == 404
        assert "not found" in response.json()["detail"].lower()

    def test_create_duplicate_purchase_order(self, client):
        """Test that a backlog item gets at most one purchase order."""
        assert client.post("/api/purchase-orders", json=po_payload()).status_code == 201

        response = client.post("/api/purchase-orders", json=po_payload())
        assert response.status_code == 409

    @pytest.mark.parametrize("field,value", [
        ("quantity", 0),
        ("unit_cost", -1),
        ("supplier_name", ""),
    ])
    def test_create_purchase_order_invalid_input(self, client, field, value):
        """Test validation of quantity, unit cost and supplier."""
        response = client.post("/api/purchase-orders", json=po_payload(**{field: value}))
        assert response.status_code == 422

    def test_backlog_reflects_purchase_order(self, client):
        """Test that the backlog exposes the PO id the Dashboard uses for View PO."""
        backlog = client.get("/api/backlog").json()
        item = next(b for b in backlog if b["id"] == "1")
        assert item["has_purchase_order"] is False
        assert item["purchase_order_id"] is None

        po = client.post("/api/purchase-orders", json=po_payload()).json()

        backlog = client.get("/api/backlog").json()
        item = next(b for b in backlog if b["id"] == "1")
        assert item["has_purchase_order"] is True
        assert item["purchase_order_id"] == po["id"]
