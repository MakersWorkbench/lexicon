Press `/` and type. Search looks at names, tags, folders, part names, material names and your notes on each asset. The best match comes first.

## It understands what you meant

- **Typos:** `gizom` finds `gizmo`. Lexicon says when it has done this.
- **Plurals:** `trucks` finds `truck`.
- **Other words for the same thing:** `lorry` finds trucks, `stone` finds rocks, `shiny` finds glossy materials.
- **Joined words:** `paperpunch` finds `Paper punch`.
- **Small words:** `a`, `the`, `with` and others like them are skipped, so you can type a whole phrase.
- **Too many words:** if nothing has all of them, you get what has the most, and a note saying so.

## Being exact

| Type | Finds |
| --- | --- |
| `"paper punch"` | Exactly that phrase |
| `truck -wheel` | Trucks, without anything that mentions a wheel |
| `tag:vehicle` | Anything with that tag |
| `kind:model` | One kind: `model`, `playable`, `map`, `audio`, `blender`, `material` or `texture` |
| `game:storm` | One game, by any part of its name |
| `category:building` | One category |
| `status:approved` | One status |
| `format:glb` | One file type |
| `part:wheel` | Models with a part of that name |
| `material:chrome` | Models with a material of that name |
| `is:unused` | Also `is:used`, `is:favorite`, `is:animated`, `is:downloaded` |

Mix them: `tag:vehicle -tanker kind:model`. To find what your code makes from a seed, search for `tag:procedural`, or for the name of a setting or a kept result.

## Every asset has tags

Lexicon tags every asset by itself, from what the asset is. You see them in gray on the asset's page. Choose one to find everything else that has it.

| Asset | Examples of automatic tags |
| --- | --- |
| Anything | Its kind, category, file type, and useful words from its name and folders |
| Models | `low poly`, `high poly`, `animated`, `rigged`, `textured`, `has skins` |
| Playables | `playable`, `working code`, `has tests`, `3d` |
| Maps and things [made by code](Procedural) | `procedural` |
| Sounds and music | `sound effect`, `music`, `voice`, `loop`, `mono`, `stereo`, `short`, `long`, `master` |
| Materials | A color such as `red` or `brown`, `metallic`, `glossy`, `matte`, `transparent`, `glowing` |
| Textures | `normal map`, `color map`, `roughness map`, and size as `1k`, `2k`, `4k` or `8k` |

`low poly` means under 5,000 triangles, and `high poly` means over 100,000. A `short` sound is under 2 seconds, and a `long` one is a minute or more.

Automatic tags follow the asset. If a model gains an animation, it gains the tag. The tags you add are kept apart, shown first, and count for more in search. See [Organizing](Organizing) for adding your own.

## Categories

Lexicon also gives most assets one category, such as vehicle, character, building, nature, weapon, furniture or prop. It works this out from names and folders. To teach it your game's own words, use `categories` in [Adding Games](Adding-Games#every-setting-for-a-game), then scan the game again.

In the window, **Categories** in the list on the left shows them for whatever you are looking at. **Uncategorized** holds the rest.

## Parts and working files

Lists show the assets you would pick for a game. These are left out:

- Materials and textures inside a model. They are on the model's page.
- The separate images of a texture set. The finished material is in the list.
- Raw bakes, and images a tool named with a code.
- Anything tagged `working file`. Give that tag to drafts, test exports and bakes.

The **Parts and working files** button under the search bar shows them, with how many there are. They also show when you open a collection, search for `tag:"working file"`, or when nothing else matches. A favorite is never left out.

## Narrowing and sorting

The buttons under the search bar narrow the list. The menu beside the search bar sorts by best match, last changed, newest, name, largest file, most triangles or longest sound.

## From the command line, a script or an agent

```
lexicon find "red truck" --kind model
lexicon find "tag:vehicle is:unused"
lexicon find truck --json
lexicon find wood --parts
curl "http://localhost:4747/api/v1/assets?query=red+truck&kind=model"
```

The answer includes `facets`: how many results fall in each game, category and tag, and `hidden`: how many parts and working files were left out. Add `parts=true` to get them. When a typo was corrected, `corrected` says how. Your design notes have their own search. See [Notes and Obsidian](Notes-and-Obsidian).
