# Three-minute demonstration

Use a fresh database (choose a new path; preserve existing records) and start both services. Keep weather synthetic for a repeatable demo; explain that live refresh is optional and needs network access. Verify the frontend and API before presenting.

**0:00–0:25 — Mission and truthfulness.** Introduce Team Gladiator: “Every blanket. Every shelter. Every life matters.” State clearly that the 12 Gwalior-area shelters, populations and inventory are fictional. Show 1,315 people, three critical shelters, 1,350 resource units and 963 unmet units.

**0:25–0:55 — See and explain risk.** Use the map and priority watch. Open Purani Chhawani camp. Explain its factor contribution bars, synthetic −1°C forecast, vulnerable population and shelter protection. Call the model a transparent logistics heuristic, never medical validation.

**0:55–1:25 — Allocate constrained stock.** Open Resource allocation. Compare the risk-prioritized plan with round robin; point to coverage, risk-weighted coverage, straight-line unit-km and unmet demand. Explain the 25% floor pass, integer quantities and exact stock/request limits. Export the proposal CSV if useful. Do not promise every risk metric beats the baseline.

**1:25–1:55 — Stress-test.** Run the default −5°C / +20% demand scenario. Show before/after critical shelters, unmet demand and movements. Disable a warehouse or add a simulated donation. Emphasize that no actual inventory changes and scenario plans cannot be committed.

**1:55–2:30 — Act.** Inventory → record 25 blankets at a warehouse. Return to allocation, review and explicitly confirm commit. Show missions created and stock reduced. Enter a volunteer display name, claim a mission, start delivery, then mark delivered. Explain conditional storage prevents double-spending and duplicate claims; names are not production authentication.

**2:30–3:00 — Deployment and next steps.** Show architecture and SAM template: local SQLite, AWS Lambda/API Gateway/DynamoDB, Amplify hosting. State whether AWS has actually been deployed (this implementation has not). Highlight missing individual auth, road routing, field validation and weather freshness safeguards before real use.
