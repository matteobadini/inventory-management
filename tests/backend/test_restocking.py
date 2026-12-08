"""
Tests for restocking API endpoints.
"""
import pytest

import main


@pytest.fixture(autouse=True)
def reset_submitted_orders():
    """Submitted orders live in memory; start every test from an empty list."""
    main.submitted_orders.clear()
    yield
    main.submitted_orders.clear()


class TestRestockRecommendations:
    """Test suite for GET /api/restocking/recommendations."""

    def test_zero_budget_returns_no_items(self, client):
        """Test that a zero budget recommends nothing but still reports the max budget."""
        response = client.get("/api/restocking/recommendations?budget=0")
        assert response.status_code == 200

        data = response.json()
        assert data["items"] == []
        assert data["total_cost"] == 0
        assert data["max_budget"] > 0

    def test_recommendations_stay_within_budget(self, client):
        """Test that recommended items never cost more than the budget."""
        for budget in [100, 1000, 2500, 5000]:
            data = client.get(f"/api/restocking/recommendations?budget={budget}").json()
            assert data["total_cost"] <= budget
            assert data["remaining"] == pytest.approx(budget - data["total_cost"], abs=0.01)
            assert data["total_cost"] == pytest.approx(sum(i["line_total"] for i in data["items"]), abs=0.01)

    def test_max_budget_covers_every_gap(self, client):
        """Test that the max budget restocks the full gap of every item with one."""
        max_budget = client.get("/api/restocking/recommendations?budget=0").json()["max_budget"]
        data = client.get(f"/api/restocking/recommendations?budget={max_budget}").json()

        forecasts = client.get("/api/demand").json()
        gaps = {f["item_sku"]: f["forecasted_demand"] - f["current_demand"] for f in forecasts}
        expected = {sku: gap for sku, gap in gaps.items() if gap > 0}

        assert {i["sku"]: i["quantity"] for i in data["items"]} == expected
        assert data["total_cost"] == pytest.approx(max_budget, abs=0.01)

    def test_decreasing_demand_is_never_recommended(self, client):
        """Test that items whose forecast is below current demand are skipped."""
        data = client.get("/api/restocking/recommendations?budget=1000000").json()
        assert all(i["trend"] != "decreasing" for i in data["items"])
        assert "MTR-304" not in [i["sku"] for i in data["items"]]

    def test_increasing_trend_ranked_first(self, client):
        """Test that rising-demand items come before stable ones."""
        data = client.get("/api/restocking/recommendations?budget=1000000").json()
        trends = [i["trend"] for i in data["items"]]
        assert trends == sorted(trends, key=lambda t: {"increasing": 0, "stable": 1}[t])

    def test_partial_quantity_when_budget_runs_out(self, client):
        """Test that the top item gets a partial quantity when the budget is small."""
        data = client.get("/api/restocking/recommendations?budget=500").json()
        first = data["items"][0]
        # WDG-001 has the largest increasing gap (150 units at 24.99), so 500 buys 20 units
        assert first["sku"] == "WDG-001"
        assert first["quantity"] == 20

    def test_negative_budget_rejected(self, client):
        """Test that a negative budget is a validation error."""
        response = client.get("/api/restocking/recommendations?budget=-1")
        assert response.status_code == 422


class TestRestockOrders:
    """Test suite for POST/GET /api/restocking/orders."""

    def test_no_orders_initially(self, client):
        """Test that the submitted orders list starts empty."""
        response = client.get("/api/restocking/orders")
        assert response.status_code == 200
        assert response.json() == []

    def test_place_order(self, client):
        """Test placing an order prices it from the forecast and uses the slowest lead time."""
        response = client.post("/api/restocking/orders", json={
            "items": [{"sku": "WDG-001", "quantity": 10}, {"sku": "GSK-203", "quantity": 4}]
        })
        assert response.status_code == 201

        order = response.json()
        assert order["status"] == "Submitted"
        assert order["order_number"].startswith("RST-")
        assert order["total_value"] == pytest.approx(10 * 24.99 + 4 * 8.75, abs=0.01)
        assert order["lead_time_days"] == 10  # max(WDG-001: 10, GSK-203: 7)
        assert order["expected_delivery"] > order["submitted_at"]

    def test_submitted_orders_listed_newest_first(self, client):
        """Test that GET returns placed orders, newest first."""
        first = client.post("/api/restocking/orders", json={"items": [{"sku": "WDG-001", "quantity": 1}]}).json()
        second = client.post("/api/restocking/orders", json={"items": [{"sku": "CTL-330", "quantity": 1}]}).json()

        data = client.get("/api/restocking/orders").json()
        assert [o["order_number"] for o in data] == [second["order_number"], first["order_number"]]

    def test_unknown_sku_rejected(self, client):
        """Test that an unknown SKU returns 400 and stores nothing."""
        response = client.post("/api/restocking/orders", json={"items": [{"sku": "NOPE-000", "quantity": 1}]})
        assert response.status_code == 400
        assert client.get("/api/restocking/orders").json() == []

    def test_invalid_quantity_rejected(self, client):
        """Test that zero or negative quantities fail validation."""
        response = client.post("/api/restocking/orders", json={"items": [{"sku": "WDG-001", "quantity": 0}]})
        assert response.status_code == 422

    def test_empty_order_rejected(self, client):
        """Test that an order without items fails validation."""
        response = client.post("/api/restocking/orders", json={"items": []})
        assert response.status_code == 422
