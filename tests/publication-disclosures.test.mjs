import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

test("publication panels expose only open content, independently for each paper", () => {
  const panels = new Map();
  function paper(key) {
    const buttons = ["abstract", "bibtex", "video"].map((kind) => {
      const id = `${key}-${kind}`;
      const panel = { inert: true, open: false };
      panel.classList = {
        contains: (name) => name === "open" && panel.open,
        toggle: (name, state) => (panel.open = state ?? !panel.open),
      };
      panels.set(id, panel);
      const button = new EventTarget();
      button.classList = { contains: (name) => name === `${kind}-toggle` };
      const attributes = new Map([
        ["aria-controls", id],
        ["aria-expanded", "false"],
      ]);
      button.getAttribute = (name) => attributes.get(name);
      button.setAttribute = (name, value) => attributes.set(name, String(value));
      button.check = (open) => {
        assert.equal(panel.open, open, id);
        assert.equal(panel.inert, !open, id);
        assert.equal(button.getAttribute("aria-expanded"), String(open), id);
      };
      return button;
    });
    return { buttons, querySelectorAll: (selector) => (selector === "button[aria-controls]" ? buttons : []) };
  }
  const papers = [paper("first"), paper("second")];
  const document = {
    querySelectorAll: (selector) => (selector === ".publications .links" ? papers : []),
    getElementById: (id) => panels.get(id),
    createElement: () => ({}),
  };
  vm.runInNewContext(readFileSync(new URL("../assets/js/publications.js", import.meta.url), "utf8"), {
    document,
    window: {},
    determineComputedTheme: () => "light",
  });
  const [abstract, bibtex, video] = papers[0].buttons;
  const other = papers[1].buttons[0];
  other.dispatchEvent(new Event("click"));
  abstract.dispatchEvent(new Event("click"));
  abstract.check(true);
  bibtex.dispatchEvent(new Event("click"));
  abstract.check(false);
  bibtex.check(true);
  video.dispatchEvent(new Event("click"));
  bibtex.check(false);
  video.check(true);
  abstract.dispatchEvent(new Event("click"));
  video.check(true);
  abstract.dispatchEvent(new Event("click"));
  abstract.check(false);
  other.check(true);
});
