"""
Tests for reports API endpoints.
"""
import pytest


def _orders(client, query=""):
    response = client.get(f"/api/orders{query}")
    assert response.status_code == 200
    return response.json()


class TestReportsEndpoints:
    """Test suite for /api/reports/* endpoints."""

    def test_get_quarterly_reports(self, client):
        """Test getting quarterly reports without filters."""
        response = client.get("/api/reports/quarterly")
        assert response.status_code == 200

        data = response.json()
        assert isinstance(data, list)
        assert len(data) > 0

        for quarter in data:
            for field in ("quarter", "total_orders", "total_revenue",
                          "avg_order_value", "fulfillment_rate"):
                assert field in quarter
            assert quarter["quarter"].startswith("Q")

        quarters = [q["quarter"] for q in data]
        assert quarters == sorted(quarters)

    def test_quarterly_totals_match_orders(self, client):
        """Test that quarterly order counts and revenue add up to all orders."""
        data = client.get("/api/reports/quarterly").json()
        all_orders = _orders(client)

        assert sum(q["total_orders"] for q in data) == len(all_orders)
        assert abs(
            sum(q["total_revenue"] for q in data)
            - sum(o["total_value"] for o in all_orders)
        ) < 0.01

    def test_get_monthly_trends(self, client):
        """Test getting monthly trends without filters."""
        response = client.get("/api/reports/monthly-trends")
        assert response.status_code == 200

        data = response.json()
        assert isinstance(data, list)
        assert len(data) > 0

        for month in data:
            assert "month" in month
            assert "order_count" in month
            assert "revenue" in month
            assert len(month["month"]) == 7  # YYYY-MM

        months = [m["month"] for m in data]
        assert months == sorted(months)

    @pytest.mark.parametrize("endpoint", ["quarterly", "monthly-trends"])
    def test_reports_by_warehouse(self, client, endpoint):
        """Test that warehouse filter restricts the report to that warehouse."""
        count_key = "total_orders" if endpoint == "quarterly" else "order_count"
        expected = len(_orders(client, "?warehouse=Tokyo"))

        data = client.get(f"/api/reports/{endpoint}?warehouse=Tokyo").json()
        assert sum(row[count_key] for row in data) == expected
        assert expected < len(_orders(client))

    @pytest.mark.parametrize("endpoint", ["quarterly", "monthly-trends"])
    def test_reports_by_status(self, client, endpoint):
        """Test that status filter restricts the report to that status."""
        count_key = "total_orders" if endpoint == "quarterly" else "order_count"
        expected = len(_orders(client, "?status=Delivered"))

        data = client.get(f"/api/reports/{endpoint}?status=Delivered").json()
        assert sum(row[count_key] for row in data) == expected

    def test_quarterly_by_status_delivered_is_fully_fulfilled(self, client):
        """Test that only-delivered orders give a 100% fulfillment rate."""
        data = client.get("/api/reports/quarterly?status=Delivered").json()
        for quarter in data:
            assert quarter["fulfillment_rate"] == 100.0

    def test_monthly_trends_by_month(self, client):
        """Test that a single month filter returns only that month."""
        data = client.get("/api/reports/monthly-trends?month=2025-03").json()
        assert [m["month"] for m in data] == ["2025-03"]

    def test_reports_by_quarter(self, client):
        """Test that a quarter filter returns only that quarter's data."""
        quarterly = client.get("/api/reports/quarterly?month=Q2-2025").json()
        assert [q["quarter"] for q in quarterly] == ["Q2-2025"]

        monthly = client.get("/api/reports/monthly-trends?month=Q2-2025").json()
        assert {m["month"] for m in monthly} <= {"2025-04", "2025-05", "2025-06"}

    def test_reports_multiple_filters(self, client):
        """Test combined filters match the orders endpoint."""
        query = "?warehouse=London&category=Sensors&month=Q1-2025"
        expected = _orders(client, query)

        quarterly = client.get(f"/api/reports/quarterly{query}").json()
        assert sum(q["total_orders"] for q in quarterly) == len(expected)

        monthly = client.get(f"/api/reports/monthly-trends{query}").json()
        assert sum(m["order_count"] for m in monthly) == len(expected)

    def test_reports_all_filter_is_no_filter(self, client):
        """Test that 'all' values behave like no filter."""
        unfiltered = client.get("/api/reports/quarterly").json()
        all_values = client.get(
            "/api/reports/quarterly?warehouse=all&category=all&status=all&month=all"
        ).json()
        assert all_values == unfiltered
