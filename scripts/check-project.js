import { readFile, readdir, stat } from "node:fs/promises";
import { resolve, extname, relative, dirname, sep } from "node:path";
import { spawnSync } from "node:child_process";

const root = process.cwd();
const ignored = new Set(["node_modules", ".git", "storage"]);
const jsFiles = [];
const errors = [];
const warnings = [];

async function walk(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!ignored.has(entry.name)) await walk(resolve(directory, entry.name));
    } else if (entry.isFile() && extname(entry.name) === ".js") {
      jsFiles.push(resolve(directory, entry.name));
    }
  }
}

function fail(message) {
  errors.push(message);
}

await walk(root);
for (const file of jsFiles) {
  const result = spawnSync(process.execPath, ["--check", file], { encoding: "utf8" });
  if (result.status !== 0) fail(`JavaScript syntax error in ${relative(root, file)}:\n${result.stderr}`);
}

// Verify every local stylesheet, script, image, and navigation target in the HTML pages.
const frontend = resolve(root, "frontend");
for (const entry of await readdir(frontend, { withFileTypes: true })) {
  if (!entry.isFile() || extname(entry.name) !== ".html") continue;
  const htmlPath = resolve(frontend, entry.name);
  const html = await readFile(htmlPath, "utf8");
  const attributes = [...html.matchAll(/\b(?:src|href)=["']([^"']+)["']/gi)];
  for (const match of attributes) {
    const value = match[1].trim();
    if (!value || /^(?:https?:|mailto:|tel:|data:|javascript:|#)/i.test(value)) continue;
    const localPath = value.split(/[?#]/, 1)[0];
    if (!localPath) continue;
    const target = resolve(dirname(htmlPath), localPath);
    try {
      await stat(target);
    } catch {
      fail(`Missing local HTML asset/reference in ${relative(root, htmlPath)}: ${value}`);
    }
  }

  const scripts = [...html.matchAll(/<script\b[^>]*\bsrc=["']([^"']+)["'][^>]*>/gi)].map((match) => match[1]);
  const appScript = scripts.findIndex((src) => /(?:^|\/)api\.js(?:[?#]|$)/.test(src));
  const featureScript = scripts.findIndex((src) => /(?:^|\/)(?:auth|family|doctors|bookings|records|assistant|profile|admin|app)\.js(?:[?#]|$)/.test(src));
  if (featureScript >= 0 && (appScript < 0 || appScript > featureScript)) {
    fail(`${relative(root, htmlPath)} must load js/api.js before its page-specific JavaScript.`);
  }
}

// Verify the frontend API namespace is mounted by the Express application.
const routeIndexPath = resolve(root, "public/temp/src/routes/index.js");
const appPath = resolve(root, "public/temp/src/app.js");
const routeIndex = await readFile(routeIndexPath, "utf8");
const appSource = await readFile(appPath, "utf8");
const routeNames = ["auth", "family", "doctors", "appointments", "records", "assistant"];
for (const name of routeNames) {
  if (!routeIndex.includes(`./${name === "auth" ? "auth" : name}.routes.js`)) {
    fail(`The ${name} API route is not imported by routes/index.js.`);
  }
  if (!routeIndex.includes(`router.use("/${name}"`)) {
    fail(`The /api/${name} route is not mounted by routes/index.js.`);
  }
}
if (!appSource.includes('app.use("/api", apiRoutes)')) fail("Express app.js does not mount API routes at /api.");
for (const file of jsFiles.filter((item) => item.startsWith(resolve(root, "frontend", "js")))) {
  const source = await readFile(file, "utf8");
  for (const match of source.matchAll(/\/api\/([a-z]+)/g)) {
    if (!routeNames.includes(match[1])) {
      fail(`Frontend API path in ${relative(root, file)} has no registered router: /api/${match[1]}`);
    }
  }
}

// Ensure essential backend dependencies and environment template keys are present.
const packageJson = JSON.parse(await readFile(resolve(root, "package.json"), "utf8"));
for (const dependency of ["express", "mongoose", "multer", "helmet", "dotenv", "cookie-parser", "cors"]) {
  if (!packageJson.dependencies?.[dependency]) fail(`Missing required dependency: ${dependency}`);
}
if (packageJson.dependencies?.moongose) fail("Found misspelled dependency 'moongose'; use 'mongoose'.");
const envExample = await readFile(resolve(root, "public/temp/.env.example"), "utf8");
for (const key of ["PORT", "MONGODB_URL", "CORS_ORIGIN", "GEMINI_API_KEY", "GEMINI_MODEL"]) {
  if (!new RegExp(`^${key}=`, "m").test(envExample)) fail(`Missing ${key} in public/temp/.env.example.`);
}

// Check that local development secrets and uploaded medical files are ignored by Git.
const rootGitignore = await readFile(resolve(root, ".gitignore"), "utf8");
const backendGitignore = await readFile(resolve(root, "public/temp/.gitignore"), "utf8");
if (!rootGitignore.includes("public/temp/.env") && !backendGitignore.includes(".env")) {
  fail("The local backend .env file is not ignored by Git.");
}
if (!rootGitignore.includes("storage/medical-records/*")) {
  warnings.push("Confirm storage/medical-records is excluded from Git before uploading any files.");
}

// Scan source, HTML, styles, JSON, and documentation for accidentally embedded secrets.
const sourceFiles = [];
const scanExtensions = new Set([".js", ".html", ".css", ".json", ".md"]);
async function collectTextFiles(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!ignored.has(entry.name)) await collectTextFiles(resolve(directory, entry.name));
    } else if (entry.isFile() && scanExtensions.has(extname(entry.name))) {
      sourceFiles.push(resolve(directory, entry.name));
    }
  }
}
await collectTextFiles(root);
sourceFiles.push(resolve(root, "public/temp/.env.example"));
for (const file of sourceFiles) {
  const text = await readFile(file, "utf8");
  if (/AIza[0-9A-Za-z_-]{30,}|AQ\.[A-Za-z0-9_-]{24,}/.test(text)) fail(`Possible embedded Google API key in ${relative(root, file)}.`);
  if (/mongodb(?:\+srv)?:\/\/[^\s:@/]+:[^\s@/]+@/i.test(text)) fail(`Possible credential-bearing MongoDB URI in ${relative(root, file)}.`);
  if (/(?:API_KEY|ACCESS_TOKEN|CLIENT_SECRET)\s*[:=]\s*["'][^"']{16,}["']/i.test(text)) fail(`Possible hard-coded API credential in ${relative(root, file)}.`);
}

if (errors.length) {
  console.error("Clinova project check failed:");
  for (const error of errors) console.error(`- ${error}`);
  process.exit(1);
}

console.log(`JavaScript syntax check passed for ${jsFiles.length} files.`);
console.log("Frontend local asset references passed.");
console.log("Frontend page scripts load the shared API helper first.");
console.log("Frontend API prefixes match registered backend routers.");
console.log("Backend API route mounts and required dependencies passed.");
console.log("Environment template and Git secret-ignore checks passed.");
console.log("No obvious embedded Google API key or credential-bearing MongoDB URI found.");
for (const warning of warnings) console.warn(`Warning: ${warning}`);
