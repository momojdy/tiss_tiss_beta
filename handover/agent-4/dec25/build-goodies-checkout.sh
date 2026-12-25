#!/usr/bin/env bash
set -euo pipefail

consumer=$(realpath "${1:?Supply the isolated Consumer checkout with locked dependencies}")
scratch=$(realpath -m "${2:?Supply a new directory for the fixture app}")
output=$(realpath -m "${3:?Supply the export output directory}")
fixture=$(dirname "$(realpath "$0")")
test ! -e "$scratch"
mkdir "$scratch"
ln -s "$consumer/src" "$scratch/src"
ln -s "$consumer/node_modules" "$scratch/node_modules"
ln -s "$consumer/package-lock.json" "$scratch/package-lock.json"
cp "$consumer/tsconfig.json" "$scratch/tsconfig.json"
cp "$consumer/babel.config.js" "$scratch/babel.config.js"
cp "$consumer/metro.config.js" "$scratch/app-metro.config.js"
cp "$fixture/goodies-checkout-entry.tsx.txt" "$scratch/index.tsx"
jq '.main="index.tsx"' "$consumer/package.json" > "$scratch/package.json"
cat > "$scratch/app.json" <<'EOF'
{"expo":{"name":"Goodies QA Checkout","slug":"goodies-qa-checkout","web":{"bundler":"metro"}}}
EOF
cat > "$scratch/metro.config.js" <<'EOF'
const source = process.env.WANTISS_CHECKOUT_SOURCE;
const config = require('./app-metro.config.js');
config.watchFolders = [...new Set([...(config.watchFolders ?? []), source])];
module.exports = config;
EOF
export WANTISS_CHECKOUT_SOURCE="$consumer"
export EXPO_OFFLINE=1 EXPO_NO_TELEMETRY=1 EXPO_NO_DOTENV=1 CI=1
export EXPO_PUBLIC_SUPABASE_URL=https://ycbirmgppwavorwudlrv.supabase.co
export EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_offline_verification_only
cd "$scratch"
./node_modules/.bin/expo export --platform web --max-workers 2 --output-dir "$output"
