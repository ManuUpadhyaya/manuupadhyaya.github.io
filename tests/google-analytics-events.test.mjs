import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

const source = readFileSync(new URL("../assets/js/google-analytics-events.js", import.meta.url), "utf8");

function track(href, path = "/") {
  const location = new URL(path, "https://example.org");
  const events = [];
  let click;
  class Element {
    getAttribute(name) {
      return name === "href" ? href : null;
    }
    get href() {
      return new URL(href, location).href;
    }
    closest(selector) {
      return selector === "a[href]" ? this : null;
    }
  }
  vm.runInNewContext(source, {
    Element,
    URL,
    document: { addEventListener: (type, handler) => (click = handler) },
    window: { location, gtag: (type, name, params) => events.push({ name, ...params }) },
  });
  click({ target: new Element() });
  return events;
}

test("only web links can count as CV downloads", () => {
  for (const scheme of ["data:", "vbscript:", "JaVaScRiPt:", "ftp://files.example.org"]) {
    assert.deepEqual(track(scheme + "/share/CV.pdf"), [], scheme);
  }
  const [cv] = track("../share/CV.pdf?ref=test#page=1", "/publications/");
  assert.equal(cv.name, "cv_download");
  assert.equal(cv.link_url, "https://example.org/share/CV.pdf");
});

test("email, outbound and internal links remain distinct", () => {
  const [mail] = track("MailTo:contact@example.org?subject=Hello");
  assert.equal(mail.name, "email_click");
  assert.equal(mail.link_url, undefined);
  assert.deepEqual(track("/news/"), []);
  assert.deepEqual(track("#top"), []);
  assert.equal(track("http://example.net/")[0].name, "outbound_link_click");
  assert.equal(track("https://example.net/", "/publications/")[0].name, "publication_outbound_click");
  assert.equal(track("https://example.net/", "/software/")[0].name, "software_outbound_click");
});
