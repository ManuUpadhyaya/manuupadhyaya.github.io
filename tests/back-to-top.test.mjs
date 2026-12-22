import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

class Element extends EventTarget {
  attributes = new Map();
  writes = [];
  children = [];
  className = "";
  style = {};
  scrollTop = 0;
  classList = { contains: (name) => this.className.split(/\s+/).includes(name) };

  setAttribute(name, value) {
    this.writes.push(name);
    this.attributes.set(name, String(value));
  }
  getAttribute(name) {
    return this.attributes.get(name) ?? null;
  }
  appendChild(child) {
    this.children.push(child);
    return child;
  }
  insertAdjacentElement(_position, child) {
    this.children.unshift(child);
  }
  set innerHTML(value) {
    if (value.includes("<svg")) this.svg = new Element();
  }
  querySelector(selector) {
    return selector === "svg" ? this.svg ?? null : null;
  }
  click() {
    this.dispatchEvent(new Event("click", { cancelable: true }));
  }
}

function loadControl({ footerType, observers = false } = {}) {
  const body = new Element();
  body.scrollHeight = 2000;
  const footer = {
    height: 100,
    reads: 0,
    getBoundingClientRect() {
      this.reads++;
      return { height: this.height };
    },
  };
  const document = {
    body,
    documentElement: new Element(),
    head: new Element(),
    createElement: () => new Element(),
    createTextNode: (text) => text,
    getElementById: (id) => body.children.find((element) => element.id === id),
    querySelector: (selector) => (selector === footerType ? footer : null),
  };
  const events = new EventTarget();
  const context = vm.createContext({
    document,
    scrollY: 0,
    innerHeight: 1000,
    addEventListener: events.addEventListener.bind(events),
  });
  context.window = context;
  let onIntersection, onResize;
  if (observers) {
    context.IntersectionObserver = class {
      constructor(callback) {
        onIntersection = callback;
      }
      observe(element) {
        assert.equal(element, footer);
      }
    };
    context.ResizeObserver = class {
      constructor(callback) {
        onResize = callback;
      }
      observe(element) {
        assert.equal(element, footer);
      }
    };
  }
  vm.runInContext(readFileSync(new URL("../assets/js/vanilla-back-to-top.min.js", import.meta.url), "utf8"), context);
  const setup = new URL("../assets/js/back-to-top.js", import.meta.url);
  vm.runInContext(readFileSync(setup, "utf8"), context);
  events.dispatchEvent(new Event("load"));
  const control = document.getElementById("back-to-top");
  return {
    control,
    document,
    footer,
    intersectFooter(visible) {
      onIntersection([{ isIntersecting: visible, intersectionRatio: visible ? 0.5 : 0, boundingClientRect: { height: footer.height } }]);
    },
    resizeFooter(height) {
      footer.height = height;
      onResize([{ target: footer }]);
    },
    scrollTo(top) {
      context.scrollY = top;
      body.scrollTop = top;
      document.documentElement.scrollTop = top;
      events.dispatchEvent(new Event("scroll"));
    },
  };
}

function press(control, key) {
  const event = new Event("keydown", { cancelable: true });
  Object.defineProperty(event, "key", { value: key });
  control.dispatchEvent(event);
  return event;
}

test("the back-to-top control has an accessible button name and hides its decorative arrow", () => {
  const { control } = loadControl();
  assert.equal(control.getAttribute("role"), "button");
  assert.equal(control.getAttribute("aria-label"), "Back to top");
  assert.equal(control.querySelector("svg").getAttribute("aria-hidden"), "true");
});

test("the back-to-top control joins the tab order only while it is shown", () => {
  const { control, scrollTo } = loadControl();
  assert.equal(control.getAttribute("tabindex"), "-1");
  assert.equal(control.getAttribute("aria-hidden"), "true");
  scrollTo(600);
  assert.equal(control.getAttribute("tabindex"), "0");
  assert.equal(control.getAttribute("aria-hidden"), "false");
  scrollTo(0);
  assert.equal(control.getAttribute("tabindex"), "-1");
  assert.equal(control.getAttribute("aria-hidden"), "true");
});

test("scrolling within the same visibility state does not rewrite accessibility attributes", () => {
  const { control, scrollTo } = loadControl();
  control.writes.length = 0;
  scrollTo(0);
  assert.deepEqual(control.writes, []);
  scrollTo(1);
  scrollTo(500);
  scrollTo(1000);
  assert.deepEqual(control.writes, ["tabindex", "aria-hidden"]);
  scrollTo(0);
  assert.deepEqual(control.writes, ["tabindex", "aria-hidden", "tabindex", "aria-hidden"]);
});

for (const key of ["Enter", " "]) {
  test(`${JSON.stringify(key)} activates the existing scroll-to-top behavior without scrolling the page by the key's default action`, () => {
    const { control, document, scrollTo } = loadControl();
    scrollTo(600);
    const event = press(control, key);
    assert.equal(event.defaultPrevented, true);
    assert.equal(document.body.scrollTop, 0);
    assert.equal(document.documentElement.scrollTop, 0);
  });
}

test("unrelated keys preserve scroll position and their default action", () => {
  const { control, document, scrollTo } = loadControl();
  scrollTo(600);
  assert.equal(press(control, "ArrowDown").defaultPrevented, false);
  assert.equal(document.body.scrollTop, 600);
});

test("the button clears the sticky footer without remeasuring on every scroll", () => {
  const { control, scrollTo, footer, intersectFooter, resizeFooter } = loadControl({ footerType: ".sticky-bottom", observers: true });
  scrollTo(100);
  intersectFooter(false);
  assert.equal(control.style.bottom, "15px");
  const reads = footer.reads;
  scrollTo(400);
  scrollTo(900);
  assert.equal(footer.reads, reads);
  scrollTo(901);
  intersectFooter(true);
  assert.equal(control.style.bottom, "115px");
  resizeFooter(125.5);
  assert.equal(control.style.bottom, "140.5px");
  scrollTo(500);
  intersectFooter(false);
  assert.equal(control.style.bottom, "15px");
});

test("a fixed footer reserves its full height, including after a resize", () => {
  const { control, scrollTo, resizeFooter } = loadControl({ footerType: ".fixed-bottom", observers: true });
  scrollTo(20);
  resizeFooter(80);
  assert.equal(control.style.bottom, "95px");
  scrollTo(600);
  resizeFooter(120);
  assert.equal(control.style.bottom, "135px");
});

test("the scroll fallback tracks changing document length and the footer boundary", () => {
  const { control, scrollTo, document } = loadControl({ footerType: ".sticky-bottom" });
  scrollTo(900);
  assert.equal(control.style.bottom, "15px");
  scrollTo(901);
  assert.equal(control.style.bottom, "115px");
  document.body.scrollHeight = 3000;
  scrollTo(902);
  assert.equal(control.style.bottom, "15px");
});
