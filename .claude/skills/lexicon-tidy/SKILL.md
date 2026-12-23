---
name: lexicon-tidy
description: Organize a game's assets in Lexicon with tags, collections, statuses and notes, and work through its problems list. Use when asked to sort, tag, group, clean up or audit assets, find duplicates, unused or heavy assets, or build a set of assets for a job.
---

# Tidying the library

Organizing changes only what Lexicon says about assets. It never moves or edits game files.

1. `overview` shows the games, existing tags and collections. Reuse those words. One idea, one tag, lower case, singular: `tree`, not `Trees`.
2. `search` one project and kind at a time (`limit` up to 1000). Judge by picture as well as name: `compare` 25 to 36 at a time.
3. `organize` takes up to 500 ids at once. Tag by what a thing is and where it belongs (`tree`, `arctic`). Do not tag what Lexicon already knows, such as kind, project, or unused.
4. A collection is for a set someone will come back to, and may span games. Give it an `about` line.
5. `status`: `idea`, `in progress`, `ready`, `approved`, `archived`. `approved` is the person's word; do not set it yourself.

## Problems

`problems` with a `project` returns them worst first.

- **missing texture, will not open**: report the file and what points at it.
- **unused**: check `usage`. A name built at run time cannot be seen by a scan, so say "nothing names it", not "safe to delete".
- **heavy, oversized texture**: `view` in `wireframe`, and give the figures.
- **duplicate**: often a source and its shipped copy. Only copies in the same role are waste.

Report what you found and what you would do. Do not delete or edit game files unless asked.
