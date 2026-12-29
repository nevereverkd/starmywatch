# StarmyWatch

StarmyWatch helps developers inspect repository findings and verify proposed fixes. Try the [public inventory demo](https://merryhacks-nightshift.embarko.app) without an account. In Studio, choose **Run verified DeepSeek patch** for a fresh benchmark or **Try a broken patch** to see the gate reject a change that loses duplicate SKU matches. Live generation on the shared demo is reserved for the presenter.

[Read the full setup guide](docs/SETUP.md) for Tirion, Omega, credentials, deployment, and alternatives.

## Run locally

Install Git and Node.js 22.18 or later, then run:

```bash
git clone https://github.com/nevereverkd/starmywatch.git
cd starmywatch
npm --prefix audit-core ci
npm --prefix frontend ci
npm --prefix frontend run dev
```

Open [the local app](http://127.0.0.1:5173). Demo mode works without API keys. Choose checks in **Plugins**, open **Workspace**, enter a GitHub repository and optional branch, then click **Scan GitHub repository**. The app opens **Reports** with findings and scope coverage. You can try `nevereverkd/starmywatch` with **Performance** selected.

The local runner clones source into a temporary directory and scans it with the selected plugins. It does not execute scripts from the scanned repository. Build and test scopes report what they discover and whether execution was available. Private repositories on macOS require access through Git credentials stored in Keychain. Audit source is not sent to Omega, Tirion, or DeepSeek.

## Build and customize

```bash
npm --prefix frontend run build
```

The frontend uses a built-in 3D avatar when an optional local avatar is unavailable. The [frontend guide](frontend/README.md) covers local audit replay and configuration. See the [audit engine guide](audit-core/README.md) for scanner coverage and optional tools.

For your own live generation deployment, configure the Azure endpoint with the Worker variable `AZURE_INVENTORY_ENDPOINT` (the full chat completions URL) and store `AZURE_INVENTORY_API_KEY` and `INVENTORY_DEMO_CODE` as Worker secrets. The demo requests the deployment name `DeepSeek-V4.1-Flash-1017`. Use your own Worker and change the deployment name and CORS origin policy for your host. Local Tirion repair separately uses `OPENAI_COMPATIBLE_BASE_URL` and Tirion's credential store.

## License

Project source is available under the [MIT License](LICENSE). Third-party dependencies retain their own licenses. VRM and FBX binaries are excluded from this release. See [asset provenance](frontend/FRONTEND_INTEGRATION.md#aria) before adding any external assets.
