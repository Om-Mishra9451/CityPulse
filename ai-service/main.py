from __future__ import annotations

import hashlib
import io
import math
import os
from typing import Any, Literal, Optional

import numpy as np
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from PIL import Image, ImageStat
from pydantic import BaseModel, Field

IssueCategory = Literal[
    "POTHOLE",
    "FALLEN_TREE",
    "OPEN_MANHOLE",
    "TRAFFIC_SIGNAL_FAILURE",
    "GARBAGE",
    "WATER_LEAKAGE",
    "DRAINAGE",
    "WATERLOGGING",
    "STREETLIGHT",
    "ROAD_DAMAGE",
    "ROAD_ACCIDENT",
    "TRAFFIC_PROBLEM",
    "ROAD_CONSTRUCTION",
    "OTHER",
]
SeverityLevel = Literal["LOW", "MEDIUM", "HIGH", "CRITICAL"]

AI_DISCLAIMER = (
    "AI prediction is an unverified recommendation based on visual cues. "
    "Citizen confirmation and municipal verification are required before official action."
)

app = FastAPI(
    title="CityPulse AI Scanner & Intelligence Service",
    version="1.0.0",
    description="Computer vision classification, duplicate detection, and weekly intelligence for CityPulse.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


class DetectedObject(BaseModel):
    label: str
    confidence: float = Field(ge=0.0, le=1.0)
    region_hint: str


class AnalysisResponse(BaseModel):
    model_version: str
    predicted_category: IssueCategory
    predicted_severity: SeverityLevel
    confidence_score: float = Field(ge=0.0, le=1.0)
    generated_description: str
    perceptual_hash: str
    detected_objects: list[DetectedObject]
    is_verified_fact: bool = False
    disclaimer: str = AI_DISCLAIMER


class CandidateIssue(BaseModel):
    id: int
    tracking_code: str
    title: str
    category: IssueCategory
    latitude: float
    longitude: float
    description: str = ""
    perceptual_hash: Optional[str] = None
    status: str = "REPORTED"
    support_count: int = 1


class DuplicateCheckRequest(BaseModel):
    latitude: float
    longitude: float
    category: Optional[IssueCategory] = None
    description: str = ""
    perceptual_hash: Optional[str] = None
    radius_meters: float = 250.0
    candidates: list[CandidateIssue] = Field(default_factory=list)


class DuplicateMatch(BaseModel):
    issue_id: int
    tracking_code: str
    title: str
    category: IssueCategory
    distance_meters: float
    similarity_score: float = Field(ge=0.0, le=1.0)
    reason: str
    status: str
    support_count: int


class DuplicateCheckResponse(BaseModel):
    is_potential_duplicate: bool
    matches: list[DuplicateMatch]
    disclaimer: str = "Similarity score is advisory; confirm if this refers to the same physical issue."


class ZoneMetric(BaseModel):
    zone_name: str
    open_count: int
    resolved_count: int
    avg_resolution_hours: float


class CategoryMetric(BaseModel):
    category: str
    count: int


class WeeklyReportRequest(BaseModel):
    city: str = "Lucknow"
    period_label: str = "Last 7 Days"
    total_reported: int
    total_resolved: int
    avg_resolution_hours: float
    zones: list[ZoneMetric] = Field(default_factory=list)
    categories: list[CategoryMetric] = Field(default_factory=list)
    is_demo_data: bool = True


class WeeklyReportResponse(BaseModel):
    city: str
    period_label: str
    executive_summary: str
    hotspot_highlights: list[str]
    recommended_actions: list[str]
    is_verified_fact: bool = False
    is_demo_data: bool
    disclaimer: str


def compute_dhash(image: Image.Image, hash_size: int = 8) -> str:
    """Compute a 64-bit difference hash (dHash) for visual duplicate matching."""
    gray = image.convert("L").resize((hash_size + 1, hash_size), Image.Resampling.LANCZOS)
    pixels = np.asarray(gray, dtype=np.int16)
    diff = pixels[:, 1:] > pixels[:, :-1]
    bits = "".join("1" if bit else "0" for row in diff for bit in row)
    return f"{int(bits, 2):016x}"


def hamming_similarity(hash_a: Optional[str], hash_b: Optional[str]) -> float:
    if not hash_a or not hash_b or len(hash_a) != len(hash_b):
        return 0.0
    try:
        xor_val = int(hash_a, 16) ^ int(hash_b, 16)
    except ValueError:
        return 0.0
    bit_len = len(hash_a) * 4
    dist = xor_val.bit_count()
    return max(0.0, 1.0 - (dist / bit_len))


def haversine_meters(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    earth_radius_m = 6_371_000.0
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    d_phi = math.radians(lat2 - lat1)
    d_lambda = math.radians(lon2 - lon1)
    a = (
        math.sin(d_phi / 2) ** 2
        + math.cos(phi1) * math.cos(phi2) * math.sin(d_lambda / 2) ** 2
    )
    return 2 * earth_radius_m * math.atan2(math.sqrt(a), math.sqrt(1 - a))


def text_jaccard(a: str, b: str) -> float:
    tokens_a = {t.strip(".,!?;:").lower() for t in a.split() if len(t.strip(".,!?;:")) > 2}
    tokens_b = {t.strip(".,!?;:").lower() for t in b.split() if len(t.strip(".,!?;:")) > 2}
    if not tokens_a or not tokens_b:
        return 0.0
    return len(tokens_a & tokens_b) / len(tokens_a | tokens_b)


def _try_yolo_detection(image: Image.Image) -> Optional[dict[str, Any]]:
    """Optional YOLOv8 inference hook when YOLO_MODEL_PATH & ultralytics are configured."""
    model_path = os.getenv("YOLO_MODEL_PATH")
    if not model_path or not os.path.exists(model_path):
        return None
    try:
        from ultralytics import YOLO  # type: ignore

        model = YOLO(model_path)
        results = model.predict(image, verbose=False)
        if results and len(results[0].boxes) > 0:
            box = results[0].boxes[0]
            cls_name = str(model.names[int(box.cls[0])]).upper()
            conf = float(box.conf[0])
            mapping: dict[str, IssueCategory] = {
                "POTHOLE": "POTHOLE",
                "GARBAGE": "GARBAGE",
                "TRASH": "GARBAGE",
                "WATER_LEAK": "WATER_LEAKAGE",
                "DRAIN": "DRAINAGE",
                "STREETLIGHT": "STREETLIGHT",
                "ROAD_CRACK": "ROAD_DAMAGE",
            }
            return {
                "category": mapping.get(cls_name, "OTHER"),
                "confidence": min(0.96, max(0.55, conf)),
                "label": cls_name.lower(),
            }
    except Exception:
        return None
    return None


def _heuristic_visual_analysis(
    image: Image.Image,
    filename: str,
    user_hint: str,
) -> tuple[IssueCategory, SeverityLevel, float, str, list[DetectedObject]]:
    """Deterministic image-statistics + semantic-cue classifier for CPU/offline environments."""
    rgb = image.convert("RGB")
    stat = ImageStat.Stat(rgb)
    mean_r, mean_g, mean_b = stat.mean[:3]
    std_avg = float(sum(stat.stddev[:3]) / 3.0)
    brightness = (0.299 * mean_r + 0.587 * mean_g + 0.114 * mean_b) / 255.0

    # Edge density via simple pixel difference
    arr = np.asarray(rgb.resize((128, 128)), dtype=np.float32)
    dx = np.abs(arr[:, 1:, :] - arr[:, :-1, :]).mean()
    dy = np.abs(arr[1:, :, :] - arr[:-1, :, :]).mean()
    edge_energy = float((dx + dy) / 2.0)

    combined_text = f"{filename} {user_hint}".lower()
    keyword_rules: list[tuple[tuple[str, ...], IssueCategory, SeverityLevel, str]] = [
        (
            ("tree", "fallen", "branch", "uprooted"),
            "FALLEN_TREE",
            "HIGH",
            "Suggested finding: Fallen tree or branch obstructing carriageway lane.",
        ),
        (
            ("manhole", "open drain", "uncovered", "pit"),
            "OPEN_MANHOLE",
            "CRITICAL",
            "Suggested finding: Uncovered or open road manhole posing immediate fall/collision hazard.",
        ),
        (
            ("signal", "traffic light", "red light"),
            "TRAFFIC_SIGNAL_FAILURE",
            "HIGH",
            "Suggested finding: Malfunctioning intersection traffic signal requiring urgent repair.",
        ),
        (
            ("accident", "crash", "collision", "wreck"),
            "ROAD_ACCIDENT",
            "CRITICAL",
            "Suggested finding: Traffic collision / road accident hazard requiring immediate safety response.",
        ),
        (
            ("waterlog", "submerged", "standing water", "rain"),
            "WATERLOGGING",
            "HIGH",
            "Suggested finding: Road carriageway waterlogging obstructing vehicle and pedestrian movement.",
        ),
        (
            ("construction", "barricade", "excavation", "metro work", "underpass"),
            "ROAD_CONSTRUCTION",
            "MEDIUM",
            "Suggested finding: Unmarked or hazardous road construction zone affecting lane flow.",
        ),
        (
            ("traffic", "jam", "congestion", "signal", "bottleneck"),
            "TRAFFIC_PROBLEM",
            "MEDIUM",
            "Suggested finding: Persistent traffic bottleneck or faulty intersection control.",
        ),
        (
            ("pothole", "pit", "crater", "asphalt"),
            "POTHOLE",
            "HIGH",
            "Suggested finding: Surface cavity / pothole along carriageway asphalt posing two-wheeler and vehicle hazard.",
        ),
        (
            ("garbage", "trash", "waste", "dump", "litter"),
            "GARBAGE",
            "MEDIUM",
            "Suggested finding: Uncollected solid waste accumulation near roadside requiring sanitation clearance.",
        ),
        (
            ("water", "leak", "pipe", "burst", "overflow"),
            "WATER_LEAKAGE",
            "HIGH",
            "Suggested finding: Active potable water pipeline leakage causing surface pooling and resource loss.",
        ),
        (
            ("drain", "sewer", "clog", "waterlog", "flood"),
            "DRAINAGE",
            "HIGH",
            "Suggested finding: Blocked stormwater drain or standing water accumulation risking road flooding.",
        ),
        (
            ("light", "lamp", "dark", "pole", "bulb"),
            "STREETLIGHT",
            "MEDIUM",
            "Suggested finding: Non-functional or damaged public streetlight reducing night-time pedestrian visibility.",
        ),
        (
            ("road", "crack", "pavement", "divider", "broken"),
            "ROAD_DAMAGE",
            "HIGH",
            "Suggested finding: Structural road surface deterioration or damaged carriageway edge.",
        ),
    ]

    for keywords, cat, sev, desc in keyword_rules:
        if any(kw in combined_text for kw in keywords):
            conf = 0.84 if edge_energy > 12 else 0.77
            return (
                cat,
                sev,
                round(conf, 2),
                desc,
                [DetectedObject(label=cat.lower().replace("_", " "), confidence=round(conf, 2), region_hint="center-frame")],
            )

    # Pure visual fallback from brightness, color dominance, and edge complexity
    if brightness < 0.28:
        return (
            "STREETLIGHT",
            "HIGH",
            0.74,
            "Suggested finding: Low-luminance street corridor indicating possible streetlight outage.",
            [DetectedObject(label="low-light street corridor", confidence=0.74, region_hint="upper-frame")],
        )
    if mean_b > mean_r * 1.12 and mean_b > mean_g * 1.05:
        return (
            "WATER_LEAKAGE",
            "HIGH",
            0.76,
            "Suggested finding: Reflective water pooling detected across pavement surface.",
            [DetectedObject(label="surface water pooling", confidence=0.76, region_hint="lower-frame")],
        )
    if edge_energy > 22.0 and std_avg > 50.0:
        return (
            "GARBAGE",
            "MEDIUM",
            0.72,
            "Suggested finding: High-clutter irregular surface pile consistent with roadside garbage dumping.",
            [DetectedObject(label="irregular waste cluster", confidence=0.72, region_hint="foreground")],
        )
    if edge_energy > 14.0:
        return (
            "POTHOLE",
            "HIGH",
            0.75,
            "Suggested finding: Textured pavement depression resembling a road pothole or surface fracture.",
            [DetectedObject(label="pavement depression", confidence=0.75, region_hint="center-lower")],
        )

    digest = int(hashlib.sha256(arr.tobytes()[:512]).hexdigest(), 16)
    fallback_categories: list[IssueCategory] = ["POTHOLE", "ROAD_DAMAGE", "DRAINAGE", "GARBAGE"]
    chosen = fallback_categories[digest % len(fallback_categories)]
    return (
        chosen,
        "MEDIUM",
        0.66,
        f"Suggested finding: Potential {chosen.lower().replace('_', ' ')} anomaly detected in uploaded photograph; please verify category.",
        [DetectedObject(label=chosen.lower().replace("_", " "), confidence=0.66, region_hint="center")],
    )


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok", "service": "citypulse-ai", "pilot": "Lucknow"}


@app.post("/api/v1/ai/analyze", response_model=AnalysisResponse)
async def analyze_image(
    file: UploadFile = File(...),
    hint: str = Form(default=""),
) -> AnalysisResponse:
    if file.content_type and not file.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="Only image uploads are supported for AI scanning.")

    raw = await file.read()
    if not raw or len(raw) > 10 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="Image must be non-empty and under 10 MB.")

    try:
        image = Image.open(io.BytesIO(raw))
        image.verify()
        image = Image.open(io.BytesIO(raw))
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Invalid image file: {exc}") from exc

    dhash = compute_dhash(image)
    yolo_hit = _try_yolo_detection(image)
    if yolo_hit:
        cat: IssueCategory = yolo_hit["category"]
        conf = round(float(yolo_hit["confidence"]), 2)
        sev: SeverityLevel = "HIGH" if cat in {"POTHOLE", "WATER_LEAKAGE", "DRAINAGE"} else "MEDIUM"
        desc = f"Suggested finding (YOLOv8): Visual pattern matching {cat.lower().replace('_', ' ')} detected in field image."
        objects = [DetectedObject(label=yolo_hit["label"], confidence=conf, region_hint="detected-bbox")]
        model_ver = "citypulse-yolov8-vision-v1"
    else:
        cat, sev, conf, desc, objects = _heuristic_visual_analysis(
            image=image,
            filename=file.filename or "",
            user_hint=hint,
        )
        model_ver = "citypulse-cv-heuristic-v1"

    return AnalysisResponse(
        model_version=model_ver,
        predicted_category=cat,
        predicted_severity=sev,
        confidence_score=conf,
        generated_description=desc,
        perceptual_hash=dhash,
        detected_objects=objects,
        is_verified_fact=False,
        disclaimer=AI_DISCLAIMER,
    )


@app.post("/api/v1/ai/duplicates", response_model=DuplicateCheckResponse)
def check_duplicates(payload: DuplicateCheckRequest) -> DuplicateCheckResponse:
    matches: list[DuplicateMatch] = []
    for candidate in payload.candidates:
        if candidate.status == "RESOLVED":
            continue
        dist_m = haversine_meters(
            payload.latitude,
            payload.longitude,
            candidate.latitude,
            candidate.longitude,
        )
        if dist_m > payload.radius_meters:
            continue

        geo_score = max(0.0, 1.0 - (dist_m / payload.radius_meters))
        cat_score = 1.0 if payload.category and payload.category == candidate.category else 0.2
        visual_score = hamming_similarity(payload.perceptual_hash, candidate.perceptual_hash)
        text_score = text_jaccard(payload.description, candidate.description or candidate.title)

        if payload.perceptual_hash and candidate.perceptual_hash:
            combined = 0.45 * geo_score + 0.25 * cat_score + 0.20 * visual_score + 0.10 * text_score
        else:
            combined = 0.55 * geo_score + 0.30 * cat_score + 0.15 * text_score

        if combined >= 0.48:
            reasons: list[str] = [f"{int(round(dist_m))}m away"]
            if payload.category == candidate.category:
                reasons.append("same category")
            if visual_score >= 0.65:
                reasons.append("high image similarity")
            if text_score >= 0.25:
                reasons.append("matching description keywords")
            matches.append(
                DuplicateMatch(
                    issue_id=candidate.id,
                    tracking_code=candidate.tracking_code,
                    title=candidate.title,
                    category=candidate.category,
                    distance_meters=round(dist_m, 1),
                    similarity_score=round(min(0.99, combined), 2),
                    reason=", ".join(reasons),
                    status=candidate.status,
                    support_count=candidate.support_count,
                )
            )

    matches.sort(key=lambda m: m.similarity_score, reverse=True)
    return DuplicateCheckResponse(
        is_potential_duplicate=len(matches) > 0,
        matches=matches[:5],
    )


@app.post("/api/v1/ai/weekly-report", response_model=WeeklyReportResponse)
def generate_weekly_report(payload: WeeklyReportRequest) -> WeeklyReportResponse:
    resolution_rate = (
        round((payload.total_resolved / payload.total_reported) * 100, 1)
        if payload.total_reported > 0
        else 0.0
    )
    sorted_zones = sorted(payload.zones, key=lambda z: z.open_count, reverse=True)
    top_cats = sorted(payload.categories, key=lambda c: c.count, reverse=True)

    hotspot_highlights: list[str] = []
    for zone in sorted_zones[:3]:
        hotspot_highlights.append(
            f"{zone.zone_name}: {zone.open_count} open issues, {zone.resolved_count} resolved (avg {zone.avg_resolution_hours:.1f}h)."
        )
    if not hotspot_highlights:
        hotspot_highlights.append("Insufficient zone-level telemetry for this reporting window.")

    top_cat_label = top_cats[0].category.replace("_", " ").title() if top_cats else "Road & Sanitation"
    summary = (
        f"During {payload.period_label} in {payload.city}, citizens logged {payload.total_reported} civic reports "
        f"with {payload.total_resolved} verified resolutions ({resolution_rate}% closure rate) and an average "
        f"turnaround of {payload.avg_resolution_hours:.1f} hours. The leading category was {top_cat_label}."
    )

    actions = [
        f"Deploy mobile rapid-repair crew to {sorted_zones[0].zone_name} to reduce open backlog."
        if sorted_zones
        else "Prioritize high-density ward inspections.",
        f"Audit recurring {top_cat_label.lower()} locations for permanent infrastructure remediation.",
        "Trigger citizen verification reminders on all Resolution Submitted tickets older than 24 hours.",
    ]

    disclaimer = (
        "AI-generated weekly intelligence digest over demonstration pilot metrics. Review with municipal leads before publication."
        if payload.is_demo_data
        else "AI-generated weekly intelligence digest derived from live CityPulse records."
    )

    return WeeklyReportResponse(
        city=payload.city,
        period_label=payload.period_label,
        executive_summary=summary,
        hotspot_highlights=hotspot_highlights,
        recommended_actions=actions,
        is_verified_fact=False,
        is_demo_data=payload.is_demo_data,
        disclaimer=disclaimer,
    )
