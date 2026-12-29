**Add** beside Games needs only a name and a folder. Lexicon then guesses the rest. The settings on this page help it find more, skip what does not matter, and understand how your game is laid out.

## Add a game

In the window, choose **Add** beside Games. Or:

```
lexicon project-add "C:/Games/My Game" "My Game" --sources models,textures --code src
```

Lexicon recognizes projects made with Unity, Unreal, Godot, Roblox, s&box, Source, Three.js, PlayCanvas, Babylon.js, Phaser, PixiJS, Cocos Creator, Defold, GameMaker, Stride, Flax, CryEngine, O3DE, Bevy, libGDX, jMonkeyEngine, Panda3D, MonoGame, LÖVE, Construct and RPG Maker. The engine is a label, and helps Lexicon skip folders the engine fills by itself. Any other folder with [supported files](File-Formats) works too.

## What each engine needs

Choose the project's own folder, the one you open in the engine. Most need nothing more.

| Engine | Folder to add | Good to know |
| --- | --- | --- |
| Unity | The one with `Assets` and `ProjectSettings` | Set **Edit, Project Settings, Editor, Asset Serialization** to **Force Text**, which is Unity's usual setting. Keep the `.meta` files |
| Unreal | The one with the `.uproject` | Models and materials show the small picture Unreal saved in them. Keep your `.fbx` files in the project too, to turn models around in 3D |
| Godot | The one with `project.godot` | Scenes with models in them are assets too |
| Roblox | Your Rojo project, or a folder of `.rbxl`, `.rbxm` or exported models | Meshes stored on Roblox show as boxes unless you save them beside the place as `<id>.mesh`. Models are also matched to code by instance name |
| Source | The one with `gameinfo.txt` | Unpack `.vpk` files first. A model needs its `.vvd` and `.vtx` files beside it |
| s&box | The one with the `.sbproj` | Set `assetRoot` to `Assets` if paths are not found |
| PlayCanvas | A project you downloaded or exported | Projects that live only in the online editor must be downloaded first |
| Cocos Creator | The one with `assets` and `settings` | Keep the `.meta` files |
| CryEngine, O3DE, jMonkeyEngine | The project folder | Compiled models are listed without a picture. Their source models show in 3D |
| Everything else | The project folder | |

## Downloaded assets

Keep assets you bought or got for free apart from your own. In the window, choose **Add** beside Downloaded, and give a name and the folder. Unzip packs first. Where it came from and the license are optional, and are shown with every asset in the pack. Or:

```
lexicon project-add "C:/Assets/City Pack" "City Pack" --downloaded --from "https://example.com/city-pack" --license "CC0"
```

For models on GitHub, Lexicon can do the download too. See [Import from GitHub](Import-from-GitHub).

**All downloaded** shows everything that came from somewhere else, in packs and in games. An asset in a game counts as downloaded when:

- it is the same file as one in a pack you added. Its page then names the pack and its license
- it is in a folder with a name such as `third-party`, `marketplace`, `downloaded`, `megascans`, `polyhaven`, `kenney` or `quaternius`
- it is in a folder the game's `downloaded` setting names, such as `["Assets/Store/**"]`
- you gave it the tag `downloaded`

A file that was changed after it was copied is no longer the same file, so tag it or name its folder. The buttons under the search bar switch between **Downloaded** and **Your own**.

Lexicon does not report assets in a pack as unused, duplicated or without a Blender file. The license is what you typed: check the store's own terms before you publish.

## Change a game's settings

Settings are in `config.json` in the Lexicon folder. Edit it with any text editor. Lexicon picks up the change by itself; run `lexicon scan` to apply it at once.

```json
{
  "projects": [
    {
      "id": "my-game",
      "name": "My Game",
      "engine": "Three.js",
      "root": "C:/Games/My Game",
      "sources": ["public", "art"],
      "code": ["src", "tools", "index.html"],
      "history": ["builds"],
      "shipped": ["dist"],
      "ignore": ["art/references/**"]
    }
  ]
}
```

Use `/` in paths, on Windows too. Everything except `root` is relative to the game's folder.

## Every setting for a game

| Setting | What it does |
| --- | --- |
| `id` | Short name used in asset ids. Do not change it later: tags and versions are kept under it |
| `name` | The name shown |
| `engine` | A label |
| `root` | Full path of the game's folder |
| `sources` | Folders that hold assets. Empty means the whole game |
| `code` | Folders and files that hold code, scenes and data, used to find where assets are used |
| `history` | Folders of old builds. Files in them become past versions, not separate assets |
| `shipped` | Folders of finished builds. Lexicon notes that an asset shipped there, and does not list it twice |
| `ignore` | Patterns to leave out |
| `assetRoot` | The folder that asset paths in your code start from, such as `Assets` in s&box |
| `categories` | Your game's own words for its [categories](Search-and-Tags#categories) |
| `downloaded` | `true` when the folder is a pack of [downloaded assets](#downloaded-assets). For a game, patterns for the folders that hold some, or `false` to stop Lexicon guessing from folder names |
| `from`, `license` | For a pack: where it came from, and its license |
| `github` | For a pack [from GitHub](Import-from-GitHub): the repository, and the commit last imported from. Lexicon writes this |
| `skins` | Rules that say which textures a model can wear. See [Skins and Liveries](Skins-and-Liveries#a-rule-for-texture-files) |
| `kits` | Patterns for files that hold a set of separate pieces. The viewer spreads them out |
| `playables` | Your corrections to its [playables](Playables#make-or-correct-one). Each has an `entry` file, and may have `title`, `add`, `leave`, `picture`, `hide`, `variant` when one file runs two, `map` with the facts of a [map](Maps), and `procedural` with the seed and settings of something [made by code](Procedural) |
| `facing` | Turns models that face the wrong way, such as `{ "models/cars/**": 180 }`, in degrees |
| `robloxIds` | A JSON file of model names and their Roblox asset ids |
| `adapter` | A small script for games that keep looks in code. See below |

In patterns, `*` matches within one folder, `**` matches any folders, and `{a,b}` matches either.

A `categories` example. Your words are tried before Lexicon's own:

```json
"categories": {
  "booth": ["booth", "midway", "ring toss"],
  "character": ["keeper", "beaver"]
}
```

## Adapters

Most games never need one. If yours sets colors, names or skins in code, Lexicon cannot see them in the files. An adapter reads them for it.

Make `adapters/my-game.js` in the Lexicon folder, and set `"adapter": "my-game"`:

```js
export default function (project) {
  return {
    // Extra facts about a model. `path` is relative to the game's folder.
    model(path) {
      if (path !== 'models/truck.glb') return null;
      return {
        title: 'Big Truck',
        about: 'The first truck players get',
        category: 'vehicle',
        looks: { Paint: { color: [0.8, 0.1, 0.1], rough: 0.3, metal: 0, coat: 1 } }
      };
    },
    // Skins for a model. `files` is a Map of every file Lexicon found.
    skins(path, files) {
      if (path !== 'models/truck.glb') return [];
      return [{ name: 'Race day', source: 'sheet', maps: [{ material: 'Paint', slot: 'color', path: 'paint/race.png' }] }];
    }
  };
}
```

In `looks`, colors are linear, from 0 to 1. You can also give `opacity`, `emissive` and `glow`.

**An adapter is a program that runs as you.** Use only ones you wrote or have read.

## Remove a game

```
lexicon project-remove my-game
```

The game's folder is not touched. Its stored versions are kept in case you add it again.
