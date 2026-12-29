import {
  PlayableStory,
  GalleryStory,
  TeamStory,
  HistoryStory,
} from "./stories";
import {
  siUnity,
  siUnrealengine,
  siGodotengine,
  siThreedotjs,
  siPlaycanvas,
  siRoblox,
  siBlender,
  siGithub,
  siDiscord,
  siApple,
  siLinux,
  siDocker,
} from "simple-icons";
import {
  Download,
  ArrowUpRight,
  Heart,
  Server,
  Box,
  Users,
  Cloud,
} from "lucide-react";
import { additionalEngines } from "./engines";
import Atmosphere from "./atmosphere";
import { Tour, Trace, Directory } from "./showcase";
import { Menu, Agent, Installer } from "./controls";
const repo = "https://github.com/MakersWorkbench/lexicon";
const wiki = repo + "/wiki";
const sponsor = "https://github.com/sponsors/CharlesJGantt";
const discord = "https://discord.gg/rJekcNQzf9";
const engines = [
  [siUnity, "Unity"],
  [siUnrealengine, "Unreal Engine"],
  [siGodotengine, "Godot"],
  [null, "s&box"],
  [siThreedotjs, "Three.js"],
  [siPlaycanvas, "PlayCanvas"],
  [siRoblox, "Roblox"],
  [siBlender, "Blender"],
];
function Mark({ icon }) {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden
    >
      <path d={icon.path} />
    </svg>
  );
}
function Logo() {
  return (
    <a className="brand" href="#top" aria-label="Lexicon home">
      <img src="./cube.png" alt="" />
      <img src="./logo.svg" alt="Lexicon" />
    </a>
  );
}
function Link({ href, children }) {
  return (
    <a className="link" href={href}>
      {children}
      <ArrowUpRight size={16} />
    </a>
  );
}
function EngineLogos() {
  return (
    <>
      <div className="label">Supported engines and tools</div>
      <div className="logos">
        {engines.map(([icon, name]) => (
          <span key={name}>
            {icon ? <Mark icon={icon} /> : <Box aria-hidden />}
            {name}
          </span>
        ))}
      </div>
    </>
  );
}

export default function Home() {
  return (
    <>
      <header id="top">
        <div className="wrap bar">
          <Logo />
          <Menu>
            <a href="#features">Features</a>
            <a href="#agents">AI agents</a>
            <a href="#hosting">Hosting</a>
            <a href="#directory">Index</a>
            <Link href={wiki}>Docs</Link>
            <a href={discord} className="nav-icon">
              <Mark icon={siDiscord} />
              Discord
            </a>
            <a href={sponsor} className="nav-icon">
              <Heart size={16} />
              Sponsor
            </a>
          </Menu>
          <a className="btn green compact" href="#download">
            <Download />
            Get Lexicon
          </a>
        </div>
      </header>
      <main>
        <Atmosphere>
          <div className="pitch">
            <div className="eyebrow">
              <i />
              Open-source game asset manager
            </div>
            <h1>
              Game assets.
              <br />
              <em>Agent-ready.</em>
            </h1>
            <p>
              Find and reuse the models, sounds, and code in your games. Your AI
              agents can search the same library through MCP, the CLI, or the
              REST API.
            </p>
            <div className="actions">
              <a className="btn green" href="#download">
                <Download />
                Get Lexicon
              </a>
              <a className="btn" href={repo}>
                <Mark icon={siGithub} />
                View on GitHub
              </a>
            </div>
            <div className="systems">
              <span>
                <svg viewBox="0 0 20 20" fill="currentColor">
                  <path d="M0 0h9v9H0zm11 0h9v9h-9zM0 11h9v9H0zm11 0h9v9h-9z" />
                </svg>
                Windows
              </span>
              <span>
                <Mark icon={siApple} />
                macOS
              </span>
              <span>
                <Mark icon={siLinux} />
                Linux
              </span>
              <span>
                <Mark icon={siDocker} />
                Docker
              </span>
            </div>
          </div>
        </Atmosphere>
        <div className="strip">
          <div className="wrap">
            <EngineLogos />
          </div>
        </div>
        <section className="wrap block" id="features">
          <div className="eyebrow">
            <i />
            Inside Lexicon
          </div>
          <h2>
            Search across <em>all your games</em>
          </h2>
          <p>
            Add your game folders and leave the files where they are. Lexicon
            keeps track of what changed and which scenes and scripts use each
            asset.
          </p>
          <div className="jumps" role="navigation" aria-label="Product stories">
            <a href="#playables">Playables</a>
            <a href="#gallery">Viewer gallery</a>
            <a href="#history">Version history</a>
            <a href="#teams">Team workflow</a>
          </div>
          <Tour />
        </section>
        <section className="band" id="agents">
          <div className="wrap block split">
            <div>
              <div className="eyebrow">
                <i />
                MCP server
              </div>
              <h2>
                “Where do we <br /> <em>use this car?”</em>
              </h2>
              <p>
                Before you rename a part, ask Codex, Claude Code, or Cursor to
                check what depends on it. Lexicon’s MCP server gives your agent
                a preview of the car and the lines of code that reference it.
              </p>
              <Link href={wiki + "/MCP-and-Agents"}>Connect your agent</Link>
            </div>
            <Trace />
          </div>
        </section>
        <section className="wrap block split api">
          <Agent wiki={wiki} />
          <div>
            <div className="eyebrow">
              <i />
              Developer tools
            </div>
            <h2>
              Use Lexicon in <em>your own tools</em>
            </h2>
            <p>
              Run a quick search from the CLI or build an asset picker for your
              editor with the REST API. Lexicon ships with an OpenAPI 3.1 schema
              and 81 documented MCP tools.
            </p>
            <Link href={wiki + "/API"}>API documentation</Link>
          </div>
        </section>
        <PlayableStory />
        <GalleryStory />
        <HistoryStory />
        <section className="wrap block" id="hosting">
          <div className="hostingArt" aria-hidden />
          <div className="eyebrow">
            <i />
            Storage & hosting
          </div>
          <h2>
            Where to <em>run Lexicon</em>
          </h2>
          <p>
            The desktop app runs locally without an account. To share a library,
            run Lexicon on a home server or in the cloud and send it the
            projects you choose.
          </p>
          <Link href={wiki + "/Local-and-Hosted"}>
            Compare local and hosted setups
          </Link>
          <div className="columns">
            <article>
              <Users />
              <h3>Invite a teammate</h3>Send a one-time link and choose what
              they can do. A viewer can download assets, an editor can send
              games, and an admin can manage members.
              <Link href={wiki + "/Teams"}>Team guide</Link>
            </article>
            <article>
              <Server />
              <h3>Run your own server</h3>The Docker image runs on Intel, AMD,
              and ARM hardware. For TrueNAS and Unraid, you can install a
              template by hand.
              <Link href={wiki + "/TrueNAS-and-Unraid"}>NAS setup</Link>
            </article>
            <article>
              <Cloud />
              <h3>Share a file</h3>Send an expiring link from S3, Cloudflare R2,
              Backblaze B2, or MinIO. Google Drive and OneDrive also support
              link sharing once you set up your own client ID.
              <Link href={wiki + "/Google-Drive-and-OneDrive"}>
                Drive setup
              </Link>
            </article>
          </div>
        </section>
        <TeamStory />
        <Directory />
        <section className="strip" id="engines" aria-label="Engine compatibility">
          <div className="wrap">
            <EngineLogos />
            <dl className="engine-list">
              {additionalEngines.map(([support, names]) => (
                <div key={support}>
                  <dt>{support}</dt>
                  <dd>{names.map(name => <span key={name}>{name}</span>)}</dd>
                </div>
              ))}
            </dl>
            <p className="format-note">
              Support varies by file. Lexicon previews s&amp;box .vmdl files in
              3D using their source meshes. For Unreal .uasset files, it shows
              the saved thumbnail when available.{" "}
              <Link href={wiki + "/File-Formats"}>Check your formats</Link>
            </p>
          </div>
        </section>
        <section className="band" id="download">
          <div className="wrap block center">
            <div className="eyebrow">
              <i />
              Free & open source · Apache 2.0
            </div>
            <h2>
              Get <em>Lexicon.</em>
            </h2>
            <Installer repo={repo} />
            <Link href={repo + "/releases/latest"}>
              Latest release and downloads
            </Link>
          </div>
        </section>
        <section className="wrap support">
          <div>
            <h3>Support Lexicon development</h3>
            <p>
              If Lexicon saves you time, a sponsorship helps cover the work of
              keeping it up to date as game engines change.
            </p>
          </div>
          <a href={sponsor} className="btn">
            <Heart />
            Sponsor on GitHub
          </a>
        </section>
      </main>
      <footer>
        <div className="wrap bar">
          <Logo />
          <a href={repo}>GitHub</a>
          <a href={wiki}>Docs</a>
          <a href={discord}>Discord</a>
          <a href={repo + "/blob/main/LICENSE"}>Apache 2.0</a>
        </div>
      </footer>
    </>
  );
}
