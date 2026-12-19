"""Configurable, additive triage heuristic. Not clinically validated."""

from math import isfinite
from .models import Shelter

DEFAULT_WEIGHTS = {
    "temperature": 30.0,
    "wind": 10.0,
    "vulnerability": 20.0,
    "protection": 15.0,
    "coverage": 15.0,
    "shortage": 10.0,
}


def clamp(x):
    return max(0.0, min(1.0, x))


def score(s: Shelter, weights: dict[str, float] | None = None) -> dict:
    weights = DEFAULT_WEIGHTS if weights is None else weights
    if (
        set(weights) != set(DEFAULT_WEIGHTS)
        or any(not isfinite(v) or v < 0 for v in weights.values())
        or not isfinite(sum(weights.values()))
        or sum(weights.values()) <= 0
    ):
        raise ValueError(
            "Weights must contain the six nonnegative factors with a positive total"
        )
    missing = s.weather is None or s.weather.source == "unavailable"
    outstanding, received = sum(s.demand.values()), sum(s.received.values())
    total = outstanding + received
    factors = {
        "temperature": 0.75 if missing else clamp((15 - s.weather.minimum_c) / 20),
        "wind": 0.5 if missing else clamp(s.weather.wind_kph / 40),
        "vulnerability": clamp(s.vulnerable / max(s.people, 1)),
        "protection": 1 - s.protection,
        "coverage": outstanding / total if total else 0,
        "shortage": clamp(outstanding / max(s.people * 2.35, 1)),
    }
    labels = {
        "temperature": "Forecast cold exposure",
        "wind": "Wind exposure",
        "vulnerability": "Vulnerable occupant share",
        "protection": "Shelter protection gap",
        "coverage": "Share of requested resources still outstanding",
        "shortage": "Outstanding units per occupant (2.35-unit reference basket)",
    }
    contributions = [
        {
            "factor": k,
            "label": labels[k],
            "normalized": round(v, 4),
            "points": round(v * weights[k] / sum(weights.values()) * 100, 2),
            "maximum": round(weights[k] / sum(weights.values()) * 100, 2),
        }
        for k, v in factors.items()
    ]
    value = round(
        sum(v * weights[k] / sum(weights.values()) * 100 for k, v in factors.items()), 2
    )
    return {
        "shelter_id": s.id,
        "score": value,
        "category": "critical"
        if value >= 70
        else "high"
        if value >= 50
        else "moderate"
        if value >= 30
        else "low",
        "contributions": contributions,
        "weather_missing": missing,
        "explanation": (
            [
                "Weather unavailable: using conservative temperature (0.75) and wind (0.50) defaults; confirm conditions locally."
            ]
            if missing
            else []
        )
        + [
            f"{c['label']}: {c['points']:.1f} / {c['maximum']:.1f} points."
            for c in contributions
        ],
        "disclaimer": "Operational prioritization heuristic; not medically validated or a guarantee of safety.",
    }
