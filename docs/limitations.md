# Known limitations and operational guardrails

- This is a hackathon demonstration with fictional sites, counts, resources and initial weather. It is not approved for live humanitarian decisions. Cold-exposure scoring has no medical validation.
- Weighted aggregate resource units are not a wellbeing measure. Default reference baskets, coverage thresholds and distance weights need expert review. Some factors overlap.
- Coverage includes committed goods still in transit. It does not independently establish physical delivery or present shelter safety. Dispatch status must be verified.
- Distances are straight-line, not roads. No vehicle capacity, road closures, delivery time windows, driver availability, return trips, route optimization or replenishment scheduling is modeled.
- Two min-cost-flow passes enforce a fairness policy, not a globally optimal routing solution. Throughput is prioritized even if a long trip lowers the displayed objective. Baseline can score better on a particular metric.
- Missing weather uses documented conservative defaults. Failed refresh retains prior labeled data. Operators must check timestamps; no automatic expiration exists. Open-Meteo and OSM require Internet access and adherence to provider terms.
- Local SQLite mode is unauthenticated by default for trusted development. Do not expose it to untrusted networks. Configure a key for any exposed environment.
- The AWS shared key is for a controlled demo; volunteer names are not authenticated identities. No RBAC, Cognito, identity verification, multi-tenant isolation, key rotation or comprehensive security audit is included.
- SQLite serializes writers. DynamoDB uses a single CAS-protected aggregate and a 380 KB JSON guard beneath the 400 KB item limit. History is not paginated or archived automatically. This design is unsuitable for large networks.
- Donation/request submissions are replay-protected only when the same Idempotency-Key is reused within the last 100 keyed inventory writes. Browser request keys are memory-only; reconcile unknown outcomes before reloading or retrying with a new/expired key. No allocation cancellation/return-to-stock, mission reassignment or delivery failure workflow exists.
- Resource categories are a fixed validated enum. No user-created shelter/warehouse/category CRUD or stock correction UI is included. Warehouse unavailability is currently a scenario input, not a persistent operational toggle.
- Forecasts use daily minimum and maximum wind, which may not occur simultaneously. No geocoding or live shelter-data feeds are provided.
- Frontend uses keyboard-operable controls, focus-visible states, dialog focus containment, non-color labels and responsive horizontal tables. A formal accessibility audit and assistive-technology validation remain outstanding.
- Windows setup commands are documented, but execution was validated on Linux. Docker-based Lambda emulation, live AWS deployment, Amplify publication and load testing were not performed. No paid resources were created.
