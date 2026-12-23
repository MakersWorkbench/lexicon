#!/bin/sh
# The lexicon command. Follows links to find the app it belongs to.
f="$0"; while [ -L "$f" ]; do l=$(readlink "$f"); case "$l" in /*) f="$l";; *) f="$(dirname "$f")/$l";; esac; done
r="$(cd "$(dirname "$f")/.." && pwd)"
if [ "${1:-}" = app ]; then shift; exec "$r/node/bin/node" --disable-warning=ExperimentalWarning "$r/app/src/app.js" "$@"; fi
exec "$r/node/bin/node" --disable-warning=ExperimentalWarning "$r/app/src/cli.js" "$@"
