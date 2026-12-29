Lexicon tells you when a new version is out, and the app can install it for you. It never installs one without asking.

## Checking

- **By itself:** once a day while it is open. When there is a new version, **Check for updates** at the bottom left changes to **Update to** and the number. The app also shows what changed, with **Update now** and **Update later**. Later hides that for a day.
- **Whenever you like:** choose **Check for updates**, or run `lexicon updates`.

Either way you see what changed and how to update.

The check asks GitHub for Lexicon's newest release. It sends nothing about you, your computer or your library.

## What's new

The first time you open Lexicon after an update, a window shows what the new version brought, and every version you skipped. It opens once. **What's new** in the list on the left opens it again, and `lexicon whats-new` prints it.

![What is new in this version](images/whats-new.webp)

On a hosted Lexicon, each person sees it once in their own browser.

## Turning the daily check off

Choose **Check for updates** and clear **Check once a day by itself**. Or run:

```
lexicon update-auto false
```

On a server, set `LEXICON_UPDATES=off`. You can still check by hand.

## Installing an update

**The app:** choose **Update now**. Lexicon downloads the new version and checks it while you keep working. Then it closes, puts the new version in place and opens again. If the new version does not start, the one you had is put back.

An agent that uses Lexicon has to be closed first, and Lexicon tells you if one is. You can also close Lexicon and run the [install command](Getting-Started#install) again. Either way only the app is replaced. Your library is in a folder of its own.

For the other ways, close Lexicon first, and any agent that uses it.

**From the code, with git:** run this in the Lexicon folder:

```
git pull
npm install
```

**From the code, as a zip:** download the new one and copy it over your folder. Then run `npm install`.

Your games, tags and versions are in `config.json`, `adapters` and `data`. Updates do not touch them. Even so, a backup of `data` first is a good habit.

### Moving from the code to the app

Install the app and open it once, then close it. Copy `config.json`, `adapters` and `data` from your old folder into `Lexicon` in your user folder, replacing what is there. If agents use Lexicon, connect them again.

**On Railway,** sync your fork on GitHub and Railway deploys it. **With Docker,** run `git pull`, then `docker compose up -d --build`. The library is on its volume and stays.

If you use Lexicon with an agent, restart the agent too, so it starts the new version.
