Lexicon keeps the sound effects, music, voices and ambience of your games, next to the models. Each one has versions, tags, notes and collections like any other asset.

![Sounds in the library](images/audio.webp)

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

## Problems it finds

- **Silent:** there is nothing to hear in the file
- **Late sound:** a short sound the game plays starts with more than 80 ms of silence
- **Will not open:** the file is damaged, or is not what its ending says
- **Unused** and **duplicate**, as for other assets

## Making sure everything is found

Lexicon reads the folders in a game's `sources`. If masters or projects are in another folder, add it. See [Adding Games](Adding-Games#every-setting-for-a-game). Masters can be large, and each version is stored, so check your disk space first.

A push to a [hosted Lexicon](Local-and-Hosted) leaves masters and music projects out unless you add `--sources`.

## From the command line, a script or an agent

```
lexicon find explosion --kind audio
lexicon find --kind audio --category music --sort longest
lexicon view "Night drive"
```

`view` draws the waveform, and `compare` puts several on one sheet. [File Formats](File-Formats#sounds-and-music) lists every kind of file.
