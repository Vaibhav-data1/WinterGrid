import asyncio
import pytest
from wintergrid.demo import seed
from wintergrid.weather import fetch_weather


class Response:
    def __init__(self, data):
        self.data = data

    def raise_for_status(self):
        pass

    def json(self):
        return self.data


def test_batch_weather_parsing(monkeypatch):
    shelters = seed().shelters

    class Client:
        def __init__(self, **kwargs):
            pass

        async def __aenter__(self):
            return self

        async def __aexit__(self, *args):
            pass

        async def get(self, url, params):
            assert url == "https://api.open-meteo.com/v1/forecast"
            assert len(params["latitude"].split(",")) == 12
            assert params["timezone"] == "Asia/Kolkata"
            return Response(
                [
                    {"daily": {"temperature_2m_min": [2.5], "wind_speed_10m_max": [18]}}
                    for _ in shelters
                ]
            )

    monkeypatch.setattr("wintergrid.weather.httpx.AsyncClient", Client)
    result = asyncio.run(fetch_weather(shelters))
    assert len(result) == 12
    assert all(
        w.minimum_c == 2.5 and w.source == "open-meteo" and w.observed_at
        for w in result.values()
    )


def test_incomplete_weather_is_rejected(monkeypatch):
    class Client:
        def __init__(self, **kwargs):
            pass

        async def __aenter__(self):
            return self

        async def __aexit__(self, *args):
            pass

        async def get(self, *args, **kwargs):
            return Response([])

    monkeypatch.setattr("wintergrid.weather.httpx.AsyncClient", Client)
    with pytest.raises(ValueError, match="Incomplete"):
        asyncio.run(fetch_weather(seed().shelters))
