import io
from fastapi.testclient import TestClient
from PIL import Image

from main import app

client = TestClient(app)


def _sample_png_bytes(color=(45, 55, 72)) -> bytes:
    img = Image.new("RGB", (64, 64), color=color)
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


def test_health():
    res = client.get("/health")
    assert res.status_code == 200
    assert res.json()["status"] == "ok"


def test_analyze_image_never_claims_verified_fact():
    res = client.post(
        "/api/v1/ai/analyze",
        files={"file": ("pothole_sector29.png", _sample_png_bytes(), "image/png")},
        data={"hint": "deep pothole near metro gate"},
    )
    assert res.status_code == 200
    body = res.json()
    assert body["predicted_category"] == "POTHOLE"
    assert body["is_verified_fact"] is False
    assert len(body["perceptual_hash"]) == 16
    assert "unverified recommendation" in body["disclaimer"].lower()


def test_duplicate_detection_finds_nearby_same_category():
    res = client.post(
        "/api/v1/ai/duplicates",
        json={
            "latitude": 28.4685,
            "longitude": 77.0645,
            "category": "POTHOLE",
            "description": "Large pothole near IFFCO Chowk signal",
            "radius_meters": 250,
            "candidates": [
                {
                    "id": 101,
                    "tracking_code": "GGN-2026-0101",
                    "title": "Deep pothole near IFFCO Chowk",
                    "category": "POTHOLE",
                    "latitude": 28.4689,
                    "longitude": 77.0648,
                    "description": "Pothole near IFFCO Chowk signal causing traffic jam",
                    "status": "VERIFIED",
                    "support_count": 14,
                },
                {
                    "id": 102,
                    "tracking_code": "GGN-2026-0102",
                    "title": "Streetlight out in Sohna Road",
                    "category": "STREETLIGHT",
                    "latitude": 28.4125,
                    "longitude": 77.0428,
                    "status": "ASSIGNED",
                    "support_count": 3,
                },
            ],
        },
    )
    assert res.status_code == 200
    body = res.json()
    assert body["is_potential_duplicate"] is True
    assert body["matches"][0]["issue_id"] == 101


def test_weekly_report_generation():
    res = client.post(
        "/api/v1/ai/weekly-report",
        json={
            "city": "Gurugram",
            "period_label": "Nov 26 – Dec 2",
            "total_reported": 40,
            "total_resolved": 28,
            "avg_resolution_hours": 31.4,
            "zones": [
                {"zone_name": "Sector 29 & IFFCO Chowk", "open_count": 12, "resolved_count": 10, "avg_resolution_hours": 28.0}
            ],
            "categories": [{"category": "POTHOLE", "count": 18}],
            "is_demo_data": True,
        },
    )
    assert res.status_code == 200
    body = res.json()
    assert body["is_verified_fact"] is False
    assert body["is_demo_data"] is True
    assert "70.0%" in body["executive_summary"]
