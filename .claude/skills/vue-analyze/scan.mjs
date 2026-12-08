// Deterministic inventory of every SFC under client/src, printed as JSON.
// Usage: node .claude/skills/vue-analyze/scan.mjs [repoRoot]
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { createRequire } from "node:module";
import { createHash } from "node:crypto";

const root = resolve(process.argv[2] ?? ".");
const clientDir = join(root, "client");
// Resolve the compiler from the client's own node_modules (Vite pulls it in).
const { parse } = createRequire(join(clientDir, "package.json"))(
  "@vue/compiler-sfc",
);

const ELEMENT = 1,
  INTERPOLATION = 5,
  ATTRIBUTE = 6,
  DIRECTIVE = 7;
// Calls that are cheap by design (i18n lookups, currency helpers) still get listed,
// but under `allowedCalls` so the report can tell them apart from real candidates.
const CHEAP_CALLS = new Set(["t", "$t", "String", "Number", "Boolean"]);

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (name.endsWith(".vue")) out.push(p);
  }
  return out;
}

const count = (src, re) => (src.match(re) || []).length;
const lineOf = (src, idx) => src.slice(0, idx).split("\n").length;

function scanTemplate(ast, file) {
  const vFor = [],
    templateCalls = [],
    svgRoots = [];
  const components = new Set();
  const visit = (node, insideSvg) => {
    if (node.type === INTERPOLATION)
      collectCalls(node.content.content, node.loc.start.line);
    if (node.type !== ELEMENT) {
      (node.children || []).forEach((c) => visit(c, insideSvg));
      return;
    }
    if (/^[A-Z]/.test(node.tag) || node.tag.includes("-"))
      components.add(node.tag);
    if (node.tag === "svg" && !insideSvg) {
      svgRoots.push({
        line: node.loc.start.line,
        lines: node.loc.end.line - node.loc.start.line + 1,
      });
    }
    for (const p of node.props) {
      if (p.type !== DIRECTIVE || !p.exp) continue;
      if (
        p.name === "bind" ||
        p.name === "if" ||
        p.name === "else-if" ||
        p.name === "show"
      ) {
        collectCalls(p.exp.content, p.loc.start.line);
      }
      if (p.name === "for") vFor.push(checkFor(node, p));
    }
    node.children.forEach((c) => visit(c, insideSvg || node.tag === "svg"));
  };
  function collectCalls(expr, line) {
    for (const m of expr.matchAll(/(?<![.\w$])([A-Za-z_$][\w$]*)\s*\(/g)) {
      templateCalls.push({
        line,
        call: m[1],
        cheap: CHEAP_CALLS.has(m[1]),
        expr: expr.trim().slice(0, 120),
      });
    }
  }
  function checkFor(node, dir) {
    // "(item, index) in items" -> alias list; a key equal to the 2nd/3rd alias is an index key.
    const [lhs, source] = dir.exp.content.split(/\s+(?:in|of)\s+/);
    const aliases = lhs
      .replace(/[()]/g, "")
      .split(",")
      .map((s) => s.trim());
    const keyHolder =
      node.tag === "template"
        ? (node.children.find((c) => c.type === ELEMENT) ?? node)
        : node;
    const keyProp = [node, keyHolder]
      .flatMap((n) => n.props)
      .find(
        (p) =>
          (p.type === DIRECTIVE &&
            p.name === "bind" &&
            p.arg?.content === "key") ||
          (p.type === ATTRIBUTE && p.name === "key"),
      );
    const key = keyProp
      ? (keyProp.exp?.content ?? keyProp.value?.content)
      : null;
    const indexAliases = aliases.slice(1);
    return {
      line: dir.loc.start.line,
      source: source?.trim(),
      key,
      issue: !key
        ? "missing-key"
        : indexAliases.includes(key.trim())
          ? "index-key"
          : null,
      // A call in the v-for source re-runs on every render of the parent.
      callInSource: /\w\s*\(/.test(source ?? ""),
    };
  }
  visit(ast, false);
  return { vFor, templateCalls, svgRoots, components: [...components].sort() };
}

function scanScript(content, offset) {
  const at = (re) =>
    [...content.matchAll(re)].map((m) => offset + lineOf(content, m.index) - 1);
  return {
    refs: count(content, /\bref\(/g),
    reactives: count(content, /\breactive\(/g),
    computed: count(content, /\bcomputed\(/g),
    watchers: at(/\bwatch(Effect)?\(/g),
    deepWatchers: at(/deep:\s*true/g),
    apiCalls: at(/\bapi\.\w+\(/g),
    composables: [
      ...new Set([...content.matchAll(/\b(use[A-Z]\w*)\(/g)].map((m) => m[1])),
    ].sort(),
    // Function names defined locally: the cross-file pass looks for the same name in several SFCs.
    functions: [
      ...content.matchAll(
        /(?:function\s+(\w+)|const\s+(\w+)\s*=\s*(?:async\s*)?\([^)]*\)\s*=>)/g,
      ),
    ].map((m) => ({
      name: m[1] || m[2],
      line: offset + lineOf(content, m.index) - 1,
    })),
  };
}

// Normalised CSS rule bodies, hashed so identical blocks in different files group together.
function styleRules(styles) {
  const rules = [];
  for (const s of styles) {
    for (const m of s.content.matchAll(/([^{}]+)\{([^{}]+)\}/g)) {
      const body = m[2]
        .split(";")
        .map((d) => d.trim())
        .filter(Boolean)
        .sort()
        .join(";");
      if (body.split(";").length < 3) continue; // tiny rules collide by chance
      rules.push({
        selector: m[1].trim().replace(/\s+/g, " "),
        hash: createHash("sha1").update(body).digest("hex").slice(0, 10),
        line: s.loc.start.line + lineOf(s.content, m.index) - 1,
      });
    }
  }
  return rules;
}

const files = walk(join(clientDir, "src")).sort();
const components = files.map((path) => {
  const src = readFileSync(path, "utf8");
  const { descriptor, errors } = parse(src, { filename: path });
  const script = descriptor.scriptSetup ?? descriptor.script;
  const blockLines = (b) => (b ? b.loc.end.line - b.loc.start.line + 1 : 0);
  return {
    file: relative(root, path),
    lines: src.split("\n").length,
    blocks: {
      template: blockLines(descriptor.template),
      script: blockLines(script),
      style: descriptor.styles.reduce((n, s) => n + blockLines(s), 0),
      scopedStyle: descriptor.styles.some((s) => s.scoped),
      scriptSetup: Boolean(descriptor.scriptSetup),
    },
    parseErrors: errors.map((e) => String(e.message ?? e)),
    template: descriptor.template
      ? scanTemplate(descriptor.template.ast, path)
      : null,
    script: script ? scanScript(script.content, script.loc.start.line) : null,
    _rules: styleRules(descriptor.styles),
  };
});

// Cross-file signals: same function name or identical CSS body in 2+ SFCs.
const group = (items, keyOf) => {
  const m = new Map();
  for (const it of items) m.set(keyOf(it), [...(m.get(keyOf(it)) ?? []), it]);
  return [...m.entries()].filter(
    ([, v]) => new Set(v.map((x) => x.file)).size > 1,
  );
};
const sharedFunctions = group(
  components.flatMap((c) =>
    (c.script?.functions ?? []).map((f) => ({ ...f, file: c.file })),
  ),
  (f) => f.name,
).map(([name, sites]) => ({
  name,
  sites: sites.map((s) => `${s.file}:${s.line}`),
}));
const duplicateCss = group(
  components.flatMap((c) => c._rules.map((r) => ({ ...r, file: c.file }))),
  (r) => r.hash,
).map(([hash, sites]) => ({
  hash,
  sites: sites.map((s) => `${s.file}:${s.line} ${s.selector}`),
}));
components.forEach((c) => delete c._rules);

console.log(
  JSON.stringify(
    {
      root,
      scanned: components.length,
      components,
      crossFile: { sharedFunctions, duplicateCss },
    },
    null,
    2,
  ),
);
