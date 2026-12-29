"use client";
import { additionalEngines } from "./engines";
import { useState, useRef } from "react";
import {
  Box,
  AudioLines,
  Map,
  Layers,
  Gamepad2,
  Paintbrush,
  History,
  ScanSearch,
  Expand,
  X,
  ArrowUpRight,
  ArrowRight,
  ArrowLeft,
  Search,
  Check,
} from "lucide-react";
const wiki = "https://github.com/MakersWorkbench/lexicon/wiki/";
const tour = [
  [
    Box,
    "3D models",
    "Look inside a model",
    "Turn the model around, inspect individual parts, or switch to wireframe. If you need to make a change, follow the export back to its Blender file.",
    "Viewing-Assets",
    [
      ["model", "Model"],
      ["wire", "Wireframe"],
      ["parts", "Parts"],
      ["blends", "Blender files"],
      ["library", "Library"],
    ],
  ],
  [
    Paintbrush,
    "Skins & liveries",
    "25 liveries for one car",
    "Pick a racing number to see one of five paint jobs from Circle Track Racers. In Lexicon, all 25 sit under the same car.",
    "Skins-and-Liveries",
    [
      ["carview", "73"],
      ["skin1", "14"],
      ["skin2", "08"],
      ["skin3", "95"],
      ["skin4", "00"],
      ["skins", "Sheets"],
    ],
  ],
  [
    Gamepad2,
    "Playables",
    "Reuse a working booth",
    "When you copy a booth, its rules, sound cues, and tests go with it. Lexicon lists what you’ll need to connect in the new game.",
    "Playables",
    [["playables", "Playables"]],
  ],
  [
    Map,
    "Maps",
    "How a level was built",
    "Keep the build scripts with the terrain and models. Record where to get the original data and who to credit when you use the map again.",
    "Maps",
    [["maps", "Maps"]],
  ],
  [
    AudioLines,
    "Audio",
    "From clip to master",
    "Listen to music, dialogue, ambience, and effects right in the library. Open a clip to check its loudness or find the script that plays it.",
    "Audio",
    [["audio", "Audio"]],
  ],
  [
    Layers,
    "Materials & textures",
    "Preview a material",
    "Try a material on a sphere or a flat surface. Open the texture set to inspect individual maps and see which models use them.",
    "Viewing-Assets",
    [
      ["mats", "Materials"],
      ["textures", "Textures"],
    ],
  ],
  [
    History,
    "Version history",
    "Recover an earlier version",
    "Changing a texture gives the model a new version, too. Lexicon can also find older copies in your Git history and past builds.",
    "Versions",
    [["history", "Versions"]],
  ],
  [
    ScanSearch,
    "Dependencies",
    "What uses this file?",
    "Used in takes you to the scenes and lines of code that reference an asset. Open Problems to spot duplicate files, missing textures, and unusually heavy models.",
    "Where-an-Asset-Is-Used",
    [
      ["usage", "Used in"],
      ["problems", "Problems"],
      ["note", "Obsidian"],
    ],
  ],
];
export function Tour() {
  const [n, choose] = useState(1),
    [sub, pick] = useState(0),
    modal = useRef(null);
  const [, name, title, desc, path, views] = tour[n],
    [file, label] = views[sub];
  const image = (
    <img
      key={file}
      loading="lazy"
      src={"./" + file + ".webp"}
      alt={name + " in Lexicon — " + label}
    />
  );
  function select(i) {
    pick(0);
    choose(i);
  }
  return (
    <div className="tour">
      <div className="rail">
        {tour.map(([Icon, text], i) => (
          <button key={text} aria-pressed={i === n} onClick={() => select(i)}>
            <Icon />
            {text}
            <ArrowRight />
          </button>
        ))}
      </div>
      <div className="screen">
        <div className="toolbar">
          <span>LEXICON / {name}</span>
          <button
            onClick={() => modal.current.showModal()}
            aria-label="Enlarge screenshot"
          >
            <Expand size={18} />
          </button>
        </div>
        <button className="shot" onClick={() => modal.current.showModal()}>
          {image}
        </button>
        <dialog
          ref={modal}
          aria-label={name}
          onClick={() => modal.current.close()}
        >
          {image}
          <button aria-label="Close screenshot">
            <X />
          </button>
        </dialog>
        {views.length > 1 && (
          <div className="subviews">
            {views.map(([, label], i) => (
              <button
                key={label}
                onClick={() => pick(i)}
                aria-pressed={sub === i}
              >
                {label}
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="caption" key={title}>
        <h3>{title}</h3>
        <p>{desc}</p>
        <a className="link" href={wiki + path}>
          Read the guide <ArrowUpRight size={16} />
        </a>
        <div className="advance">
          <button
            onClick={() => select((n + tour.length - 1) % tour.length)}
            aria-label="Previous feature"
          >
            <ArrowLeft />
          </button>
          0{n + 1} / 08
          <button
            onClick={() => select((n + 1) % tour.length)}
            aria-label="Next feature"
          >
            <ArrowRight />
          </button>
        </div>
      </div>
    </div>
  );
}
const runs = [
  [
    "Which files use this race car?",
    "search",
    "Super Late Model",
    "usage",
    "8 references",
    "src/render/looks.ts",
    "src/options.ts",
    "src/render/cars.ts",
  ],
  [
    "Which sounds need a second look before we ship?",
    "search",
    "Audio library",
    "problems",
    "Review sound issues",
    "Silent clips",
    "Late starts",
    "Missing licenses",
  ],
  [
    "Which versions of this car do we still have?",
    "get",
    "Super Late Model",
    "versions",
    "7 saved versions",
    "Version 5",
    "Version 6",
    "Current · v7",
  ],
];
export function Trace() {
  const [n, set] = useState(0),
    [prompt, a, b, c, d, ...nodes] = runs[n];
  return (
    <div className="trace">
      <div className="toolbar">
        <span>
          <i /> MCP workflow example
        </span>
        <button onClick={() => set((n + 1) % 3)} aria-label="Next example">
          Next prompt <ArrowRight size={16} />
        </button>
      </div>
      <div key={n} className="diagram">
        <h3>“{prompt}”</h3>
        <div className="branch">
          <strong>{a}</strong> {b}
        </div>
        <div className="branch">
          <strong>{c}</strong> {d}
        </div>
        <svg viewBox="0 0 600 70" preserveAspectRatio="none" aria-hidden>
          <path d="M300 0 V15 Q300 35 280 35 H120 Q100 35 100 55 V70 M300 0 V70 M300 0 V15 Q300 35 320 35 H480 Q500 35 500 55 V70" />
        </svg>
        <div className="leaves">
          {nodes.map((x) => (
            <span key={x}>
              <Check size={15} />
              {x}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
const library = [
  [
    "Search & organization",
    [
      [
        "Smart search",
        "Search by name, tag, part, or path. Lexicon recognizes synonyms and can usually find a match even with a typo.",
        "Search-and-Tags",
      ],
      [
        "Collections & reviews",
        "Group favorites from different games in one collection. Add tags in bulk, leave notes, and mark assets as ready or approved.",
        "Organizing",
      ],
      [
        "Marketplace downloads",
        "Check where a pack came from, which license covers it, and whether you’ve used it in a game.",
        "Adding-Games",
      ],
      [
        "Obsidian vaults",
        "Search your vault from Lexicon or open an asset to find notes that mention it.",
        "Notes-and-Obsidian",
      ],
    ],
  ],
  [
    "Production & source control",
    [
      [
        "AI skills & tools",
        "Discover installed skills or import folders, .skill files, and ZIP archives. Version scripts and generators, then install them in another project.",
        "Skills-and-Tools",
      ],
      [
        "Git & GitHub",
        "Check branch status, commit selected changes, open draft pull requests, and package assets with their textures for releases.",
        "Git-and-GitHub",
      ],
      [
        "Version storage",
        "Lexicon stores identical files once, even when many versions use them. You can check for missing files and restore deleted assets.",
        "Versions",
      ],
      [
        "Project audits",
        "Find unused models, missing textures, and oversized images. Check for high draw call counts or clips that start late.",
        "Organizing",
      ],
    ],
  ],
  [
    "Engine & automation reference",
    [
      [
        "File formats",
        "Check 3D previews, thumbnails, and catalog support for Unity, Unreal Engine, Godot, Roblox, s&box, Three.js, PlayCanvas, and Blender.",
        "File-Formats",
      ],
      ...additionalEngines.map(([support, names]) => [
        support, names.join(", "), "File-Formats",
      ]),
      [
        "MCP tools",
        "Connect over stdio or HTTP. Agents can compare versions and tag assets. Open Activity to see which agent made a change.",
        "MCP-Reference",
      ],
      [
        "CLI commands",
        "Run a scan, search your library, or start a backup from a script.",
        "CLI-Reference",
      ],
      [
        "REST API & OpenAPI",
        "Browse interactive docs at /docs on your own instance. Generate a client with the OpenAPI 3.1 schema at /api/v1/openapi.json.",
        "API-Reference",
      ],
    ],
  ],
  [
    "Teams, safety & maintenance",
    [
      [
        "Shared libraries",
        "Publish selected projects to one server. Track changes in Activity and revoke access when someone leaves. Roles apply across the whole library.",
        "Teams",
      ],
      [
        "Backups & recovery",
        "Start a backup manually and restore it on another machine. Lexicon writes unencrypted files, so choose a destination you trust.",
        "Backup",
      ],
      [
        "Access & credentials",
        "Learn how Lexicon handles hosted tokens, operating system credentials, and private files before sharing.",
        "Security-and-Secrets",
      ],
      [
        "Desktop updates",
        "Choose when to install an update. The next time Lexicon opens, you’ll see what changed in each release you skipped.",
        "Updating",
      ],
    ],
  ],
];
export function Directory() {
  const [query, set] = useState("");
  const term = query.trim().toLowerCase();
  const groups = library
    .map(([title, rows]) => [
      title,
      rows.filter((row) =>
        (title + row.join(" ")).toLowerCase().includes(term),
      ),
    ])
    .filter(([, rows]) => rows.length);
  return (
    <section className="wrap block directory" id="directory">
      <div className="eyebrow">
        <i />
        Feature index
      </div>
      <h2>
        Find <em>a guide</em>
      </h2>
      <label>
        <Search />
        <input
          type="search"
          placeholder="Search features, formats, and guides"
          aria-label="Search features"
          value={query}
          onChange={(e) => set(e.target.value)}
        />
      </label>
      {groups.map(([title, rows], i) => (
        <details key={title + !!term} open={!!term || i === 0}>
          <summary>{title}</summary>
          <div>
            {rows.map(([name, copy, path]) => (
              <a key={name} href={wiki + path}>
                <strong>
                  {name} <ArrowUpRight size={16} />
                </strong>
                {copy}
              </a>
            ))}
          </div>
        </details>
      ))}
      {!groups.length && (
        <p>
          No matching features.{" "}
          <button onClick={() => set("")}>Clear search</button>
        </p>
      )}
    </section>
  );
}
