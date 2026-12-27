#!/usr/bin/env bash
# Renders card.html to src/assets/social-card.png with agent-browser. AGENT_BROWSER=/path overrides which one.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")"
browser() { "${AGENT_BROWSER:-agent-browser}" --session social-card "$@"; }
trap 'browser close >/dev/null' EXIT
browser --allow-file-access open "file://$PWD/card.html"
browser set viewport 1200 630
browser eval 'document.fonts.ready.then(() => document.fonts.size)'
browser screenshot "$PWD/../src/assets/social-card.png"
