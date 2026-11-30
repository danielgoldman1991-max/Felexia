// @shop/core is a TypeScript path alias for packages/shop-core. Node test
// harnesses require() that specifier, so publish a CommonJS build when the
// package is present. Branches without Felexia Shop leave resolution unchanged.
const fs = require("node:fs");
const path = require("node:path");
const root = path.resolve(__dirname, "..");
const sourceDir = path.join(root, "packages/shop-core/src");
if (!fs.existsSync(path.join(sourceDir, "index.ts"))) process.exit(0);

const ts = require("typescript");
const outDir = path.join(root, "node_modules/@shop/core");
fs.mkdirSync(outDir, { recursive: true });
for (const name of fs.readdirSync(sourceDir)) {
  if (!name.endsWith(".ts")) continue;
  const source = fs.readFileSync(path.join(sourceDir, name), "utf8");
  const compiled = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
    },
  }).outputText;
  fs.writeFileSync(path.join(outDir, name.replace(/\.ts$/, ".js")), compiled);
}
fs.writeFileSync(path.join(outDir, "package.json"), JSON.stringify({
  name: "@shop/core",
  private: true,
  main: "index.js",
}) + "\n");
