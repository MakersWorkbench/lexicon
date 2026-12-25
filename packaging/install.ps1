# Installs or updates Lexicon for you alone, without administrator rights.
# Your library lives in the Lexicon folder in your user folder. This script never touches it.
& {
  $ErrorActionPreference = 'Stop'; $ProgressPreference = 'SilentlyContinue'
  $from = if ($env:LEXICON_FROM) { $env:LEXICON_FROM } else { 'https://github.com/MakersWorkbench/lexicon/releases/latest/download' }
  $dir = if ($env:LEXICON_APP) { $env:LEXICON_APP } else { Join-Path $env:LOCALAPPDATA 'Programs\Lexicon' }
  $name = 'lexicon-win-x64.zip'

  if ((Test-Path $dir) -and (Get-ChildItem $dir -Force | Select-Object -First 1) -and -not (Test-Path "$dir\app\app.json")) { throw "$dir already holds something else. Nothing was changed." }
  if (Get-Process node -ErrorAction SilentlyContinue | Where-Object { $_.Path -eq "$dir\node\node.exe" }) { throw 'Lexicon is running. Close its window, and any agent that uses it, wait half a minute and run this again.' }

  $tmp = Join-Path ([IO.Path]::GetTempPath()) ('lexicon-' + [Guid]::NewGuid().ToString('N'))
  New-Item -ItemType Directory $tmp | Out-Null
  try {
    Write-Host 'Getting Lexicon...'
    foreach ($n in 'SHA256SUMS', $name) {
      if ($from -match '^https?:') { Invoke-WebRequest "$from/$n" -OutFile "$tmp\$n" -UseBasicParsing } else { Copy-Item (Join-Path $from $n) "$tmp\$n" }
    }
    $line = Get-Content "$tmp\SHA256SUMS" | Where-Object { $_ -like "*  $name" }
    if (-not $line -or (Get-FileHash "$tmp\$name" -Algorithm SHA256).Hash -ne $line.Split(' ')[0]) { throw 'The download is damaged. Nothing was changed. Try again.' }
    Write-Host 'Unpacking...'
    New-Item -ItemType Directory -Force (Split-Path $dir) | Out-Null
    $new = "$dir.new"; if (Test-Path $new) { Remove-Item $new -Recurse -Force }; New-Item -ItemType Directory $new | Out-Null
    & "$env:SystemRoot\System32\tar.exe" -xf "$tmp\$name" -C $new
    if ($LASTEXITCODE) { throw 'The download could not be unpacked. Nothing was changed.' }
    # The version you had is kept until the new one is in place.
    $old = "$dir.old"
    if (Test-Path $old) { if (-not (Test-Path "$old\app\app.json")) { throw "$old already holds something else. Nothing was changed." }; Remove-Item $old -Recurse -Force }
    if (Test-Path $dir) { try { Rename-Item $dir (Split-Path $old -Leaf) } catch { Remove-Item $new -Recurse -Force -ErrorAction SilentlyContinue; throw "$dir is in use. Close Lexicon and any window open in that folder, and run this again. Nothing was changed." } }
    for ($i = 1; ; $i++) {
      try { Move-Item "$new\Lexicon" $dir; break }
      catch { if ($i -lt 10) { Start-Sleep -Milliseconds 500; continue }; if (Test-Path $old) { Rename-Item $old (Split-Path $dir -Leaf) }; throw }
    }
    Remove-Item $new; if (Test-Path $old) { Remove-Item $old -Recurse -Force -ErrorAction SilentlyContinue }
  } finally { Remove-Item $tmp -Recurse -Force -ErrorAction SilentlyContinue }

  if (-not $env:LEXICON_PLAIN) {
    # Start menu
    $link = (New-Object -ComObject WScript.Shell).CreateShortcut((Join-Path ([Environment]::GetFolderPath('Programs')) 'Lexicon.lnk'))
    $link.TargetPath = "$dir\node\node.exe"
    $link.Arguments = "--disable-warning=ExperimentalWarning `"$dir\app\src\app.js`" --detach"
    $link.WorkingDirectory = $dir; $link.IconLocation = "$dir\lexicon.ico"; $link.Description = 'Your game assets, in 3D'; $link.WindowStyle = 7
    $link.Save()
    # The lexicon command
    $path = [string](Get-Item 'HKCU:\Environment').GetValue('Path', '', 'DoNotExpandEnvironmentNames')
    if (($path -split ';') -notcontains "$dir\bin") { Set-ItemProperty 'HKCU:\Environment' Path (($path.TrimEnd(';') + ";$dir\bin").TrimStart(';')) -Type ExpandString }
    if (($env:Path -split ';') -notcontains "$dir\bin") { $env:Path += ";$dir\bin" }
  }
  Write-Host 'Lexicon is installed. Open it from the Start menu, or type: lexicon help'
}
