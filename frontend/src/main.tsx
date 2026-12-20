import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  MapContainer,
  TileLayer,
  CircleMarker,
  Popup,
  Polyline,
} from "react-leaflet";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Legend,
} from "recharts";
import Snowflake from "lucide-react/dist/esm/icons/snowflake.js";
import LayoutDashboard from "lucide-react/dist/esm/icons/layout-dashboard.js";
import Map from "lucide-react/dist/esm/icons/map.js";
import Boxes from "lucide-react/dist/esm/icons/boxes.js";
import FlaskConical from "lucide-react/dist/esm/icons/flask-conical.js";
import Truck from "lucide-react/dist/esm/icons/truck.js";
import ArrowUpRight from "lucide-react/dist/esm/icons/arrow-up-right.js";
import ArrowRight from "lucide-react/dist/esm/icons/arrow-right.js";
import RefreshCw from "lucide-react/dist/esm/icons/refresh-cw.js";
import CloudSun from "lucide-react/dist/esm/icons/cloud-sun.js";
import ShieldCheck from "lucide-react/dist/esm/icons/shield-check.js";
import ChevronRight from "lucide-react/dist/esm/icons/chevron-right.js";
import AlertTriangle from "lucide-react/dist/esm/icons/triangle-alert.js";
import Users from "lucide-react/dist/esm/icons/users.js";
import Package from "lucide-react/dist/esm/icons/package.js";
import Building2 from "lucide-react/dist/esm/icons/building-2.js";
import Check from "lucide-react/dist/esm/icons/check.js";
import Download from "lucide-react/dist/esm/icons/download.js";
import X from "lucide-react/dist/esm/icons/x.js";
import LocateFixed from "lucide-react/dist/esm/icons/locate-fixed.js";
import Info from "lucide-react/dist/esm/icons/info.js";
import Menu from "lucide-react/dist/esm/icons/menu.js";
import Activity from "lucide-react/dist/esm/icons/activity.js";
import Plus from "lucide-react/dist/esm/icons/plus.js";
import CheckCircle2 from "lucide-react/dist/esm/icons/circle-check.js";
import type { LucideIcon } from "lucide-react";
import { api, setKey } from "./api";
import type { Analysis, ScenarioResult, Resource, Plan } from "./types";
import { resources, labels } from "./types";
import "leaflet/dist/leaflet.css";
import "./styles.css";
const fmt = (n: number) => n.toLocaleString("en-IN");
const sum = (o: Record<string, number>) =>
  Object.values(o).reduce((a, b) => a + b, 0);
const colors: Record<string, string> = {
  critical: "#f4777d",
  high: "#e7b768",
  moderate: "#7abce7",
  low: "#75cbb0",
};
const navigation: [string, LucideIcon][] = [
  ["Command centre", LayoutDashboard],
  ["Geographic intelligence", Map],
  ["Resource allocation", Boxes],
  ["Scenario simulator", FlaskConical],
  ["Inventory", Package],
  ["Volunteer dispatch", Truck],
];
function Badge({ category }: { category: string }) {
  return (
    <span className={`badge ${category}`}>
      <i />
      {category}
    </span>
  );
}
function App() {
  const [data, setData] = useState<Analysis | null>(null),
    [page, setPage] = useState("Command centre"),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [toast, setToast] = useState(""),
    [selected, setSelected] = useState<string | null>(null),
    [confirm, setConfirm] = useState(false),
    [key, setOperatorKey] = useState(""),
    [mobile, setMobile] = useState(false),
    [method, setMethod] = useState<"optimized" | "baseline">("optimized");
  async function load() {
    setBusy(true);
    setError("");
    try {
      setData(await api<Analysis>("/analysis"));
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    void load();
  }, []);
  useEffect(() => {
    if (toast) {
      const timer = setTimeout(() => setToast(""), 5000);
      return () => clearTimeout(timer);
    }
  }, [toast]);
  useEffect(() => {
    function close(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setSelected(null);
        setConfirm(false);
      }
    }
    document.addEventListener("keydown", close);
    return () => document.removeEventListener("keydown", close);
  }, []);
  async function mutate(path: string, body?: unknown, verb = "POST") {
    setBusy(true);
    setError("");
    try {
      await api(path, verb, body);
      const refreshed = await load();
      if (!refreshed) {
        setData(null);
        setError(
          "Operation saved, but dashboard refresh failed. Reconnect to reload data; do not resubmit the saved operation.",
        );
        return false;
      }
      setToast("Operation saved. Dashboard updated.");
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    if (!selected && !confirm) return;
    const previous = document.activeElement as HTMLElement | null;
    const original = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const handle = (e: KeyboardEvent) => {
      if (e.key !== "Tab") return;
      const nodes = Array.from(
        document.querySelectorAll<HTMLElement>(
          ".modal button:not(:disabled),.modal input,.modal select,.modal a[href]",
        ),
      );
      if (!nodes.length) return;
      const first = nodes[0],
        last = nodes[nodes.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", handle);
    return () => {
      document.body.style.overflow = original;
      document.removeEventListener("keydown", handle);
      previous?.focus();
    };
  }, [selected, confirm]);
  const shelter = data?.state.shelters.find((s) => s.id === selected),
    risk = data?.risks.find((r) => r.shelter_id === selected),
    plan = data?.[method === "optimized" ? "plan" : "baseline"];
  return (
    <div className="app-shell">
      <aside className={mobile ? "sidebar open" : "sidebar"}>
        <a
          className="brand"
          href="#"
          onClick={(e) => {
            e.preventDefault();
            setPage("Command centre");
          }}
        >
          <span className="brand-icon">
            <Snowflake size={25} />
          </span>
          <span>
            WinterGrid<small>HUMANITARIAN OPERATIONS</small>
          </span>
        </a>
        <div className="workspace">
          <span className="team-avatar">G</span>
          <div>
            Team Gladiator<small>Gwalior relief network</small>
          </div>
          <i />
        </div>
        <p className="nav-label">OPERATIONS</p>
        <nav>
          {navigation.map(([name, Icon]) => (
            <button
              key={name}
              className={page === name ? "nav-item active" : "nav-item"}
              onClick={() => {
                setPage(name);
                setMobile(false);
              }}
            >
              <Icon size={18} />
              <span>{name}</span>
              {page === name && <ChevronRight size={14} />}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="region">
            <LocateFixed size={16} />
            <div>
              Gwalior, Madhya Pradesh<small>Regional operations · India</small>
            </div>
          </div>
          <div className="mission-motto">
            <Snowflake size={18} />
            <p>
              Every blanket. Every shelter.
              <br />
              <strong>Every life matters.</strong>
            </p>
          </div>
          <span className="version">
            WINTERGRID 1.0 <span>DEMONSTRATION</span>
          </span>
        </div>
      </aside>
      <div className="main-shell">
        <header className="topbar">
          <div className="breadcrumb">
            <button
              className="mobile-toggle"
              aria-label="Toggle navigation"
              onClick={() => setMobile(!mobile)}
            >
              <Menu size={20} />
            </button>
            <span>Operations</span>
            <ChevronRight size={13} />
            <strong>{page}</strong>
          </div>
          <div className="topbar-right">
            <span className="demo-label">
              <i /> SYNTHETIC DEMO
            </span>
            <span className="top-region">GWALIOR, IN</span>
            <span className="avatar">TG</span>
          </div>
        </header>
        <main>
          <div className="page-heading">
            <div>
              <div className="eyebrow">
                <span /> WINTER RESPONSE NETWORK
              </div>
              <h1>{page}</h1>
              <p>
                {
                  (
                    {
                      "Command centre":
                        "A clearer picture. A faster response. Resources where they matter most.",
                      "Geographic intelligence":
                        "See the relief network and connect resources to communities.",
                      "Resource allocation":
                        "Turn limited supplies into an explainable, actionable delivery plan.",
                      "Scenario simulator":
                        "Stress-test the response before conditions change.",
                      Inventory:
                        "Track contributions, warehouse stock, and outstanding requests.",
                      "Volunteer dispatch":
                        "Coordinate every delivery, from warehouse to shelter.",
                    } as Record<string, string>
                  )[page]
                }
              </p>
            </div>
            <button
              className="button secondary"
              disabled={busy}
              onClick={() => void load()}
            >
              <RefreshCw size={15} className={busy ? "spin" : ""} />
              Refresh data
            </button>
          </div>
          {error && (
            <div role="alert" className="error-banner">
              <AlertTriangle size={18} />
              <span>{error}</span>
              <button aria-label="Dismiss error" onClick={() => setError("")}>
                <X size={16} />
              </button>
            </div>
          )}
          {!data ? (
            <section className="panel loading">
              <Snowflake size={36} />
              <h2>
                {busy
                  ? "Connecting to WinterGrid…"
                  : "Connect to the operations API"}
              </h2>
              <p>Start the local backend or enter your cloud operator key.</p>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setKey(key);
                  void load();
                }}
              >
                <input
                  type="password"
                  aria-label="Operator API key"
                  placeholder="Operator API key (cloud only)"
                  value={key}
                  onChange={(e) => setOperatorKey(e.target.value)}
                />
                <button className="button primary">Connect</button>
              </form>
            </section>
          ) : (
            <>
              <div className="notice">
                <Info size={15} />
                <span>
                  <strong>Demonstration environment.</strong> Fictional
                  locations, populations and resources near Gwalior.{" "}
                  {data.state.shelters.every(
                    (s) => s.weather?.source === "synthetic",
                  )
                    ? "Weather is synthetic."
                    : "Weather sources appear per shelter."}{" "}
                  Risk scores are not medical advice.
                </span>
              </div>
              {(page === "Command centre" ||
                page === "Geographic intelligence") && (
                <>
                  <div className="stats-grid">
                    <Stat
                      label="Shelters in the network"
                      value={fmt(data.summary.shelters)}
                      icon={Building2}
                      detail="Fictional community locations"
                    />
                    <Stat
                      label="People requiring support"
                      value={fmt(data.summary.people)}
                      icon={Users}
                      detail={`${fmt(data.state.shelters.reduce((n, s) => n + s.vulnerable, 0))} vulnerable occupants`}
                    />
                    <Stat
                      label="Available resource units"
                      value={fmt(data.summary.available_stock)}
                      icon={Package}
                      detail="Across 4 resource warehouses"
                    />
                    <Stat
                      label="Critical-risk shelters"
                      value={String(data.summary.critical_shelters).padStart(
                        2,
                        "0",
                      )}
                      icon={AlertTriangle}
                      detail="Require priority attention"
                      warning
                    />
                  </div>
                  <div className="map-row">
                    <section className="panel network-panel">
                      <PanelTitle
                        title="The relief network"
                        subtitle="Gwalior district · proposed resource connections"
                      >
                        <span className="live-note">
                          <i />
                          12 shelters mapped
                        </span>
                      </PanelTitle>
                      <NetworkMap
                        data={data}
                        plan={data.plan}
                        onSelect={setSelected}
                      />
                      <div className="map-footer">
                        <div className="map-legend">
                          {Object.entries(colors).map(([name, color]) => (
                            <span key={name}>
                              <i style={{ background: color }} />
                              {name}
                            </span>
                          ))}
                          <span>
                            <i style={{ background: "#c7dced" }} />
                            Warehouse
                          </span>
                          <span>
                            <i style={{ background: "#ab9cdb" }} />
                            Collection
                          </span>
                        </div>
                        <span className="map-footnote">
                          Fictional locations
                        </span>
                      </div>
                    </section>
                    <section className="panel priority-panel">
                      <PanelTitle
                        title="Priority watch"
                        subtitle="Highest cold-exposure risk"
                      >
                        <span className="count-tag">TOP 4</span>
                      </PanelTitle>
                      <div className="priority-list">
                        {[...data.risks]
                          .sort((a, b) => b.score - a.score)
                          .slice(0, 4)
                          .map((r, i) => {
                            const s = data.state.shelters.find(
                              (s) => s.id === r.shelter_id,
                            )!;
                            return (
                              <button
                                key={s.id}
                                className="priority-item"
                                onClick={() => setSelected(s.id)}
                              >
                                <div className="priority-line">
                                  <span className="rank">0{i + 1}</span>
                                  <strong>{s.name}</strong>
                                  <ArrowUpRight size={15} />
                                </div>
                                <div className="priority-body">
                                  <span>
                                    {s.people} people ·{" "}
                                    {s.weather?.minimum_c ?? "—"}°C
                                  </span>
                                  <span style={{ color: colors[r.category] }}>
                                    {r.score.toFixed(0)}
                                    <small> / 100</small>
                                  </span>
                                </div>
                                <div className="risk-track">
                                  <i
                                    style={{
                                      width: `${r.score}%`,
                                      background: colors[r.category],
                                    }}
                                  />
                                </div>
                              </button>
                            );
                          })}
                      </div>
                      <button
                        className="text-link priority-link"
                        onClick={() =>
                          document
                            .getElementById("shelter-table")
                            ?.scrollIntoView({ behavior: "smooth" })
                        }
                      >
                        View all shelters <ArrowRight size={15} />
                      </button>
                    </section>
                  </div>
                  {page === "Command centre" && (
                    <div className="insight-row">
                      <section className="panel chart-panel">
                        <PanelTitle
                          title="Resources & demand"
                          subtitle="Available units against outstanding requests"
                        >
                          <span className="count-tag">3 CATEGORIES</span>
                        </PanelTitle>
                        <ResourceChart data={data} />
                      </section>
                      <section className="panel coverage-panel">
                        <PanelTitle
                          title="Proposed allocation"
                          subtitle="Inventory has not been committed"
                        />
                        <div className="coverage-content">
                          <div
                            className="coverage-ring"
                            style={{
                              background: `conic-gradient(#89cbee ${data.plan.metrics.coverage}%,#28313d 0)`,
                            }}
                          >
                            <div>
                              <strong>
                                {data.plan.metrics.coverage.toFixed(0)}
                                <small>%</small>
                              </strong>
                              <span>DEMAND COVERED</span>
                            </div>
                          </div>
                          <div className="coverage-numbers">
                            <div>
                              <i className="dot blue" />
                              <span>Planned units</span>
                              <strong>
                                {fmt(data.plan.metrics.allocated)}
                              </strong>
                            </div>
                            <div>
                              <i className="dot amber" />
                              <span>Unmet demand</span>
                              <strong>{fmt(data.plan.metrics.unmet)}</strong>
                            </div>
                            <div>
                              <ShieldCheck size={14} />
                              <span>Risk-weighted coverage</span>
                              <strong>
                                {data.plan.metrics.risk_weighted_coverage.toFixed(
                                  1,
                                )}
                                %
                              </strong>
                            </div>
                          </div>
                        </div>
                        <button
                          className="button secondary full"
                          onClick={() => setPage("Resource allocation")}
                        >
                          Review allocation plan <ArrowRight size={15} />
                        </button>
                      </section>
                    </div>
                  )}
                  <ShelterTable data={data} onSelect={setSelected} />
                  {page === "Command centre" && (
                    <section className="action-strip">
                      <div className="action-icon">
                        <Activity size={24} />
                      </div>
                      <div>
                        <span className="eyebrow">RECOMMENDED NEXT ACTION</span>
                        <h3>{data.recommendations[0]?.title}</h3>
                        <p>{data.recommendations[0]?.detail}</p>
                      </div>
                      <button
                        className="button secondary"
                        onClick={() =>
                          setSelected(data.recommendations[0]?.shelter_id)
                        }
                      >
                        Review shelter <ArrowRight size={15} />
                      </button>
                    </section>
                  )}
                </>
              )}
              {page === "Resource allocation" && (
                <>
                  <div className="section-controls">
                    <div className="segmented">
                      <button
                        className={method === "optimized" ? "selected" : ""}
                        onClick={() => setMethod("optimized")}
                      >
                        Risk-prioritized optimizer
                      </button>
                      <button
                        className={method === "baseline" ? "selected" : ""}
                        onClick={() => setMethod("baseline")}
                      >
                        Round-robin baseline
                      </button>
                    </div>
                    <div className="button-group">
                      <button
                        className="button secondary"
                        onClick={() => downloadPlan(plan!)}
                      >
                        <Download size={16} />
                        Export CSV
                      </button>
                      <button
                        className="button primary"
                        disabled={busy || !plan?.movements.length}
                        onClick={() => setConfirm(true)}
                      >
                        Commit & create missions <ArrowRight size={16} />
                      </button>
                    </div>
                  </div>
                  <PlanMetrics plan={plan!} />
                  <div className="explanation">
                    <ShieldCheck size={20} />
                    <div>
                      <strong>
                        Explainable allocation · state version{" "}
                        {data.state.version}
                      </strong>
                      <p>{plan?.explanation}</p>
                      <p>{plan?.distance_note}</p>
                    </div>
                  </div>
                  <section className="panel">
                    <PanelTitle
                      title="Proposed resource movements"
                      subtitle={`${plan?.movements.length} category transfers · not yet committed`}
                    />
                    <MovementTable data={data} plan={plan!} />
                  </section>
                  <section className="panel compare-panel">
                    <PanelTitle
                      title="Compare allocation approaches"
                      subtitle="Both plans use the same stock, requests, and weather"
                    />
                    <div className="table-scroll">
                      <table>
                        <thead>
                          <tr>
                            <th>Method</th>
                            <th>Coverage</th>
                            <th>Risk-weighted coverage</th>
                            <th>Unit-km</th>
                            <th>Objective</th>
                          </tr>
                        </thead>
                        <tbody>
                          {[data.plan, data.baseline].map((p) => (
                            <tr key={p.method}>
                              <td>
                                {p.method === "optimized"
                                  ? "Risk-prioritized"
                                  : "Round robin"}
                              </td>
                              <td>{p.metrics.coverage}%</td>
                              <td>{p.metrics.risk_weighted_coverage}%</td>
                              <td>{fmt(p.metrics.unit_km)}</td>
                              <td>{p.objective.toFixed(2)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <p className="panel-note">
                      The floor pass prioritizes fairness. The diagnostic
                      objective may be lower than the baseline in some
                      scenarios.
                    </p>
                  </section>
                </>
              )}
              {page === "Scenario simulator" && (
                <ScenarioSimulator data={data} />
              )}
              {page === "Inventory" && (
                <Inventory data={data} busy={busy} mutate={mutate} />
              )}
              {page === "Volunteer dispatch" && (
                <Dispatch
                  data={data}
                  busy={busy}
                  mutate={mutate}
                  onPlan={() => setPage("Resource allocation")}
                />
              )}
              <div className="weather-bar">
                <CloudSun size={19} />
                <div>
                  <strong>Weather intelligence</strong>
                  <span>
                    Sources and timestamps appear in shelter details. Forecast
                    refresh requires Open-Meteo access.
                  </span>
                </div>
                <button
                  className="text-link"
                  disabled={busy}
                  onClick={() => void mutate("/weather/refresh")}
                >
                  Refresh live weather <RefreshCw size={14} />
                </button>
              </div>
            </>
          )}
          <footer>
            <span>
              WinterGrid <span className="footer-separator">/</span> Built for
              communities. Powered by care.
            </span>
            <span>TEAM GLADIATOR · WINTER HACKS 2026</span>
          </footer>
        </main>
      </div>
      {toast && (
        <div role="status" className="toast">
          <CheckCircle2 size={18} />
          {toast}
        </div>
      )}
      {shelter && risk && (
        <div className="modal-backdrop" onClick={() => setSelected(null)}>
          <section
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-label="Shelter risk details"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              className="close"
              aria-label="Close details"
              autoFocus
              onClick={() => setSelected(null)}
            >
              <X size={20} />
            </button>
            <div className="eyebrow">
              SHELTER INTELLIGENCE · {shelter.id.toUpperCase()}
            </div>
            <h2>{shelter.name}</h2>
            <Badge category={risk.category} />
            <div className="detail-summary">
              <strong style={{ color: colors[risk.category] }}>
                {risk.score}
                <small>/100</small>
              </strong>
              <p>
                {shelter.people} / {shelter.capacity} capacity ·{" "}
                {shelter.vulnerable} vulnerable
                <br />
                {Math.round(shelter.protection * 100)}% shelter protection
              </p>
            </div>
            <h3>What drives this score</h3>
            {risk.contributions.map((c) => (
              <div className="factor" key={c.factor}>
                <div>
                  <span>{c.label}</span>
                  <strong>
                    {c.points.toFixed(1)} / {c.maximum}
                  </strong>
                </div>
                <div className="risk-track">
                  <i
                    style={{
                      width: `${c.normalized * 100}%`,
                      background: "#88c9eb",
                    }}
                  />
                </div>
              </div>
            ))}
            <div className="detail-weather">
              <CloudSun size={20} />
              <div>
                {shelter.weather
                  ? `${shelter.weather.minimum_c}°C minimum · ${shelter.weather.wind_kph} km/h wind`
                  : "Weather missing — conservative defaults"}
                <small>
                  Source: {shelter.weather?.source ?? "unavailable"}
                  {shelter.weather?.observed_at
                    ? ` · fetched ${new Date(shelter.weather.observed_at).toLocaleString()}`
                    : ""}
                </small>
              </div>
            </div>
            {risk.weather_missing && (
              <p className="warning-text">{risk.explanation[0]}</p>
            )}
            <h3>Outstanding requests</h3>
            <div className="resource-chips">
              {resources.map((r) => (
                <span key={r}>
                  {labels[r]} <strong>{shelter.demand[r] ?? 0}</strong>
                </span>
              ))}
            </div>
            <p className="panel-note">
              {risk.disclaimer} Covered resources include committed goods that
              may still be in transit; check dispatch before confirming
              delivery.
            </p>
          </section>
        </div>
      )}
      {confirm && data && plan && (
        <div className="modal-backdrop">
          <section
            className="modal compact"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="commit-title"
          >
            <div className="confirm-icon">
              <Truck size={28} />
            </div>
            <h2 id="commit-title">Commit this allocation?</h2>
            <p>
              This reserves{" "}
              <strong>{fmt(plan!.metrics.allocated)} units</strong>, reduces
              stock and outstanding requests, and creates delivery missions.
              Only the current plan can be committed.
            </p>
            <p>Scenarios are never committed through this action.</p>
            <div className="button-group">
              <button
                className="button secondary"
                autoFocus
                onClick={() => setConfirm(false)}
              >
                Cancel
              </button>
              <button
                className="button primary"
                disabled={busy}
                onClick={async () => {
                  if (
                    await mutate("/plans/commit", {
                      version: data!.state.version,
                      method,
                    })
                  ) {
                    setConfirm(false);
                    setPage("Volunteer dispatch");
                  } else {
                    setConfirm(false);
                  }
                }}
              >
                Confirm allocation <Check size={16} />
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
function Stat({
  label,
  value,
  icon: Icon,
  detail,
  warning = false,
}: {
  label: string;
  value: string;
  icon: LucideIcon;
  detail: string;
  warning?: boolean;
}) {
  return (
    <section className={`stat-card ${warning ? "warning" : ""}`}>
      <div className="stat-top">
        <span>{label}</span>
        <Icon size={18} />
      </div>
      <strong>{value}</strong>
      <div className="stat-detail">
        <i />
        {detail}
      </div>
    </section>
  );
}
function PanelTitle({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="panel-heading">
      <div>
        <h2>{title}</h2>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {children}
    </div>
  );
}
function NetworkMap({
  data,
  plan,
  onSelect,
}: {
  data: Analysis;
  plan: Plan;
  onSelect: (id: string) => void;
}) {
  const place = (id: string) =>
    [...data.state.shelters, ...data.state.warehouses].find(
      (p) => p.id === id,
    )!;
  const edges = [
    ...new Set(plan.movements.map((m) => `${m.warehouse_id}:${m.shelter_id}`)),
  ];
  const [tiles, setTiles] = useState(true),
    [lines, setLines] = useState(true);
  return (
    <div className="map-wrapper">
      <MapContainer
        center={[26.216, 78.182]}
        zoom={11}
        scrollWheelZoom={false}
        className="network-map"
      >
        {tiles && (
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
            eventHandlers={{ tileerror: () => setTiles(false) }}
          />
        )}
        {lines &&
          edges.map((edge) => {
            const [a, b] = edge.split(":"),
              p = place(a),
              q = place(b);
            return (
              <Polyline
                key={edge}
                positions={[
                  [p.lat, p.lon],
                  [q.lat, q.lon],
                ]}
                pathOptions={{
                  color: "#7ebde0",
                  weight: 1.2,
                  opacity: 0.45,
                  dashArray: "4 6",
                }}
              />
            );
          })}
        {data.state.shelters.map((s) => {
          const r = data.risks.find((r) => r.shelter_id === s.id)!;
          return (
            <CircleMarker
              key={s.id}
              center={[s.lat, s.lon]}
              radius={8}
              pathOptions={{
                color: colors[r.category],
                fillColor: colors[r.category],
                fillOpacity: 0.8,
                weight: 3,
                opacity: 0.45,
              }}
            >
              <Popup>
                <strong>{s.name}</strong>
                <br />
                {s.people} people · {r.category} risk ({r.score})<br />
                {sum(s.demand)} requested units
                <br />
                <button onClick={() => onSelect(s.id)}>
                  View risk breakdown →
                </button>
              </Popup>
            </CircleMarker>
          );
        })}
        {data.state.warehouses.map((w) => (
          <CircleMarker
            key={w.id}
            center={[w.lat, w.lon]}
            radius={6}
            pathOptions={{
              color: "#c7dced",
              fillColor: "#b9d3e8",
              fillOpacity: 1,
              weight: 2,
            }}
          >
            <Popup>
              <strong>{w.name}</strong>
              <br />
              {sum(w.stock)} units · {w.available ? "available" : "unavailable"}
            </Popup>
          </CircleMarker>
        ))}
        {data.state.collection_points.map((c) => (
          <CircleMarker
            key={c.id}
            center={[c.lat, c.lon]}
            radius={4}
            pathOptions={{ color: "#ab9cdb", fillOpacity: 1 }}
          >
            <Popup>
              {c.name}
              <br />
              Fictional collection point
            </Popup>
          </CircleMarker>
        ))}
      </MapContainer>
      <div className="map-tag">
        <i /> GWALIOR RELIEF CORRIDOR
      </div>
      <button className="map-lines" onClick={() => setLines(!lines)}>
        {lines ? "Hide" : "Show"} proposed connections
      </button>
      {!tiles && (
        <div className="tile-warning">
          Basemap unavailable. Location markers remain interactive.{" "}
          <button className="text-link" onClick={() => setTiles(true)}>
            Retry tiles
          </button>
        </div>
      )}
    </div>
  );
}
function ResourceChart({ data }: { data: Analysis }) {
  const chart = resources.map((r) => ({
    name: labels[r],
    Available: data.state.warehouses
      .filter((w) => w.available)
      .reduce((n, w) => n + (w.stock[r] ?? 0), 0),
    Requested: data.state.shelters.reduce((n, s) => n + (s.demand[r] ?? 0), 0),
  }));
  return (
    <div
      className="chart-area"
      role="img"
      aria-label={chart
        .map(
          (r) =>
            `${r.name}: ${r.Available} available, ${r.Requested} requested`,
        )
        .join("; ")}
    >
      <ResponsiveContainer width="100%" height={235}>
        <BarChart
          data={chart}
          margin={{ top: 15, right: 18, bottom: 0, left: 0 }}
          barGap={6}
        >
          <CartesianGrid
            stroke="#28303b"
            vertical={false}
            strokeDasharray="3 3"
          />
          <XAxis
            dataKey="name"
            tick={{ fill: "#a6b3c5", fontSize: 11 }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            tick={{ fill: "#738298", fontSize: 10 }}
            axisLine={false}
            tickLine={false}
            width={42}
          />
          <Tooltip
            contentStyle={{
              background: "#151d2a",
              border: "1px solid #344155",
              borderRadius: 8,
              color: "#dce8f6",
            }}
            cursor={{ fill: "#ffffff05" }}
          />
          <Legend
            iconType="circle"
            iconSize={7}
            wrapperStyle={{ fontSize: 11, paddingTop: 10 }}
          />
          <Bar
            isAnimationActive={false}
            dataKey="Available"
            fill="#86c4e7"
            radius={[3, 3, 0, 0]}
            maxBarSize={27}
          />
          <Bar
            isAnimationActive={false}
            dataKey="Requested"
            fill="#3a4a5f"
            radius={[3, 3, 0, 0]}
            maxBarSize={27}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
function ShelterTable({
  data,
  onSelect,
}: {
  data: Analysis;
  onSelect: (id: string) => void;
}) {
  const [filter, setFilter] = useState("all"),
    [query, setQuery] = useState("");
  const rows = [...data.state.shelters]
    .sort(
      (a, b) =>
        data.risks.find((r) => r.shelter_id === b.id)!.score -
        data.risks.find((r) => r.shelter_id === a.id)!.score,
    )
    .filter(
      (s) =>
        (filter === "all" ||
          data.risks.find((r) => r.shelter_id === s.id)!.category === filter) &&
        s.name.toLowerCase().includes(query.toLowerCase()),
    );
  return (
    <section className="panel shelter-panel" id="shelter-table">
      <PanelTitle
        title="Shelter overview"
        subtitle="Prioritized by cold-exposure risk"
      >
        <div className="table-filters">
          <input
            aria-label="Search shelters"
            placeholder="Find a shelter…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <select
            aria-label="Filter risk"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            <option value="all">All risk levels</option>
            {["critical", "high", "moderate", "low"].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </div>
      </PanelTitle>
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>Shelter / location</th>
              <th>Occupants</th>
              <th>Min. temp.</th>
              <th>Cold-exposure risk</th>
              <th>Outstanding</th>
              <th>Proposed coverage</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {rows.map((s) => {
              const r = data.risks.find((r) => r.shelter_id === s.id)!,
                demand = sum(s.demand),
                unmet = sum(data.plan.unmet_by_shelter[s.id]),
                coverage = demand ? ((demand - unmet) / demand) * 100 : 100;
              return (
                <tr key={s.id}>
                  <td>
                    <button
                      className="shelter-name"
                      onClick={() => onSelect(s.id)}
                    >
                      {s.name}
                      <small>GWALIOR · {s.id.toUpperCase()}</small>
                    </button>
                  </td>
                  <td>
                    {s.people}
                    <small>{s.vulnerable} vulnerable</small>
                  </td>
                  <td>
                    {s.weather ? `${s.weather.minimum_c}°C` : "Unknown"}
                    <small>{s.weather?.source ?? "fallback"}</small>
                  </td>
                  <td>
                    <div className="risk-cell">
                      <Badge category={r.category} />
                      <span>{r.score.toFixed(0)}</span>
                    </div>
                  </td>
                  <td>
                    {fmt(demand)} <span className="muted">units</span>
                  </td>
                  <td>
                    <div className="table-progress">
                      <div>
                        <i style={{ width: `${coverage}%` }} />
                      </div>
                      <span>{coverage.toFixed(0)}%</span>
                    </div>
                  </td>
                  <td>
                    <button
                      className="icon-button"
                      aria-label={`View ${s.name}`}
                      onClick={() => onSelect(s.id)}
                    >
                      <ArrowUpRight size={16} />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {!rows.length && (
          <p className="panel-note">No shelters match this search.</p>
        )}
      </div>
      <div className="table-bottom">
        <span>
          {rows.length} of {data.state.shelters.length} shelters
        </span>
        <span>Risk model v1 · Select a shelter for its explanation</span>
      </div>
    </section>
  );
}
function PlanMetrics({ plan }: { plan: Plan }) {
  return (
    <div className="stats-grid">
      <Stat
        label="Proposed coverage"
        value={`${plan.metrics.coverage}%`}
        icon={ShieldCheck}
        detail="Of outstanding resource requests"
      />
      <Stat
        label="Units to distribute"
        value={fmt(plan.metrics.allocated)}
        icon={Package}
        detail={`${plan.movements.length} category transfers`}
      />
      <Stat
        label="Remaining unmet demand"
        value={fmt(plan.metrics.unmet)}
        icon={AlertTriangle}
        detail="Additional donations needed"
        warning
      />
      <Stat
        label="Risk-weighted coverage"
        value={`${plan.metrics.risk_weighted_coverage}%`}
        icon={Activity}
        detail="Weighted by current shelter risk"
      />
    </div>
  );
}
function MovementTable({ data, plan }: { data: Analysis; plan: Plan }) {
  return (
    <div className="table-scroll">
      <table>
        <thead>
          <tr>
            <th>From warehouse</th>
            <th>To shelter</th>
            <th>Resource</th>
            <th>Quantity</th>
            <th>Distance</th>
          </tr>
        </thead>
        <tbody>
          {plan.movements.map((m, i) => (
            <tr key={i}>
              <td>
                {
                  data.state.warehouses.find((w) => w.id === m.warehouse_id)
                    ?.name
                }
              </td>
              <td>
                {data.state.shelters.find((s) => s.id === m.shelter_id)?.name}
              </td>
              <td>{labels[m.resource]}</td>
              <td className="numeric">{fmt(m.quantity)}</td>
              <td>{m.distance_km.toFixed(1)} km</td>
            </tr>
          ))}
        </tbody>
      </table>
      {!plan.movements.length && (
        <p className="empty-text">
          No allocatable resources. Review stock and requests.
        </p>
      )}
    </div>
  );
}
function downloadPlan(plan: Plan) {
  const csv = [
    "warehouse_id,shelter_id,resource,quantity,straight_line_km",
    ...plan.movements.map((m) =>
      [
        m.warehouse_id,
        m.shelter_id,
        m.resource,
        m.quantity,
        m.distance_km,
      ].join(","),
    ),
  ].join("\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" })),
    a = document.createElement("a");
  a.href = url;
  a.download = `wintergrid-${plan.method}-v${plan.version}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}
function ScenarioSimulator({ data }: { data: Analysis }) {
  const [drop, setDrop] = useState(5),
    [demand, setDemand] = useState(20),
    [shortage, setShortage] = useState(0),
    [unavailable, setUnavailable] = useState<string[]>([]),
    [donation, setDonation] = useState(0),
    [warehouse, setWarehouse] = useState("w1"),
    [resource, setResource] = useState<Resource>("blankets"),
    [result, setResult] = useState<ScenarioResult | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const change = () => setResult(null);
  async function run(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      setResult(
        await api<ScenarioResult>("/scenarios", "POST", {
          temperature_drop: drop,
          demand_increase_pct: demand,
          shortage_pct: shortage,
          unavailable_warehouses: unavailable,
          donation_resource: resource,
          donation_quantity: donation,
          donation_warehouse_id: warehouse,
        }),
      );
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <div className="scenario-layout">
        <form className="panel scenario-form" onSubmit={run}>
          <PanelTitle
            title="Build a response scenario"
            subtitle="Isolated from actual inventory"
          />
          <div className="form-body">
            <Range
              label="Temperature drop"
              value={drop}
              max={30}
              unit="°C"
              onChange={(v) => {
                setDrop(v);
                change();
              }}
            />
            <Range
              label="Increase in demand"
              value={demand}
              max={200}
              unit="%"
              onChange={(v) => {
                setDemand(v);
                change();
              }}
            />
            <Range
              label="Inventory shortage"
              value={shortage}
              max={100}
              unit="%"
              onChange={(v) => {
                setShortage(v);
                change();
              }}
            />
            <fieldset>
              <legend>Warehouse unavailability</legend>
              {data.state.warehouses.map((w) => (
                <label className="checkbox" key={w.id}>
                  <input
                    type="checkbox"
                    checked={unavailable.includes(w.id)}
                    onChange={(e) => {
                      setUnavailable(
                        e.target.checked
                          ? [...unavailable, w.id]
                          : unavailable.filter((id) => id !== w.id),
                      );
                      change();
                    }}
                  />
                  {w.name}
                </label>
              ))}
            </fieldset>
            <div className="form-divider" />
            <h3>Simulate an additional donation</h3>
            <div className="form-grid">
              <label>
                Resource
                <select
                  value={resource}
                  onChange={(e) => {
                    setResource(e.target.value as Resource);
                    change();
                  }}
                >
                  {resources.map((r) => (
                    <option value={r} key={r}>
                      {labels[r]}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Quantity
                <input
                  type="number"
                  min="0"
                  max="100000"
                  value={donation}
                  onChange={(e) => {
                    setDonation(Number(e.target.value));
                    change();
                  }}
                />
              </label>
            </div>
            <label>
              Receiving warehouse
              <select
                value={warehouse}
                onChange={(e) => {
                  setWarehouse(e.target.value);
                  change();
                }}
              >
                {data.state.warehouses.map((w) => (
                  <option value={w.id} key={w.id}>
                    {w.name}
                  </option>
                ))}
              </select>
            </label>
            <button className="button primary full" disabled={busy}>
              <FlaskConical size={17} />
              {busy ? "Simulating…" : "Run scenario"}
            </button>
            {error && (
              <p role="alert" className="warning-text">
                {error}
              </p>
            )}
          </div>
        </form>
        <section className="panel scenario-results">
          <PanelTitle
            title="Impact comparison"
            subtitle={
              result
                ? `Snapshot at state version ${result.before.state.version}`
                : "Compare response outcomes before making changes"
            }
          />
          {result ? (
            <>
              <div className="scenario-badge">
                <ShieldCheck size={16} /> SIMULATION ONLY · NOT SAVED
              </div>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Response metric</th>
                      <th>Before</th>
                      <th>After</th>
                      <th>Change</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(
                      [
                        ["Critical-risk shelters", "critical_shelters"],
                        ["Unmet demand (units)", "unmet"],
                        ["Allocation coverage (%)", "coverage"],
                        [
                          "Risk-weighted coverage (%)",
                          "risk_weighted_coverage",
                        ],
                        ["Allocated units", "allocated"],
                      ] as const
                    ).map(([label, key]) => {
                      const a = result.before.summary[key],
                        b = result.after.summary[key];
                      return (
                        <tr key={key}>
                          <td>{label}</td>
                          <td>{fmt(a)}</td>
                          <td className="numeric">{fmt(b)}</td>
                          <td className={b === a ? "muted" : "change-value"}>
                            {b > a ? "+" : ""}
                            {(b - a).toFixed(key.includes("coverage") ? 1 : 0)}
                          </td>
                        </tr>
                      );
                    })}
                    <tr>
                      <td>Category transfers</td>
                      <td>{result.before.plan.movements.length}</td>
                      <td>{result.after.plan.movements.length}</td>
                      <td>
                        {result.after.plan.movements.length -
                          result.before.plan.movements.length}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <p className="panel-note">{result.notice}</p>
              <ResourceChart data={result.after} />
            </>
          ) : (
            <div className="scenario-empty">
              <FlaskConical size={42} />
              <h3>Prepare for the next cold front.</h3>
              <p>
                Explore what happens when temperatures fall, supplies shrink, or
                communities need more support.
              </p>
              <div className="mini-scenario">
                <span>DEFAULT SCENARIO</span>
                <strong>
                  −5°C <span> / </span> +20% demand
                </strong>
                <p>Will your current resources be enough?</p>
              </div>
            </div>
          )}
        </section>
      </div>
      {result && (
        <section className="panel">
          <PanelTitle
            title="Simulated resource movements"
            subtitle="For this scenario only; cannot be committed"
          />
          <MovementTable data={result.after} plan={result.after.plan} />
        </section>
      )}
    </>
  );
}
function Range({
  label,
  value,
  max,
  unit,
  onChange,
}: {
  label: string;
  value: number;
  max: number;
  unit: string;
  onChange: (n: number) => void;
}) {
  return (
    <label className="range-label">
      <span>
        {label}
        <strong>
          {value}
          {unit}
        </strong>
      </span>
      <input
        type="range"
        min={0}
        max={max}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      />
      <span className="range-extents">
        <small>0{unit}</small>
        <small>
          {max}
          {unit}
        </small>
      </span>
    </label>
  );
}
type Mutate = (path: string, body?: unknown, verb?: string) => Promise<boolean>;
function Inventory({
  data,
  busy,
  mutate,
}: {
  data: Analysis;
  busy: boolean;
  mutate: Mutate;
}) {
  const [type, setType] = useState("donation");
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget),
      body = {
        resource: form.get("resource"),
        quantity: Number(form.get("quantity")),
        ...(type === "donation"
          ? { warehouse_id: form.get("location"), donor: form.get("donor") }
          : { shelter_id: form.get("location") }),
      };
    await mutate(type === "donation" ? "/donations" : "/requests", body);
  }
  return (
    <>
      <div className="warehouse-grid">
        {data.state.warehouses.map((w) => (
          <section className="panel warehouse-card" key={w.id}>
            <Building2 size={22} />
            <h2>{w.name}</h2>
            <span className="warehouse-status">
              <i />
              {w.available ? "Available" : "Unavailable"}
            </span>
            {resources.map((r) => (
              <div className="stock-line" key={r}>
                <span>{labels[r]}</span>
                <strong>
                  {fmt(w.stock[r] ?? 0)} <small>units</small>
                </strong>
              </div>
            ))}
          </section>
        ))}
      </div>
      <div className="inventory-layout">
        <section className="panel">
          <PanelTitle
            title="Record a resource update"
            subtitle="Saved changes invalidate previous proposed plans"
          />
          <div className="form-body">
            <div className="segmented">
              <button
                className={type === "donation" ? "selected" : ""}
                onClick={() => setType("donation")}
              >
                Donation
              </button>
              <button
                className={type === "request" ? "selected" : ""}
                onClick={() => setType("request")}
              >
                Shelter request
              </button>
            </div>
            <form key={type} onSubmit={submit}>
              <label>
                {type === "donation"
                  ? "Receiving warehouse"
                  : "Requesting shelter"}
                <select name="location">
                  {(type === "donation"
                    ? data.state.warehouses
                    : data.state.shelters
                  ).map((l) => (
                    <option value={l.id} key={l.id}>
                      {l.name}
                    </option>
                  ))}
                </select>
              </label>
              <div className="form-grid">
                <label>
                  Resource
                  <select name="resource">
                    {resources.map((r) => (
                      <option value={r} key={r}>
                        {labels[r]}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Units
                  <input
                    name="quantity"
                    type="number"
                    min="1"
                    max="100000"
                    required
                    defaultValue="25"
                  />
                </label>
              </div>
              {type === "donation" && (
                <label>
                  Donor name
                  <input
                    name="donor"
                    maxLength={100}
                    required
                    defaultValue="Anonymous"
                  />
                </label>
              )}
              <button className="button primary full" disabled={busy}>
                <Plus size={16} />
                Record {type}
              </button>
            </form>
          </div>
        </section>
        <section className="panel">
          <PanelTitle
            title="Donation ledger"
            subtitle="Contributions recorded in this environment"
          />
          {!data.state.donations.length ? (
            <div className="empty-text">
              <Package size={30} />
              <h3>Your next donation starts here.</h3>
              <p>
                Record a contribution to replenish stock and recalculate the
                response.
              </p>
            </div>
          ) : (
            <div className="ledger">
              {[...data.state.donations].reverse().map((d, i) => (
                <div key={i}>
                  <span className="ledger-icon">
                    <Package size={17} />
                  </span>
                  <div>
                    <strong>{d.donor}</strong>
                    <small>
                      {
                        data.state.warehouses.find(
                          (w) => w.id === d.warehouse_id,
                        )?.name
                      }{" "}
                      · {new Date(d.created_at).toLocaleString()}
                    </small>
                  </div>
                  <span>
                    +{d.quantity}
                    <small>{labels[d.resource]}</small>
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
      <section className="panel">
        <PanelTitle
          title="Allocation history"
          subtitle="Committed plans only"
        />
        {!data.state.allocations.length ? (
          <p className="empty-text">
            No allocations committed yet. Review the plan under Resource
            allocation.
          </p>
        ) : (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Plan reference</th>
                  <th>Committed at</th>
                  <th>Units</th>
                  <th>Coverage</th>
                </tr>
              </thead>
              <tbody>
                {[...data.state.allocations].reverse().map((a) => (
                  <tr key={a.id}>
                    <td>{a.id.slice(0, 8)}</td>
                    <td>{new Date(a.created_at).toLocaleString()}</td>
                    <td>{a.metrics.allocated}</td>
                    <td>{a.metrics.coverage}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
function Dispatch({
  data,
  busy,
  mutate,
  onPlan,
}: {
  data: Analysis;
  busy: boolean;
  mutate: Mutate;
  onPlan: () => void;
}) {
  const [volunteer, setVolunteer] = useState(""),
    [filter, setFilter] = useState("all"),
    missions = data.state.missions.filter(
      (m) => filter === "all" || m.status === filter,
    );
  return (
    <>
      <div className="dispatch-controls">
        <label>
          Volunteer identity
          <input
            value={volunteer}
            minLength={2}
            maxLength={80}
            placeholder="Your name to claim a mission"
            onChange={(e) => setVolunteer(e.target.value)}
          />
        </label>
        <label>
          Mission status
          <select value={filter} onChange={(e) => setFilter(e.target.value)}>
            <option value="all">All missions</option>
            {["pending", "claimed", "in-transit", "delivered"].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
      </div>
      <div className="notice">
        <Info size={16} />
        <span>
          Names are coordination labels, not verified identities. Claims are
          protected against concurrent updates. Production requires individual
          authentication.
        </span>
      </div>
      {!data.state.missions.length ? (
        <section className="panel empty-state">
          <Truck size={45} />
          <h2>Ready for the first delivery.</h2>
          <p>
            Commit a plan to generate missions with exact resources and
            destinations.
          </p>
          <button className="button primary" onClick={onPlan}>
            Review allocation plan <ArrowRight size={16} />
          </button>
        </section>
      ) : (
        <div className="mission-grid">
          {missions.map((m) => (
            <section className="panel mission-card" key={m.id}>
              <div className="mission-top">
                <span>MISSION {m.id.slice(0, 6).toUpperCase()}</span>
                <span className={`mission-status ${m.status}`}>{m.status}</span>
              </div>
              <h3>
                {data.state.shelters.find((s) => s.id === m.shelter_id)?.name}
              </h3>
              <p>
                <Building2 size={13} />
                From{" "}
                {
                  data.state.warehouses.find((w) => w.id === m.warehouse_id)
                    ?.name
                }
              </p>
              <div className="mission-items">
                {resources
                  .filter((r) => m.items[r])
                  .map((r) => (
                    <span key={r}>
                      {m.items[r]} <small>{labels[r]}</small>
                    </span>
                  ))}
              </div>
              <div className="mission-footer">
                <span>{m.volunteer ?? "Unassigned"}</span>
                {m.status === "delivered" ? (
                  <span className="delivered">
                    <CheckCircle2 size={16} />
                    Delivered
                  </span>
                ) : (
                  <button
                    className="button secondary"
                    disabled={
                      busy ||
                      volunteer.trim().length < 2 ||
                      Boolean(m.volunteer && m.volunteer !== volunteer.trim())
                    }
                    onClick={() =>
                      void mutate(
                        `/missions/${m.id}`,
                        {
                          volunteer: volunteer.trim(),
                          status:
                            m.status === "pending"
                              ? "claimed"
                              : m.status === "claimed"
                                ? "in-transit"
                                : "delivered",
                        },
                        "PATCH",
                      )
                    }
                  >
                    {m.status === "pending"
                      ? "Claim mission"
                      : m.status === "claimed"
                        ? "Start delivery"
                        : "Mark delivered"}
                    <ArrowRight size={14} />
                  </button>
                )}
              </div>
            </section>
          ))}
        </div>
      )}
      {data.state.missions.length > 0 && !missions.length && (
        <p className="empty-text">No missions match this status.</p>
      )}
    </>
  );
}
createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
