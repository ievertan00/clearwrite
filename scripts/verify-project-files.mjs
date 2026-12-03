import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

const root = path.join(import.meta.dirname, "..");
const files = new Set(execFileSync("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard"], {
  cwd: root,
  encoding: "utf8",
}).split("\0").filter(file => file && existsSync(path.join(root, file))));

const markdownLink = /\]\(\s*(?:<([^>]+)>|([^\s)]+))/g;
const htmlLink = /\b(?:src|href)\s*=\s*["']([^"']+)["']/gi;
const cssUrl = /\burl\(\s*["']?([^"'\s)]+)["']?\s*\)/gi;
const failures = [];
let checked = 0;

function checkTarget(file, target) {
  if (/^(?:[a-z][a-z\d+.-]*:|\/\/|#)/i.test(target)) return;
  const pathname = decodeURIComponent(target.split(/[?#]/, 1)[0]);
  if (!pathname) return;
  checked++;
  const resolved = path.posix.normalize(path.posix.join(path.posix.dirname(file), pathname));
  if (!files.has(resolved) && ![...files].some(candidate => candidate.startsWith(resolved + "/"))) {
    failures.push(`${file} refers to missing repository path ${target}`);
  }
}

for (const file of files) {
  const markdown = file.endsWith(".md");
  const promotion = file.startsWith("promotions/") && file.endsWith(".html");
  if (!markdown && !promotion) continue;
  const content = readFileSync(path.join(root, file), "utf8");
  if (markdown) {
    for (const link of content.matchAll(markdownLink)) checkTarget(file, link[1] ?? link[2]);
  }
  for (const link of content.matchAll(htmlLink)) checkTarget(file, link[1]);
  if (promotion) {
    for (const link of content.matchAll(cssUrl)) checkTarget(file, link[1]);
  }
}

const webFavicon = "apps/web/public/favicon.svg";
const mobileFavicon = "apps/mobile/public/favicon.svg";
if (!files.has(webFavicon) || !files.has(mobileFavicon) ||
    !readFileSync(path.join(root, webFavicon)).equals(readFileSync(path.join(root, mobileFavicon)))) {
  failures.push("The Web and Mobile public favicon files must exist and match.");
}

if (failures.length) {
  console.error(failures.join("\n"));
  process.exitCode = 1;
} else {
  console.log(`Checked ${checked} local documentation and promotion references and both public favicons.`);
}
