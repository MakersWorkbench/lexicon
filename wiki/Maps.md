A map is a place from one of your games, kept whole so you can use it again: a city, a canyon, a sky or a race track. Lexicon keeps its land, buildings, textures and code together, along with where it is, where its data came from, and how it was built.

![Maps in the library](images/maps.webp)

## What a map holds

| Part | What it is |
| --- | --- |
| Files | The code that draws the place, and every model, texture, land file and sound it loads |
| The place | Where it is, its size, its scale and its setting, such as city or canyon |
| Sources and licenses | Where the data and art came from, the license of each, and the credit you must show |
| Recipe | The scripts and Blender files that built it, and the steps in order |
| Source data | Large downloads, such as a city survey. Lexicon lists them with their size and how to get them again, but does not store them |
| Pictures | Screenshots from the game. The first one is the cover |
| Tips | What someone should know to use it in another game |

Only the files are needed. Fill in the rest as you go.

## Make one

A map starts from the code file that draws the place, such as `src/tokyo.ts`. It works best when each place has a file of its own.

### In the window

1. Open the place under **Playables**. If it is not there, use the command line or an agent.
2. On the **Code** tab, choose **Make it a map**.
3. Say what it is, where it is, its size, its scale and its setting. Choose **Save**.

It moves to **Maps** on the left, and keeps the versions it already had. The window cannot add sources, pictures or a recipe. Use the command line or an agent for those.

### With an agent

This is the easiest way to fill in everything, because an agent can read your code, notes and build scripts. Ask an agent that is [connected to Lexicon](MCP-and-Agents):

> Add the Tokyo level in my-game to Lexicon as a map. Write down its sources and licenses, how it was built, and some pictures.

Check the licenses it writes down. An agent can only repeat what your notes and files say.

### On the command line

```
lexicon map-save --project my-game --entry src/tokyo.ts --title "Tokyo at Night" --place "Shibuya, Tokyo, Japan" --size "5 by 7.4 km" --setting city
```

For everything at once, write a file and send it in. This is `tokyo.json`:

```json
{
  "project": "my-game",
  "entry": "src/tokyo.ts",
  "title": "Tokyo at Night",
  "about": "Central Tokyo on a wet neon night.",
  "setting": "city",
  "place": "Shibuya, Tokyo, Japan",
  "size": "5 by 7.4 km",
  "scale": "1 unit is 1 metre",
  "sources": [
    {
      "what": "Buildings and streets",
      "from": "Project PLATEAU",
      "url": "https://www.mlit.go.jp/plateau/",
      "license": "CC BY 4.0",
      "credit": "Project PLATEAU, MLIT Japan (CC BY 4.0)"
    }
  ],
  "recipe": ["art/tokyo/*.py", "art/tokyo/*.blend"],
  "steps": ["python art/tokyo/fetch.py", "python art/tokyo/build.py"],
  "raw": [{ "path": "art/tokyo/data", "get": "python art/tokyo/fetch.py" }],
  "credits": ["art/tokyo/CREDITS.md"],
  "pictures": ["shots/tokyo-1.jpg", "shots/tokyo-2.jpg"],
  "tips": ["Serve the public folder at the root of the site."]
}
```

```
lexicon api map_save - < tokyo.json
```

That line is for a Mac, Linux or Command Prompt. In PowerShell, use `Get-Content tokyo.json -Raw | lexicon api map_save -`.

Paths are inside the game's folder. In `recipe`, `*` matches within one folder, `{a,b}` matches either, and a pattern that starts with `!` leaves files out.

The answer says how many files of each sort it holds, what it could not work out (`unclear`), and anything to fix (`problems`). [MCP Reference](MCP-Reference#map_save) lists every input.

A map that your code makes from a seed can also keep its settings and good seeds. See [Procedural](Procedural).

## Check that nothing is missing

Look at the **Code** tab, or run `lexicon show <id>`. Then [copy it](#use-it-in-another-game) to an empty project and run it. That is the only sure test.

Lexicon follows imports and file names in the code. It also works out names the code puts together while it runs, such as `` `/tex/${name}_c.webp` ``, by matching them with the files in that folder and the words in the code.

If it cannot tell, **Problems** shows **Missing file** for the map. Add the file yourself:

```
lexicon map-save <id> --add public/tex/rock.webp
lexicon map-save <id> --leave src/menu.ts
```

When one map uses a bit of another map's code, only that code comes along. The other place's models and textures do not.

## Look at one

![A map open in the window](images/map.webp)

- **Place:** the facts, pictures, sources and licenses, recipe and source data. Choose a picture to see it large. **Change these** corrects the facts.
- **Code:** every file, sorted by what it is.
- **Connect:** what it needs from the game around it.
- **Versions:** every stored version. See [Compare and restore](Playables#compare-and-restore).

To find maps, choose **Maps** on the left, or search for `kind:map tokyo` or `kind:map category:canyon`. Place names, sources and settings are searched too.

## Use it in another game

On the **Share** tab, choose **Copy to another game**, then the game and a folder. Tick **Also copy the files it was built with** if you want to change the map and build it again.

```
lexicon copy <id> other-game maps/tokyo
lexicon copy <id> other-game maps/tokyo --recipe
```

The files keep their places beside each other. A file that is already there is never replaced: if a different one is in the way, nothing is copied.

A page called `MAP-<name>.md` goes with it. It has the place, the credits, the tips, how the first game starts the map, and what to install. **Download** makes a zip of the same things.

Then connect it:

1. Install the packages it lists.
2. Serve its files where the code looks for them. If the code asks for `/tex/rock.webp`, the copied `public` folder has to be the root of the site.
3. Start it the way the page shows.
4. Add what belonged to the old game, such as the sun, the sky, glow effects and movement.
5. Show the credits.

## Licenses

A license is about the data and art, not only your own work. Real map data often asks for a credit that players can see.

- Copies and downloads always include the credits and any credit files.
- **Problems** shows **No license** when a map has no sources, or a source has no license written down. Find out before you publish.
- Lexicon keeps what you write. It does not check that a license is right, or that you follow it.

## Versions, backups and hosting

A changed file, land, texture, picture or recipe is a new version. So is a changed script that built it. **Restore** leaves files that the rest of the game shares as they are, unless you tick the box.

- An [S3 backup](S3-Storage#back-up-every-version) includes the code and recipe.
- `lexicon push` sends the facts, pictures and art to a [hosted Lexicon](Local-and-Hosted), but leaves out the code and recipe unless you add `--code`.
- Source data is never stored, copied or sent. Keep your own copy if it could disappear from where you got it.

## Turn it back

```
lexicon map-save <id> --plain
```

It becomes a playable again and forgets the facts. The game's files and the stored versions stay.

## What it does not do

- **It does not convert between engines.** A Three.js map needs a Three.js game. For another engine, use its models and land data, and write the drawing code again.
- **You cannot walk around a map inside Lexicon.** You see its pictures and read its code.
- **It does not take the first game out of the code.** If a race course or a score is mixed into the map's code, that comes along. Ignore it, or remove it from your copy.

Your facts are kept in `config.json`, in the `map` part of an entry under [`playables`](Adding-Games#every-setting-for-a-game).
