Something procedural is made by code from a seed and some settings: an island, a dungeon, a tree, a rock, a building. Lexicon keeps the code whole, with how to make one, what each setting does, and the results you liked.

**Lexicon never runs the code.** It stores it, shows it, and copies it to other games. You make new ones in your game.

![An island generator with its seed, settings and kept results](images/procedural.webp)

## What it keeps

| Part | What it is |
| --- | --- |
| Files | The code that makes it, and every file that code loads |
| Make one | The line of code that starts it, such as `new Island({ seed, size })` |
| Seed | The one it normally uses, and whether the same seed always makes the same result |
| Settings | The name of each, its usual value, the lowest and highest, and what it changes |
| Results worth keeping | A name, a seed, the settings that were different, and a picture |

Only the code file is needed. Add the rest as you go.

## Add one

The code has to be in a [game you added](Adding-Games). It works best when each generator has a file of its own.

1. Choose **Add** beside **Procedural** in the list on the left.
2. Say whether it makes **a map** or **a thing**. A map is a whole place, and also gets everything on the [Maps](Maps) page. A thing is anything smaller.
3. Choose the game, and give the code file, such as `src/island.js`.
4. Fill in what you know about the seed and settings, and choose **Add**.

If Lexicon already lists it under Maps or Playables, open it there, and choose **It is procedural** on the **Code** tab.

### With an agent

An agent that is [connected to Lexicon](MCP-and-Agents) can read the settings from your code:

> Add the island generator in my-game to Lexicon as a procedural map. Write down its settings and what each one does.

### On the command line

```
lexicon procedural-save --project my-game --entry src/island.js --as map --title "Palm Island" --seed 7
```

For settings and results, write a file and send it in. This is `island.json`:

```json
{
  "project": "my-game",
  "entry": "src/island.js",
  "as": "map",
  "title": "Palm Island",
  "category": "island",
  "call": "new Island({ seed, size, biome }).build(scene)",
  "seed": "7",
  "repeats": true,
  "settings": [
    { "name": "size", "value": 400, "from": 100, "to": 2000, "about": "Metres across" },
    { "name": "biome", "value": "palm", "choices": ["palm", "pine"] }
  ],
  "keep": [
    { "name": "Twin bays", "seed": "42", "settings": { "size": 900 }, "picture": "shots/island-42.png" }
  ]
}
```

```
lexicon api procedural_save - < island.json
```

That line is for a Mac, Linux or Command Prompt. In PowerShell, use `Get-Content island.json -Raw | lexicon api procedural_save -`.

## Keep a good result

When a seed makes one you like, save a screenshot inside the game folder. Then open the **Procedural** tab and choose **Keep a result**. Give it a name, the seed, and any setting that was not at its usual value.

The first picture becomes the cover. **Copy settings** copies the seed and every setting as JSON, ready to paste into your code.

## Find them

Choose **Maps and things** on the left, or search for `tag:procedural`. The names of settings and kept results are searched too.

## Use one in another game

On the **Share** tab, choose **Copy to another game**. All its code goes along, with a page that has the line that makes one, the settings and the kept results. Then connect it as the page says. Nothing is converted between engines.

## A script that is not part of a game

A script that you run by itself, such as a Blender or Python generator, fits better under [Skills and Tools](Skills-and-Tools).

## Stop treating it as procedural

```
lexicon procedural-save <id> --plain
```

It forgets the seed, settings and results. The map or playable, its code and its versions stay.
