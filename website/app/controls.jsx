"use client";
import { useState, useEffect } from "react";
import { Menu as Bars, X, Copy, Check, ArrowUpRight } from "lucide-react";

export function Menu({ children }) {
  const [open, set] = useState(false);
  return (
    <div className="menu" onKeyDown={(e) => e.key === "Escape" && set(false)}>
      <button
        aria-label="Navigation"
        aria-expanded={open}
        onClick={() => set(!open)}
      >
        {open ? <X /> : <Bars />}
      </button>
      <nav className={open ? "open" : ""} onClick={() => set(false)}>
        {children}
      </nav>
    </div>
  );
}
function Choices({ items, value, onChange }) {
  return (
    <div className="tabs">
      {items.map((name, i) => (
        <button
          key={name}
          aria-pressed={value === i}
          onClick={() => onChange(i)}
        >
          {name}
        </button>
      ))}
    </div>
  );
}
const examples = [
  [
    "MCP",
    "Have I used a pickup truck in any of my games? Show me what it looks like and where I used it.",
    "search → view → usage",
    "MCP-and-Agents",
  ],
  [
    "CLI",
    'lexicon search "truck" --limit 5',
    "Search across projects from your terminal.",
    "Command-Line",
  ],
  [
    "REST API",
    'curl "http://localhost:4747/api/v1/assets?query=truck&kind=model"',
    "Get matching models as JSON.",
    "API",
  ],
];
export function Agent({ wiki }) {
  const [i, set] = useState(0),
    [name, query, result, path] = examples[i];
  return (
    <div className="console">
      <Choices items={examples.map((s) => s[0])} value={i} onChange={set} />
      <div key={name}>
        <div className="label">Example {i ? "command" : "prompt"}</div>
        <code>
          <em>› </em>
          {query}
        </code>
        <code>{result}</code>
        <a className="link" href={wiki + "/" + path}>
          {name} guide <ArrowUpRight size={16} />
        </a>
      </div>
    </div>
  );
}
const platforms = ["Windows", "macOS", "Linux", "Docker"];
export function Installer({ repo }) {
  const [i, set] = useState(0),
    [status, update] = useState("");
  useEffect(() => {
    const os = navigator.platform;
    set(/Mac/.test(os) ? 1 : /Linux/.test(os) ? 2 : 0);
  }, []);
  const url = repo + "/releases/latest/download/install.";
  const cmd =
    i === 3
      ? "docker pull ghcr.io/makersworkbench/lexicon:latest"
      : i === 0
        ? "irm " + url + "ps1 | iex"
        : "curl -fsSL " + url + "sh | sh";
  async function copy() {
    try {
      await navigator.clipboard.writeText(cmd);
      update("Copied");
    } catch {
      update("Select the command to copy manually");
    }
  }
  return (
    <div className="installer">
      <Choices
        items={platforms}
        value={i}
        onChange={(v) => {
          set(v);
          update("");
        }}
      />
      <p>
        {i === 3
          ? "Pull the server image, then follow the hosting guide to set up persistent storage and access."
          : "You’ll need Chrome or Edge. Run this command in " +
            (i ? "Terminal" : "PowerShell") +
            "."}
      </p>
      <div className="command">
        <code>{cmd}</code>
        <button aria-label="Copy command" onClick={copy}>
          {status === "Copied" ? <Check /> : <Copy />}
        </button>
      </div>
      <small role="status">{status}</small>
      <a
        href={
          repo + "/wiki/" + (i === 3 ? "TrueNAS-and-Unraid" : "Getting-Started")
        }
      >
        {i === 3 ? "NAS templates" : "Installation guide"}
      </a>
      {i === 3 && (
        <>
          {" "}
          · <a href={repo + "/wiki/Local-and-Hosted"}>Hosting guide</a>
        </>
      )}
    </div>
  );
}
