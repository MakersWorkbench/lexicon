Every address, with every input. For how to call it, see [API](API).

<!-- Written by scripts/docs.js from src/ops.js. Change those, then run: npm run docs -->

## All addresses

All of these start with `/api/v1`.

| Method | Address | Does |
| --- | --- | --- |
| GET | `/overview` | [Overview](#overview) |
| GET | `/assets` | [Search assets](#search) |
| GET | `/assets/{id}` | [Asset details](#get) |
| PATCH | `/assets/{id}` | [Organize assets](#organize) |
| GET | `/assets/{id}/usage` | [Where it is used](#usage) |
| GET | `/assets/{id}/versions` | [Version history](#versions) |
| POST | `/assets/{id}/versions` | [Save a version now](#save_version) |
| GET | `/assets/{id}/versions/compare` | [Compare two versions](#compare_versions) |
| PATCH | `/assets/{id}/versions/{version}` | [Name a version](#label_version) |
| POST | `/assets/{id}/versions/{version}/restore` | [Restore a version](#restore) |
| GET | `/assets/{id}/git` | [Git status of an asset](#git_status) |
| POST | `/assets/{id}/share` | [Share a link](#s3_share) |
| POST | `/assets/{id}/skins` | [Add a skin](#add_skin) |
| DELETE | `/assets/{id}/skins/{name}` | [Remove an added skin](#remove_skin) |
| PUT | `/assets/{id}/source` | [Link a source](#link_source) |
| GET | `/assets/{id}/notes` | [Notes about an asset](#notes_about) |
| GET | `/notes` | [Search notes](#notes_search) |
| GET | `/notes/{id}` | [Read a note](#note_get) |
| GET | `/vaults` | [List vaults](#vaults) |
| POST | `/vaults` | [Add an Obsidian vault](#vault_add) |
| DELETE | `/vaults/{id}` | [Remove a vault](#vault_remove) |
| GET | `/guide` | [How Lexicon works](#guide) |
| GET | `/toolbox` | [Search skills and tools](#toolbox) |
| POST | `/toolbox` | [Add or change a skill or tool](#toolbox_save) |
| GET | `/toolbox/{id}` | [Read a skill or tool](#toolbox_get) |
| PATCH | `/toolbox/{id}` | [Add or change a skill or tool](#toolbox_save) |
| DELETE | `/toolbox/{id}` | [Delete a skill or tool](#toolbox_delete) |
| POST | `/toolbox/{id}/use` | [Put a skill or tool to work](#toolbox_use) |
| POST | `/toolbox/{id}/versions/{version}/restore` | [Go back to a version of a skill or tool](#toolbox_restore) |
| GET | `/updates` | [Check for updates](#update_check) |
| PUT | `/updates` | [Automatic update checks](#update_auto) |
| POST | `/updates/install` | [Install an update](#update_install) |
| GET | `/problems` | [Problems](#problems) |
| GET | `/activity` | [Recent activity](#activity) |
| GET | `/deleted` | [Deleted assets](#deleted) |
| GET | `/collections` | [List collections](#collections) |
| POST | `/collections` | [Make or change a collection](#collection_save) |
| PUT | `/collections/{id}` | [Make or change a collection](#collection_save) |
| DELETE | `/collections/{id}` | [Delete a collection](#collection_delete) |
| POST | `/scan` | [Scan for changes](#scan) |
| POST | `/projects` | [Add a game or asset pack](#project_add) |
| DELETE | `/projects/{id}` | [Remove a game](#project_remove) |
| GET | `/github` | [Browse a GitHub repository](#github_browse) |
| POST | `/github` | [Import assets from a GitHub repository](#github_import) |
| PUT | `/github` | [Set the first GitHub repository](#github_home) |
| GET | `/assets/{id}/picture` | A WebP picture. Takes `angle`, `skin`, `version`, `part`, `shading`, `size` |
| GET | `/assets/{id}/file` | The file, or a zip with its textures. Takes `version` |
| GET | `/events` | Live events, as server-sent events |
| GET | `/openapi.json` | OpenAPI 3.1 description |
| POST | `/login` | Hosted: trades a token for a sign-in cookie |
| GET or POST | `/ops/{operation}` | Any operation below. GET only for those that change nothing |

## Find

### overview

What the library holds: projects with counts (hidden is how many parts and working files the counts leave out), collections, tags, skills and tools, version store size and how many problems there are. A good first call. Changes nothing.

```
GET /api/v1/overview
POST /api/v1/ops/overview
```

No options.

### search

Find models, playables (a booth, machine or character together with its working game code), maps (a whole place with its land, buildings and code), sounds and music (kind audio), Blender files, materials and textures. Words match titles, file names, tags, paths, part names, material names and notes. Small typos, plurals and common synonyms are understood, and the best match comes first. Every asset has automatic tags for what it is, such as vehicle, low poly, red, glossy, 2k, normal map, music, voice, loop or mono. All filters combine. Parts are left out: materials and textures inside a model, raw bakes, the images of a texture set, and anything tagged working file. hidden says how many, and parts shows them. Changes nothing.

```
GET /api/v1/assets
POST /api/v1/ops/search
```

| Option | Takes | About |
| --- | --- | --- |
| `query` | text | Words, a "quoted phrase", -word to leave out, or a field: tag: kind: game: category: status: format: part: material: is:used\|unused\|favorite\|animated\|downloaded |
| `kind` | any of `map`, `playable`, `model`, `audio`, `blend`, `material`, `texture` |  |
| `project` | list | Project ids |
| `category` | list | Such as vehicle, character, nature, building, livery, blank livery, texture set, or for audio: sound effect, music, voice, ambience, interface sound, music project |
| `usage` | `used`, `unused` |  |
| `status` | `idea`, `in progress`, `ready`, `approved`, `archived` |  |
| `tag` | text | A tag someone added or an automatic one |
| `collection` | text |  |
| `favorite` | yes or no |  |
| `slot` | text | Texture type: color, normal, rough, metal, ao, height |
| `has` | `skins`, `versions`, `animation` |  |
| `downloaded` | yes or no | true for assets that were bought or downloaded, false for your own |
| `parts` | yes or no | true also shows parts and working files. Left out, they show only when you ask for them, such as by collection, slot, or category inside a model |
| `sort` | `name`, `newest`, `changed`, `largest`, `triangles`, `longest` |  |
| `limit` | whole number, from 1, up to 1000 | Default: `40`. |
| `offset` | whole number, from 0 | Default: `0`. |

### get

Everything about one asset: size, triangles, dimensions, parts, materials, textures, skins, Blender source, versions, and each line of code or scene that uses it. For a sound: its length in seconds, channels, sample rate, loop points, loudness (LUFS), peak (dB) and the silence before it starts (lead). For a playable: every file it is made of, and what it needs from the game around it. For a map also: where it is, its size, its sources and licenses, and how it was built. For something procedural also: its seed, its settings and the results worth keeping. Changes nothing.

```
GET /api/v1/assets/{id}
POST /api/v1/ops/get
```

| Option | Takes | About |
| --- | --- | --- |
| `id` (required) | text | Asset id such as "my-game:models/crate.glb", or a title or file name that fits only one asset |
| `version` | whole number | Show the asset as it was at this version |

### usage

Every place an asset is used: code and scene lines, models and materials that depend on it, build scripts that make it, and builds it shipped in. Changes nothing.

```
GET /api/v1/assets/{id}/usage
POST /api/v1/ops/usage
```

| Option | Takes | About |
| --- | --- | --- |
| `id` (required) | text | Asset id such as "my-game:models/crate.glb", or a title or file name that fits only one asset |

### problems

Things worth fixing: missing textures, files that will not open, unused models, heavy models, oversized textures, duplicates, models with no Blender source, sounds that are silent or start late. Changes nothing.

```
GET /api/v1/problems
POST /api/v1/ops/problems
```

| Option | Takes | About |
| --- | --- | --- |
| `project` | text | Project id, such as my-game |
| `type` | text |  |
| `limit` | whole number, up to 2000 | Default: `200`. |

### activity

What people, agents and scans have done lately. Changes nothing.

```
GET /api/v1/activity
POST /api/v1/ops/activity
```

| Option | Takes | About |
| --- | --- | --- |
| `limit` | whole number, up to 500 | Default: `50`. |
| `after` | whole number |  |

### guide

Answers questions about using Lexicon from its own guide: every feature, setting, command, API address and tool. Ask a question, name a page, or leave both out to list the pages. Changes nothing.

```
GET /api/v1/guide
POST /api/v1/ops/guide
```

| Option | Takes | About |
| --- | --- | --- |
| `question` | text | Such as "how do I share an asset with S3" |
| `page` | text | Read a whole page |

## Look

### code

The game code, rules and data of a playable or map, now or at an earlier version. Leave out the file for a list. Anything that looks like a key is hidden. Changes nothing.

```
POST /api/v1/ops/code
```

| Option | Takes | About |
| --- | --- | --- |
| `id` (required) | text | Asset id such as "my-game:models/crate.glb", or a title or file name that fits only one asset |
| `file` | text | One of its files; the last part of the path is enough |
| `version` | whole number |  |
| `from` | whole number, from 1 | First line |
| `to` | whole number, from 1 | Last line |

### view

Draws an asset and returns pictures: any angle, skin, earlier version, single part, or shading. A sound comes back as its waveform. Use it to check what something looks like before choosing or changing it. Changes nothing.

```
POST /api/v1/ops/view
```

| Option | Takes | About |
| --- | --- | --- |
| `id` (required) | text | Asset id such as "my-game:models/crate.glb", or a title or file name that fits only one asset |
| `angles` | any of `default`, `front`, `back`, `left`, `right`, `top`, `low`, at most 7 | Default: `["default"]`. |
| `skin` | text | Skin name or number |
| `version` | whole number |  |
| `part` | text | Show one part alone |
| `shading` | `material`, `clay`, `wireframe`, `normals`, `uv`, `parts` |  |
| `layout` | `kit`, `assembled` |  |
| `size` | whole number, from 128, up to 1536 | Default: `640`. |

### compare

One numbered sheet with a picture of each asset, plus their key figures. Good for choosing between search results. Changes nothing.

```
POST /api/v1/ops/compare
```

| Option | Takes | About |
| --- | --- | --- |
| `ids` (required) | list, at most 36 |  |
| `cell` | whole number, from 96, up to 512 | Default: `256`. |

## Organize

### organize

Tag, rename, set a status, favorite, add notes or add to a collection, for one asset or hundreds. This changes only what Lexicon says about them, never the game files.

```
PATCH /api/v1/assets/{id}
POST /api/v1/ops/organize
```

| Option | Takes | About |
| --- | --- | --- |
| `ids` (required) | list, at most 500 | Asset ids |
| `addTags` | list |  |
| `removeTags` | list |  |
| `status` | `idea`, `in progress`, `ready`, `approved`, `archived`, `none` |  |
| `favorite` | yes or no |  |
| `title` | text, at most 120 characters | Display name; one asset only. Empty text goes back to the original |
| `notes` | text, at most 10000 characters |  |
| `addTo` | text | Collection id or name; made if new |
| `removeFrom` | text | Collection id |
| `layout` | `kit`, `assembled` | kit spreads the parts out in the viewer |

### collections

All collections and what is in them. Changes nothing.

```
GET /api/v1/collections
POST /api/v1/ops/collections
```

No options.

### collection_save

Makes a named set of assets, which can span games, or changes its name, description or members.

```
POST /api/v1/collections
PUT /api/v1/collections/{id}
POST /api/v1/ops/collection_save
```

| Option | Takes | About |
| --- | --- | --- |
| `name` (required) | text, at most 80 characters |  |
| `id` | text | Give the id to rename an existing one |
| `about` | text, at most 1000 characters |  |
| `ids` | list | Replaces the members |

### collection_delete

Removes a collection. The assets in it are not touched. **Replaces or removes something.**

```
DELETE /api/v1/collections/{id}
POST /api/v1/ops/collection_delete
```

| Option | Takes | About |
| --- | --- | --- |
| `id` (required) | text |  |

### add_skin

Lets a model wear another texture in the viewer, next to the skins found automatically. Give the material name and the texture asset for each map.

```
POST /api/v1/assets/{id}/skins
POST /api/v1/ops/add_skin
```

| Option | Takes | About |
| --- | --- | --- |
| `id` (required) | text | Asset id such as "my-game:models/crate.glb", or a title or file name that fits only one asset |
| `name` (required) | text, at most 80 characters |  |
| `maps` (required) | list of objects | Each has: `material` (Material name, or * for all), `slot`, `texture` (Texture asset id). |

### remove_skin

Takes away a skin that was added by hand. The texture stays. **Replaces or removes something.**

```
DELETE /api/v1/assets/{id}/skins/{name}
POST /api/v1/ops/remove_skin
```

| Option | Takes | About |
| --- | --- | --- |
| `id` (required) | text | Asset id such as "my-game:models/crate.glb", or a title or file name that fits only one asset |
| `name` (required) | text |  |

### link_source

Says which Blender file a model was made from, or which master recording or music project a sound was made from, when the automatic match is missing or wrong.

```
PUT /api/v1/assets/{id}/source
POST /api/v1/ops/link_source
```

| Option | Takes | About |
| --- | --- | --- |
| `id` (required) | text | Asset id such as "my-game:models/crate.glb", or a title or file name that fits only one asset |
| `blend` (required) | text | Id of the Blender file, or for a sound the id of its master or project. "none" goes back to the automatic match |

### playable_save

Lexicon finds playables by following the code that uses a model. Use this to make one it missed, or to put right its name, its files or the model it is shown by. Files are paths inside the game. What you leave out of the call stays as it was. Local Lexicon only.

```
POST /api/v1/ops/playable_save
```

| Option | Takes | About |
| --- | --- | --- |
| `id` | text | A playable to correct |
| `project` | text | To make a new one: the game |
| `entry` | text | To make a new one: the code file or prefab that starts it, such as src/booths/ring-toss.js |
| `title` | text, at most 120 characters | Its name. Empty text goes back to the found name |
| `add` | list | Files to count as part of it |
| `leave` | list | Files to leave out of it |
| `picture` | text | Path of the model to show it by, or "auto" |

### map_save

A map is a place from a game kept whole: its land, buildings, models, textures and code, where it is, where its data came from and under which license, and how it was built. Give the id of a playable to turn it into a map, or a project and the code file that draws the place. Lexicon then follows everything it uses, including files whose names the code puts together while it runs. What you leave out of the call stays as it was; an empty text or list takes it away. Local Lexicon only.

```
POST /api/v1/ops/map_save
```

| Option | Takes | About |
| --- | --- | --- |
| `id` | text | A map to correct, or a playable to turn into a map |
| `project` | text | To make a new one: the game |
| `entry` | text | To make a new one: the code file that draws the place, such as src/tokyo.ts |
| `title` | text, at most 120 characters | Its name |
| `about` | text, at most 1000 characters | What it is, in a sentence or two |
| `setting` | text, at most 40 characters | Its category, such as city, canyon, mountain, sky or interior |
| `place` | text, at most 200 characters | Where it is in the world, or "made up" |
| `size` | text, at most 200 characters | How large it is, such as "5 by 7.4 km" |
| `scale` | text, at most 200 characters | What one unit is, and whether it is true to size |
| `sources` | list of objects, at most 60 | Where its data and art came from. Each has: `what` (What was taken, such as ground heights), `from` (Who made it), `url`, `license`, `credit` (The words the license asks you to show). |
| `recipe` | list, at most 60 | Files that build it, as paths or patterns such as art/tokyo/*.py. Start one with ! to leave files out |
| `steps` | list, at most 60 | How to build it again, in order |
| `raw` | list of objects, at most 30 | Large source data that is listed with its size but not stored. Each has: `path`, `get` (How to fetch it again). |
| `credits` | list, at most 30 | Credit and license files. They always go along with a copy |
| `pictures` | list, at most 30 | Pictures of it inside the game folder. The first one is its cover |
| `tips` | list, at most 30 | What someone should know to use it in another game |
| `add` | list | Files to count as part of it |
| `leave` | list | Files to leave out of it |
| `plain` | yes or no | Turn it back into a playable, and forget the facts above |

### procedural_save

Something procedural is made by code from a seed and settings: a map, or a single thing such as a tree, a rock, a building or a texture. This keeps its code together with how to make one, its seed, each setting with the values it can take, and the results worth keeping. Give the id of a map or playable that is made this way, or a project and the code file that makes it. Lexicon stores the code and never runs it. What you leave out of the call stays as it was; an empty text or list takes it away. Local Lexicon only.

```
POST /api/v1/ops/procedural_save
```

| Option | Takes | About |
| --- | --- | --- |
| `id` | text | A map or playable that is made by code |
| `project` | text | To make a new one: the game |
| `entry` | text | To make a new one: the code file that makes it, such as src/island.js |
| `as` | `map`, `thing` | For a new one: a whole place, or a single thing such as a tree. A thing when left out |
| `title` | text, at most 120 characters | Its name |
| `about` | text, at most 1000 characters | What it makes, in a sentence or two |
| `category` | text, at most 40 characters | Such as island, dungeon, tree, rock or building |
| `call` | text, at most 2000 characters | The code that makes one, such as new Island({ seed, size }).build(scene) |
| `seed` | text, at most 200 characters | The seed it normally uses |
| `repeats` | yes or no | Whether the same seed and settings always make the same result |
| `settings` | list of objects, at most 100 | Replaces the list of settings. Each has: `name` (As the code calls it), `value` (What it normally is), `from` (Lowest value), `to` (Highest value), `choices` (The only values it takes), `about` (What it changes). |
| `keep` | list of objects, at most 200 | Results worth keeping, added to the ones it has. Each has: `name` (One with this name is replaced), `seed`, `settings` (Only the settings that differ from normal), `picture` (A picture of it inside the game folder), `about`. |
| `drop` | list | Names of kept results to forget |
| `add` | list | Files to count as part of it |
| `leave` | list | Files to leave out of it |
| `plain` | yes or no | Forget that it is procedural. The map or playable stays |

### playable_hide

Takes a playable or map out of the library when Lexicon was wrong to make one. The game files, the models and its stored versions stay. playable_save with the same entry brings it back. Local Lexicon only.

```
POST /api/v1/ops/playable_hide
```

| Option | Takes | About |
| --- | --- | --- |
| `id` (required) | text | Asset id such as "my-game:models/crate.glb", or a title or file name that fits only one asset |

## Versions

### versions

Every stored version of an asset with date, origin (saved, git, old build), notes and figures. Changes nothing.

```
GET /api/v1/assets/{id}/versions
POST /api/v1/ops/versions
```

| Option | Takes | About |
| --- | --- | --- |
| `id` (required) | text | Asset id such as "my-game:models/crate.glb", or a title or file name that fits only one asset |

### compare_versions

What changed between two versions: figures, materials, parts and files. For a playable: every line of code that changed. Changes nothing.

```
GET /api/v1/assets/{id}/versions/compare
POST /api/v1/ops/compare_versions
```

| Option | Takes | About |
| --- | --- | --- |
| `id` (required) | text | Asset id such as "my-game:models/crate.glb", or a title or file name that fits only one asset |
| `from` (required) | whole number |  |
| `to` (required) | whole number |  |

### save_version

Stores the asset as it is in the game folder this moment, with a name and note. Changes are also stored by themselves; use this to mark a moment that matters. Local Lexicon only.

```
POST /api/v1/assets/{id}/versions
POST /api/v1/ops/save_version
```

| Option | Takes | About |
| --- | --- | --- |
| `id` (required) | text | Asset id such as "my-game:models/crate.glb", or a title or file name that fits only one asset |
| `label` | text, at most 80 characters |  |
| `note` | text, at most 2000 characters |  |

### label_version

Gives a stored version a name or note.

```
PATCH /api/v1/assets/{id}/versions/{version}
POST /api/v1/ops/label_version
```

| Option | Takes | About |
| --- | --- | --- |
| `id` (required) | text | Asset id such as "my-game:models/crate.glb", or a title or file name that fits only one asset |
| `version` (required) | whole number |  |
| `label` | text, at most 80 characters |  |
| `note` | text, at most 2000 characters |  |

### restore

Puts an earlier version back in the game folder, replacing the files there now. What is there now is stored first, and the reply says which version undoes it. A playable gets its own model, code and sounds back; files that other games use too stay as they are unless shared is set. **Replaces or removes something.** Local Lexicon only.

```
POST /api/v1/assets/{id}/versions/{version}/restore
POST /api/v1/ops/restore
```

| Option | Takes | About |
| --- | --- | --- |
| `id` (required) | text | Asset id |
| `version` (required) | whole number |  |
| `shared` | yes or no | For a playable: also put back files that other games use. Default: `false`. |

### deleted

Assets whose files are gone from the game folder but whose versions are still stored. Restore brings one back. Changes nothing.

```
GET /api/v1/deleted
POST /api/v1/ops/deleted
```

No options.

## Share

### download

Saves an asset, with the textures it needs, as a file in a folder you name. Never overwrites. Local Lexicon only.

```
POST /api/v1/ops/download
```

| Option | Takes | About |
| --- | --- | --- |
| `id` (required) | text | Asset id such as "my-game:models/crate.glb", or a title or file name that fits only one asset |
| `folder` (required) | text | Folder to save in |
| `version` | whole number |  |
| `recipe` | yes or no | For a map: also the files it was built with, and its pictures. Default: `false`. |

### copy_to_project

Copies an asset and the textures it needs into a folder of another project. A playable brings all its code, models and sounds, and the reply lists what still has to be connected there. A map brings its whole place, with a page of its credits and licenses. Never overwrites: if a different file is already there, nothing is copied. Local Lexicon only.

```
POST /api/v1/ops/copy_to_project
```

| Option | Takes | About |
| --- | --- | --- |
| `id` (required) | text | Asset id such as "my-game:models/crate.glb", or a title or file name that fits only one asset |
| `project` (required) | text | Project id, such as my-game |
| `folder` (required) | text | Folder inside that project; . is the project itself |
| `version` | whole number |  |
| `recipe` | yes or no | For a map: also bring the files it was built with, and its pictures. Default: `false`. |

### open

Opens an asset in Blender, shows it in its folder, or opens the code line that uses it. Local Lexicon only.

```
POST /api/v1/ops/open
```

| Option | Takes | About |
| --- | --- | --- |
| `id` (required) | text | Asset id such as "my-game:models/crate.glb", or a title or file name that fits only one asset |
| `in` | `blender`, `folder`, `editor` | Default: `"folder"`. |
| `file` | text | For editor: file inside the project |
| `line` | whole number |  |

### s3_status

Whether an S3 bucket is set up and can be reached. Changes nothing.

```
POST /api/v1/ops/s3_status
```

No options.

### s3_setup

Names the bucket to share and back up to. Works with AWS, Cloudflare R2, Backblaze, MinIO and others. Keys are read from AWS_ACCESS_KEY_ID and AWS_SECRET_ACCESS_KEY or an AWS profile, never stored here. Local Lexicon only.

```
POST /api/v1/ops/s3_setup
```

| Option | Takes | About |
| --- | --- | --- |
| `bucket` (required) | text |  |
| `endpoint` | text |  |
| `region` | text |  |
| `prefix` | text |  |
| `pathStyle` | yes or no |  |
| `profile` | text |  |

### s3_share

Uploads an asset to your S3 bucket and returns a link anyone can download it from until it expires (7 days at most). **Sends something off this computer.**

```
POST /api/v1/assets/{id}/share
POST /api/v1/ops/s3_share
```

| Option | Takes | About |
| --- | --- | --- |
| `id` (required) | text | Asset id such as "my-game:models/crate.glb", or a title or file name that fits only one asset |
| `version` | whole number |  |
| `hours` | number, from 0.1, up to 168 | Default: `72`. |

### s3_shares

Files uploaded for sharing that are still in the bucket. Changes nothing.

```
POST /api/v1/ops/s3_shares
```

No options.

### s3_unshare

Deletes a shared file from the bucket, so its link stops working. The library copy stays. **Replaces or removes something.** **Sends something off this computer.**

```
POST /api/v1/ops/s3_unshare
```

| Option | Takes | About |
| --- | --- | --- |
| `key` (required) | text |  |

### s3_backup

Copies the whole version store to the bucket, skills and tools included. Only new files are sent, and code that holds a key is held back. Use dry first to see the size. **Sends something off this computer.** Local Lexicon only.

```
POST /api/v1/ops/s3_backup
```

| Option | Takes | About |
| --- | --- | --- |
| `dry` | yes or no | Default: `false`. |

### s3_fetch_backup

Fetches stored versions and notes from the bucket that are missing here. Adds; never overwrites newer notes. Local Lexicon only.

```
POST /api/v1/ops/s3_fetch_backup
```

No options.

### cloud_status

Whether Google Drive, OneDrive, iCloud Drive and an external drive are set up, and when the library was last backed up to each. Changes nothing. Local Lexicon only.

```
POST /api/v1/ops/cloud_status
```

No options.

### cloud_setup

Lets Lexicon sign in to Google Drive or OneDrive as an app you registered there yourself. The secret, which only Google gives, is best typed at the command line prompt. Local Lexicon only.

```
POST /api/v1/ops/cloud_setup
```

| Option | Takes | About |
| --- | --- | --- |
| `service` (required) | `google`, `onedrive` | google for Google Drive, or onedrive |
| `client` (required) | text | Client id, or application id |
| `secret` | text |  |

### cloud_connect

Opens the sign-in page of the service in your browser. Lexicon gets access to its own folder there, not to your other files. Making links on OneDrive needs access to all your files there, so it is asked for only when sharing is set. Local Lexicon only.

```
POST /api/v1/ops/cloud_connect
```

| Option | Takes | About |
| --- | --- | --- |
| `service` (required) | `google`, `onedrive` | google for Google Drive, or onedrive |
| `sharing` | yes or no | OneDrive only: also allow making links. Default: `false`. |

### drives

USB sticks, portable SSDs and memory cards that are plugged in, with their free space. Changes nothing. Local Lexicon only.

```
POST /api/v1/ops/drives
```

No options.

### drive_setup

Says which USB stick, portable SSD or other folder backups go to. Lexicon makes a folder called Lexicon Backup there, touches nothing else on it, and knows the drive again when its letter changes. Local Lexicon only.

```
POST /api/v1/ops/drive_setup
```

| Option | Takes | About |
| --- | --- | --- |
| `folder` | text | The drive or a folder on it, such as E:/. Not needed for icloud |
| `service` | `drive`, `icloud` | icloud uses the iCloud Drive folder of this computer. Default: `"drive"`. |

### cloud_disconnect

Forgets the sign-in to Google Drive or OneDrive, or the choice of external drive, on this computer. Backups and shared files stay where they are. **Replaces or removes something.** Local Lexicon only.

```
POST /api/v1/ops/cloud_disconnect
```

| Option | Takes | About |
| --- | --- | --- |
| `service` (required) | `google`, `onedrive`, `icloud`, `drive` | google for Google Drive, onedrive, icloud, or drive for an external drive |

### cloud_backup

Copies the whole version store to Google Drive, OneDrive, iCloud Drive or an external drive, skills and tools included. Only new files are sent, and code that holds a key is held back. Use dry first to see the size. **Sends something off this computer.** Local Lexicon only.

```
POST /api/v1/ops/cloud_backup
```

| Option | Takes | About |
| --- | --- | --- |
| `service` (required) | `google`, `onedrive`, `icloud`, `drive` | google for Google Drive, onedrive, icloud, or drive for an external drive |
| `dry` | yes or no | Default: `false`. |

### cloud_fetch_backup

Fetches stored versions and notes from a backup that are missing here. Adds; never overwrites newer notes. Local Lexicon only.

```
POST /api/v1/ops/cloud_fetch_backup
```

| Option | Takes | About |
| --- | --- | --- |
| `service` (required) | `google`, `onedrive`, `icloud`, `drive` | google for Google Drive, onedrive, icloud, or drive for an external drive |
| `library` | text | Which backup, when the drive holds those of several computers |

### cloud_share

Uploads an asset to your drive and returns a link anyone can open. The link works until you stop sharing it. **Sends something off this computer.** Local Lexicon only.

```
POST /api/v1/ops/cloud_share
```

| Option | Takes | About |
| --- | --- | --- |
| `service` (required) | `google`, `onedrive` | google for Google Drive, or onedrive |
| `id` (required) | text | Asset id such as "my-game:models/crate.glb", or a title or file name that fits only one asset |
| `version` | whole number |  |

### cloud_shares

Files Lexicon shares through Google Drive or OneDrive. Changes nothing. Local Lexicon only.

```
POST /api/v1/ops/cloud_shares
```

| Option | Takes | About |
| --- | --- | --- |
| `service` (required) | `google`, `onedrive` | google for Google Drive, or onedrive |

### cloud_unshare

Deletes a shared file from the drive, so its link stops working. The library copy stays. **Replaces or removes something.** **Sends something off this computer.** Local Lexicon only.

```
POST /api/v1/ops/cloud_unshare
```

| Option | Takes | About |
| --- | --- | --- |
| `service` (required) | `google`, `onedrive` | google for Google Drive, or onedrive |
| `key` (required) | text |  |

## Git

### git_status

Whether an asset's files are committed, changed or not in git, with the branch, remote and recent commits. Without an id: whether git and GitHub are ready to use. Changes nothing. Local Lexicon only.

```
GET /api/v1/assets/{id}/git
POST /api/v1/ops/git_status
```

| Option | Takes | About |
| --- | --- | --- |
| `id` | text | Asset id such as "my-game:models/crate.glb", or a title or file name that fits only one asset |

### git_commit

Commits the files of the named assets, and nothing else that is changed or staged, to the game's own repository. Local Lexicon only.

```
POST /api/v1/ops/git_commit
```

| Option | Takes | About |
| --- | --- | --- |
| `ids` (required) | list, at most 500 | Asset ids |
| `message` | text |  |
| `branch` | text | Commit on this branch, made if new |

### git_push

Pushes the current branch of the repository that holds an asset. This sends every unpushed commit on that branch. **Sends something off this computer.** Local Lexicon only.

```
POST /api/v1/ops/git_push
```

| Option | Takes | About |
| --- | --- | --- |
| `id` (required) | text | Asset id such as "my-game:models/crate.glb", or a title or file name that fits only one asset |

### github_pr

Opens a GitHub pull request, a draft unless told otherwise, from the current branch of the repository that holds an asset. **Sends something off this computer.** Local Lexicon only.

```
POST /api/v1/ops/github_pr
```

| Option | Takes | About |
| --- | --- | --- |
| `id` (required) | text | Asset id such as "my-game:models/crate.glb", or a title or file name that fits only one asset |
| `title` (required) | text |  |
| `body` | text |  |
| `draft` | yes or no | Default: `true`. |

### github_release

Packs assets with their textures and attaches them to a GitHub release. A new release starts as a draft. **Sends something off this computer.** Local Lexicon only.

```
POST /api/v1/ops/github_release
```

| Option | Takes | About |
| --- | --- | --- |
| `tag` (required) | text |  |
| `ids` (required) | list, at most 500 | Asset ids |
| `title` | text |  |
| `notes` | text |  |
| `repo` | text | owner/name, when it is not the game's own repository |

## Hosted

### remotes

Hosted Lexicons this library can be pushed to. Changes nothing. Local Lexicon only.

```
POST /api/v1/ops/remotes
```

No options.

### remote_add

Connects this Lexicon to a hosted one, to use its assets here and to send yours. Give an invite link, which works once, or an address and a token. The token is best typed at the command line prompt or given as LEXICON_REMOTE_TOKEN. Local Lexicon only.

```
POST /api/v1/ops/remote_add
```

| Option | Takes | About |
| --- | --- | --- |
| `name` | text | What to call it here |
| `url` (required) | text | Its address, or a whole invite link |
| `token` | text |  |
| `insecure` | yes or no | Allow an address without https on your own private network. Default: `false`. |

### remote_remove

Forgets a hosted Lexicon and the key for it. Nothing there changes. **Replaces or removes something.** Local Lexicon only.

```
POST /api/v1/ops/remote_remove
```

| Option | Takes | About |
| --- | --- | --- |
| `name` (required) | text |  |

### remote_push

Sends the catalog, pictures and current files of your games to a hosted Lexicon. Games that others sent there stay as they are. Old versions, Blender files, the code of playables, skills and tools, and Obsidian notes go only if asked. Use dry first to see the size. **Sends something off this computer.** Local Lexicon only.

```
POST /api/v1/ops/remote_push
```

| Option | Takes | About |
| --- | --- | --- |
| `name` | text |  |
| `games` | list | Project ids to send. All of them when left out |
| `history` | yes or no | Also send old versions. Default: `false`. |
| `sources` | yes or no | Also send Blender files, and the masters and projects of sounds. Default: `false`. |
| `code` | yes or no | Also send the code and data of playables. Files that hold a key are held back. Default: `false`. |
| `toolbox` | yes or no | Also send your skills and tools. Default: `false`. |
| `notes` | yes or no | Also send the text of your Obsidian notes. Default: `false`. |
| `replace` | yes or no | Put your copy of a game in place of one that someone else sent. Admins only. Default: `false`. |
| `dry` | yes or no | Default: `false`. |

### remote_pull

Merges tags, notes, statuses and collections made on the hosted copy. The newest change to each asset wins. Local Lexicon only.

```
POST /api/v1/ops/remote_pull
```

| Option | Takes | About |
| --- | --- | --- |
| `name` | text |  |

### team_search

Finds assets in a hosted Lexicon this computer is connected to. Words and filters work as in search. See one with team_view, and bring it into a game with team_copy. Changes nothing. Local Lexicon only.

```
POST /api/v1/ops/team_search
```

| Option | Takes | About |
| --- | --- | --- |
| `query` | text |  |
| `kind` | any of `map`, `playable`, `model`, `audio`, `blend`, `material`, `texture` |  |
| `project` | list | Project ids there |
| `parts` | yes or no | Also list parts and working files |
| `limit` | whole number, from 1, up to 200 | Default: `30`. |
| `offset` | whole number, from 0 | Default: `0`. |
| `from` | text | Which hosted Lexicon, when you are connected to more than one |

### team_get

Everything a hosted Lexicon knows about one asset, as get gives for your own. Changes nothing. Local Lexicon only.

```
POST /api/v1/ops/team_get
```

| Option | Takes | About |
| --- | --- | --- |
| `id` (required) | text | Asset id such as "my-game:models/crate.glb", or a title or file name that fits only one asset |
| `version` | whole number |  |
| `from` | text | Which hosted Lexicon, when you are connected to more than one |

### team_view

The picture a hosted Lexicon keeps of an asset. Changes nothing. Local Lexicon only.

```
POST /api/v1/ops/team_view
```

| Option | Takes | About |
| --- | --- | --- |
| `id` (required) | text | Asset id such as "my-game:models/crate.glb", or a title or file name that fits only one asset |
| `from` | text | Which hosted Lexicon, when you are connected to more than one |

### team_copy

Fetches an asset from a hosted Lexicon, with the textures, code and sounds it needs, and puts it in a folder of one of your games. The reply lists what still has to be connected, and its license when one is known. Never overwrites: if a different file is already there, nothing is copied. Local Lexicon only.

```
POST /api/v1/ops/team_copy
```

| Option | Takes | About |
| --- | --- | --- |
| `id` (required) | text | Asset id such as "my-game:models/crate.glb", or a title or file name that fits only one asset |
| `project` (required) | text | Id of your game on this computer |
| `folder` (required) | text | Folder inside that game; . is the game itself |
| `version` | whole number |  |
| `recipe` | yes or no | For a map: also bring the files it was built with, and its pictures. Default: `false`. |
| `from` | text | Which hosted Lexicon, when you are connected to more than one |

### asset_files

Every file an asset needs, by fingerprint, for an app that copies it into a game. Get each one from /files/{hash}.bin. Changes nothing.

```
POST /api/v1/ops/asset_files
```

| Option | Takes | About |
| --- | --- | --- |
| `id` (required) | text | Asset id such as "my-game:models/crate.glb", or a title or file name that fits only one asset |
| `version` | whole number |  |
| `recipe` | yes or no | Default: `false`. |

## Team

### team

The members of this hosted Lexicon and their roles. A viewer looks and downloads. An editor also organizes and sends games. An admin also manages people and removes games. Changes nothing.

```
POST /api/v1/ops/team
```

No options.

### team_invite

Makes a link that lets one person in, once, within 7 days. Send it to them yourself. For someone who is a member already, the link signs them in again.

```
POST /api/v1/ops/team_invite
```

| Option | Takes | About |
| --- | --- | --- |
| `name` (required) | text, at most 40 characters |  |
| `role` | `viewer`, `editor`, `admin` | Default: `"editor"`. |

### team_cancel

Makes an invite link that was not used yet stop working.

```
POST /api/v1/ops/team_cancel
```

| Option | Takes | About |
| --- | --- | --- |
| `invite` (required) | text | Name or id |

### team_role

Makes a member a viewer, editor or admin. It counts from their next click.

```
POST /api/v1/ops/team_role
```

| Option | Takes | About |
| --- | --- | --- |
| `member` (required) | text | Name or id of a member |
| `role` (required) | `viewer`, `editor`, `admin` |  |

### team_remove

Signs a member out everywhere and ends their access. The games they sent and what they said about assets stay. **Replaces or removes something.**

```
POST /api/v1/ops/team_remove
```

| Option | Takes | About |
| --- | --- | --- |
| `member` (required) | text | Name or id of a member |

### team_key

Makes a key of your own for the Lexicon app, an agent or a script, with your role. It is shown once.

```
POST /api/v1/ops/team_key
```

| Option | Takes | About |
| --- | --- | --- |
| `label` | text, at most 60 characters | Default: `"Lexicon app"`. |

### team_key_remove

Signs one browser, app or agent out. Members can do this for their own, and admins for everyone's. **Replaces or removes something.**

```
POST /api/v1/ops/team_key_remove
```

| Option | Takes | About |
| --- | --- | --- |
| `key` (required) | text | Id of the key, from team |

### game_remove

Takes a game that was sent here out of this hosted Lexicon. The computer it came from keeps it, and its stored versions stay in case it is sent again. **Replaces or removes something.**

```
POST /api/v1/ops/game_remove
```

| Option | Takes | About |
| --- | --- | --- |
| `id` (required) | text | Project id, such as my-game |

## Notes

### notes_search

Searches the text, titles, tags and headings of your Obsidian vaults. Words are matched from their beginning; put a phrase in quotes. With no words it lists the newest notes. Changes nothing.

```
GET /api/v1/notes
POST /api/v1/ops/notes_search
```

| Option | Takes | About |
| --- | --- | --- |
| `query` | text |  |
| `vault` | text | Vault id |
| `tag` | text | Also finds nested tags such as art/trees for art |
| `limit` | whole number, from 1, up to 200 | Default: `20`. |
| `offset` | whole number, from 0 | Default: `0`. |

### note_get

The full text of a note, with its tags, the notes it links to and the notes that link to it. Changes nothing.

```
GET /api/v1/notes/{id}
POST /api/v1/ops/note_get
```

| Option | Takes | About |
| --- | --- | --- |
| `id` (required) | text | Note id such as "my-vault:Design/Trucks.md", or a title that fits only one note |

### notes_about

Notes that name an asset by its title or file name. Changes nothing.

```
GET /api/v1/assets/{id}/notes
POST /api/v1/ops/notes_about
```

| Option | Takes | About |
| --- | --- | --- |
| `id` (required) | text | Asset id such as "my-game:models/crate.glb", or a title or file name that fits only one asset |

### vaults

The Obsidian vaults that can be searched, with their size and tags. Changes nothing.

```
GET /api/v1/vaults
POST /api/v1/ops/vaults
```

No options.

### vault_add

Keeps a searchable copy of the notes in an Obsidian vault, or any folder of Markdown files. Lexicon only reads the folder. Local Lexicon only.

```
POST /api/v1/vaults
POST /api/v1/ops/vault_add
```

| Option | Takes | About |
| --- | --- | --- |
| `root` (required) | text | Full path of the vault folder |
| `name` | text | The folder name when left out |
| `id` | text |  |

### vault_remove

Takes a vault and its notes out of Lexicon. The vault folder is not touched. **Replaces or removes something.** Local Lexicon only.

```
DELETE /api/v1/vaults/{id}
POST /api/v1/ops/vault_remove
```

| Option | Takes | About |
| --- | --- | --- |
| `id` (required) | text |  |

### vault_scan

Picks up notes that were added, changed or deleted. Lexicon also does this by itself while it is open. Local Lexicon only.

```
POST /api/v1/ops/vault_scan
```

| Option | Takes | About |
| --- | --- | --- |
| `vaults` | list |  |

## Library

### whats_new

What this version of Lexicon brought, and the versions before it back to one you name. Changes nothing.

```
POST /api/v1/ops/whats_new
```

| Option | Takes | About |
| --- | --- | --- |
| `since` | text, at most 40 characters | A version, such as 1.5.0: everything after it |

### update_check

Asks GitHub whether a newer Lexicon has been released, and says what changed and how to update. It installs nothing and sends nothing about your library. Changes nothing.

```
GET /api/v1/updates
POST /api/v1/ops/update_check
```

| Option | Takes | About |
| --- | --- | --- |
| `remembered` | yes or no | Give the last answer without asking GitHub again. Default: `false`. |

### update_install

Downloads the newest Lexicon, checks it, closes Lexicon, puts the new version in place and opens it again. The library is not touched. Only the open window of the installed app can do this. **Replaces or removes something.** Local Lexicon only.

```
POST /api/v1/updates/install
POST /api/v1/ops/update_install
```

No options.

### update_auto

Turns the daily check for a newer Lexicon on or off. Local Lexicon only.

```
PUT /api/v1/updates
POST /api/v1/ops/update_auto
```

| Option | Takes | About |
| --- | --- | --- |
| `on` (required) | yes or no |  |

### scan

Reads the game folders again and stores a new version of anything that changed. Lexicon also does this by itself while it is open. Local Lexicon only.

```
POST /api/v1/scan
POST /api/v1/ops/scan
```

| Option | Takes | About |
| --- | --- | --- |
| `projects` | list |  |

### make_pictures

Reads new Blender files and draws any picture or turntable that is missing or out of date. Local Lexicon only.

```
POST /api/v1/ops/make_pictures
```

| Option | Takes | About |
| --- | --- | --- |
| `project` | text | Project id, such as my-game |

### project_add

Adds a game folder to the library and scans it. Set downloaded for a folder of assets that were bought or downloaded: it is listed apart from the games, and games that use its files say so. Lexicon only reads the folder. Local Lexicon only.

```
POST /api/v1/projects
POST /api/v1/ops/project_add
```

| Option | Takes | About |
| --- | --- | --- |
| `root` (required) | text | Full path of the game folder |
| `name` (required) | text |  |
| `id` | text |  |
| `engine` | text |  |
| `sources` | list | Folders inside it that hold assets; everything when left out |
| `code` | list | Folders that hold code |
| `history` | list | Folders of old builds, read as past versions |
| `shipped` | list |  |
| `ignore` | list | Patterns to leave out |
| `downloaded` | yes or no | The folder holds bought or downloaded assets, not a game |
| `from` | text, at most 300 characters | For downloaded assets: the store, maker or web address |
| `license` | text, at most 200 characters | For downloaded assets: such as CC0 or Fab Standard License |

### github_browse

Lists the models, Blender files, textures and sounds in a GitHub repository with their sizes, and its license, without downloading them. here marks the ones that are in the library already. Look at one with github_look, and bring the ones you want with github_import. A private repository works when the gh program is signed in. Changes nothing. Local Lexicon only.

```
GET /api/v1/github
POST /api/v1/ops/github_browse
```

| Option | Takes | About |
| --- | --- | --- |
| `repo` | text, at most 500 characters | owner/name, or the web address of the repository or of a folder in it. The one set with github_home when left out |
| `folder` | text | Only this folder and the ones in it |
| `branch` | text, at most 200 characters | A branch, tag or commit; the main one when left out |
| `fresh` | yes or no | Ask GitHub again, instead of using an answer from the last ten minutes. Default: `false`. |
| `kind` | any of `model`, `blend`, `texture`, `audio` |  |
| `query` | text, at most 200 characters | Words that must be in the path |
| `limit` | whole number, from 1, up to 20000 | Default: `500`. |
| `offset` | whole number, from 0 | Default: `0`. |

### github_home

Sets the repository that Browse GitHub opens first, and that github_browse uses when none is named. Any other repository can still be browsed. Leave repo out to have none. Local Lexicon only.

```
PUT /api/v1/github
POST /api/v1/ops/github_home
```

| Option | Takes | About |
| --- | --- | --- |
| `repo` | text, at most 500 characters | owner/name, or the web address of the repository or of a folder in it |

### github_look

Shows one asset of a GitHub repository before it is imported. It is downloaded to a temporary place, with the textures a model names, and does not join the library. Changes nothing. Local Lexicon only.

```
POST /api/v1/ops/github_look
```

| Option | Takes | About |
| --- | --- | --- |
| `repo` (required) | text, at most 500 characters | owner/name, or the web address of the repository or of a folder in it |
| `path` (required) | text | Its path from github_browse |
| `branch` | text, at most 200 characters | A branch, tag or commit; the main one when left out |
| `folder` | text | The folder it was found with, for a very large repository |
| `picture` | yes or no | false leaves the picture out. Default: `true`. |

### github_import

Downloads models, Blender files, textures and sounds from a GitHub repository, with the textures and other files a model names, and the license, and adds them to the library under Downloaded. Importing from the same repository again adds to what is there. A file that is already there stays as it is unless replace is set. Then copy_to_project puts one in a game. Local Lexicon only.

```
POST /api/v1/github
POST /api/v1/ops/github_import
```

| Option | Takes | About |
| --- | --- | --- |
| `repo` (required) | text, at most 500 characters | owner/name, or the web address of the repository or of a folder in it |
| `files` | list, at most 5000 | Paths, file names or patterns such as props/*.glb. Every model when left out, if there are 100 or fewer |
| `folder` | text | Only this folder and the ones in it |
| `branch` | text, at most 200 characters | A branch, tag or commit; the main one when left out |
| `all` | yes or no | Bring every model, even when there are more than 100. Default: `false`. |
| `also` | list, at most 60 | Patterns for other files to bring, such as textures/**, when a model does not name its textures |
| `replace` | yes or no | Put the version on GitHub in place of files that are already there. What is there now is stored first. Default: `false`. |
| `to` | text | Full path of a new or empty folder to keep them in. A folder of its own in the Lexicon folder when left out |

### project_remove

Takes a game out of the library. Its folder is not touched, and its stored versions are kept in case it comes back. **Replaces or removes something.** Local Lexicon only.

```
DELETE /api/v1/projects/{id}
POST /api/v1/ops/project_remove
```

| Option | Takes | About |
| --- | --- | --- |
| `id` (required) | text | Project id, such as my-game |

### tidy_store

Removes leftover pictures that nothing points at. Stored versions are never removed. **Replaces or removes something.** Local Lexicon only.

```
POST /api/v1/ops/tidy_store
```

| Option | Takes | About |
| --- | --- | --- |
| `dry` | yes or no | Default: `true`. |

### check_store

Checks that the files of every stored version are there. Changes nothing.

```
POST /api/v1/ops/check_store
```

No options.

## Toolbox

### toolbox

Skills and tools for making things, kept in Lexicon and not tied to one game. A skill is written instructions that teach an agent how to make something. A tool is a script, generator or program. Words match names, tags, descriptions and the text of their pages. Look here before working out how to make something. Changes nothing.

```
GET /api/v1/toolbox
POST /api/v1/ops/toolbox
```

| Option | Takes | About |
| --- | --- | --- |
| `query` | text |  |
| `type` | `skill`, `tool` |  |
| `tag` | text |  |
| `deleted` | yes or no | List deleted ones instead. Default: `false`. |

### toolbox_get

The whole page of a skill or tool, how to run it, what it needs, its files and its versions. Name a file to read that file. Anything that looks like a key is hidden. Changes nothing.

```
GET /api/v1/toolbox/{id}
POST /api/v1/ops/toolbox_get
```

| Option | Takes | About |
| --- | --- | --- |
| `id` (required) | text | Id such as "skill/low-poly-trees" or "tool/sprite-packer", or a name that fits only one |
| `file` | text | One of its files |
| `version` | whole number |  |

### toolbox_save

Stores a skill or tool, from a folder or file on this computer or from text. Give its id to change one that is here; what you leave out stays as it was, and every change to its files is a new version. Files that hold a key are refused. Local Lexicon only.

```
POST /api/v1/toolbox
PATCH /api/v1/toolbox/{id}
POST /api/v1/ops/toolbox_save
```

| Option | Takes | About |
| --- | --- | --- |
| `path` | text | Full path of its folder, of a .skill or .zip file, or of one file. Replaces all its files |
| `id` | text | The one to change |
| `type` | `skill`, `tool` | A folder with a SKILL.md is a skill when this is left out |
| `name` | text, at most 80 characters |  |
| `about` | text, at most 1024 characters | For a tool: what it does. For a skill: when to use it, unless its SKILL.md already says so |
| `text` | text, at most 500000 characters | Its page in Markdown: the instructions of a skill (SKILL.md), or how a tool works (README.md) |
| `files` | list of objects, at most 200 | Text files to add or replace. Each has: `path` (Such as scripts/pack.py), `text`. |
| `remove` | list | Files to take out of it |
| `tags` | list, at most 40 | Replaces its tags |
| `run` | text, at most 1000 characters | How to run a tool, such as python pack.py FOLDER |
| `needs` | text, at most 1000 characters | What must be installed or connected first |
| `url` | value | Its web page |
| `license` | text, at most 200 characters | For one you did not make |
| `label` | text, at most 80 characters | A name for this version |
| `note` | text, at most 2000 characters | What changed |

### toolbox_use

Copies a skill into the .claude/skills folder of a game, or of your home folder for every project, or copies a tool into a game. A file that was changed there is never replaced: only untouched copies of a stored version are brought up to date. Local Lexicon only.

```
POST /api/v1/toolbox/{id}/use
POST /api/v1/ops/toolbox_use
```

| Option | Takes | About |
| --- | --- | --- |
| `id` (required) | text | Id such as "skill/low-poly-trees" or "tool/sprite-packer", or a name that fits only one |
| `project` | text | Project id, such as my-game |
| `folder` | text | Folder inside the game. .claude/skills/NAME or tools/NAME when left out |
| `everywhere` | yes or no | Put a skill in your home folder, so every project has it. Default: `false`. |
| `version` | whole number |  |

### toolbox_restore

Makes an earlier version the newest one, or brings back a deleted skill or tool. Nothing is lost: the version before it stays too. Local Lexicon only.

```
POST /api/v1/toolbox/{id}/versions/{version}/restore
POST /api/v1/ops/toolbox_restore
```

| Option | Takes | About |
| --- | --- | --- |
| `id` (required) | text | Id such as "skill/low-poly-trees" or "tool/sprite-packer", or a name that fits only one |
| `version` | whole number |  |

### toolbox_found

Lists the agent skills in your home folder and your games, and says which are stored already, changed since, or new. Store one with toolbox_save and its path. Changes nothing. Local Lexicon only.

```
POST /api/v1/ops/toolbox_found
```

No options.

### toolbox_delete

Takes a skill or tool out of the toolbox. Copies in games stay, its versions are kept, and toolbox_restore brings it back. **Replaces or removes something.** Local Lexicon only.

```
DELETE /api/v1/toolbox/{id}
POST /api/v1/ops/toolbox_delete
```

| Option | Takes | About |
| --- | --- | --- |
| `id` (required) | text | Id such as "skill/low-poly-trees" or "tool/sprite-packer", or a name that fits only one |
