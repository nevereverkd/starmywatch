# StarmyWatch setup guide

You can scan a repository and review findings locally with Git and Node.js alone. Tirion, Omega, hosting, and email are optional. To try the inventory workflow without installing anything, open the [public demo](https://merryhacks-nightshift.embarko.app) and choose **Run verified DeepSeek patch** or **Try a broken patch**.

## 1. Install and run locally

Install Git and Node.js 22.18 or newer. Run the following from a terminal:

```bash
git clone https://github.com/nevereverkd/starmywatch.git
cd starmywatch
npm --prefix audit-core ci
npm --prefix frontend ci
npm --prefix frontend run dev
```

Open [http://127.0.0.1:5173](http://127.0.0.1:5173). In **Plugins**, select your checks. In **Workspace**, enter an accessible GitHub repository such as `nevereverkd/starmywatch` and optionally a branch. An empty branch uses the repository default. Select **Scan GitHub repository**. The app opens **Reports** with findings and scope coverage.

The runner uses a temporary clone and does not run scripts from the target repository. The build and test scopes can discover commands and report execution limits. Partial and blocked results are coverage information. The local scan sends no source to Omega, Tirion, or an AI provider. Private repository access on macOS uses GitHub credentials in Keychain. See [Audit Core coverage and optional tools](../audit-core/README.md).

To check the frontend production build:

```bash
npm --prefix frontend run build
```

The default avatar is built in. VRM and FBX files are optional and excluded from the release. See [asset provenance](../frontend/FRONTEND_INTEGRATION.md#aria) before adding assets.

## 2. Set up Tirion and DeepSeek

Tirion is the coding agent. DeepSeek is the model it can call. This setup is for optional repair work on code you are authorized to edit. The model provider receives the prompt and relevant source context.

Install Tirion from the [official installation guide](https://www.tirioncode.com/reference/getting-started/install/). The CLI-only installer for macOS and Linux is:

```bash
curl -fsSL https://raw.githubusercontent.com/tirioncode/tirion/main/install.sh | sh -s -- --no-app
```

Open a new terminal. Replace `YOUR-RESOURCE` with your own Azure resource, and use the deployment name from Azure if it differs from the example.

```bash
tirion doctor
export OPENAI_COMPATIBLE_BASE_URL="https://YOUR-RESOURCE.openai.azure.com/openai/v1"
tirion auth set openai_compatible
tirion auth status openai_compatible

tirion --build-provider-profile openai_compatible \
  --build-base-model DeepSeek-V4.1-Flash-1017 \
  --prompt "Reply with exactly: tirion-ok" \
  --prompt-permission-mode fail-on-ask
```

Enter the Azure key at Tirion's hidden prompt. Add `--local` to `tirion auth set` if you want checkout-specific storage. A repair launched in another worktree must be able to resolve its credential there. The status check confirms credential discovery. The final command makes a live provider request. See [Tirion provider configuration](https://www.tirioncode.com/reference/models/providers/).

The [repair adapter](../src/integrations/tirion.ts) selects the provider profile and deployment name explicitly. Change those flags if you use another provider or deployment. Try a repair in a disposable checkout, inspect the diff, and verify it before creating a PR. The local repository scan button runs Audit Core directly.

### Run the inventory verification locally

From the repository root, build the runner and run it with a working Node.js installation:

```bash
npm ci
npm run build
node scripts/demo-inventory.mjs
```

The runner reports the behavior checks, seven benchmark samples per version, and a receipt under `runs/`. To check a candidate you generated yourself, pass its `pricing.ts` path as the first argument. Use only code you trust to execute because this runner imports and runs the candidate.

## 3. Run the Omega workflow example

Omega coordinates tool steps and records checkpoints. The bundled example runs its fixed security, bug, and performance checks and triages the findings. It requires no model key or global Omega CLI.

From the repository root:

```bash
npm ci
npm run build
NIGHT_SHIFT_STATE_DIR=runs/omega-inventory-01 \
  node examples/omega-workflow.mjs fixtures/inventory-app
```

Look for `checkpoint.json`, `report.json`, and `report.html` in that state directory. Reuse the same directory and input to resume. Use a fresh directory for a new run or different input. Keep the repo's pinned SDK version when running the example. See [Omega quickstart](https://docs.futureagi.com/docs/omega/get-started/quickstart/) and [workflow concepts](https://docs.futureagi.com/docs/omega/orchestration/workflows/).

| Entry point | What it runs |
| --- | --- |
| Local Workspace scan | Audit Core with the plugins you selected |
| Omega example | A fixed scan and triage workflow with checkpoints |
| **Generate fix live** on the hosted demo | Azure DeepSeek returns a structured inventory patch, and the browser checks it and benchmarks it |
| Tirion CLI or repair adapter | Optional coding agent for producing a code change |

Wiring browser-selected scopes, an Omega approval, and Tirion repair into a single workflow is a separate integration.

## 4. Deploy your own demo

### Cloudflare Worker

From the repo root, enter `frontend`. In `wrangler.toml`, choose your own Worker name. Keep the assets and AI bindings for the hosted demo, and choose an available rate-limit namespace for your account. For live Azure generation, add this top-level variable table with your endpoint:

```toml
[vars]
AZURE_INVENTORY_ENDPOINT = "https://YOUR-RESOURCE.openai.azure.com/openai/v1/chat/completions"
```

Run:

```bash
cd frontend
npx wrangler login
VITE_NIGHTSHIFT_HOSTED=1 npm run build
npx wrangler deploy
```

The deployment URL printed by Wrangler serves Studio and the demo API. **Ask Starmy** uses the Worker AI binding and the recorded inventory evidence. It does not need an Azure key. Confirm that the model configured in `worker/ask.ts` is available in your Workers AI account. See the [Cloudflare Workers setup guide](https://developers.cloudflare.com/workers/get-started/guide/).

For **Generate fix live**, run each command separately and enter the value only at the prompt:

```bash
npx wrangler secret put AZURE_INVENTORY_API_KEY
npx wrangler secret put INVENTORY_DEMO_CODE
```

Choose a unique presenter password. Enter only that password in the browser. The Azure key remains on the Worker. Match the Azure deployment name in `worker/generate-inventory.ts` to the one you provisioned. If Azure is unavailable, the verified backup still runs in the browser. See [Worker secrets](https://developers.cloudflare.com/workers/configuration/secrets/).

### Embarko frontend

Build a separate hosted frontend from `frontend`, using the Worker URL that Wrangler printed:

```bash
VITE_NIGHTSHIFT_HOSTED=1 \
VITE_NIGHTSHIFT_API_BASE="https://YOUR-WORKER.YOUR-SUBDOMAIN.workers.dev" \
npm run build
```

Deploy the contents of `dist` as a static app. Put `index.html` at the archive root. In the Worker, set the allowed origin to your actual frontend URL in both `worker/index.ts` (CORS) and `worker/ask.ts` (Ask Starmy origin validation), then redeploy the Worker. The current implementation accepts Embarko subdomains, so set the exact origin for your deployment. To share with visitors, set the Embarko app's access to public. Open the deployed page in a signed-out browser and try the verified patch before sharing. See [Embarko deployment](https://embarko.ai/docs/quickstart.md) and [app access](https://embarko.ai/docs/lock).

The public deployments serve the inventory fixture. Repository scans use the local app and its local Git runner.

### Optional morning report

Verify your sender domain in Resend, then set `RESEND_API_KEY`, `MORNING_REPORT_FROM`, and `MORNING_REPORT_RECIPIENTS` as Worker secrets. Recipients are comma-separated. The sample schedule is 08:00 IST and sends only when the published inventory receipt was recorded in the last 24 hours. It does not start an audit. Use **Preview morning email** to inspect the report.

## 5. Credentials and alternatives

| Feature | Credential or login |
| --- | --- |
| Local public repo scan, verified browser patch, Omega example | None |
| Local private repo scan on macOS | GitHub access via Keychain |
| Tirion repair | Provider key in Tirion's credential store |
| Hosted live patch | Azure API key and presenter code in Cloudflare Worker secrets |
| Ask Starmy | Cloudflare Workers AI binding |
| Morning report | Resend key and mail configuration in Worker secrets |
| Deployments | Your Wrangler and Embarko accounts |

Keep keys out of Git, frontend variables, and screenshots. If a credential was exposed, rotate it at the provider.

| Component | Alternative |
| --- | --- |
| Tirion | Codex, another coding agent, or a manual patch. Use the same independent verification gate. |
| Omega | A Node script for a linear workflow or GitHub Actions for repository-triggered runs. |
| DeepSeek/Azure | A model and provider you are authorized to use. Update the repair adapter or hosted API client to match the provider. |
| Embarko | Serve the frontend from the Cloudflare Worker or use a static host with the matching Worker origin settings. |
| Resend | Another email provider or keep the report preview without scheduled delivery. |
| SonarCloud | Use the local gate for the inventory example. Add separate repository checks when your project needs them. |

See the [project README](../README.md) and [frontend guide](../frontend/README.md).
