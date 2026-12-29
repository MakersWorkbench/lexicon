You do not need any of this to use Lexicon. It is for the curious, and for people who want to change it.

## The pieces

- **One list of operations.** `src/ops.js` describes everything Lexicon can do. The window, command line, API and MCP server are all made from it, so none of them falls behind.
- **A library file.** `data/lexicon.db` is a SQLite database with what is known about each asset.
- **A store.** `data/store` holds every version of every file, each named by a fingerprint of its contents. The same file is stored once, however often it appears.
- **A drawing browser.** Pictures are drawn by Chrome or Edge, unseen, with the same viewer you use in the window.

## What a scan does

1. Lists the files in the game's `sources`. Files that have not changed are not read again. A file whose ending several programs share, such as `.mesh` or `.json`, is opened to see what it is. Models and textures that a browser cannot show are turned into ones it can. That happens in a separate thread with a time limit, so a damaged file cannot stop a scan.
2. Reads inside each model: parts, materials, textures, sizes. For a [sound](Audio), it reads the length, channels and loop points.
3. Reads the code in `code`, and finds each place that names an asset.
4. Pairs models with their Blender files, and sounds with their masters and projects.
5. Follows the code to find [playables](Playables), and gathers everything each [map](Maps) uses.
6. Finds older versions in `history` folders and git.
7. Stores any version it has not seen.
8. Draws the pictures that are missing.

## How audio is read

- **Facts** such as length, channels and loop points come from the start of the file, so nothing is decoded during a scan.
- **Loudness, peak and the waveform** are worked out later by the drawing browser, which decodes the sound. Loudness follows the ITU-R BS.1770 standard. AIFF files are turned into WAV first, because browsers cannot play them.
- **Use in code** is found by file name. If the code puts the name together, Lexicon takes the names in your code and tries them with and without a number at the end or a word such as `loop_` in front. It only does this near code that loads from a sound folder.
- **Masters** are matched by name, after words such as `-master` are left off. A WAV, AIFF or FLAC master is preferred to a project, and the master then points to the project.
- **Recordings** that a music project names become part of that project's version, so they are stored with it and not listed one by one.

## How maps are read

A [map](Maps) starts from one code file. Lexicon follows its imports, then gathers every file that code loads. Names put together by the code are matched with the files in that folder. The place, sources, licenses and tips are what you or an agent wrote down, and are kept in `config.json`. All of it together makes one version.

## How something procedural is kept

A [procedural](Procedural) map or thing starts from one code file, and its files are gathered the same way. The seed, settings and results are what you or an agent wrote down. They are kept in `config.json`, and are part of its version. Lexicon reads the code but never runs it.

## How GitHub is read

[Browse GitHub](Import-from-GitHub) asks GitHub for the list of files at the newest commit, and picks out the kinds Lexicon knows. Files are downloaded only when a picture is needed, when you open one, or when you bring it in.

- **Small pictures** are made three at a time for the cards you can see, for assets up to 25 MB. They and what you open are in `data/cache/github` for a week.
- **What a model needs** is found by reading the model. The files it names are downloaded beside it, in the same folders as in the repository.
- **The commit** is written down, so you know which state of the repository your files came from.

## Asset ids

An id is the game and the path: `my-game:models/crate.glb`. Things inside a model have ids with `~`, such as `my-game:~material/wood-1a2b3c`. A [playable](Playables) is `my-game:~play/` and the file that starts it, and so is a [map](Maps) or something [procedural](Procedural). Moving or renaming a file makes a new asset. The old one goes to **Deleted assets**.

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
| `src/integrations/` | S3, git, GitHub imports, cloud drives, hosted Lexicons |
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
