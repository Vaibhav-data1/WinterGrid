export type Resource = "blankets" | "winter_kits" | "food_packs";
export const resources: Resource[] = ["blankets", "winter_kits", "food_packs"];
export const labels: Record<Resource, string> = {
  blankets: "Blankets",
  winter_kits: "Winter kits",
  food_packs: "Food packs",
};
export interface Place {
  id: string;
  name: string;
  lat: number;
  lon: number;
}
export interface Shelter extends Place {
  capacity: number;
  people: number;
  vulnerable: number;
  protection: number;
  demand: Record<Resource, number>;
  received: Record<Resource, number>;
  weather: {
    minimum_c: number;
    wind_kph: number;
    source: string;
    observed_at: string | null;
  } | null;
}
export interface Warehouse extends Place {
  stock: Record<Resource, number>;
  available: boolean;
}
export interface Movement {
  warehouse_id: string;
  shelter_id: string;
  resource: Resource;
  quantity: number;
  distance_km: number;
}
export interface Metrics {
  demand: number;
  allocated: number;
  unmet: number;
  coverage: number;
  risk_weighted_coverage: number;
  unit_km: number;
}
export interface Plan {
  version: number;
  method: string;
  movements: Movement[];
  metrics: Metrics;
  remaining_inventory: Record<string, Record<Resource, number>>;
  unmet_by_shelter: Record<string, Record<Resource, number>>;
  objective: number;
  explanation: string;
  distance_note: string;
}
export interface Risk {
  shelter_id: string;
  score: number;
  category: string;
  weather_missing: boolean;
  contributions: {
    factor: string;
    label: string;
    normalized: number;
    points: number;
    maximum: number;
  }[];
  explanation: string[];
  disclaimer: string;
}
export interface Mission {
  id: string;
  plan_id: string;
  warehouse_id: string;
  shelter_id: string;
  items: Record<Resource, number>;
  status: "pending" | "claimed" | "in-transit" | "delivered";
  volunteer: string | null;
}
export interface Analysis {
  state: {
    version: number;
    shelters: Shelter[];
    warehouses: Warehouse[];
    collection_points: Place[];
    missions: Mission[];
    donations: {
      created_at: string;
      quantity: number;
      resource: Resource;
      donor: string;
      warehouse_id: string;
    }[];
    allocations: { id: string; created_at: string; metrics: Metrics }[];
  };
  risks: Risk[];
  plan: Plan;
  baseline: Plan;
  summary: Metrics & {
    shelters: number;
    people: number;
    available_stock: number;
    critical_shelters: number;
  };
  recommendations: { shelter_id: string; title: string; detail: string }[];
  data_notice: string;
}
export interface ScenarioResult {
  before: Analysis;
  after: Analysis;
  persisted: boolean;
  notice: string;
}
