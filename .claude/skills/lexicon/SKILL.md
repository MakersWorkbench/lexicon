---
name: lexicon
description: Find, inspect and reuse game assets from Lexicon, the asset library for all of this person's games. Use before making or downloading any 3D model, material, texture, livery, Blender file, sound effect, music or voice line, when asked what assets exist, what something looks like, where an asset is used, which skins it has, when building a game mechanic that may already exist, or to reuse something from another game.
---

# Finding and using assets with Lexicon

Lexicon knows every model, Blender file, material, texture, livery sheet, sound and piece of music in every game, where each is used, and each version it has had. Use its MCP tools (`mcp__lexicon__*`). If they are missing, the `lexicon` command does the same things: `lexicon help`, and `--json` on any command.

## Find before making

1. `search` with plain words. Filter with `kind`, `project`, `category`, `tag`. Try two or three wordings before deciding nothing fits.
2. `compare` with up to 36 ids puts the candidates on one numbered picture. Look at it.
3. `view` the best one or two from several angles. Pass `skin`, `part` or `shading` to look closer. `wireframe` shows weight, `uv` shows texture layout.
4. `get` for triangles, size, materials, textures, skins, Blender source and versions.

Ids look like `my-game:models/crate.glb`. Use the id from a result; titles work only when one asset has that title.

## The team's library

`remotes` lists hosted team libraries this computer is connected to. If there is one and nothing here fits, use `team_search`, look with `team_view`, and put the asset in a game with `team_copy`. Tell the person the license it reports.

## Skills and tools for making things

Before you work out how to make something, search `toolbox`: it holds skills (instructions) and tools (scripts, generators, programs) that belong to no one game. `toolbox_get` gives the instructions and files, `toolbox_use` puts one in a game. When a method worked and will be wanted again, offer to keep it with `toolbox_save`.

## Things that already work

A **playable** is a booth, machine, character or vehicle kept together with the code that runs it: models, textures, sounds, rules, layout and tests.

1. `search` with `kind: ["playable"]` before building a mechanic that another game may already have.
2. `get` lists its files, and `connect` says what it needs: how it is started, packages, what it expects around it, and files it shares with the rest of its game. `code` reads any of them, at any version.
3. `copy_to_project` brings everything, in the same places beside each other. It stops if a different file is already there.
4. Do the work in `connect`. Replace shared parts, such as a wallet or score list, with the new game's own. Nothing is converted between engines. Then run the game and try it before saying it works.

If Lexicon missed one or its file list is wrong, `playable_save` makes or corrects it.

## Sounds and music

1. `search` with `kind: ["audio"]` before making, generating or downloading a sound. Narrow with `category`: sound effect, music, voice, ambience, interface sound or music project. Everyday words work, such as `explosion` or `engine loop`.
2. `get` gives its length in seconds, channels, loop points, loudness in LUFS, peak in dB, silence at the start (`lead`), and the code that plays it. `view` draws the waveform, and `compare` shows several side by side.
3. `source` names the master recording or music project. Change that, then export again: editing the compressed file loses quality.
4. You cannot hear a sound. Judge length, loudness and shape, and ask the person to listen when the choice matters.
5. Save new audio inside a folder the game's settings cover, then `scan`, so that it is kept.

## Maps

A **map** is a whole place, such as a city or a canyon, kept with its land, models, textures and code, plus its sources, licenses, build files, pictures and tips.

1. `search` with `kind: ["map"]` before building a place.
2. `copy_to_project` brings it with a `MAP-<name>.md` page. Read that page, connect the map, run it, and show the credits it lists. Pass `recipe: true` only to rebuild or change the place.
3. `map_save` makes one from the code file that draws the place, or turns a playable into one. Take sources and licenses from the game's own notes and files. If a license is not written down, leave it empty and say so: never guess.
4. Read `unclear` and `problems` in the answer. Add missing files with `add`, then copy the map to an empty project and run it before saying it is complete.

## Procedural maps and things

Code that makes a map, or a thing such as a tree, a rock or a building, from a seed and settings.

1. `search` with `tag: "procedural"` before writing a generator.
2. `get` gives `procedural`: `call` (the code that makes one), `seed`, `settings` with the values each can take, and `results` worth keeping. `copy_to_project` brings the code and a page with all of this.
3. `procedural_save` makes one from the code file, with `as` set to `map` or `thing`, or marks a map or playable that is there. Read names, usual values and ranges from the code. If the code sets no range, leave it out.
4. Run the generator in its own game to try seeds. Lexicon never runs it. Save a picture of each good result inside the game folder, then add it with `keep`.

## Assets on GitHub

`github_browse` lists the models, Blender files, textures and sounds in a repository, or in the person's own first choice when no repository is named. `github_look` shows one before it is imported, and `github_import` downloads the chosen ones with the textures they name. They land under Downloaded, and `copy_to_project` puts one in a game. Import only what the person asked for, and tell them what `licenseNote` says. If a model comes without its textures, import it again with `also`, such as `textures/**`.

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
