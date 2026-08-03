# Cloud Foundry deployment handoff

The catalog and public API run as one Node 22 application. The Node process
serves the Vite build, owns `/api/*`, and returns `index.html` only for non-API
client routes. The source CSVs are loaded once during startup; a malformed or
missing source file prevents the app from becoming healthy.

The manifest derives `PUBLIC_ORIGIN` from the review route so links emitted in
the agent guide remain HTTPS after Cloud Foundry terminates TLS. Keep that
origin synchronized with the mapped route when preparing a deployment.

## Build and inspect

```bash
pnpm build:cf
PORT=8080 INVENTORY_DATA_DIR=.cf-dist/Data node .cf-dist/server/index.js
curl --fail http://127.0.0.1:8080/api/health
curl --fail http://127.0.0.1:8080/api/openapi.json
```

The generated `.cf-dist` directory is ignored by Git and contains only the
runtime bundle, built browser assets, the two source CSVs, and required license
notices.

## Review deployment

Copy `manifest-vars.example.yml` to an ignored local variables file and choose
a distinct review app name and route. When a Cloud Foundry review deployment is
explicitly authorized:

```bash
cf push -f manifest.yml --vars-file manifest-vars.local.yml
```

Do not target or map `ai-inventory.app.cloud.gov` until the feature branch has
been reviewed and production deployment has been explicitly approved. Verify
`/catalog`, `/api`, `/api/health`, and a complete paginated semantic-feed pull
before promoting or mapping any production route.
