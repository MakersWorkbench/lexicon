@echo off
"%~dp0..\node\node.exe" --disable-warning=ExperimentalWarning "%~dp0..\app\src\cli.js" %*
