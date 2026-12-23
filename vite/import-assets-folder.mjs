/* RPGAtlas — vite/import-assets-folder.mjs
   Gives the editor its import-assets drop folder while it runs from the Vite
   server (`npm run dev`, or RPGAtlas.exe in a source checkout). It answers the
   same three requests tools/RPGAtlasEngine.cs answers for a built copy:
     GET  import-assets/?list=json   every file in it, with size and date
     GET  import-assets/<file>       one file
     POST import-assets/?open=1      show the folder in the file manager
   GPL-3.0-or-later (see LICENSE). */

import { spawn } from "node:child_process";
import { createReadStream, mkdirSync, readdirSync, statSync } from "node:fs";
import { join, sep } from "node:path";

const PREFIX = "/import-assets/";

function list(dir, prefix = "", depth = 0) {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith(".")) continue;
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (depth < 5) out.push(...list(path, prefix + entry.name + "/", depth + 1));
    } else if (entry.isFile()) {
      const s = statSync(path);
      out.push({ relPath: prefix + entry.name, size: s.size, mtimeMs: Math.round(s.mtimeMs) });
    }
  }
  return out;
}

export function importAssetsFolder(root) {
  const folder = join(root, "import-assets");
  const handle = (req, res, next) => {
    const url = new URL(req.url, "http://localhost");
    if (!url.pathname.startsWith(PREFIX)) return next();
    const say = (code, body, type = "text/plain") => {
      res.statusCode = code;
      res.setHeader("Content-Type", type);
      res.setHeader("Cache-Control", "no-store");
      res.end(body);
    };
    try {
      const rel = decodeURIComponent(url.pathname.slice(PREFIX.length));
      if (req.method === "POST") {
        // Other web sites cannot send this header, so only the editor can ask.
        if (rel || req.headers["x-rpgatlas"] !== "1") return say(403, "Forbidden");
        mkdirSync(folder, { recursive: true });
        const program = process.platform === "win32" ? "explorer.exe" : process.platform === "darwin" ? "open" : "xdg-open";
        spawn(program, [folder], { detached: true, stdio: "ignore" }).on("error", () => {}).unref();
        return say(200, "OK");
      }
      if (!rel) {
        mkdirSync(folder, { recursive: true });
        return say(200, JSON.stringify(list(folder)), "application/json");
      }
      const file = join(folder, rel);
      if (!file.startsWith(folder + sep) || !statSync(file).isFile()) return say(404, "Not found");
      res.setHeader("Cache-Control", "no-store");
      createReadStream(file).on("error", () => say(500, "Could not read the file")).pipe(res);
    } catch (e) {
      say(e && e.code === "ENOENT" ? 404 : 500, "Not found");
    }
  };
  return {
    name: "rpgatlas-import-assets-folder",
    configureServer(server) { server.middlewares.use(handle); },
    configurePreviewServer(server) { server.middlewares.use(handle); },
  };
}
