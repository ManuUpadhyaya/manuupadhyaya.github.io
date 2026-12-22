import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { create } from "fontkit";
import wawoff2 from "wawoff2";

const directory = new URL("../assets/fonts/mathjax-newcm-4.1.3/", import.meta.url);

async function loadFont(url) {
  return create(Buffer.from(await wawoff2.decompress(readFileSync(url))));
}

test("NewCM subsets cover disjoint CSS ranges with the original glyphs and metrics", async () => {
  const original = await loadFont(new URL("../node_modules/@mathjax/mathjax-newcm-font/chtml/woff2/mjx-ncm-n.woff2", import.meta.url));
  const ranges = JSON.parse(readFileSync(new URL("subsets.json", directory), "utf8"));
  const covered = new Set();
  for (const name of ["core", "extra"]) {
    const subset = await loadFont(new URL(`site-${name}.woff2`, directory));
    assert.equal(subset.familyName, `SiteMath-${name}`);
    for (const metric of ["unitsPerEm", "ascent", "descent", "lineGap"]) {
      assert.equal(subset[metric], original[metric], metric);
    }
    const points = subset.characterSet.map((code) => `U+${code.toString(16).toUpperCase()}`);
    assert.equal(ranges[name], points.join(","));
    for (const code of subset.characterSet) {
      assert.ok(!covered.has(code), `Duplicate character ${code}`);
      covered.add(code);
      const expected = original.glyphForCodePoint(code);
      const actual = subset.glyphForCodePoint(code);
      assert.notEqual(expected.id, 0);
      assert.equal(actual.advanceWidth, expected.advanceWidth, `Width of ${code}`);
      assert.equal(actual.path.toSVG(), expected.path.toSVG(), `Outline of ${code}`);
    }
  }
});
