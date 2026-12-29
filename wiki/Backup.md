Lexicon keeps every version of your assets in one folder on your computer. If that disk fails, they are gone. A backup keeps a second copy somewhere else.

Choose **Backup** in the list on the left. You can use more than one place.

![The Backup page](images/backup.webp)

| Place | Good for | Needs |
| --- | --- | --- |
| [External drive](#usb-sticks-and-portable-ssds) | Most people. Fast, private, no account | A USB stick, portable SSD or memory card |
| [iCloud Drive](#icloud-drive) | Macs | iCloud Drive turned on |
| [Google Drive or OneDrive](Google-Drive-and-OneDrive) | A copy away from home, and links to share | A free registration of your own |
| [S3 storage](S3-Storage) | Large libraries, teams | A bucket |

## What is in a backup

Every stored version, with your tags, notes on assets, collections, skills and tools. After the first backup only what is new is copied.

Your game folders and Obsidian notes are not in it. Code files that hold a key are left out, and Lexicon names them.

A backup runs when you choose **Back up now**. It does not run by itself.

**The files are not encrypted.** Anyone who has the drive can read them. If that matters, use a drive that is encrypted, with BitLocker or FileVault for example.

## USB sticks and portable SSDs

1. Plug the drive in.
2. Choose **Backup**, then **Choose a drive**. Pick it from the list, or type a folder.
3. Choose **Back up now**.

Lexicon makes a folder named **Lexicon Backup** on the drive and touches nothing else there. It knows the drive again when its letter or name changes.

If the drive is pulled out halfway, nothing is damaged. Plug it in and back up again, and it goes on where it was.

**Which format?** exFAT works on Windows, macOS and Linux. FAT32 cannot hold a file over 4 GB.

A folder on a network drive or a second disk works too. Lexicon warns you if the folder is on the same disk as your library.

```
lexicon drives
lexicon drive-setup E:/
lexicon cloud-backup drive --dry
lexicon cloud-backup drive
```

## iCloud Drive

Apple gives other apps no way to sign in to iCloud Drive, so Lexicon uses the iCloud Drive folder on your computer, and your computer sends it to Apple. This works on a Mac, and on Windows with iCloud for Windows.

1. Turn on iCloud Drive in your system's iCloud settings.
2. Choose **Backup**, then **Use iCloud Drive**. macOS may ask if Lexicon may use the folder.
3. Choose **Back up now**, and leave the computer on until iCloud has finished.

- **It needs room twice.** The backup takes up space on your disk as well as in iCloud, until iCloud moves it out. Free iCloud accounts have 5 GB.
- **To share an asset,** use Finder's own share menu, or a link from [Google Drive, OneDrive](Google-Drive-and-OneDrive) or [S3](S3-Storage).
- **Bringing it back:** if Lexicon says part of the backup is only in iCloud, choose **Download Now** on the **Lexicon Backup** folder in Finder first.

```
lexicon drive-setup --service icloud
lexicon cloud-backup icloud
```

## Bring a backup back

On a new computer, [install Lexicon](Getting-Started), choose the same drive or account under **Backup**, and choose **Bring back**. Then add your games as usual.

It adds what is missing. It replaces nothing newer, and does not touch your game folders. The command is `lexicon cloud-fetch-backup drive`. If the drive holds backups of several libraries, name the one you want. The command lists them.
