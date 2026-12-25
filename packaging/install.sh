#!/bin/sh
# Installs or updates Lexicon for you alone, without sudo.
# Your library lives in ~/Lexicon. This script never touches it.
set -eu
die() { echo "$1" >&2; exit 1; }
part() { case "$from" in http://*|https://*) curl -fsSL "$from/$1" -o "$tmp/$1";; *) cp "$from/$1" "$tmp/$1";; esac; }
main() {
  from="${LEXICON_FROM:-https://github.com/MakersWorkbench/lexicon/releases/latest/download}"
  case "$(uname -m)" in arm64|aarch64) cpu=arm64;; x86_64|amd64) cpu=x64;; *) die "Lexicon has no app for $(uname -m) computers.";; esac
  case "$(uname -s)" in
    Darwin) os=mac; top=Lexicon.app; inner=/Contents/Resources
      if [ "$(sysctl -n sysctl.proc_translated 2>/dev/null || true)" = 1 ]; then cpu=arm64; fi
      if [ -w /Applications ]; then dir=/Applications/Lexicon.app; else dir="$HOME/Applications/Lexicon.app"; fi;;
    Linux) os=linux; top=Lexicon; inner=""; dir="${XDG_DATA_HOME:-$HOME/.local/share}/lexicon-app";;
    *) die "On Windows, use the PowerShell command from the Lexicon page.";;
  esac
  dir="${LEXICON_APP:-$dir}"; name="lexicon-$os-$cpu.tar.gz"
  if [ -e "$dir" ] && [ ! -f "$dir$inner/app/app.json" ]; then die "$dir already holds something else. Nothing was changed."; fi
  if pgrep -f "$dir$inner/node/bin/node" >/dev/null 2>&1; then die "Lexicon is running. Close its window, and any agent that uses it, wait half a minute and run this again."; fi

  tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
  echo "Getting Lexicon..."; part SHA256SUMS; part "$name"
  want=$(grep "  $name\$" "$tmp/SHA256SUMS" | cut -d' ' -f1)
  if command -v sha256sum >/dev/null; then got=$(sha256sum "$tmp/$name" | cut -d' ' -f1); else got=$(shasum -a 256 "$tmp/$name" | cut -d' ' -f1); fi
  if [ -z "$want" ] || [ "$want" != "$got" ]; then die "The download is damaged. Nothing was changed. Try again."; fi
  echo "Unpacking..."; tar -xzf "$tmp/$name" -C "$tmp"
  # The version you had is kept until the new one is in place.
  if [ -e "$dir.old" ] && [ ! -f "$dir.old$inner/app/app.json" ]; then die "$dir.old already holds something else. Nothing was changed."; fi
  mkdir -p "$(dirname "$dir")"; rm -rf "$dir.new" "$dir.old"; mv "$tmp/$top" "$dir.new"
  if [ -e "$dir" ]; then mv "$dir" "$dir.old"; fi
  if ! mv "$dir.new" "$dir"; then if [ -e "$dir.old" ]; then mv "$dir.old" "$dir"; fi; die "The new version could not be put in place. Nothing was changed."; fi
  rm -rf "$dir.old"

  mkdir -p "$HOME/.local/bin"
  if [ ! -e "$HOME/.local/bin/lexicon" ] || [ -L "$HOME/.local/bin/lexicon" ]; then ln -sf "$dir$inner/bin/lexicon" "$HOME/.local/bin/lexicon"; fi
  if [ $os = linux ]; then
    apps="${XDG_DATA_HOME:-$HOME/.local/share}/applications"; mkdir -p "$apps"; sed "s|@DIR@|$dir|g" "$dir/lexicon.desktop" > "$apps/lexicon.desktop"
    echo "Lexicon is installed. Open it from your applications."
  else echo "Lexicon is installed in $dir. Open it from Launchpad or Spotlight."; fi
  case ":$PATH:" in *":$HOME/.local/bin:"*) echo "In a terminal, type: lexicon help";; *) echo "For the lexicon command, add ~/.local/bin to your PATH.";; esac
}
main
