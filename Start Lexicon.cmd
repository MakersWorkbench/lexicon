@echo off
cd /d "%~dp0"
if not exist node_modules call npm install --no-fund --no-audit
title Lexicon
node --disable-warning=ExperimentalWarning src/server.js --open
if errorlevel 1 pause
