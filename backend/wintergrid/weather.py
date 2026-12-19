import httpx
from .models import Weather
from .service import now


async def fetch_weather(shelters):
    """One batched request; never substitutes invented live observations."""
    async with httpx.AsyncClient(timeout=15) as client:
        response = await client.get(
            "https://api.open-meteo.com/v1/forecast",
            params={
                "latitude": ",".join(str(s.lat) for s in shelters),
                "longitude": ",".join(str(s.lon) for s in shelters),
                "daily": "temperature_2m_min,wind_speed_10m_max",
                "timezone": "Asia/Kolkata",
                "forecast_days": 1,
            },
        )
        response.raise_for_status()
        records = response.json()
    if isinstance(records, dict):
        records = [records]
    if len(records) != len(shelters):
        raise ValueError("Incomplete weather response")
    result = {}
    for s, record in zip(shelters, records):
        daily = record["daily"]
        result[s.id] = Weather(
            minimum_c=daily["temperature_2m_min"][0],
            wind_kph=daily["wind_speed_10m_max"][0],
            source="open-meteo",
            observed_at=now(),
        )
    return result
