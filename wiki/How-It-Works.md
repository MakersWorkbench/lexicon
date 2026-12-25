You do not need any of this to use Lexicon. It is for the curious, and for people who want to change it.

## The pieces

- **One list of operations.** `src/ops.js` describes everything Lexicon can do. The window, command line, API and MCP server are all made from it, so none of them falls behind.
- **A library file.** `data/lexicon.db` is a SQLite database with what is known about each asset.
- **A store.** `data/store` holds every version of every file, each named by a fingerprint of its contents. The same file is stored once, however often it appears.
- **A drawing browser.** Pictures are drawn by Chrome or Edge, unseen, with the same viewer you use in the window.

## What a scan does

1. Lists the files in the game's `sources`. Files that have not changed are not read again. A file whose ending several programs share, such as `.mesh` or `.json`, is opened to see what it is. Models and textures that a browser cannot show are turned into ones it can. That happens in a separate thread with a time limit, so a damaged file cannot stop a scan.
2. Reads inside each model: parts, materials, textures, sizes.
3. Reads the code in `code`, and finds each place that names an asset.
4. Pairs models with their Blender files.
5. Follows the code to find [playables](Playables), and gathers everything each [map](Maps) uses.
6. Finds older versions in `history` folders and git.
7. Stores any version it has not seen.
8. Draws the pictures that are missing.

## Asset ids

An id is the game and the path: `my-game:models/crate.glb`. Things inside a model have ids with `~`, such as `my-game:~material/wood-1a2b3c`. A [playable](Playables) is `my-game:~play/` and the file that starts it, and so is a [map](Maps). Moving or renaming a file makes a new asset. The old one goes to **Deleted assets**.

## Versions

A version is a list of files and their fingerprints: the model and everything it needs. If any of them changes, that is a new version.

## The code

| Folder | Holds |
| --- | --- |
| `src/ops.js` | Every operation |
| `src/server.js`, `src/cli.js`, `src/mcp.js` | The three ways in: web, command line, agents |
| `src/core/` | Settings, database, file store, versions, search, notes, secrets, updates |
| `src/scan/` | Reading games: files, formats, code, Blender |
| `src/scan/readers/` | One reader for each family of engine formats. Each turns a file into a GLB or a picture |
| `src/render/` | Drawing pictures |
| `src/app.js`, `packaging/` | The desktop app, how it is built, and its install scripts |
| `src/integrations/` | S3, git and GitHub, hosted Lexicons |
| `web/` | The window and the 3D viewer |
| `wiki/` | This guide, which `guide` answers from |
| `scripts/` | Writes the reference pages |
| `test/` | Tests, on made-up games in temporary folders |
| `assets/brand/` | Logo, name and header |

## Changing it

```
npm test
npm run docs
```

`npm run docs` writes the three reference pages from `src/ops.js`. A test fails if they are out of date.

To add a feature, add an operation. It then has a command, an API address, an MCP tool and a place in the reference, with nothing more to do.

Contributions are welcome. See [CONTRIBUTING](https://github.com/MakersWorkbench/lexicon/blob/main/CONTRIBUTING.md).
