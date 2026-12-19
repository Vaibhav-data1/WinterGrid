# Windows 11 owner walkthrough

**Status:** commands are for a manual, controlled hackathon demonstration. Linux tests and packaging were executed; Windows, Docker-based SAM builds, AWS account authentication, AWS deployment and Amplify publication were **not executed** by this audit. This audit has no verified cloud deployment URL to provide. Do not use this model to make real safety decisions. Review the production blockers in `preproduction-audit.md` first.

Use Windows 11 **x64**, current Windows updates, virtualization enabled, at least 8 GB RAM (16 GB recommended) and 20 GB free disk for Docker images. An AWS account, billing access, a GitHub account with repository access, and an administrator-provided AWS IAM Identity Center/SSO role are required for deployment. An account administrator may need to enable IAM Identity Center first. Do not use root credentials or create long-lived access keys for this guide.

## 1. Install the tools

Open **Windows PowerShell** from Start. `winget --version` should print a version; if it is missing, install/update **App Installer by Microsoft** from Microsoft Store, then reopen PowerShell. Commands below are PowerShell 5.1-compatible. Approve Windows installer/UAC prompts only for the named publishers.

Pinned targets:

| Tool | Version | Evidence |
|---|---|---|
| Git for Windows | 2.56.1 | Windows package manifest verified; clone not executed on Windows |
| uv | 0.13.9 | Used in Linux audit; Windows package manifest verified |
| Managed CPython | 3.12.14 | Used in Linux audit; `uv` supplies the Windows interpreter |
| Node.js x64 | 24.22.3 | Used in Linux audit; official Windows MSI URL responded successfully |
| npm | 11.19.1 | Official Node 24.22.3 release metadata; Linux audit used 11.19.1; Windows execution unverified |
| AWS CLI v2 | 2.34.0 | Windows package manifest verified; cloud commands unexecuted |
| AWS SAM CLI | 1.175.0 | Used for Linux lint/build; install pinned Python CLI on Windows |
| Docker Desktop | 4.99.0 | Windows package version exists; Docker path unexecuted |

Package manifests were checked in the Microsoft `winget-pkgs` repository. That verifies available metadata, **not** Windows compatibility testing. If an exact installer is no longer available, stop and review a supported update instead of disabling checksum/signature verification.

```powershell
winget install --id Git.Git --exact --version 2.56.1 --source winget --accept-package-agreements --accept-source-agreements
winget install --id astral-sh.uv --exact --version 0.13.9 --source winget --accept-package-agreements --accept-source-agreements
winget install --id Amazon.AWSCLI --exact --version 2.34.0 --source winget --accept-package-agreements --accept-source-agreements
```

For pinned Node, download the official MSI and verify its published SHA-256 before installation:

```powershell
$InstallerDir = Join-Path $env:TEMP 'WinterGridInstallers'
New-Item -ItemType Directory -Force $InstallerDir | Out-Null
$Msi = Join-Path $InstallerDir 'node-v24.22.3-x64.msi'
$Checksums = Join-Path $InstallerDir 'SHASUMS256.txt'
Invoke-WebRequest 'https://nodejs.org/dist/v24.22.3/node-v24.22.3-x64.msi' -OutFile $Msi
Invoke-WebRequest 'https://nodejs.org/dist/v24.22.3/SHASUMS256.txt' -OutFile $Checksums
$Expected = ((Get-Content $Checksums | Where-Object { $_ -match '\s+node-v24\.22\.3-x64\.msi$' }) -split '\s+')[0]
if (-not $Expected -or (Get-FileHash $Msi -Algorithm SHA256).Hash.ToLowerInvariant() -ne $Expected) { throw 'Node checksum mismatch; stop.' }
if ((Get-AuthenticodeSignature $Msi).Status -ne 'Valid') { throw 'Node installer signature is not valid; stop.' }
Start-Process msiexec.exe -ArgumentList @('/i', ('"' + $Msi + '"'), '/passive') -Wait -Verb RunAs
```

Close/reopen PowerShell so installer PATH changes take effect. Then:

```powershell
git --version
uv --version
node --version
npm --version
aws --version
uv python install 3.12.14
uv tool install --python 3.12.14 aws-sam-cli==1.175.0
uv tool update-shell
```

Close/reopen PowerShell again; `sam --version` should print `SAM CLI, version 1.175.0`. You do not need a separate Python installer or to change PowerShell's execution policy. If execution of npm's `.ps1` shim is blocked, use **npm.cmd** as shown below.

For Lambda packaging, install WSL2 and Docker Desktop. In an **Administrator** PowerShell:

```powershell
wsl --install --no-distribution
wsl --update
winget install --id Docker.DockerDesktop --exact --version 4.99.0 --source winget --accept-package-agreements --accept-source-agreements
```

Restart Windows if prompted. Launch Docker Desktop, complete its setup, choose the **WSL 2 backend**, and use **Linux containers**. Review Docker Desktop licensing for your organization; do not assume every business qualifies for free use. In a normal PowerShell:

```powershell
docker version --format '{{.Server.Os}}/{{.Server.Arch}}'
```

Expected server result: `linux/amd64`. An error means Docker is not running/ready. Do not deploy a Windows or ARM-native dependency package to this x86_64 Lambda. Docker/SAM downloads public build images; that does not provision AWS resources.

## 2. Clone the audited code

In normal PowerShell (not an administrator shell):

```powershell
$Project = Join-Path $HOME 'source\WinterGrid'
New-Item -ItemType Directory -Force (Split-Path $Project) | Out-Null
git clone --branch codex/wintergrid-preproduction-audit https://github.com/Vaibhav-data1/WinterGrid.git $Project
Set-Location $Project
git branch --show-current
```

Expected branch: `codex/wintergrid-preproduction-audit`. The PR branch contains this audit. After its PR is merged, `main` can be used instead. Do not overwrite an existing checkout with local edits; choose a different directory if `$Project` already exists. Do not invent GitHub tokens; use Git's normal secure sign-in if access is requested.

## 3. Install project dependencies

```powershell
Set-Location $Project
uv sync --project backend --frozen --python 3.12.14
npm.cmd ci --prefix frontend
```

Expected: a successful Python package check/install and npm dependency installation. Keep `backend\uv.lock`, `backend\requirements.txt` and `frontend\package-lock.json` unchanged. Dependencies live in `backend\.venv` and `frontend\node_modules`, which Git ignores.

## 4. Start the backend — terminal 1

```powershell
$Project = Join-Path $HOME 'source\WinterGrid'
Set-Location $Project
$env:WINTERGRID_REPOSITORY = 'sqlite'
$env:WINTERGRID_DB = (Join-Path $Project 'backend\data\wintergrid.sqlite3')
$env:WINTERGRID_CORS = 'http://localhost:5173'
uv run --directory backend --frozen uvicorn wintergrid.api:app --host 127.0.0.1 --port 8004
```

Expected: `Application startup complete` and `Uvicorn running on http://127.0.0.1:8004`. Leave this terminal open. The initial database seeds fictional data once; existing data is retained. No AWS credentials are needed. Do not delete the database to reset a live demo; select a new path if you need a fresh dataset.

## 5. Start the frontend — terminal 2

Open a new normal PowerShell:

```powershell
$Project = Join-Path $HOME 'source\WinterGrid'
Set-Location $Project
npm.cmd run dev --prefix frontend -- --port 5173 --strictPort
```

Expected: Vite reports port `5173`. Keep this terminal open. If a port is occupied, stop your previous WinterGrid process with Ctrl+C; do not terminate unrelated system processes.

## 6. Open and check the local application — terminal 3

```powershell
Invoke-RestMethod 'http://127.0.0.1:8004/api/health'
$Analysis = Invoke-RestMethod 'http://127.0.0.1:5173/api/analysis'
$Analysis.state.shelters.Count
$Analysis.summary
Start-Process 'http://localhost:5173'
```

Expected health: `status=ok`, `mode=local-sqlite`. A fresh database has **12 shelters**, **1,315 occupants**, **1,350 stock units**, **963 proposed unmet units**, and **3 critical-risk shelters**. Donation/commit actions change those numbers. The map needs OpenStreetMap access; missing tiles show an explicit message and interactive markers. Live weather is opt-in; initial weather is synthetic. These localhost addresses only open on your own machine.

Local validation (from `$Project`):

```powershell
uv run --directory backend --frozen pytest -q
npm.cmd run build --prefix frontend
Set-Location (Join-Path $Project 'frontend')
npx.cmd playwright install chromium
npm.cmd run test:e2e
Set-Location $Project
```

Tests create temporary state on ports 8006/5174, not the normal development database. This audit passed on Linux; Windows execution remains an owner verification step.

## 7. Configure AWS authentication securely

**The remaining steps incur AWS charges only when you execute deployment commands.** First approve a budget and confirm this is the intended AWS account. The deployer role must allow CloudFormation, IAM role creation/pass-role, Lambda, API Gateway, DynamoDB and S3 artifact operations for this demo; Amplify needs separate console permissions. The Lambda execution role is much narrower. Ask your administrator to scope the deployer role; do not grant the application account-wide administrator privileges.

```powershell
aws configure sso --profile wintergrid
```

Use the SSO start URL/issuer URL, SSO region and role supplied by your administrator. The SSO **identity** region can differ from the application's region. At the CLI default client region prompt enter **ap-south-1**, output `json`. Then:

```powershell
aws sso login --profile wintergrid
aws sts get-caller-identity --profile wintergrid --region ap-south-1
```

Expected: your intended account and assumed-role ARN. Do not continue if the account is wrong. No access key or secret key should be pasted into source, `.env`, chat or shell history.

Required deployment inputs are the frontend HTTPS origin and an operator key of at least 32 random characters. Generate/store the key in a password manager. Alternatively generate it in memory without printing it:

```powershell
$KeyBytes = New-Object byte[] 32
$Rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
$Rng.GetBytes($KeyBytes)
$Rng.Dispose()
$OperatorKey = [Convert]::ToBase64String($KeyBytes)
```

If using the in-memory key, copy it only when the private SAM prompt or browser key form is focused: `Set-Clipboard -Value $OperatorKey`. Save it securely in your password manager, disable clipboard history/cloud synchronization for this action, and clear the clipboard afterward with `Set-Clipboard -Value ''`. Never display the key with `Write-Output`, put it in a command argument, or use a `VITE_*` variable for it.

## 8. Build and deploy the backend using SAM

From `$Project`, with Docker Desktop running:

```powershell
sam validate --lint --template-file .\infrastructure\template.yaml --region ap-south-1 --profile wintergrid
sam build --use-container --template-file .\infrastructure\template.yaml
```

Expected: valid SAM template and `Build Succeeded`; built template at `.aws-sam\build\template.yaml`. The Make-based builder runs **inside Linux**, so no Windows GNU Make installation is required. It installs hash-verified Linux x86_64 CPython 3.12 wheels and excludes bytecode caches. This container path is documented but was not executed during the Linux audit (the native Linux build was).

Deploy only after reviewing costs:

```powershell
sam deploy --guided --template-file .\.aws-sam\build\template.yaml --stack-name wintergrid-demo --region ap-south-1 --profile wintergrid --capabilities CAPABILITY_IAM
```

Guided answers:

- Stack: `wintergrid-demo`; region: `ap-south-1`.
- `FrontendOrigin`: if Amplify does not exist yet, use **https://example.invalid** as a deliberately non-working bootstrap origin. It permits no real frontend. Replace it in step 11; do not pretend it is a deployed site.
- `OperatorApiKey`: paste the private operator key into SAM's hidden **NoEcho** prompt.
- Confirm changes before deploy: **Y**. Allow IAM role creation: **Y**, after inspecting the generated role.
- An unauthenticated-endpoint warning refers to API Gateway having no edge authorizer; the application requires its operator key for operational routes. The health/schema endpoints remain public. This is a controlled-demo limitation, not production-grade identity.
- Save arguments to configuration: **N**, to avoid accidentally retaining the operator key in `samconfig.toml`.
- Inspect the change set, then explicitly confirm execution.

Expected only after actual success: CloudFormation `CREATE_COMPLETE` and output keys `ApiUrl` / `StateTableName`. A local `Build Succeeded` alone does **not** mean deployment succeeded.

## 9. Find and verify the deployed API endpoint

```powershell
$ApiUrl = (aws cloudformation describe-stacks --stack-name wintergrid-demo --region ap-south-1 --profile wintergrid --query "Stacks[0].Outputs[?OutputKey=='ApiUrl'].OutputValue | [0]" --output text).Trim()
$TableName = (aws cloudformation describe-stacks --stack-name wintergrid-demo --region ap-south-1 --profile wintergrid --query "Stacks[0].Outputs[?OutputKey=='StateTableName'].OutputValue | [0]" --output text).Trim()
if (-not $ApiUrl.StartsWith('https://') -or $ApiUrl -eq 'None') { throw 'Missing deployed API output.' }
Invoke-RestMethod "$ApiUrl/api/health"
```

Expected health: `status=ok`, `mode=dynamodb`. Without an operator key, `/api/analysis` should return HTTP 401. When `$OperatorKey` is present only in this shell's memory:

```powershell
$Headers = @{ 'X-API-Key' = $OperatorKey }
$Cloud = Invoke-RestMethod "$ApiUrl/api/analysis" -Headers $Headers
$Cloud.state.shelters.Count
```

Expected: 12 fictional shelters on a fresh table. Do not print `$Headers` or `$OperatorKey`. If the shell was closed, retrieve the key securely from your password manager rather than copying it into command history.

## 10. Deploy the frontend in AWS Amplify

In the AWS console, choose **Asia Pacific (Mumbai), ap-south-1**, then Amplify Hosting → create/deploy an app → GitHub. Authorize only `Vaibhav-data1/WinterGrid`; select **codex/wintergrid-preproduction-audit** (or `main` only after this audit PR is merged).

Use the checked-in root `amplify.yml`. It enters `frontend`, installs the lockfile and builds to `frontend/dist`. In build environment variables set **VITE_API_URL** to the exact `$ApiUrl` from step 9, without a trailing slash. Do **not** add AWS access keys, `WINTERGRID_API_KEY`, or any secret to frontend variables. The checked-in build configuration runs `nvm install 24.22.3` and `nvm use 24.22.3`; compare its log with that pinned target before accepting the build.

Review and launch the build. Expected only after success: an Amplify HTTPS branch URL and a successful deployment log. Record that actual URL; do not invent an app ID or URL. Charges can include build minutes, storage and transfer.

## 11. Connect the frontend and backend

If the bootstrap origin was used, update the backend with the exact Amplify branch **origin** (scheme + hostname, no trailing slash/path):

```powershell
Set-Location $Project
sam deploy --guided --template-file .\.aws-sam\build\template.yaml --stack-name wintergrid-demo --region ap-south-1 --profile wintergrid --capabilities CAPABILITY_IAM
```

Set `FrontendOrigin` to the real HTTPS Amplify origin. Paste the **same** operator key into its hidden prompt. Confirm the reviewed update change set, do not save secrets to SAM configuration. Expected stack status: `UPDATE_COMPLETE`. If changing `VITE_API_URL`, rebuild/redeploy Amplify; Vite variables are embedded at build time.

Open the real Amplify URL. Enter the operator key in the connection form. It is kept in browser memory only, so reloading asks again. Clear your clipboard and remove the shell key when finished:

```powershell
Set-Clipboard -Value ''
Remove-Variable OperatorKey, KeyBytes, Headers -ErrorAction SilentlyContinue
```

## 12. Verify the hosted demonstration

- Verify exact CORS origin in browser Network tools; untrusted origins should not receive an allow-origin response. CORS is not an authentication system.
- Verify synthetic labels, all 12 sites, factor explanations, optimizer/baseline comparison and CSV.
- Run a scenario; reloading real inventory must show no simulated changes.
- Add a small **synthetic** donation, refresh and verify it persists.
- Commit a reviewed plan once. Repeating the same version must fail with 409 rather than spend stock twice.
- Claim a mission, start it, then deliver it. Another claim/another volunteer name should be rejected.
- Donation/request retries must reuse `Idempotency-Key`; do not reload an uncertain browser form before reconciling its result. Keys are retained for the last 100 keyed inventory writes, not indefinitely.
- Test live weather refresh and tile access; verify source and retrieval time, not just an HTTP 200. Provider terms/rate limits apply.
- Check CloudWatch errors, Lambda duration/throttles, DynamoDB item size and billing. Set a small AWS budget alert (for example US$10), understanding that an alert is **not** a spending cap.

These are manual verification steps, not audit claims of cloud success. Do not invite public traffic or use real personal data until production blockers are resolved.

## 13. Remove resources after the hackathon

Preserve/export any required demonstration records first. Get your function/table identifiers **before** deleting the stack:

```powershell
$TableName = (aws cloudformation describe-stacks --stack-name wintergrid-demo --region ap-south-1 --profile wintergrid --query "Stacks[0].Outputs[?OutputKey=='StateTableName'].OutputValue | [0]" --output text).Trim()
$FunctionName = (aws cloudformation describe-stack-resources --stack-name wintergrid-demo --logical-resource-id ApiFunction --region ap-south-1 --profile wintergrid --query 'StackResources[0].PhysicalResourceId' --output text).Trim()
sam delete --stack-name wintergrid-demo --region ap-south-1 --profile wintergrid
```

Review SAM's confirmation. DynamoDB is intentionally retained; its storage/PITR and logs can still cost money. Only after verifying the table belongs to this stack and preserving data:

```powershell
$Confirm = Read-Host 'Type DELETE-DEMO-DATA to delete the retained WinterGrid table and logs'
if ($Confirm -eq 'DELETE-DEMO-DATA' -and $TableName -and $TableName -ne 'None' -and $FunctionName -and $FunctionName -ne 'None') {
    aws dynamodb delete-table --table-name $TableName --region ap-south-1 --profile wintergrid
    aws dynamodb wait table-not-exists --table-name $TableName --region ap-south-1 --profile wintergrid
    aws logs delete-log-group --log-group-name "/aws/lambda/$FunctionName" --region ap-south-1 --profile wintergrid
}
```

Delete the Amplify app in its console (this removes its hosted branches). Or, after copying its **actual** App ID from that console:

```powershell
$AmplifyAppId = Read-Host 'Amplify App ID to remove'
$Confirm = Read-Host 'Type DELETE-DEMO-HOSTING to remove that app'
if ($Confirm -eq 'DELETE-DEMO-HOSTING' -and $AmplifyAppId) {
    aws amplify delete-app --app-id $AmplifyAppId --region ap-south-1 --profile wintergrid
}
```

Check S3 for SAM deployment artifacts and CloudWatch for residual logs; delete only this project's objects/owned dedicated buckets. The SAM managed artifact bucket may be shared, so **do not empty/delete a shared bucket or managed stack blindly**. Check DynamoDB backups, custom Amplify domains, budgets and any other resources you manually created. Review billing again after usage reporting catches up. No cleanup command in this document was executed by the audit.
