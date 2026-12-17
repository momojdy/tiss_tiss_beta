#!/usr/bin/env bash
set -euo pipefail
: "${HOME_CONSUMER_ROOT:?Set HOME_CONSUMER_ROOT to the paired Consumer checkout}"
node --test tests/home-market-entry.test.cjs tests/home-market-selector.test.cjs tests/home-market-catalogue.test.cjs tests/home-market-selection.test.cjs tests/home-market-admin.test.cjs tests/home-market-admin-requests.test.cjs tests/home-market-manager-recovery.test.cjs tests/home-editor-recovery.test.cjs tests/home-native-navigation-text.test.cjs tests/stayz-country-review.test.cjs tests/home-goodies-shortcut.test.cjs tests/home-feature-shortcuts.test.cjs tests/home-carousel-contract.test.cjs tests/home-carousel-stage.test.cjs tests/feature-entry-registry.test.cjs
