# Deterministic demonstration dataset

All 12 shelters, four warehouses and two collection points are **fictional operational sites** using approximate coordinates around Gwalior, Madhya Pradesh, India. Names borrow neighborhood labels for orientation; they do not identify verified shelters or imply affiliation. Populations, vulnerability estimates, shelter protection, resource needs, stock and initial weather are synthetic. Never use them for a real relief operation.

Shelter capacity is independently recorded as occupants + 20 + 5 × zero-based site index (110–225 spaces); it is demonstration metadata, not a verified safety limit. Occupancy and vulnerable counts are validated against capacity and total occupants.

Seed source: `backend/wintergrid/demo.py`. No random number generation or live geolocation is used. The initial aggregate has 1,315 occupants and 596 vulnerable occupants. Resources: blankets, winter kits, food packs. Reference needs before historical coverage: people × (1, 0.55, 0.8), rounded per site.

| ID | Fictional shelter | Occupants | Vulnerable | Protection |
|---|---|---:|---:|---:|
| s01 | Lashkar community hall | 120 | 52 | 0.35 |
| s02 | Morar night shelter | 85 | 38 | 0.55 |
| s03 | Thatipur relief centre | 160 | 75 | 0.40 |
| s04 | Gole Ka Mandir shelter | 95 | 43 | 0.25 |
| s05 | Hazira community space | 140 | 66 | 0.30 |
| s06 | Dabra road transit shelter | 65 | 18 | 0.70 |
| s07 | Bahodapur family shelter | 110 | 49 | 0.45 |
| s08 | City Centre support hub | 70 | 21 | 0.85 |
| s09 | Tansen Nagar shelter | 100 | 45 | 0.50 |
| s10 | Sithouli outreach camp | 130 | 67 | 0.15 |
| s11 | Kampoo community shelter | 90 | 40 | 0.60 |
| s12 | Purani Chhawani camp | 150 | 82 | 0.20 |

| Warehouse | Blankets | Winter kits | Food packs |
|---|---:|---:|---:|
| w1 Lashkar central depot | 180 | 85 | 160 |
| w2 Morar supply warehouse | 130 | 65 | 140 |
| w3 Hazira relief depot | 145 | 75 | 130 |
| w4 South corridor warehouse | 95 | 45 | 100 |
| Total | 550 | 270 | 530 |

Initial stock is 1,350 units against 2,313 outstanding requested units, leaving 963 unmet even if all usable inventory is allocated. The optimizer must trade risk priority, coverage floors and travel penalty. Initial weather spans −1°C to 10°C minimum and 7–32 km/h wind to demonstrate different risk categories. There are initially three critical shelters.

Fresh databases seed automatically; existing databases never reset automatically. For a new demo, choose a **new** `WINTERGRID_DB` path and restart the API. Preserve the previous database as an audit artifact. AWS creates the same seed only when `STATE` does not yet exist.
