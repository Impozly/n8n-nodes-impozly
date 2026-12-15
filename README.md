# @impozly/n8n-nodes-impozly

Official [n8n](https://n8n.io) community node for [Impozly](https://impozly.com) — browser-based PDF imposition for small and mid-size commercial print shops.

Impose single PDFs synchronously, or queue multi-file gang-up jobs asynchronously — directly from your n8n workflows.

## Installation

### Community nodes (n8n Cloud / self-hosted with community nodes enabled)

1. Open your n8n instance → **Settings** → **Community Nodes**
2. Click **Install a community node**
3. Enter `@impozly/n8n-nodes-impozly` and click **Install**

### Manual / npm

```bash
npm install @impozly/n8n-nodes-impozly
```

Then restart n8n.

## Credentials

Create an **Impozly API** credential with:

| Field | Description |
|-------|-------------|
| **Base URL** | Your Impozly instance root, no trailing slash. Default: `https://impozly.com`. |
| **API Key** | Your Impozly API key. Sent as the `X-Api-Key` header. **Studio plan required.** |

You can hold separate credentials for prod / staging / self-hosted instances.

## Operations

### Imposition → Impose

Synchronously impose a single PDF by URL. The server has a 90-second timeout — for larger files, use Gang-Up.

| Parameter | Description |
|-----------|-------------|
| **Source File URL** | Public URL of the PDF (no private hosts — SSRF rules apply) |
| **Settings JSON** | Imposition settings object (see below) |
| **Additional Fields → Job Name** | Optional, ≤80 filename-safe chars. Names the output `{jobName}-imposed.pdf/.zip` |
| **Response Format** | **Binary** — output as a binary item (`imposed.pdf` / `imposed.zip`); **JSON** — returns `jobKey`, `downloadUrl` (single-use, 10-min expiry), `resolvedRows`/`resolvedCols`, etc. |

### Gang-Up → Create Job

Enqueue an asynchronous multi-file gang-up job from file URLs.

| Parameter | Description |
|-----------|-------------|
| **Files JSON** | `[{"url":"...","copies":25,"rotationDeg":90}]` — 1–50 files, copies 1–500, rotation multiple of 90 |
| **Settings JSON** | Same shape as Impose |
| **Additional Fields → Job Name** | Optional job and output file name |
| **Additional Fields → Callback URL** | Optional webhook POSTed on terminal state |
| **Additional Fields → Callback Secret** | Optional HMAC secret → `X-Impozly-Signature: sha256=<hex>` on callbacks |

### Gang-Up → Get Job Status

Poll a job by key. Returns `status` (`Queued`/`Running`/`Completed`/`Failed`/`Cancelled`), `registrationWarningCodes`, `registrationErrorCodes`, timestamps, `downloadUrl`, `resolvedRows`/`resolvedCols`.

### Gang-Up → Download Output

Download a completed job's output as binary (`gangup-output.pdf` / `.zip`). Downloads are **single-use**; transient outputs expire after 10 minutes.

### Gang-Up → Cancel Job

Request cancellation of a queued or running job.

## Settings JSON

Passed through verbatim to the Impozly API. Everything is optional. Example:

```json
{
  "mode": "StepAndRepeat",
  "autoLayout": true,
  "paperSizeName": "Custom",
  "customSheetWidth": 18,
  "customSheetHeight": 12,
  "gutterH": 0.125,
  "gutterV": 0.125,
  "customSourceTrimWidth": 2,
  "customSourceTrimHeight": 3.5,
  "addCropMarks": true
}
```

### Key points

- **Modes**: uniform-grid (`StepAndRepeat`, `DoubleSided`, `MirrorBack`, `CutInStack`, `Booklet`, …), packed (`BestFitShortEdge` / `BestFitLongEdge` family), nested (`NestCutContour`, `NestSparrow`)
- **`autoLayout: true`** computes rows/columns from the cell (manual cell → custom trim → source trim box); cannot be combined with explicit `rows`/`columns`; uniform-grid modes only
- **Paper sizes**: `Letter` `Legal` `Tabloid` `A4` `A3` `A2` `Custom` (+`landscape` for named sizes)
- **`bleedAdd` requires custom source trim**, which must fit inside the source page
- Settings fields support n8n expressions, e.g. `{{ $json.trimWidth }}`

## Example workflows

### Importable workflow templates

Import these JSON files into n8n, then select your Impozly API credential on each Impozly node:

- [Impose a PDF by URL](examples/impose-pdf-by-url.json) — edit one setup node, then impose a public PDF and receive binary output.
- [Gang up PDFs and download when complete](examples/gang-up-poll-download.json) — create a multi-file job, poll until completion, download the imposed output, and stop on failure or timeout.
- [AI chooses imposition settings](examples/ai-imposition-settings.json) — describe a print job in plain English, let an Ollama model choose structured settings, validate them through a whitelist/guardrail node, and impose the PDF. Requires Ollama and Impozly credentials.

### Impose a PDF and save to disk

```
HTTP Request (fetch PDF) → Impozly (Impose, Response Format: Binary) → Write Binary File
```

### Gang-up with webhook callback

```
Impozly (Gang-Up → Create Job, Additional Fields → Callback URL = https://your-n8n/webhook/gangup-done)
  → Webhook node receives terminal status JSON
  → IF status == "Completed" → Impozly (Download Output) → Write Binary File
```

Verify `X-Impozly-Signature` (HMAC-SHA256 of the raw body with Callback Secret) when the secret is set.

### ZIP output → route to folders

When cut PDFs or extra files exist, Impozly returns a ZIP:

```
Impozly (Binary) → Extract File → Switch (route by filename) → Write Binary File
```

## Troubleshooting

| Symptom | Cause / Fix |
|---------|-------------|
| 401 Unauthorized | API key expired/invalid — renew in Impozly settings |
| 403 `studio_plan_required` | API requires the Studio plan |
| 400 `invalid_job_name` | Job Name >80 chars or not filename-safe |
| 400 trim exceeds page size | Custom source trim orientation doesn't match the source PDF page |
| 400 `source_download_failed` | Source URL host is private/blocked (SSRF) or unreachable |
| 504 `sync_timeout` | Job >90s — switch to Gang-Up |

## Scope

This public package provides **URL-based** operations only. Binary upload (multipart) is not included in the declarative public build. For binary upload workflows, host files at a public URL first (e.g. S3 presigned URL, Azure SAS, or a temporary file-sharing endpoint).

## License

MIT

## Links

- [Impozly](https://impozly.com)
- [n8n community nodes documentation](https://docs.n8n.io/integrations/community-nodes/)
- [Report an issue](https://github.com/Impozly/n8n-nodes-impozly/issues)
