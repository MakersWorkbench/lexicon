The **Used in** tab answers one question: what would notice if this changed?

![Used in](images/used-in.webp)

## What it shows

- **Places in the game:** each line of code, scene or data that names the asset. Choose a line to open it in your editor.
- **Models and materials that depend on it:** for example, every model that uses a texture.
- **Build scripts that mention it:** such as a Blender export script.
- **In your notes:** notes that name it, if you have added a [vault](Notes-and-Obsidian).
- **Other copies:** the same file elsewhere, and the builds it shipped in.

## How Lexicon knows

It reads your code and data files and looks for the asset's path and file name, including names built from a folder and a file, and names that are imported. It also follows what is inside models: which materials they have and which textures those use.

It reads JavaScript, TypeScript, C#, Lua, GDScript, Razor, CSS, HTML, Python, JSON, TOML, and scene and material files.

## What it cannot know

If your code builds a name as the game runs, such as `'level' + n + '.glb'`, no reader can be sure what that means. Lexicon may then call an asset unused when it is used. Check before you delete.

If something is marked unused and should not be, make sure `code` in the game's [settings](Adding-Games) covers the folder that uses it.

## From the command line, a script or an agent

```
lexicon usage <id>
```

Agents are told to check this before they change an asset.
