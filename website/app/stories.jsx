"use client";
import { useRef, useState } from "react";
import {
  ArrowUpRight,
  Expand,
  X,
  Monitor,
  Server,
  FolderDown,
  ArrowLeft,
  ArrowRight,
} from "lucide-react";

const wiki = "https://github.com/MakersWorkbench/lexicon/wiki/";
function Guide({ page, children }) {
  return (
    <a className="link" href={wiki + page}>
      {children}
      <ArrowUpRight size={16} />
    </a>
  );
}
function Photo({ file, alt }) {
  const dialog = useRef(null);
  const shot = (
    <img
      key={file}
      loading="lazy"
      decoding="async"
      width="1360"
      height="820"
      src={"./" + file + ".webp"}
      alt={alt}
    />
  );
  return (
    <>
      <button
        className="capture"
        aria-label={"Enlarge " + alt}
        onClick={() => dialog.current.showModal()}
      >
        {shot}
        <Expand size={18} />
      </button>
      <dialog
        aria-label={alt}
        ref={dialog}
        onClick={() => dialog.current.close()}
      >
        {shot}
        <button aria-label="Close image">
          <X />
        </button>
      </dialog>
    </>
  );
}

const steps = [
  [
    "punch",
    "Inspect the booth",
    "Soccer Punch uses four models and seven code files. The Details tab shows which script starts the game.",
  ],
  [
    "spread",
    "Spread the parts",
    "Separate the parts to see how the lettering and trim fit together under the awning.",
  ],
  [
    "codefiles",
    "Follow the code",
    "Other booths use some of the same scripts. If you restore an older version of Soccer Punch, Lexicon leaves those shared files alone by default.",
  ],
  [
    "wiring",
    "Check the connections",
    "The Connect tab shows how Carnival Crackshot starts the booth. You or your agent can use that example to hook it up in another game.",
  ],
  [
    "transfer",
    "Copy to another game",
    "Lexicon copies the files together so the code can still find them. If a different file already uses the same path, the copy stops.",
  ],
];
export function PlayableStory() {
  const [n, set] = useState(0);
  return (
    <section id="playables" className="band story">
      <div className="wrap block">
        <div className="eyebrow">
          <i />
          Playables · Carnival Crackshot
        </div>
        <h2>
          How <em>Soccer Punch</em> works
        </h2>
        <p>
          If you wanted this booth in another game, you’d need the code that
          keeps score, too. Lexicon saves that code with the models and sounds
          as a playable.
        </p>
        <div className="walk">
          <div className="walkImage">
            <Photo file={steps[n][0]} alt={"Soccer Punch — " + steps[n][1]} />
            <div className="walkNav">
              <span>0{n + 1} / 05</span>
              <div>
                <b style={{ width: (n + 1) * 20 + "%" }} />
              </div>
              <button
                aria-label="Previous booth step"
                onClick={() => set((n + 4) % 5)}
              >
                <ArrowLeft />
              </button>
              <button
                aria-label="Next booth step"
                onClick={() => set((n + 1) % 5)}
              >
                <ArrowRight />
              </button>
            </div>
          </div>
          <div className="walkList">
            {steps.map(([file, title, body], j) => (
              <button key={file} aria-pressed={j === n} onClick={() => set(j)}>
                <span>0{j + 1}</span>
                <strong>{title}</strong>
                {j === n && <small>{body}</small>}
              </button>
            ))}
            <Guide page="Playables">How playables work</Guide>
          </div>
        </div>
      </div>
    </section>
  );
}
const scenes = [
  [
    "place",
    "Maps",
    "Grand Canyon",
    "The canyon gets its shape from USGS elevation data and its colors from aerial photos. The Place tab lists the sources and licenses alongside the map’s scale.",
  ],
  [
    "tokyo",
    "Maps",
    "Tokyo at Night",
    "This level went through 87 versions. You can go back to any of them to see the map and the files used to build it.",
  ],
  [
    "brick",
    "Viewing-Assets",
    "Brick material",
    "Six textures make up this material. Change the tiling to see how the brickwork repeats across a larger surface.",
  ],
  [
    "engine",
    "Audio",
    "Truck start",
    "This 3.6-second clip peaks at −8.1 dB. Drag through the waveform in Lexicon to hear the moment the engine turns over.",
  ],
];
export function GalleryStory() {
  return (
    <section className="wrap block story" id="gallery">
      <div className="eyebrow">
        <i />
        Asset viewer
      </div>
      <h2>
        From city blocks <em>to single bricks.</em>
      </h2>
      <p>
        Here’s what Lexicon shows for two levels from Just Wing It and a couple
        of assets from Hometown Mowing. Click any screenshot to enlarge it.
      </p>
      <div className="spread">
        {scenes.map(([file, page, title, copy]) => (
          <figure key={file}>
            <Photo file={file} alt={title} />
            <figcaption>
              <h3>{title}</h3>
              <p>{copy}</p>
              <Guide page={page}>
                {page === "Maps"
                  ? "Map guide"
                  : page === "Audio"
                    ? "Audio guide"
                    : "Material previews"}
              </Guide>
              {file === "place" && (
                <a className="link second" href="./canyon.webp">
                  Map details <ArrowUpRight size={16} />
                </a>
              )}
            </figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}
const stages = [
  [
    "oldcar",
    "Version 1",
    "94,470",
    "Look just behind the headlights. There’s a gap where the nose should meet the rest of the body.",
  ],
  [
    "midcar",
    "Version 5",
    "96,190",
    "By version 5, the gap is gone. The front panels line up with the hood.",
  ],
  [
    "history",
    "Version 7",
    "96,082",
    "This is the car in the game today. It has 108 fewer triangles than version 5.",
  ],
];
export function HistoryStory() {
  const [n, set] = useState(0);
  const [file, title, tris, desc] = stages[n];
  return (
    <section className="band story timeStory" id="history">
      <div className="wrap block">
        <div className="eyebrow">
          <i />
          Version history · Circle Track Racers
        </div>
        <h2>
          Seven versions of <em>one race car</em>
        </h2>
        <div className="walk">
          <div>
            <Photo file={file} alt={"Super Late Model — " + title} />
            <div className="timeLine">
              {stages.map(([, label], j) => (
                <button
                  key={label}
                  aria-pressed={j === n}
                  onClick={() => set(j)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          <div>
            <div className="label">Super Late Model / {title}</div>
            <div className="triangles">
              {tris} <span>triangles</span>
            </div>
            <p key={file} aria-live="polite">
              {desc}
            </p>
            <p>
              Switch between the three versions shown here. In Lexicon you can
              compare any two side by side and restore an earlier copy, even
              after you’ve deleted the file.
            </p>
            <Guide page="Versions">Explore version history</Guide>
          </div>
        </div>
      </div>
    </section>
  );
}
const path = [
  [
    Monitor,
    "Send a project",
    "Pick the games to send from the desktop app. You decide whether to include older versions, source files, or code.",
  ],
  [
    Server,
    "Browse together",
    "Open the team library to preview a model. You can see what’s available without downloading the whole game.",
  ],
  [
    FolderDown,
    "Add to my game",
    "Pick a folder in your game. Lexicon copies the asset and its textures there without overwriting a different file.",
  ],
];
export function TeamStory() {
  return (
    <section className="story band" id="teams">
      <div className="wrap block">
        <div className="eyebrow">
          <i />
          Team libraries
        </div>
        <h2>
          Borrow a model <em>from a teammate</em>
        </h2>
        <p>
          Say your teammate has already built the truck you need. Once you
          connect the desktop app to the team library, you or your agent can
          bring it straight into your game.
        </p>
        <div className="handoff">
          {path.map(([Icon, title, copy], i) => (
            <div key={title}>
              <div className="route">
                <Icon size={30} />
              </div>
              <h3>{title}</h3>
              <p>{copy}</p>
              <code>
                {["lexicon push", "team_search · team_view", "team_copy"][i]}
              </code>
            </div>
          ))}
        </div>
        <Guide page="Teams">Set up team access</Guide>
        <div className="walk backupShot">
          <div>
            <div className="eyebrow">
              <i />
              Backups
            </div>
            <h2>
              Back up <em>your library</em>
            </h2>
            <p>
              Choose a USB drive, portable SSD, synced iCloud Drive folder,
              Google Drive, OneDrive, or S3. After the first backup, Lexicon
              only copies what’s new. If a drive comes unplugged, the next
              backup picks up where it left off.
            </p>
            <p>
              Each backup includes saved versions, tags, collections, asset
              notes, skills, and tools. You’ll still need separate backups for
              game folders and Obsidian vaults.
            </p>
            <Guide page="Backup">Compare backup destinations</Guide>
          </div>
          <Photo file="backup" alt="Lexicon backup destinations" />
        </div>
      </div>
    </section>
  );
}
