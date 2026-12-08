"use strict";

const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const root = path.join(__dirname, "..");
const itemNameCode = readFileSync(path.join(root, "item-name.js"), "utf8");
const backgroundCode = readFileSync(path.join(root, "background.js"), "utf8");
const contentCode = readFileSync(path.join(root, "content.js"), "utf8");

function headingWithText(html) {
  return {
    cloneNode(deep) {
      assert.equal(deep, true);
      let text = html;
      return {
        get textContent() { return text; },
        querySelectorAll(hqSelector) {
          assert.equal(hqSelector, ".sys_hq_element");
          return text.includes("") ? [{ remove() { text = text.replace("", ""); } }] : [];
        }
      };
    }
  };
}

function background({ response, fetchError, apiName = "browser" } = {}) {
  let listener;
  const requests = [];
  vm.runInNewContext(backgroundCode, {
    [apiName]: { runtime: { onMessage: { addListener(fn) { listener = fn; } } } },
    fetch: async (url, options) => {
      requests.push({ url, options });
      if (fetchError) throw fetchError;
      return response || { ok: true, text: async () => " Grand Champion's Falchion " };
    }
  });
  function send(message) {
    return new Promise((resolve) => {
      assert.equal(listener(message, {}, resolve), true);
    });
  }
  return { listener, requests, send };
}

async function content({ hostname, pathname, name, originalName = "Original", rejection, clipboardError, hasHeading = true, existing = false, apiName = "browser", response }) {
  const requests = [];
  const errors = [];
  const clipboard = [];
  const timers = new Map();
  let now = 0;
  let nextTimer = 0;
  let inserted = existing ? { id: "lodestone-translator-name" } : null;
  const heading = {
    ...headingWithText(originalName),
    isConnected: true,
    childNodes: [{ textContent: originalName }],
    replaceChildren(...nodes) { this.children = nodes; },
    after(node) { inserted = node; }
  };
  const document = {
    querySelector(selector) {
      assert.equal(selector, "h2.db-view__item__text__name");
      return hasHeading ? heading : null;
    },
    getElementById() { return inserted; },
    createTextNode(text) { return { textContent: text }; },
    createElement(tag) {
      return {
        tag,
        children: [],
        attributes: {},
        listeners: {},
        append(...nodes) { this.children.push(...nodes); },
        setAttribute(name, value) { this.attributes[name] = value; },
        addEventListener(event, listener) { this.listeners[event] = listener; }
      };
    }
  };
  vm.runInNewContext(`${itemNameCode}\n${contentCode}`, {
    location: { hostname, pathname },
    document,
    [apiName]: { runtime: { sendMessage(message) {
      requests.push(message);
      return rejection ? Promise.reject(rejection) : Promise.resolve(response ?? { ok: true, html: name });
    } } },
    DOMParser: class {
      parseFromString(html, type) {
        assert.equal(type, "text/html");
        return { querySelector(selector) {
          assert.equal(selector, "h2.db-view__item__text__name");
          return html === "" ? null : headingWithText(html);
        } };
      }
    },
    navigator: { clipboard: { async writeText(text) {
      if (clipboardError) throw clipboardError;
      clipboard.push(text);
    } } },
    setTimeout(callback, delay) {
      const id = ++nextTimer;
      timers.set(id, { callback, due: now + delay });
      return id;
    },
    clearTimeout(id) { timers.delete(id); },
    console: { error(...args) { errors.push(args); } }
  });
  await new Promise((resolve) => setImmediate(resolve));
  function advanceTime(ms) {
    now += ms;
    for (const [id, timer] of timers) {
      if (timer.due <= now) {
        timers.delete(id);
        timer.callback();
      }
    }
  }
  return { requests, heading, inserted, errors, clipboard, advanceTime };
}

test("fetches the alternate page without cookies in Firefox and Chrome", async () => {
  for (const [language, host] of [["en", "eu"], ["fr", "fr"]]) {
    for (const apiName of ["browser", "chrome"]) {
      const { send, requests } = background({ apiName });
      const result = await send({ type: "get-alternate-item-name", itemId: "cf6f923c9ee", language });
      assert.equal(result.ok, true);
      assert.equal(result.html, " Grand Champion's Falchion ");
      assert.equal(requests[0].url, `https://${host}.finalfantasyxiv.com/lodestone/playguide/db/item/cf6f923c9ee/`);
      assert.equal(requests[0].options.credentials, "omit");
      assert.equal(requests[0].options.redirect, "error");
    }
  }
});

test("parses the alternate heading and removes its HQ element", async () => {
  const result = await content({
    hostname: "fr.finalfantasyxiv.com",
    pathname: "/lodestone/playguide/db/item/7992765ec34/",
    name: " Potion \n\n",
    apiName: "chrome"
  });
  assert.equal(result.inserted.children[2].textContent, "Potion");
});

test("reports invalid requests and failed responses", async () => {
  const request = { type: "get-alternate-item-name", itemId: "abc", language: "en" };
  const invalid = background();
  assert.equal(invalid.listener({ type: "other" }), undefined);
  assert.match((await invalid.send({ ...request, itemId: "../other" })).error, /Invalid/);
  assert.match((await invalid.send({ ...request, language: "de" })).error, /Invalid/);
  assert.equal(invalid.requests.length, 0);

  assert.match((await background({ response: { ok: false, status: 404 } }).send(request)).error, /HTTP 404/);
  assert.match((await background({ fetchError: new Error("offline") }).send(request)).error, /offline/);
});

test("inserts the alternate name directly after the item heading for each supported region", async () => {
  const cases = [
    ["fr.finalfantasyxiv.com", "en", "🇬🇧", "Grand Champion's Falchion", "Copié !"],
    ["eu.finalfantasyxiv.com", "fr", "🇫🇷", "Fauchon de grand champion", "Copied!"],
    ["na.finalfantasyxiv.com", "fr", "🇫🇷", "Fauchon de grand champion", "Copied!"]
  ];
  for (const [hostname, language, flag, name, copiedMessage] of cases) {
    const result = await content({
      hostname, pathname: "/lodestone/playguide/db/item/cf6f923c9ee/", name
    });
    assert.equal(result.requests.length, 1);
    assert.equal(result.requests[0].itemId, "cf6f923c9ee");
    assert.equal(result.requests[0].language, language);
    assert.equal(result.inserted.tag, "p");
    assert.equal(result.inserted.children[0].textContent, flag);
    const button = result.inserted.children[2];
    assert.equal(button.tag, "button");
    assert.equal(button.lang, language);
    assert.equal(button.textContent, name);
    await button.listeners.click();
    assert.deepEqual(result.clipboard, [name]);
    assert.equal(result.inserted.children[3].textContent, copiedMessage);
    assert.equal(result.errors.length, 0);
  }
});

test("clears copy confirmation after two seconds, restarting the timer on another click", async () => {
  const result = await content({
    hostname: "fr.finalfantasyxiv.com",
    pathname: "/lodestone/playguide/db/item/abc/",
    name: "Potion"
  });
  const button = result.inserted.children[2];
  const status = result.inserted.children[3];
  await button.listeners.click();
  result.advanceTime(1500);
  assert.equal(status.textContent, "Copié !");
  await button.listeners.click();
  result.advanceTime(500);
  assert.equal(status.textContent, "Copié !");
  result.advanceTime(1500);
  assert.equal(status.textContent, "");
});

test("copies the original name without its HQ marker even if the translation request fails", async () => {
  const result = await content({
    hostname: "fr.finalfantasyxiv.com",
    pathname: "/lodestone/playguide/db/item/abc/",
    originalName: "Potion ",
    rejection: new Error("offline")
  });
  const [button, status] = result.heading.children;
  assert.equal(button.tag, "button");
  assert.equal(button.children[0].textContent, "Potion ");
  await button.listeners.click();
  assert.deepEqual(result.clipboard, ["Potion"]);
  assert.equal(status.textContent, "Copié !");
  result.advanceTime(2000);
  assert.equal(status.textContent, "");
  assert.equal(result.errors.length, 1);
});

test("reports a failed copy of the original name", async () => {
  const result = await content({
    hostname: "eu.finalfantasyxiv.com",
    pathname: "/lodestone/playguide/db/item/abc/",
    originalName: "Potion",
    name: "Potion",
    clipboardError: new Error("clipboard unavailable")
  });
  await result.heading.children[0].listeners.click();
  assert.equal(result.heading.children[1].textContent, "Copy failed.");
  assert.equal(result.errors.length, 1);
});

test("reports clipboard failures without claiming a successful copy", async () => {
  const result = await content({
    hostname: "eu.finalfantasyxiv.com",
    pathname: "/lodestone/playguide/db/item/abc/",
    name: "Potion",
    clipboardError: new Error("clipboard unavailable")
  });
  await result.inserted.children[2].listeners.click();
  assert.equal(result.inserted.children[3].textContent, "Copy failed.");
  assert.equal(result.errors.length, 1);
  assert.equal(result.clipboard.length, 0);
});

test("ignores non-item paths, missing headings and existing translations", async () => {
  for (const options of [
    { pathname: "/lodestone/playguide/db/item/" },
    { pathname: "/lodestone/playguide/db/item/abc/extra/" },
    { pathname: "/lodestone/playguide/db/item/abc/", hasHeading: false },
    { pathname: "/lodestone/playguide/db/item/abc/", existing: true }
  ]) {
    const result = await content({ hostname: "fr.finalfantasyxiv.com", ...options });
    assert.equal(result.requests.length, 0);
  }
});

test("does not insert an alternate name and logs failures", async () => {
  for (const options of [
    { rejection: new Error("offline") },
    { response: { ok: false, error: "HTTP 404" } },
    { response: { ok: true, html: null } },
    { name: "" }
  ]) {
    const result = await content({
      hostname: "fr.finalfantasyxiv.com",
      pathname: "/lodestone/playguide/db/item/abc",
      ...options
    });
    assert.equal(result.inserted, null);
    assert.equal(result.errors.length, 1);
  }
});
