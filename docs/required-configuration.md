# Configuration reference

No AWS credentials or `.env` file are required for local synthetic mode. The backend does not auto-load `.env.example`; it is documentation, not a secret file. Export variables only in the process shell or use the deployed Lambda configuration managed by SAM. Never commit actual `.env` files, AWS profiles or tokens.

| Variable / input | Where / when required | Value and handling |
|---|---|---|
| `WINTERGRID_REPOSITORY` | Backend; optional locally, SAM supplies in cloud | `sqlite` locally; `dynamodb` on Lambda |
| `WINTERGRID_DB` | SQLite backend; optional | Default `./data/wintergrid.sqlite3` relative to backend working directory; Windows guide uses absolute `$Project\backend\data\wintergrid.sqlite3` |
| `WINTERGRID_TABLE` | DynamoDB backend; required there | Real SAM `StateTableName` output; SAM injects it automatically |
| `WINTERGRID_API_KEY` | Required for operational routes in DynamoDB mode; optional for trusted local mode | **Secret**, random ≥32 characters through SAM's `OperatorApiKey` NoEcho prompt. Never a frontend build variable. Use a role/SSO for AWS itself, not this app key |
| `WINTERGRID_CORS` | Backend allowed browser origins | Exact origins separated by commas. SAM injects its `FrontendOrigin`. No trailing slash or path; no wildcard used |
| `VITE_API_URL` | Amplify frontend build | **Non-secret** real SAM `ApiUrl` output, HTTPS. Set before building. Empty locally means Vite `/api` proxy. Trailing slashes are normalized by the client |
| `WINTERGRID_BACKEND_URL` | Optional Vite dev/test server | Default `http://127.0.0.1:8004`; browser suite uses port 8006 |
| `PLAYWRIGHT_CHROMIUM_EXECUTABLE` | Optional local browser tests | Cloud audit used `/usr/bin/chromium`; Windows guide downloads the test browser, so omit this variable there |
| `FrontendOrigin` | SAM parameter | Real Amplify branch HTTPS origin. `https://example.invalid` is only a clearly non-working bootstrap value until hosting exists |
| `OperatorApiKey` | SAM parameter | Secret, passed privately to NoEcho prompt; do not save parameter overrides to source or shell history |
| `wintergrid` AWS profile | Owner CLI only | Created with `aws configure sso --profile wintergrid`; every deploy/cleanup command explicitly uses `--profile wintergrid --region ap-south-1` |

Lambda receives its AWS region and temporary role credentials from AWS runtime. Do not set static AWS access/secret keys in the application or frontend. Identity Center's login region can differ from the **application** region `ap-south-1`; verify both rather than assuming they must match.

For donation/request retries the **HTTP header** `Idempotency-Key` (8–80 ASCII letters/digits/hyphen/underscore) identifies one inventory operation. It is not an environment variable or authentication token. The browser generates it and reuses it after an uncertain result, while the server remembers the last 100 keyed inventory writes. Different payload with the same key returns 409. A successful replay may invalidate older plans by advancing state version without applying inventory changes again. Unkeyed clients intentionally retain add-again semantics; loading a new tab/evicting an old receipt does not guarantee replay protection.

The browser keeps the operator key and unresolved request keys only in memory. A reload clears them, so reconcile unknown outcomes against persisted state/ledger before creating another inventory request. Allocation commits already reject repeated stale versions; mission transitions reject duplicate claims or invalid progression. There is no automatic retry of mutation requests.
