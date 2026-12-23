#!/bin/sh
exec "$(cd "$(dirname "$0")/../Resources" && pwd)/bin/lexicon" app "$@"
