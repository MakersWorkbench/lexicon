import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

/** Linux keeps secrets through secret-tool, which needs a desktop. Test machines have none, so there this puts a stand-in with the same commands first in PATH. Each library gets its own, as on computers of their own. */
export default function keyring() {
  if (process.platform !== 'linux') return; const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lexicon-keyring-')), f = path.join(dir, 'secret-tool');
  fs.writeFileSync(f, `#!/bin/sh
verb=$1; shift; for last; do :; done; f="${dir}/$(printf %s "$LEXICON_DATA" | cksum | cut -d" " -f1)-$last.secret"
case $verb in store) cat > "$f";; lookup) [ -f "$f" ] && cat "$f";; clear) rm -f "$f";; esac
`, { mode: 0o755 }); process.env.PATH = `${dir}:${process.env.PATH}`; process.on('exit', () => fs.rmSync(dir, { recursive: true, force: true }));
}
