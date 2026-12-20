# AWS deployment (manual; incurs charges)

No resources have been deployed. Local tests do not establish live AWS behavior. The template is validated and the Lambda artifact can be built without credentials. Deployment requires an explicitly authorized AWS account, AWS CLI v2, SAM CLI, Python 3.12, GNU Make, and an appropriate deployer role. For Windows use SAM’s Linux container build with Docker Desktop: the Makefile executes inside the container. Follow the [complete Windows 11 walkthrough](windows-deployment.md); Windows/container execution remains an owner verification step.

## Infrastructure

`infrastructure/template.yaml` defines a Python 3.12 x86_64 Lambda, API Gateway HTTP API with exact frontend CORS and throttling, and an encrypted on-demand DynamoDB table with point-in-time recovery and retention. IAM grants only GetItem and PutItem on the one table, restricted to the STATE leading key. SAM's function role also has basic CloudWatch logging permissions. Deployment role permissions are distinct and must allow CloudFormation to create these resources and pass the function role.

No VPC is needed: Lambda reaches the public weather API with normal outbound connectivity. Do not add NAT gateways merely for this demo. Runtime uses its execution role, not static access keys.

## Validate and package

From the repository root:

```bash
sam validate --lint --template-file infrastructure/template.yaml --region ap-south-1
sam build --template-file infrastructure/template.yaml
```

The custom Makefile installs **hash-verified**, binary-only CPython 3.12 Linux x86_64 pinned production dependencies from `backend/requirements.txt`, then copies the backend package. It does not copy the local SQLite database. Build on Python 3.12 Linux x86_64, matching the Lambda target. Other hosts can use `sam build --use-container --template-file infrastructure/template.yaml` with Docker, but that path was not exercised here. To refresh the export intentionally after a dependency change:

```bash
uv export --project backend --frozen --no-dev --no-emit-project -o backend/requirements.txt
```

## Deploy only after cost authorization

First establish the exact Amplify app origin (initially the app can show a connection screen), and generate a random operator key of at least 32 characters in your secure secret workflow. Authenticate AWS CLI using your approved role/SSO connection. Do not paste secrets in chat, source files, command history, or frontend build variables.

```bash
aws sts get-caller-identity
sam deploy --guided --template-file .aws-sam/build/template.yaml --stack-name wintergrid-demo --region ap-south-1 --capabilities CAPABILITY_IAM --resolve-s3
```

The guided flow requests `FrontendOrigin` and `OperatorApiKey`; supply the secret privately in the **NoEcho parameter prompt**. Confirm the change set in the guided flow before execution. If saving SAM configuration, verify the secret is not saved in `samconfig.toml` or logs. Do not commit local deployment configuration. Check CloudFormation's outputs for `ApiUrl` and `StateTableName`.

`FrontendOrigin` must be the exact HTTPS origin (no trailing slash or path). Use the deployed output URL rather than assuming an API ID. Lambda's `WINTERGRID_API_KEY` comes from the NoEcho parameter; no key means the DynamoDB API fails closed. For a production service use Secrets Manager with appropriate key rotation and OIDC identity instead of this controlled-demo shared key.

## Amplify Hosting

1. Connect this GitHub repository and branch in Amplify Hosting using your authorized account. Do not put a GitHub token in the application.
2. Use the root `amplify.yml`: it installs the frozen npm lockfile, builds under `frontend`, and publishes `frontend/dist`.
3. Set `VITE_API_URL` to the SAM `ApiUrl` output, without a trailing slash. This URL is public configuration, not a credential. Rebuild after changing it.
4. Ensure SAM's `FrontendOrigin` matches the Amplify HTTPS domain. For a custom domain update CORS through a reviewed stack change.
5. Visit the site and enter the operator key in the API connection screen. It stays in memory, so reloading requires re-entry.

Recommended hosting headers: `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, and a reviewed Content Security Policy permitting the chosen API origin and `https://tile.openstreetmap.org` images. Configure deployment-specific origins before enforcing a CSP; do not copy an invented domain.

## Post-deployment verification (manual)

- Health returns `mode: dynamodb`, status ok.
- With the operator header, analysis returns the synthetic sites and current version.
- Unauthorized analysis returns 401.
- Record a small synthetic donation and verify DynamoDB persistence after Lambda reuse/restart.
- Commit one current plan; resend the same version and confirm 409.
- Claim a mission concurrently and verify only one claim succeeds.
- Verify CORS from Amplify and live weather source/timestamp after refresh.
- Check CloudWatch errors, throttling, latency, DynamoDB item size and a budget alarm.

No cloud credentials were needed or used for unit tests. DynamoDB's conditional contract is tested with botocore stubs; a real deployed DynamoDB/Lambda integration remains a manual validation step.

## Cost and cleanup

Lambda, API Gateway, DynamoDB, backups, CloudWatch, artifact S3 and Amplify can incur charges; free-tier eligibility is account-specific. The table uses on-demand billing. Set an account budget and monitor before a public demo. Shared-key authentication alone is not adequate for a public production deployment.

After preserving required data, `sam delete --stack-name wintergrid-demo --region ap-south-1` removes the stack after confirmation. The DynamoDB table is retained intentionally and continues to incur storage/backup costs until an authorized owner deletes it. Amplify and SAM artifact buckets may require separate cleanup. Never delete retained data automatically.

Detailed [AWS cost assumptions](aws-costs.md), [configuration](required-configuration.md) and [pre-production verdict](preproduction-audit.md) supersede any assumption of production readiness.
