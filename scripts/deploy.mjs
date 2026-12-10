// Publishes dist/ as the `gh-pages` branch, which GitHub Pages serves. Run through `npm run deploy`.
// Needs, once: repository Settings → Pages → "Deploy from a branch" → gh-pages.
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const dist = resolve("dist");
if (!existsSync(join(dist, "index.html"))) throw new Error("dist/ is missing: run `npm run build` first.");
const git = (args, options = {}) => execFileSync("git", args, { encoding: "utf8", ...options }).trim();

const remote = git(["remote", "get-url", "origin"]);
const source = git(["rev-parse", "--short", "HEAD"]);
// A throwaway repository holding only the build, so the project's own history is never touched.
const work = mkdtempSync(join(tmpdir(), "orbital-pages-"));
try {
  const here = (args) => git(["--git-dir", join(work, ".git"), "--work-tree", dist, ...args], { stdio: ["ignore", "pipe", "inherit"] });
  git(["init", "--quiet", work]);
  // Tells Pages to serve the files as they are.
  writeFileSync(join(dist, ".nojekyll"), "");
  here(["add", "--all", "--force", "."]);
  here(["commit", "--quiet", "-m", `Publish ${source}`]);
  here(["push", "--force", remote, "HEAD:gh-pages"]);
  console.log("Published to the gh-pages branch.");
} finally {
  rmSync(work, { recursive: true, force: true });
}
