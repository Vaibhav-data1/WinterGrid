from typing import Literal
from pydantic import BaseModel, Field, model_validator

Resource = Literal["blankets", "winter_kits", "food_packs"]
RESOURCES = ("blankets", "winter_kits", "food_packs")
Quantities = dict[Resource, int]


class Weather(BaseModel):
    minimum_c: float = Field(ge=-90, le=60)
    wind_kph: float = Field(ge=0, le=300)
    source: Literal["synthetic", "open-meteo", "unavailable"] = "synthetic"
    observed_at: str | None = None


class Location(BaseModel):
    id: str
    name: str
    lat: float = Field(ge=-90, le=90)
    lon: float = Field(ge=-180, le=180)


class Shelter(Location):
    capacity: int = Field(ge=0, le=100000)
    people: int = Field(ge=0, le=100000)
    vulnerable: int = Field(ge=0)
    protection: float = Field(ge=0, le=1)
    demand: Quantities
    received: Quantities
    weather: Weather | None = None

    @model_validator(mode="after")
    def valid_counts(self):
        if self.people > self.capacity:
            raise ValueError("Occupancy cannot exceed shelter capacity")
        if self.vulnerable > self.people:
            raise ValueError("Vulnerable occupants cannot exceed total occupants")
        if any(v < 0 for v in [*self.demand.values(), *self.received.values()]):
            raise ValueError("Resource quantities cannot be negative")
        return self


class Warehouse(Location):
    stock: Quantities
    available: bool = True

    @model_validator(mode="after")
    def valid_stock(self):
        if any(v < 0 for v in self.stock.values()):
            raise ValueError("Stock cannot be negative")
        return self


class Movement(BaseModel):
    warehouse_id: str
    shelter_id: str
    resource: Resource
    quantity: int = Field(gt=0)
    distance_km: float


class Mission(BaseModel):
    id: str
    plan_id: str
    warehouse_id: str
    shelter_id: str
    items: Quantities
    status: Literal["pending", "claimed", "in-transit", "delivered"] = "pending"
    volunteer: str | None = None


class State(BaseModel):
    version: int = 0
    shelters: list[Shelter]
    warehouses: list[Warehouse]
    collection_points: list[Location]
    missions: list[Mission] = Field(default_factory=list)
    allocations: list[dict] = Field(default_factory=list)
    donations: list[dict] = Field(default_factory=list)
    mutation_receipts: dict[str, dict] = Field(default_factory=dict)


class Scenario(BaseModel):
    temperature_drop: float = Field(default=0, ge=0, le=30)
    demand_increase_pct: float = Field(default=0, ge=0, le=200)
    shortage_pct: float = Field(default=0, ge=0, le=100)
    unavailable_warehouses: list[str] = Field(default_factory=list, max_length=4)
    donation_resource: Resource = "blankets"
    donation_quantity: int = Field(default=0, ge=0, le=100000)
    donation_warehouse_id: str | None = None


class Donation(BaseModel):
    warehouse_id: str
    resource: Resource
    quantity: int = Field(gt=0, le=100000)
    donor: str = Field(default="Anonymous", min_length=1, max_length=100)


class Request(BaseModel):
    shelter_id: str
    resource: Resource
    quantity: int = Field(gt=0, le=100000)


class Commit(BaseModel):
    version: int = Field(ge=0)
    method: Literal["optimized", "baseline"] = "optimized"


class MissionUpdate(BaseModel):
    status: Literal["claimed", "in-transit", "delivered"]
    volunteer: str = Field(min_length=2, max_length=80)
