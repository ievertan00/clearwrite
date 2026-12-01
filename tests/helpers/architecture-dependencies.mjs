import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseAst } from "vite";

const SOURCE = /\.(?:[cm]?js|[cm]?ts|jsx|tsx)$/i;
const EXTENSIONS = [".mjs", ".js", ".cjs", ".mts", ".ts", ".cts", ".jsx", ".tsx", ".json"];
const forbidden = ["lib/db/", "lib/application/", "lib/server/", "lib/features/", "apps/"];
const normalize = file => file.replaceAll("\\", "/");

export function sourceFiles(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const full = path.join(dir, entry.name);
    return entry.isDirectory() ? sourceFiles(full) : SOURCE.test(entry.name) ? [full] : [];
  });
}

function literal(node) {
  if (node?.type === "Literal" && typeof node.value === "string") return node.value;
  if (node?.type === "TemplateLiteral" && !node.expressions.length) return node.quasis[0].value.cooked;
  return null;
}

// Syntax-tree inspection handles comments, multiline declarations, side-effect
// imports, re-exports, CommonJS require and dynamic imports equally.
export function dependencies(source, filename = "source.mjs") {
  const extension = path.extname(filename).toLowerCase();
  const lang = extension === ".tsx" ? "tsx" : extension === ".jsx" ? "jsx" : [".ts", ".mts", ".cts"].includes(extension) ? "ts" : "js";
  const ast = parseAst(source, { lang, sourceType: "unambiguous" }, filename);
  const result = [];
  function visit(value) {
    if (!value || typeof value !== "object") return;
    if (Array.isArray(value)) { value.forEach(visit); return; }
    if (["ImportDeclaration", "ExportNamedDeclaration", "ExportAllDeclaration"].includes(value.type) && value.source) result.push(literal(value.source));
    if (value.type === "ImportExpression") result.push(literal(value.source));
    if (value.type === "CallExpression" && value.callee?.type === "Identifier" && value.callee.name === "require") result.push(literal(value.arguments[0]));
    if (value.type === "TSImportEqualsDeclaration" && value.moduleReference?.type === "TSExternalModuleReference") result.push(literal(value.moduleReference.expression));
    for (const child of Object.values(value)) visit(child);
  }
  visit(ast);
  return result;
}

function resolveLocal(file, specifier) {
  const target = specifier.startsWith("file:") ? fileURLToPath(specifier) : path.resolve(path.dirname(file), specifier);
  const candidates = [target, ...EXTENSIONS.map(ext => target + ext), ...EXTENSIONS.map(ext => path.join(target, `index${ext}`))];
  return candidates.find(candidate => {
    try { return fs.statSync(candidate).isFile(); } catch { return false; }
  });
}

// Follow every reachable local source, including allowed shared/domain barrels.
// Stop at grandfathered internal edges: those exceptions are narrowly scoped
// and do not grant permissions to any other caller or intermediary.
export function collectBoundaryViolations(root, entries, exceptions = new Set()) {
  const violations = new Set(), visited = new Set();
  const rel = file => normalize(path.relative(root, file));
  function scan(file) {
    file = fs.realpathSync(file);
    if (visited.has(file) || !SOURCE.test(file)) return;
    visited.add(file);
    for (const specifier of dependencies(fs.readFileSync(file, "utf8"), file)) {
      if (specifier === null || specifier.startsWith("#") || specifier === "igt" || specifier.startsWith("igt/")) {
        violations.add(`${rel(file)} -> unresolved or computed module dependency`);
        continue;
      }
      if (!specifier.startsWith(".") && !specifier.startsWith("file:") && !path.isAbsolute(specifier)) continue;
      const resolved = resolveLocal(file, specifier);
      if (!resolved) { violations.add(`${rel(file)} -> unresolved local dependency ${specifier}`); continue; }
      const target = fs.realpathSync(resolved);
      const relativeTarget = rel(target);
      const edge = `${rel(file)} -> ${relativeTarget}`;
      if (relativeTarget === ".." || relativeTarget.startsWith("../") || path.isAbsolute(relativeTarget)) {
        violations.add(edge); continue;
      }
      if (forbidden.some(prefix => relativeTarget.startsWith(prefix))) {
        if (!exceptions.has(edge)) violations.add(edge);
        continue;
      }
      scan(target);
    }
  }
  for (const entry of entries) scan(entry);
  return [...violations].sort();
}
