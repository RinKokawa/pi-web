import assert from "node:assert/strict";
import test from "node:test";
import { createJiti } from "jiti";

const { browserTabLabel, mountBrowserTabTitle } = await createJiti(import.meta.url).import("./browser-tab-title.ts");

test("the project precedes the session name or first meaningful prompt line", () => {
  assert.equal(browserTabLabel("登录修复", "prompt", "网站重构"), "网站重构·登录修复");
  assert.equal(browserTabLabel(undefined, " \n 搜索\t结果\nmore details", "网站重构"), "网站重构·搜索 结果");
  assert.equal(browserTabLabel("网站重构", undefined, "网站重构"), "网站重构");
  assert.equal(browserTabLabel(undefined, "(no messages)", "Project   One"), "Project One");
  assert.equal(browserTabLabel("登录修复"), "登录修复");
  assert.equal(browserTabLabel(), "");
});

test("24 graphemes include the separator and ellipsis without splitting emoji", () => {
  const glyph = "👩🏽‍💻";
  assert.equal(browserTabLabel(glyph.repeat(21), "", "项目"), "项目·" + glyph.repeat(21));
  assert.equal(browserTabLabel(glyph.repeat(22), "", "项目"), "项目·" + glyph.repeat(20) + "…");
  assert.equal(browserTabLabel(undefined, glyph.repeat(60)), glyph.repeat(23) + "…");
  assert.equal(browserTabLabel("修复登录", "", "甲".repeat(50)), "甲".repeat(20) + "…·修…");
});

test("the tab stays static and restores its label after a metadata update", (t) => {
  let repaint;
  globalThis.document = { head: {}, title: "" };
  globalThis.MutationObserver = class {
    constructor(callback) { repaint = callback; }
    observe() {}
    disconnect() { repaint = undefined; }
  };
  t.after(() => { delete globalThis.document; delete globalThis.MutationObserver; });
  const clean = mountBrowserTabTitle("");
  assert.equal(document.title, "Pi Web");
  clean();
  const stop = mountBrowserTabTitle("项目·登录修复");
  assert.equal(document.title, "项目·登录修复");
  document.title = "Pi Web";
  repaint();
  assert.equal(document.title, "项目·登录修复");
  stop();
  assert.equal(repaint, undefined);
});
