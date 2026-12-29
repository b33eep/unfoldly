// Everything that differs between macOS, Windows and Linux.
// `start.js` uses it before anything is installed, so it needs nothing from outside.
import { homedir } from "node:os";
import { posix, win32 } from "node:path";

function macAndLinux({ browser, env, home }) {
  const { dirname, join } = posix;
  const nodes = join(env.NVM_DIR ?? join(home, ".nvm"), "versions", "node");
  return {
    browserCommand: (url) => [browser, [url]],
    unpackCommand: (archive, folder) => ["tar", ["-xf", archive, "-C", folder]],
    programFile: (name) => name,
    nodeVersions: { folder: nodes, program: (version) => join(nodes, version, "bin", "node") },
    // Homebrew has npm in libexec.
    npmCliCandidates: (node) => ["lib", "libexec/lib"].map((folder) => join(dirname(node), "..", folder, "node_modules", "npm", "bin", "npm-cli.js")),
  };
}

function windows({ env, home }) {
  const { dirname, join } = win32;
  // With its full path nobody can put another program in front of it. Git Bash brings a tar of its own, which opens
  // neither a ZIP file nor a path that begins with a drive.
  const own = (program) => join(env.SystemRoot ?? "C:\\Windows", "System32", program);
  const nodes = env.NVM_HOME ?? join(env.APPDATA ?? join(home, "AppData", "Roaming"), "nvm");
  return {
    browserCommand: (url) => [own("rundll32.exe"), ["url.dll,FileProtocolHandler", url]],
    unpackCommand: (archive, folder) => [own("tar.exe"), ["-xf", archive, "-C", folder]],
    programFile: (name) => `${name}.exe`,
    nodeVersions: { folder: nodes, program: (version) => join(nodes, version, "node.exe") },
    npmCliCandidates: (node) => [join(dirname(node), "node_modules", "npm", "bin", "npm-cli.js")],
  };
}

/** The commands and places of a system. Commands are given as `[program, arguments]`. */
export function systemFor({ platform = process.platform, arch = process.arch, env = process.env, home = homedir() } = {}) {
  const isMac = platform === "darwin";
  return {
    machine: `${platform}-${arch}`,
    chromeFlags: isMac ? ["--use-angle=metal"] : [],
    ...(platform === "win32" ? windows({ env, home }) : macAndLinux({ browser: isMac ? "open" : "xdg-open", env, home })),
  };
}
