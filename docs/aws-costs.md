# Demo-scale AWS planning estimate — ap-south-1

**Not a live AWS price quote or a spending guarantee.** No cloud resources, pricing API calls with credentials, or billable deployment were performed. These are explicit, rounded planning-rate assumptions; actual current Mumbai tariffs, request tiers, taxes and account credits must be checked by the owner in AWS Pricing Calculator before deploying. No free-tier benefit is assumed.

Assume one small controlled demo over a month: 10,000 HTTP/Lambda invocations, 0.5 GB configured Lambda memory, **1 second average billed duration** (5,000 GB-seconds total), 10,000 strongly consistent aggregate reads and 1,000 full-aggregate writes with a state size of at most **100 KiB**. Assume 30 Amplify build minutes, 1 GB frontend transfer, 0.1 GB each of app storage/logs/table/artifacts where relevant, and no VPC, NAT gateway, custom domain, WAF, customer-managed KMS key or paid weather service. Retries and health/database initialization must fit inside those totals; do not add unlimited traffic to the same estimate.

| Item | Planning unit rate (assumed, USD) | Calculation | USD |
|---|---:|---|---:|
| HTTP API requests | $1.20 / million | 10,000 requests | 0.012 |
| Lambda requests | $0.20 / million | 10,000 requests | 0.002 |
| Lambda compute | $0.000020 / GB-s | 5,000 GB-s | 0.100 |
| DynamoDB writes | $1.00 / million WRU | 1,000 × 100 WRU (round to 1 KiB each full write) | 0.100 |
| DynamoDB reads | $0.25 / million RRU | 10,000 × 25 RRU (strong read, 4 KiB units) | 0.0625 |
| Table storage | $0.30 / GB-month | 0.1 GB-month | 0.030 |
| PITR allowance | $0.25 / GB-month | 0.1 GB-month | 0.025 |
| Amplify builds | $0.01 / minute | 30 minutes | 0.300 |
| Amplify storage | $0.03 / GB-month | 0.1 GB-month | 0.003 |
| Amplify transfer | $0.15 / GB | 1 GB | 0.150 |
| CloudWatch ingestion allowance | $0.75 / GB | 0.1 GB | 0.075 |
| S3 storage + small request allowance | $0.03 / GB-month + $0.005 | 0.1 GB-month + allowance | 0.008 |
| **Illustrative total** | | | **0.9675** |

Plan **US$1–5** for this narrowly defined usage and a **US$10 alert**, then replace these rates with the owner's current regional calculator quote. Those figures are budgeting suggestions, **not** caps or assertions about today's AWS tariffs. Large aggregate items amplify DynamoDB read/write charges: at 380 KB each write is hundreds of write units, not one. More or slower Lambda calls, repeated builds, egress, persisted backups and retained logs can change the result materially. PITR billing has service-specific minimum/size rules; verify them rather than relying on this small-item approximation.

The API stage allows roughly 5 requests/second, burst 10, as a best-effort throttle. This is **not** a monthly cost cap. Over 30 days, 5 requests/second is 12.96 million calls. The operator key is checked in Lambda, so rejected requests can still incur invocation cost; public health also reads DynamoDB. Shared-key compromise, weather-refresh abuse and large request histories remain public-production blockers. AWS Budget alerts notify; they do not automatically stop spending. An edge authorizer, verified individual identities, quotas and monitoring require a separate reviewed production-hardening task.

Resources created by manual deployment: a CloudFormation stack, Lambda function, generated execution IAM role (basic CloudWatch logging plus table-scoped GetItem/PutItem), HTTP API and default stage, encrypted on-demand DynamoDB table with PITR, SAM-managed S3 artifact storage, automatically created CloudWatch function logs, and a separately configured Amplify Hosting app/branch/build/storage/distribution. There are no EC2 instances or VPC/NAT resources in this template. IAM/CloudFormation themselves are not priced here; the services they orchestrate can be.

The table has `DeletionPolicy: Retain` and `UpdateReplacePolicy: Retain`; logs are not explicitly lifetime-managed by the template. Both can survive stack deletion. Preserve data, then follow the Windows cleanup guide and check artifact S3, backups and Amplify separately. Do not delete shared SAM buckets or unrelated resources.

Owner verification sources:

- https://calculator.aws/
- https://aws.amazon.com/lambda/pricing/
- https://aws.amazon.com/api-gateway/pricing/
- https://aws.amazon.com/dynamodb/pricing/on-demand/
- https://aws.amazon.com/amplify/pricing/
- https://aws.amazon.com/cloudwatch/pricing/
- https://aws.amazon.com/s3/pricing/
