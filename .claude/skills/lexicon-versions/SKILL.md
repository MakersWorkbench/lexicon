---
name: lexicon-versions
description: Look through an asset's history in Lexicon, compare or restore versions, name a milestone, and commit, share or publish assets through git, GitHub or S3. Use when asked what changed, to go back to how an asset was, to save a checkpoint, to send someone an asset, or to commit asset changes.
---

# Versions, git and sharing

Lexicon stores a copy of every version by itself, from scans, git and old builds. A version holds the model and the textures it needs.

- `versions` lists them. `compare_versions` gives the figures, materials, parts and files that differ. `view` with `version` draws an old one, so look at both before describing a change.
- For a playable, a version is the models and the code together. `compare_versions` shows the lines that changed, and `restore` leaves files that other games share unless `shared` is true.
- `save_version` with a `label` before risky work, and after finished work.
- `restore` replaces the files in the game folder. Say which files, and wait for a yes unless the person already asked for that version. The answer's `undo` is the version that takes it back.
- `deleted` lists assets whose files are gone. `restore` brings one back.

## Git

`git_status` with an id shows whether its files are committed, the branch and recent commits. `git_commit` commits only the files of the assets you name. Follow the repository's own message style. `git_push` sends every unpushed commit on the branch, not just this one, so say what will go.

## Sending things out

Ask first unless the request already names what to send and where.

- `s3_share` uploads one asset and returns a link that expires. Anyone with the link can download it.
- `github_release` attaches packed assets to a release and starts new ones as drafts.
- `cloud_share` does the same through Google Drive or OneDrive. That link works until `cloud_unshare`. `cloud_status` says what is connected.
- `cloud_backup` backs up to `drive` (a USB drive), `icloud`, `google` or `onedrive`.
- `s3_backup`, `cloud_backup` and `remote_push` copy the library. Run with `dry: true` first and give the size. A backup includes the code of playables. A push sends it only with `code: true`.
