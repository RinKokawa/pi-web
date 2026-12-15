import assert from "node:assert/strict";
import test from "node:test";
import { createJiti } from "jiti";

const { browserTabLabel, mountBrowserTabTitle } = await createJiti(import.meta.url).import("./browser-tab-title.ts");

test("tabs distinguish sessions of one project without using its directory", () => {
  assert.equal(browserTabLabel("登录修复", "original prompt", "网站重构"), "登录修复 · 网站重构");
  assert.equal(browserTabLabel(undefined, " \n 搜索\t结果\nmore details", "网站重构"), "搜索 结果 · 网站重构");
  assert.equal(browserTabLabel("网站重构", undefined, "网站重构"), "网站重构");
  assert.equal(browserTabLabel(undefined, "(no messages)", "Project   One"), "Project One");
  assert.equal(browserTabLabel(), "");
  const pasted = "👩🏽‍💻".repeat(60);
  assert.equal(browserTabLabel(undefined, pasted), `${"👩🏽‍💻".repeat(50)}…`, "bounded prompt preview, whole graphemes");
  assert.equal(browserTabLabel(pasted), pasted, "an explicit title is not cut");
});

function fakeTab(t, widthOf = (text) => Array.from(text).length * 13) {
  t.mock.timers.enable({ apis: ["setInterval"] });
  const motion = Object.assign(new EventTarget(), { matches: false });
  const schedule = t.mock.fn(setInterval);
  const win = Object.assign(new EventTarget(), { matchMedia: () => motion, setInterval: schedule, clearInterval });
  let focused = true;
  const page = Object.assign(new EventTarget(), {
    head: {}, title: "Pi Web", visibilityState: "visible", hasFocus: () => focused,
    createElement: () => ({ getContext: () => ({ measureText: (text) => ({ width: widthOf(text) }) }) }),
  });
  let repaint;
  globalThis.document = page;
  globalThis.window = win;
  globalThis.MutationObserver = class {
    constructor(callback) { repaint = callback; }
    observe() {}
    disconnect() { repaint = undefined; }
  };
  t.after(() => { delete globalThis.document; delete globalThis.window; delete globalThis.MutationObserver; });
  return {
    page, schedule, tick: (ms) => t.mock.timers.tick(ms), mutate: () => repaint?.(),
    focus(value) { focused = value; win.dispatchEvent(new Event(value ? "focus" : "blur")); },
    show(value) { page.visibilityState = value ? "visible" : "hidden"; page.dispatchEvent(new Event("visibilitychange")); },
    reduce(value) { motion.matches = value; motion.dispatchEvent(new Event("change")); },
  };
}

test("an empty or short tab stays readable without scheduling frames", (t) => {
  const tab = fakeTab(t);
  const clean = mountBrowserTabTitle("");
  assert.equal(tab.page.title, "Pi Web");
  clean();
  const stop = mountBrowserTabTitle("登录修复");
  tab.focus(false);
  tab.focus(true);
  assert.equal(tab.page.title, "登录修复 - Pi Web");
  assert.equal(tab.schedule.mock.callCount(), 0);
  stop();
});

test("a wide title scrolls by whole graphemes only in the foreground and restarts from its beginning", (t) => {
  const label = "👩🏽‍💻修复网页标题";
  const tab = fakeTab(t, (text) => text === label ? 200 : 13);
  const full = `${label} - Pi Web`;
  const next = "修复网页标题 - Pi Web 👩🏽‍💻";
  tab.show(false);
  const stop = mountBrowserTabTitle(label);
  assert.equal(tab.schedule.mock.callCount(), 0, "opened in background");
  tab.show(true);
  tab.focus(true);
  assert.equal(tab.schedule.mock.callCount(), 1, "focus after visibility doesn't add a second timer");
  tab.tick(349);
  assert.equal(tab.page.title, full, "the full title stays for the first beat");
  tab.tick(1);
  assert.equal(tab.page.title, next);
  tab.page.title = "Pi Web";
  tab.mutate();
  assert.equal(tab.page.title, next, "an external head update restores the current frame");
  for (const toggle of [tab.focus, tab.show, (on) => tab.reduce(!on)]) {
    toggle(false);
    assert.equal(tab.page.title, full);
    tab.tick(10_000);
    assert.equal(tab.page.title, full);
    toggle(true);
    tab.tick(350);
    assert.equal(tab.page.title, next);
  }
  stop();
  assert.equal(tab.page.title, full, "cleanup leaves no partial title");
  tab.page.title = "Different session";
  tab.focus(false);
  tab.focus(true);
  tab.mutate();
  tab.tick(10_000);
  assert.equal(tab.page.title, "Different session", "old listeners and timers no longer own the tab");
});

test("the whole browser title rolls on one beat, including the brand and the wrap back to the start", (t) => {
  const tab = fakeTab(t, () => 200);
  const stop = mountBrowserTabTitle("Wi 界");
  for (const expected of [
    "i 界 - Pi Web W", "界 - Pi Web Wi", "- Pi Web Wi 界", "Pi Web Wi 界 -",
    "i Web Wi 界 - P", "Web Wi 界 - Pi", "eb Wi 界 - Pi W", "b Wi 界 - Pi We",
    "Wi 界 - Pi Web", "i 界 - Pi Web W",
  ]) {
    const previous = tab.page.title;
    tab.tick(349);
    assert.equal(tab.page.title, previous);
    tab.tick(1);
    assert.equal(tab.page.title, expected, "one visible grapheme per beat, no duplicate whitespace frame");
  }
  assert.equal(tab.schedule.mock.callCount(), 1);
  stop();
});
