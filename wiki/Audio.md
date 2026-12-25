Lexicon keeps the sound effects, music, voices and ambience of your games, next to the models. Each one has versions, tags, notes and collections like any other asset.

![Sounds in the library](images/audio.webp)

## Add your sounds

Lexicon finds the audio of a game by itself, in the folders listed under `sources` in that game's settings.

1. Save the sound inside the game, such as in `public/sfx`. Put masters and projects in a folder of the game too, such as `art/music`.
2. If that folder is not in `sources`, add it. See [Adding Games](Adding-Games#every-setting-for-a-game).
3. Lexicon scans by itself while it is open. To do it now, run `lexicon scan my-game`.

A folder holding only masters is worth adding: it is how a finished track is traced back to where it was made. Masters can be large, and each version is stored, so check your disk space first.

Music you bought or downloaded can go under [Downloaded](Adding-Games#downloaded-assets), with its license.

## Listening

Choose **Audio** in the list on the left. Point at a sound and choose the play button to hear it without opening it. One sound plays at a time.

Open a sound to see its whole waveform.

- **Click or drag** the waveform to move through it.
- **Space** plays and pauses. The left and right arrow keys move when the waveform is selected.
- **Loop** repeats it. If the file has loop points, only the part between them repeats.
- **Volume** changes only how loud Lexicon plays. It does not change the file, or the sound settings of your computer.

![A piece of music](images/sound.webp)

## What it tells you

| Detail | Meaning |
| --- | --- |
| Length, channels, sample rate, format | Read from the file |
| Loudness | How loud people hear it, in LUFS. Two sounds with the same number sound about equally loud |
| Peak | The highest point, in dB. Close to 0 is as loud as a file can go |
| Silence at start | How long before anything is heard. A sound effect that starts late feels slow |
| Loops between | The loop points stored in the file |

## Categories

Every sound is a **sound effect**, **music**, **voice**, **ambience**, **interface sound** or **music project**. Lexicon looks at the nearest folder that says what it holds, such as `music`, `sfx` or `voice`. If no folder does, it uses the file name, and then the length.

## Where it is played

Games often put a sound's name together while they run, as in `sfx/${name}.mp3`. Lexicon follows that: it finds the code that loads from the folder, then looks for the name in your code, with or without a number at the end. A sound that nothing plays is marked **unused**.

## Masters and projects

What the game loads is usually a small copy of a larger master. When names match, Lexicon links them:

- `night-drive.ogg` in the game
- to `night-drive-master.wav`
- to `night-drive.scsession`, the project it was made in

A master or project that something was made from is marked **source**, not unused. If a link is wrong or missing, open the sound and choose **Change** or **Link its master or project**, or use `lexicon link-source`.

A music project is one asset, together with the recordings it names. A new recording is a new version of the project.

To set a link yourself, give the sound and then its master:

```
lexicon link-source my-game:public/music/night-drive.ogg my-game:art/music/night-drive-master.wav
```

## Versions

Export a sound again and Lexicon stores a new version at its next scan. The old one stays. On the **Versions** tab you can listen to an earlier version, see how length, loudness and size changed, or restore it. See [Versions](Versions).

```
lexicon compare-versions my-game:public/sfx/crash.mp3 1 2
```

## Use a sound in another game

On the **Share** tab, choose **Copy to another game**, then the game and a folder. A file that is already there is never replaced.

```
lexicon copy my-game:public/sfx/crash.mp3 other-game public/sfx
```

Only that sound is copied. Copy its master as well if you want to change it there. The sounds of a [playable](Playables) or a [map](Maps) come along with it.

## With an agent

An agent that is [connected to Lexicon](MCP-and-Agents) can search your sounds, look at waveforms, check loudness and trace a sound to its master. It cannot hear them, so let it narrow the list and then listen yourself. Try asking:

- *Do we already have an explosion under two seconds?*
- *Which of my engine loops are much louder than the others?*
- *Which sounds in this game does nothing play?*

## Problems it finds

- **Silent:** there is nothing to hear in the file
- **Late sound:** a short sound the game plays starts with more than 80 ms of silence
- **Will not open:** the file is damaged, or is not what its ending says
- **Unused** and **duplicate**, as for other assets

## Sharing with a hosted Lexicon

A push to a [hosted Lexicon](Local-and-Hosted) leaves masters and music projects out unless you add `--sources`.

## From the command line, a script or an agent

```
lexicon find explosion --kind audio
lexicon find --kind audio --category music --sort longest
lexicon view "Night drive"
```

`view` draws the waveform, and `compare` puts several on one sheet. [File Formats](File-Formats#sounds-and-music) lists every kind of file, and [How It Works](How-It-Works#how-audio-is-read) says how sounds are read and matched.
