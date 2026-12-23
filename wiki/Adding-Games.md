**Add** beside Games needs only a name and a folder. Lexicon then guesses the rest. The settings on this page help it find more, skip what does not matter, and understand how your game is laid out.

## Add a game

In the window, choose **Add** beside Games. Or:

```
lexicon project-add "C:/Games/My Game" "My Game" --sources models,textures --code src
```

Lexicon recognizes Three.js, PlayCanvas, Babylon.js, s&box, Roblox (Rojo), Godot, Unity and Unreal projects. The engine is only a label, except that Roblox models are also matched to code by instance name. Any folder with [supported files](File-Formats) works.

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
| `skins` | Rules that say which textures a model can wear. See [Skins and Liveries](Skins-and-Liveries#a-rule-for-texture-files) |
| `kits` | Patterns for files that hold a set of separate pieces. The viewer spreads them out |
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
