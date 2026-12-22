import { readFile, readdir, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { isAbsolute, join, relative, resolve, sep } from "node:path";
import { parseArgs } from "node:util";
import { parse } from "parse5";
import { PurgeCSS } from "purgecss";
import valueParser from "postcss-value-parser";

const origin = "https://style-delivery.invalid";
const { values } = parseArgs({
  options: { source: { type: "string" }, dest: { type: "string" }, baseurl: { type: "string", default: "" } },
});
const source = resolve(values.source || ".");
const dest = resolve(values.dest || join(source, "_site"));
const baseurl = values.baseurl.replace(/\/$/, "");
if (baseurl && (!baseurl.startsWith("/") || baseurl.startsWith("//") || /[?#]/.test(baseurl))) {
  throw new Error(`Expected a root-relative site baseurl, received ${JSON.stringify(baseurl)}`);
}

// Use the production purge policy, rebased to Jekyll's actual output
// directory. Keep the original CSS assets for subsequent watch rebuilds.
const require = createRequire(import.meta.url);
const config = require(join(source, "purgecss.config.js"));
// PurgeCSS would otherwise drop the standalone pseudo-class in MDB's
// ".disabled,:disabled" rule even when a button can become disabled.
const safelist = { ...config.safelist, standard: [...(config.safelist?.standard || []), ":disabled"] };
function outputGlob(pattern) {
  if (typeof pattern !== "string") return pattern;
  const absolute = resolve(source, pattern);
  const fromDefault = relative(join(source, "_site"), absolute);
  return fromDefault !== ".." && !fromDefault.startsWith(`..${sep}`) && !isAbsolute(fromDefault) ? join(dest, fromDefault) : absolute;
}
const purge = await new PurgeCSS().purge({
  ...config,
  safelist,
  content: config.content.map(outputGlob),
  css: config.css.map(outputGlob),
  skippedContentGlobs: (config.skippedContentGlobs || []).map(outputGlob),
});
const purged = new Map(purge.map(({ file, css }) => [resolve(file), css]));

// Include state classes added by interactive scripts and lazy-loaded figures.
const scripts = config.content.filter((pattern) => /\.m?js$/.test(pattern)).map(outputGlob);

async function pageStyles(html, styles) {
  const trimmed = await new PurgeCSS().purge({
    ...config,
    safelist,
    content: [{ raw: html, extension: "html" }, ...scripts],
    css: styles.map(({ file, css }) => ({ name: file, raw: css })),
    keyframes: true, // MDB includes the entire Animate.css library.
  });
  return new Map(trimmed.map(({ file, css }) => [file, css]));
}

function cssUnescape(value) {
  return value.replace(/\\(?:([\da-f]{1,6})\s?|\r\n|[\n\r\f]|(.))/gi, (_match, hex, character) => {
    if (!hex) return character || "";
    const codepoint = Number.parseInt(hex, 16);
    return codepoint && codepoint <= 0x10ffff && !(codepoint >= 0xd800 && codepoint <= 0xdfff) ? String.fromCodePoint(codepoint) : "\ufffd";
  });
}

function rebaseUrls(css, stylesheetUrl) {
  const replacements = [];
  valueParser(css).walk((node) => {
    if (node.type !== "function" || node.value.toLowerCase() !== "url") return;
    const value = node.nodes.find((child) => child.type === "word" || child.type === "string");
    if (!value) return false;
    const decoded = cssUnescape(value.value);
    if (!decoded || /^(?:\/|#|[a-z][\w+.-]*:)/i.test(decoded)) return false;
    const url = new URL(decoded, new URL(stylesheetUrl, origin));
    // URL serialization can retain quotes and parentheses that CSS originally
    // escaped. Encode them so the rebased URL remains one CSS token.
    let replacement = url.href.slice(origin.length).replace(/["'()]/g, (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`);
    if (value.type === "string") replacement = `${value.quote}${replacement}${value.quote}`;
    replacements.push({ start: value.sourceIndex, end: value.sourceEndIndex, replacement });
    return false;
  });
  return replaceRanges(css, replacements);
}

function replaceRanges(input, replacements) {
  for (const { start, end, replacement } of replacements.sort((a, b) => b.start - a.start)) {
    input = input.slice(0, start) + replacement + input.slice(end);
  }
  return input;
}

async function htmlFiles(directory) {
  const files = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) files.push(...(await htmlFiles(path)));
    else if (entry.isFile() && entry.name.endsWith(".html")) files.push(path);
  }
  return files;
}

function attributesForStyle(attributes) {
  return attributes
    .filter(({ name }) => name !== "href" && name !== "rel")
    .map(({ name, value }) =>
      value === "" ? ` ${name}` : ` ${name}="${value.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;")}"`
    )
    .join("");
}

const stylesheetCache = new Map();
async function inlinePage(path) {
  const html = await readFile(path, "utf8");
  const document = parse(html, { sourceCodeLocationInfo: true });
  const pageUrl = `${baseurl}/${relative(dest, path).split(sep).join("/")}`;
  const replacements = [];
  // Discover opt-in article styles before a browser has to lay out thousands
  // of equations. Retain their order without reserializing any math markup.
  const articleStyles = [];
  let headEnd;
  async function visit(node) {
    if (node.tagName === "head") headEnd = node.sourceCodeLocation?.endTag?.startOffset;
    if (node.tagName === "style" && node.attrs.some(({ name }) => name === "data-article-style")) {
      const { startOffset: start, endOffset: end } = node.sourceCodeLocation;
      articleStyles.push({ start, end, replacement: "" });
    }
    if (node.tagName === "link") {
      const attributes = new Map(node.attrs.map(({ name, value }) => [name, value]));
      const rel = (attributes.get("rel") || "").toLowerCase().trim();
      const media = (attributes.get("media") || "").toLowerCase().trim();
      if (rel !== "stylesheet" || /^(?:print|none)$/.test(media) || ["defer", "async", "onload", "disabled"].some((name) => attributes.has(name)))
        return;
      const href = attributes.get("href");
      if (!href || /^(?:\/\/|[a-z][\w+.-]*:)/i.test(href)) return;
      const url = new URL(href, new URL(pageUrl, origin));
      if (!url.pathname.startsWith(`${baseurl}/`)) return;
      const asset = decodeURIComponent(url.pathname.slice(baseurl.length + 1));
      if (!/^assets\/css\/(?:(?:bootstrap\.min|mdb\.min|main)\.css|mathjax\/[\w-]+\.css)$/.test(asset)) return;
      const file = join(dest, asset);
      if (!stylesheetCache.has(file)) {
        // An external UTF-8 decoder consumes the initial BOM. Inside an HTML
        // style element it becomes CSS text and would corrupt the first selector.
        const css = (purged.get(file) ?? (await readFile(file, "utf8"))).replace(/^\uFEFF/, "");
        if (/<\/style[\s/>]/i.test(css)) throw new Error(`Unsafe </style> in ${file}`);
        stylesheetCache.set(file, rebaseUrls(css, url.pathname));
      }
      const location = node.sourceCodeLocation;
      replacements.push({
        start: location.startOffset,
        end: location.endOffset,
        attributes: attributesForStyle(node.attrs),
        file,
        css: stylesheetCache.get(file),
      });
    }
    for (const child of node.childNodes || []) await visit(child);
  }
  await visit(document);
  if (!replacements.length) return null;
  // Only narrow the shared stylesheets. MathJax already emits page-specific
  // CSS, and its layout rules and glyph metrics must remain byte-for-byte intact.
  const styles = await pageStyles(
    html,
    replacements.filter(({ file }) => purged.has(file))
  );
  for (const item of replacements) item.replacement = `<style${item.attributes}>${styles.get(item.file) ?? item.css}</style>`;
  const count = replacements.length;
  if (articleStyles.length && headEnd != null) {
    const replacement = articleStyles.map(({ start, end }) => html.slice(start, end)).join("");
    replacements.push(...articleStyles, { start: headEnd, end: headEnd, replacement });
  }
  return { path, html: replaceRanges(html, replacements), count };
}

// Validate every page and stylesheet before writing; malformed/missing assets
// must stop the build instead of publishing partially optimized pages.
const changes = [];
for (const file of await htmlFiles(dest)) {
  const change = await inlinePage(file);
  if (change) changes.push(change);
}
for (const { path, html } of changes) await writeFile(path, html);
console.log(`Inlined ${changes.reduce((sum, { count }) => sum + count, 0)} blocking stylesheets across ${changes.length} pages`);
