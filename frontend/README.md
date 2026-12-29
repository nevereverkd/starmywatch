# StarmyWatch

A local engineering handover for StarmyWatch. Run from this directory with Node 22.

```powershell
npm ci --ignore-scripts
npm run dev
```

Open http://127.0.0.1:5173. **Demo** is the initial source. Start the morning briefing or open the command centre. Reports, Workspace, Pipeline and Plugins are available directly from Studio.

## Choose a local avatar

Studio defaults to `aria2.vrm` from your Downloads folder. Use **Avatar model** on the stage to switch to **AvatarSample B**, **Pink-haired Starmy**, or choose one of those VRM files manually. StarmyWatch remembers the selection for this browser or desktop installation. Set `NIGHTSHIFT_ARIA_2_FILE` or `NIGHTSHIFT_ARIA_SAMPLE_B_FILE` before startup to use another location for either Downloads model.

Pink-haired Starmy resolves from a sibling checkout named `aria-upstream`. For another location, set `NIGHTSHIFT_ARIA_FILE` before starting Vite or the desktop executable. If the preferred model is unavailable at startup, StarmyWatch tries the other local model before offering the picker.

```powershell
$env:NIGHTSHIFT_ARIA_FILE = (Resolve-Path '../../aria-upstream/frontend/public/AvatarSample_I.vrm').Path
npm run dev
```

Adjust the path to match the location of your model checkout. The model is matched to a pinned SHA-256 digest. It remains outside the StarmyWatch source tree and build output. See [asset provenance and terms](FRONTEND_INTEGRATION.md#aria).

## Starmy emotes

Use **Emotes** on the Studio stage to play the original AriaOSAgent clips. StarmyWatch reads these six FBX files from the sibling `aria-upstream/frontend/public` directory. Set `NIGHTSHIFT_ARIA_EMOTES_DIR` before launching the browser server or desktop app if your local checkout lives elsewhere. The clips stay outside the build.

## Connect audit data

- **Replay** → **Open audit.json** imports a recorded audit into browser memory. Operations can play its recorded audit boundaries. Import additional audits to switch between them from Reports.
- **Live** reads the audit named by the local server's `NIGHTSHIFT_AUDIT_FILE`. Restart Vite after changing the path. The HUD polls this endpoint every eight seconds and shows disconnection and stale data explicitly.
- **Demo** uses a fictional session, simulated decisions, and illustrative repair and PR receipts.

```powershell
$env:NIGHTSHIFT_AUDIT_FILE = (Resolve-Path 'C:/path/to/audit.json').Path
npm run dev
```

Run production-like locally with `npm run build` followed by `npm run preview`. The preview reads the model from disk at runtime and listens on http://127.0.0.1:4173. A static host supports fixture mode, local file imports and replay unless it provides equivalent read-only endpoints.

## Browser verification

```powershell
npx playwright install chromium
npm test
```

Use `NIGHTSHIFT_CHROME_CHANNEL=chrome` to test with installed Chrome, `NIGHTSHIFT_TEST_URL` to point at a running build, and `NIGHTSHIFT_EXPECT_ARIA=1` to require the original VRM test. Optionally set `NIGHTSHIFT_TEST_REPLAY_FILE` to a real audit.json. With the application running, `node scripts/screenshots.mjs` captures the studio and nine workflow screens at 1366×768 and 1920×1080 in the local screenshots folder. Set NIGHTSHIFT_TEST_LIVE=1 to check the real endpoint and native English speech when both are configured.

[Design system](DESIGN_SYSTEM.md) · [Integration](FRONTEND_INTEGRATION.md) · [Demo script](DEMO_SCRIPT.md) · [Progress](PROGRESS.md)

## Workspace and release review

Save a repository, branch and prompt in Workspace. Attach files locally and export or reopen a portable StarmyWatch workspace bundle. Bundles contain the attached file contents. Plugin preferences are saved on this device and applied to new session drafts. Pipeline review exports a hosting handoff for an operator with the linked session and attachment names. File contents travel in the separate workspace bundle.

## Windows desktop shell

Build the same frontend, then build the Tauri wrapper with a Windows Rust/MSVC toolchain and WebView2.

```powershell
npm run build
cargo build --locked --manifest-path src-tauri/Cargo.toml
& './src-tauri/target/debug/nightshift-studio.exe'
```

The desktop shell opens a two-column workspace, with the morning grid on the left and the 3D stage on the right. It uses Demo and Replay. The browser harness also accepts a loopback runtime artifact. A desktop build outside the checkout can use `NIGHTSHIFT_ARIA_FILE` or the in-app avatar picker. Windows installer bundling and signing are deferred.

## Hosted Merry Hacks inventory demo

Build with `VITE_NIGHTSHIFT_HOSTED=1 npm run build`, then use Wrangler with the checked-in configuration. The hosted build opens in Live mode and requests `/api/nightshift/audit` from the same Worker. The Worker serves the recorded benchmark from the verified inventory PR and runs a small inventory behavior check on each request. The supplied Starmy, AvatarSample B, and Pink-haired Starmy VRM models and six Mixamo animation clips ship as Worker static assets. Starmy loads by default; the stage's **Avatar model** menu can switch models and clips. A locally selected VRM is stored in IndexedDB on the visitor’s device and restored when the same browser returns. Use **Forget local VRM** to remove it. Locally selected files stay in the browser.

To deploy the static frontend on Embarko while keeping the live inventory, AI, avatar, and email backend on Cloudflare, build with `VITE_NIGHTSHIFT_HOSTED=1` and `VITE_NIGHTSHIFT_API_BASE=https://merryhacks-nightshift.sachinverma240644.workers.dev`, then upload the `dist` contents. The Worker allows browser requests from Embarko app origins.

**Ask Starmy** sends inventory questions to Cloudflare Workers AI. The model receives the recorded inventory evidence and the submitted question. The endpoint limits questions to 500 characters and 10 requests per minute per visitor location.

Starmy reads live replies aloud using a local English voice through the browser’s Web Speech API. **Listen to reply** starts playback from a direct click, and **Stop speaking** cancels it. Text replies remain visible if the browser has no compatible voice.

## Morning report email

In the hosted Studio, choose **Preview morning email** to see the issue, fix, verification, and PR. The Worker schedule runs at **8:00 a.m. IST** (`30 2 * * *` UTC). It sends only if the latest published inventory receipt was recorded in the preceding 24 hours. Update `worker/inventory-evidence.json` when publishing a new verified run. The schedule does not start a scan or generate a fix.

To send without moving the website DNS to Cloudflare, use Resend. Verify `notify.sachinverma.live` in Resend, then add the exact DNS records Resend supplies to Name.com's DNS records page; these should be limited to the sending subdomain and won't replace the website's A or CNAME records. Set Worker secrets `RESEND_API_KEY`, `MORNING_REPORT_FROM` (`nightshift@notify.sachinverma.live`), and `MORNING_REPORT_RECIPIENTS` (comma-separated recipients). The scheduled handler skips delivery until all three are configured. Recipients are blind-copied.

## Scan a GitHub repository locally

Install dependencies in both `audit-core` and `frontend` with `npm ci`. Start the frontend with `npm run dev` on Node 22.18 or newer and open `http://127.0.0.1:5173`. Choose scopes in **Plugins**, then open **Workspace**, enter a GitHub repository and optional branch, and select **Scan GitHub repository**. A completed audit opens **Reports** with findings and scope receipts. An empty branch uses GitHub's default branch. Private repositories use GitHub credentials saved in macOS Keychain.

The local server clones into temporary storage and runs the selected audit plugins directly. Build and test scopes report discovery and execution limits. The runner does not execute repository scripts or send source to Omega, Tirion, or an AI provider.
