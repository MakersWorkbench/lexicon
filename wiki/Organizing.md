Tags, collections, statuses, favorites and notes help you find things later. They live in Lexicon and **never change your game files**.

## Tags

Open an asset and type in **Add a tag**. For many at once, tick the cards and choose **Tag**. Separate several tags with commas. These sit beside the tags Lexicon adds by itself, described in [Search and Tags](Search-and-Tags#every-asset-has-tags).

```
lexicon tag <id> <id> --add-tags hero,arctic
lexicon tag <id> --remove-tags arctic
```

## Collections

A collection is a set you name, and it can hold assets from several games. Choose **New** beside Collections, or tick some cards and choose **Add to collection**. Deleting a collection does not touch the assets in it.

## Status

Idea, In progress, Ready, Approved or Archived. Archived assets stop showing up as unused in the problems list.

## Names and notes

**Rename** changes the name Lexicon shows, not the file. **Notes** on the Details tab holds anything worth remembering, and search finds it.

## Problems

**Problems** lists things worth a look, worst first.

![The problems list](images/problems.webp)

| Problem | Means |
| --- | --- |
| Missing texture | A model points at a file that is not there |
| Will not open | The file could not be drawn |
| Heavy | Over 250,000 triangles, 15 MB or 300 draw calls |
| Oversized texture | Wider or taller than 4,096 pixels |
| Unused | No code or scene names it, or plays it |
| Duplicate | The same file is there more than once |
| Silent | There is nothing to hear in a [sound](Audio#problems-it-finds) |
| Late sound | A short sound starts with more than 80 ms of silence |
| No license | A [map](Maps#licenses) has a source with no license written down |
| Missing file | Lexicon could not tell which files a [map](Maps#check-that-nothing-is-missing) loads |
| No source file | No Blender file is linked to the model |

**Unused does not mean safe to delete.** A name that your code builds while the game runs cannot be seen by reading the code.

## Let an agent do the sorting

An agent connected to Lexicon can look at the pictures and tag hundreds of assets for you. Ask it to *tidy my game in Lexicon*. See [MCP and Agents](MCP-and-Agents).
