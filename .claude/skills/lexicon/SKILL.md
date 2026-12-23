---
name: lexicon
description: Find, inspect and reuse game assets from Lexicon, the asset library for all of this person's games. Use before making or downloading any 3D model, material, texture, livery or Blender file, when asked what assets exist, what something looks like, where an asset is used, which skins it has, or to reuse something from another game.
---

# Finding and using assets with Lexicon

Lexicon knows every model, Blender file, material, texture and livery sheet in every game, where each is used, and each version it has had. Use its MCP tools (`mcp__lexicon__*`). If they are missing, the `lexicon` command does the same things: `lexicon help`, and `--json` on any command.

## Find before making

1. `search` with plain words. Filter with `kind`, `project`, `category`, `tag`. Try two or three wordings before deciding nothing fits.
2. `compare` with up to 36 ids puts the candidates on one numbered picture. Look at it.
3. `view` the best one or two from several angles. Pass `skin`, `part` or `shading` to look closer. `wireframe` shows weight, `uv` shows texture layout.
4. `get` for triangles, size, materials, textures, skins, Blender source and versions.

Ids look like `my-game:models/crate.glb`. Use the id from a result; titles work only when one asset has that title.

## Before changing an asset

- `usage` first. It lists code lines, dependent assets, and the part names code asks for. Those part and material names must survive the change.
- Edit the Blender source when there is one (`source` in `get`), then export with the game's own script (`madeBy` in `usage`). Editing the exported file alone will be lost on the next export.
- Afterwards call `save_version` with a short `label` saying what changed. Then `view` it and compare with the version before.

## Reusing in another game

`copy_to_project` brings the textures along and never overwrites. Check first that the target engine reads the format: s&box needs `.vmdl` built from FBX, Roblox needs an upload, web games read `.glb`.

## Skins and liveries

- Category `livery` is a finished paint sheet, `blank livery` is a template to paint on. A model lists its sheets as skins; `view` with `skin` shows it worn.
- To propose a new one, paint on a copy of the blank sheet at the same size and layout, save it beside the model's other sheets, `scan`, then `view` the model in it.

## How Lexicon itself works

Ask `guide` with a question, or read a page of it. It holds the whole manual: settings, commands, API, S3, git, hosting. `notes_search` and `notes_about` look in the person's Obsidian notes, which often say why an asset is the way it is.

## Leave these to the person

`restore` replaces files in a game folder. `s3_share`, `s3_backup`, `remote_push`, `git_push`, `github_pr` and `github_release` send things off the computer. Use them only when asked for.
