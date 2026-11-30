#!/usr/bin/env bash
# ==============================================================================
# finance dashboard (beta v2) — Automated Dokploy Provisioner & Switchover
# ==============================================================================
# - Decommissions legacy crypto-dashboard-v3 deployment cleanly
# - Provisions `finance-dashboard` from a GitHub repo with Auto-Deploy ON
# - Binds your primary domain (+ `www.`) to port 3000
# - Attaches persistent `/app/data` volume for user accounts & workspace state
#
# Usage:
#   DOKPLOY_API_KEY="your_dokploy_token" DOKPLOY_BASE="https://dokploy.example.com" HOST="example.com" ./scripts/dokploy-deploy.sh
# ==============================================================================
set -euo pipefail

: "${DOKPLOY_API_KEY:?Error: Set DOKPLOY_API_KEY in your environment}"

BASE="${DOKPLOY_BASE:-https://dokploy.example.com}"
REPO_OWNER="${REPO_OWNER:-your-github-username}"
REPO_NAME="${REPO_NAME:-finance-dashboard}"
BRANCH="${BRANCH:-main}"
PRIMARY_HOST="${HOST:-example.com}"
APP_NAME="${APP_NAME:-finance-dashboard}"

api_get() {
  curl -fsSL "$BASE/api/$1" \
    -H "x-api-key: $DOKPLOY_API_KEY" \
    -H "Accept: application/json" \
    --max-time 60
}

api_post() {
  curl -fsSL -X POST "$BASE/api/$1" \
    -H "x-api-key: $DOKPLOY_API_KEY" \
    -H "Content-Type: application/json" \
    -d "$2" \
    --max-time 60
}

echo "▸ [1/7] Inspecting Dokploy projects, GitHub providers & legacy apps on $BASE…"
PROJECTS_JSON=$(api_get "project.all")
PROVIDERS_JSON=$(api_get "gitProvider.getAll" 2>/dev/null || echo "[]")

DISCOVERY=$(PROJECTS_JSON="$PROJECTS_JSON" PROVIDERS_JSON="$PROVIDERS_JSON" APP_NAME="$APP_NAME" PRIMARY_HOST="$PRIMARY_HOST" python3 - <<'PY'
import json, os, sys

projects = json.loads(os.environ["PROJECTS_JSON"])
providers = json.loads(os.environ["PROVIDERS_JSON"])
target_name = os.environ["APP_NAME"]
primary_host = os.environ["PRIMARY_HOST"]

env_id = ""
existing_app_id = ""
legacy_app_ids = []
github_id = ""

for p in providers if isinstance(providers, list) else []:
    gid = p.get("githubId") or (p.get("github") or {}).get("githubId")
    if gid:
        github_id = gid
        break

for proj in projects if isinstance(projects, list) else []:
    envs = proj.get("environments") or []
    for env in envs:
        if not env_id:
            env_id = env.get("environmentId", "")
        for app in env.get("applications") or []:
            aid = app.get("applicationId", "")
            name = (app.get("name") or "").lower()
            repo = (app.get("repository") or "").lower()
            if not github_id and app.get("githubId"):
                github_id = app["githubId"]
            domains = [d.get("host", "").lower() for d in (app.get("domains") or [])]

            if name == target_name.lower() or repo == "finance-dashboard":
                existing_app_id = aid
                env_id = env.get("environmentId", env_id)
            elif (
                "crypto-dashboard" in name
                or "crypto-dashboard" in repo
                or primary_host.lower() in domains
            ):
                legacy_app_ids.append((aid, app.get("name", aid)))

print(json.dumps({
    "environmentId": os.environ.get("DOKPLOY_ENVIRONMENT_ID") or env_id,
    "githubId": os.environ.get("DOKPLOY_GITHUB_ID") or github_id,
    "existingAppId": existing_app_id,
    "legacyApps": legacy_app_ids,
}))
PY
)

ENVIRONMENT_ID=$(printf '%s' "$DISCOVERY" | python3 -c "import sys,json;print(json.load(sys.stdin)['environmentId'])")
GITHUB_ID=$(printf '%s' "$DISCOVERY" | python3 -c "import sys,json;print(json.load(sys.stdin)['githubId'])")
EXISTING_APP_ID=$(printf '%s' "$DISCOVERY" | python3 -c "import sys,json;print(json.load(sys.stdin)['existingAppId'])")

if [[ -z "$ENVIRONMENT_ID" ]]; then
  echo "✗ Could not determine Dokploy environmentId. Set DOKPLOY_ENVIRONMENT_ID." >&2
  exit 1
fi

echo "▸ [2/7] Unpublishing & removing legacy crypto-dashboard deployment(s)…"
printf '%s' "$DISCOVERY" | python3 -c "
import sys, json
for aid, name in json.load(sys.stdin)['legacyApps']:
    print(f'{aid}\t{name}')
" | while IFS=$'\t' read -r LEGACY_ID LEGACY_NAME; do
  [[ -z "$LEGACY_ID" ]] && continue
  echo "  - Stopping & deleting legacy app '$LEGACY_NAME' ($LEGACY_ID)…"
  api_post "application.stop" "{\"applicationId\":\"$LEGACY_ID\"}" >/dev/null 2>&1 || true
  api_post "application.delete" "{\"applicationId\":\"$LEGACY_ID\"}" >/dev/null 2>&1 || true
done

if [[ -n "$EXISTING_APP_ID" ]]; then
  APP_ID="$EXISTING_APP_ID"
  echo "▸ [3/7] Reusing existing '$APP_NAME' application ($APP_ID)…"
else
  echo "▸ [3/7] Creating application '$APP_NAME' in environment $ENVIRONMENT_ID…"
  APP_JSON=$(api_post "application.create" "{\"name\":\"$APP_NAME\",\"environmentId\":\"$ENVIRONMENT_ID\",\"description\":\"finance dashboard (beta v2) — multi-market live terminal\"}")
  APP_ID=$(printf '%s' "$APP_JSON" | python3 -c "import sys,json;print(json.load(sys.stdin)['applicationId'])")
fi

echo "▸ [4/7] Connecting GitHub repository ($REPO_OWNER/$REPO_NAME @ $BRANCH) & enabling Auto-Deploy…"
if [[ -n "$GITHUB_ID" ]]; then
  api_post "application.saveGithubProvider" "{\"applicationId\":\"$APP_ID\",\"repository\":\"$REPO_NAME\",\"owner\":\"$REPO_OWNER\",\"branch\":\"$BRANCH\",\"buildPath\":\"/\",\"githubId\":\"$GITHUB_ID\",\"enableSubmodules\":false}" >/dev/null
fi
api_post "application.update" "{\"applicationId\":\"$APP_ID\",\"autoDeploy\":true}" >/dev/null

echo "▸ [5/7] Configuring Dockerfile build, persistent volume & production secrets…"
api_post "application.saveBuildType" "{\"applicationId\":\"$APP_ID\",\"buildType\":\"dockerfile\",\"dockerfile\":\"Dockerfile\",\"dockerContextPath\":\"\",\"dockerBuildStage\":\"\",\"herokuVersion\":\"\",\"railpackVersion\":\"\"}" >/dev/null

JWT_SECRET="${ZEN_JWT_SECRET:-$(openssl rand -hex 32)}"
ENV_PAYLOAD=$(JWT_SECRET="$JWT_SECRET" PRIMARY_HOST="$PRIMARY_HOST" python3 - <<'PY'
import json, os
env_str = "\n".join([
    "NODE_ENV=production",
    "PORT=3000",
    f"APP_URL=https://{os.environ['PRIMARY_HOST']}",
    "ZEN_DB_PATH=/app/data/zen-store.json",
    f"ZEN_JWT_SECRET={os.environ['JWT_SECRET']}",
])
print(json.dumps({
    "applicationId": "",
    "env": env_str,
    "buildArgs": "",
    "buildSecrets": "",
    "createEnvFile": False,
}))
PY
)
ENV_PAYLOAD=$(printf '%s' "$ENV_PAYLOAD" | APP_ID="$APP_ID" python3 -c "import sys,json,os;d=json.load(sys.stdin);d['applicationId']=os.environ['APP_ID'];print(json.dumps(d))")
api_post "application.saveEnvironment" "$ENV_PAYLOAD" >/dev/null

# Ensure persistent /app/data volume mount if not already mounted
api_post "mounts.create" "{\"serviceId\":\"$APP_ID\",\"serviceType\":\"application\",\"type\":\"volume\",\"volumeName\":\"finance-dashboard-data\",\"mountPath\":\"/app/data\"}" >/dev/null 2>&1 || true

echo "▸ [6/7] Binding Cloudflare-proxied domains ($PRIMARY_HOST & www.$PRIMARY_HOST → port 3000)…"
api_post "domain.create" "{\"host\":\"$PRIMARY_HOST\",\"applicationId\":\"$APP_ID\",\"port\":3000,\"https\":false,\"certificateType\":\"none\",\"domainType\":\"application\",\"path\":\"/\"}" >/dev/null 2>&1 || true
api_post "domain.create" "{\"host\":\"www.$PRIMARY_HOST\",\"applicationId\":\"$APP_ID\",\"port\":3000,\"https\":false,\"certificateType\":\"none\",\"domainType\":\"application\",\"path\":\"/\"}" >/dev/null 2>&1 || true

echo "▸ [7/7] Triggering live production deployment…"
api_post "application.deploy" "{\"applicationId\":\"$APP_ID\"}" >/dev/null

echo ""
echo "✓ Deployment started: https://$PRIMARY_HOST (applicationId=$APP_ID)"
echo "✓ Built-in GitHub Auto-Deploy: ENABLED on $REPO_OWNER/$REPO_NAME ($BRANCH)"
echo "✓ Health endpoint: https://$PRIMARY_HOST/api/health"
