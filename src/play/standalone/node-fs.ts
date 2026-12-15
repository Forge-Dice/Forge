// Browser stand-in for node:fs in the single-file build: the case fixtures are embedded by the
// build as a map from repository path to file text (globalThis.__kfFiles).

const embedded = (file: URL | string): string | undefined => {
  const path = (typeof file === "string" ? file : file.pathname).replace(/^\/?app\//, "").replace(/^\//, "");
  const files = (globalThis as { __kfFiles?: Record<string, string> }).__kfFiles ?? {};
  return files[decodeURIComponent(path)];
};

export function readFileSync(file: URL | string, _encoding?: "utf8"): string {
  const text = embedded(file);
  const path = (typeof file === "string" ? file : file.pathname).replace(/^\/?app\//, "").replace(/^\//, "");
  if (text === undefined) throw new Error(`Not embedded in the browser build: ${path}`);
  return text;
}

/** Whether a file is embedded (the play host looks for a case's locale variants). */
export function existsSync(path: URL | string): boolean {
  return embedded(path) !== undefined;
}

/** Lists embedded files below a folder (the village and the text bank are read this way). */
export function readdirSync(path: URL | string, opts?: { recursive?: boolean }): string[] {
  let dir = (typeof path === "string" ? path : path.pathname).replace(/^\/?app\//, "").replace(/^\//, "");
  dir = decodeURIComponent(dir);
  if (dir !== "" && !dir.endsWith("/")) dir += "/";
  const files = Object.keys((globalThis as { __kfFiles?: Record<string, string> }).__kfFiles ?? {});
  const below = files.filter((f) => f.startsWith(dir)).map((f) => f.slice(dir.length));
  return opts?.recursive === true ? below : [...new Set(below.map((f) => f.split("/")[0]!))];
}
export function writeFileSync(): never {
  throw new Error("No file system in the browser build.");
}
export function mkdirSync(): never {
  throw new Error("No file system in the browser build.");
}
export function rmSync(): never {
  throw new Error("No file system in the browser build.");
}
