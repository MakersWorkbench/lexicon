# Contributing

Bug reports, ideas and pull requests are welcome.

## Set up

```
git clone https://github.com/MakersWorkbench/lexicon.git
cd lexicon
npm install
npm test
```

You need Node.js 24 or newer, and Chrome or Edge. The tests make small games in temporary folders. They never touch your library.

## How it is put together

`src/ops.js` lists everything Lexicon can do. Add an operation there and it gets a command, an API address, an MCP tool and a place in the reference pages. [How It Works](https://github.com/MakersWorkbench/lexicon/wiki/How-It-Works) explains the rest.

## Build the apps

`node packaging/build.js win-x64` builds one app into `dist`. Without a name it builds all of them, which works best on Linux or macOS because the files must be marked as programs. A tag such as `v1.2.0` makes GitHub build, install and test them on every system, then publish the release.

## Before a pull request

- `npm test` passes, with a test for what you changed.
- `npm run docs` has been run, if you changed an operation.
- The page in `wiki/` that covers it is up to date. The GitHub wiki is published from that folder.
- No keys, private paths or game assets are in the change.
- Anything that replaces files, or sends something off the computer, is marked `danger` or `outside`, so people are asked first.

By contributing, you agree that your work is under the [Apache 2.0 license](LICENSE).
