#!/usr/bin/env node

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const indexSource = await readFile(new URL("../internal/manager/web/index.html", import.meta.url), "utf8");

class FakeClassList {
  constructor() {
    this.values = new Set();
  }

  add(...names) {
    names.forEach((name) => this.values.add(name));
  }

  remove(...names) {
    names.forEach((name) => this.values.delete(name));
  }

  toggle(name, force) {
    const enabled = force === undefined ? !this.values.has(name) : Boolean(force);
    if (enabled) this.values.add(name);
    else this.values.delete(name);
    return enabled;
  }
}

class FakeElement {
  constructor(id = "") {
    this.id = id;
    this.textContent = "";
    this.innerHTML = "";
    this.value = "";
    this.hidden = false;
    this.disabled = false;
    this.checked = false;
    this.open = false;
    this.href = "";
    this.title = "";
    this.className = "";
    this.tabIndex = 0;
    this.dataset = {};
    this.classList = new FakeClassList();
    this.attributes = new Map();
    this.listeners = new Map();
    this.children = [];
  }

  addEventListener(type, listener) {
    this.listeners.set(type, listener);
  }

  async emit(type, event = {}) {
    const listener = this.listeners.get(type);
    if (listener) return listener({ preventDefault() {}, ...event });
    return undefined;
  }

  focus() {
    document.activeElement = this;
  }

  setAttribute(name, value) {
    this.attributes.set(name, String(value));
    if (name === "tabindex") this.tabIndex = Number(value);
  }

  getAttribute(name) {
    return this.attributes.get(name) ?? null;
  }

  removeAttribute(name) {
    this.attributes.delete(name);
    if (name === "href") this.href = "";
  }

  appendChild(child) {
    this.children.push(child);
    return child;
  }

  remove() {
    this.removed = true;
  }

  showModal() {
    this.open = true;
  }

  close() {
    this.open = false;
    const listener = this.listeners.get("close");
    if (listener) listener();
  }
}

const markupElements = [...indexSource.matchAll(/<[a-z][^<>]*>/g)].map(([tag]) => {
  const element = new FakeElement(tag.match(/\bid="([^"]+)"/)?.[1]);
  for (const [, name, value] of tag.matchAll(/([\w-]+)="([^"]*)"/g)) {
    element.setAttribute(name, value);
    if (name.startsWith("data-")) {
      const key = name.slice(5).replace(/-([a-z])/g, (_, letter) => letter.toUpperCase());
      element.dataset[key] = value;
    }
  }
  element.hidden = /\s+hidden(?:\s|>)/.test(tag);
  element.classList.add(...(element.getAttribute("class") || "").split(/\s+/).filter(Boolean));
  return element;
});
const elements = new Map(markupElements.filter((element) => element.id).map((element) => [element.id, element]));
const settingsTabElements = markupElements.filter((element) => element.dataset.settingsTab);
const settingsPanelElements = markupElements.filter((element) => element.dataset.settingsPanel);
elements.get("fontScaleInput").value = "100";
elements.get("uiZoomInput").value = "100";

const intervals = new Map();
const styleValues = new Map();
let intervalSequence = 0;
let loggedIn = false;
let popupBlocked = false;
let exitAdvertised = false;
let exitFailure = false;
let exitRollback;
let exitResponse;
const exitRequests = [];
const openedURLs = [];
const apiRequests = [];

const document = {
  activeElement: null,
  documentElement: { style: { setProperty(name, value) { styleValues.set(name, value); } } },
  getElementById(id) {
    return elements.get(id) || null;
  },
  querySelectorAll(selector) {
    return markupElements.filter((element) => element.getAttribute(selector.slice(1, -1)) !== null);
  },
  createElement() {
    return new FakeElement();
  }
};

const localStorageValues = new Map([
  ["tailscale-fnos-appearance-v1", JSON.stringify({ fontScale: 120, uiZoom: 80 })]
]);
const windowObject = {
  document,
  navigator: { languages: ["fr-FR", "zh-CN"] },
  location: { hash: "" },
  history: { replaceState(_state, _title, hash) { windowObject.location.hash = hash; } },
  localStorage: {
    getItem(key) { return localStorageValues.get(key) || null; },
    setItem(key, value) { localStorageValues.set(key, String(value)); },
    removeItem(key) { localStorageValues.delete(key); }
  },
  confirm() { return true; },
  scrollTo() {},
  addEventListener() {},
  setTimeout() { return 0; },
  setInterval(callback, delay) {
    const id = ++intervalSequence;
    intervals.set(id, { callback, delay });
    return id;
  },
  clearInterval(id) {
    intervals.delete(id);
  },
  open() {
    if (popupBlocked) return null;
    const popup = {
      closed: false,
      opener: windowObject,
      location: { replace(url) { openedURLs.push(url); } },
      close() { this.closed = true; }
    };
    return popup;
  }
};

async function fakeFetch(url, options = {}) {
  const path = String(url);
  apiRequests.push(path);
  let data = {};
  if (path.includes("api/status")) {
    data = loggedIn
      ? {
          backend_state: "Running", connected: true, logged_in: true,
          tailscale_ips: ["100.64.0.2"],
          self: { name: "fnos-test", os: "linux", ips: ["100.64.0.2"], online: true, self: true },
          devices: [
            { name: "fnos-test", os: "linux", ips: ["100.64.0.2"], online: true, self: true },
            { name: "", os: "", ips: [], online: false }
          ],
          online_count: 1, total_count: 2,
          exit_node_advertised: exitAdvertised, exit_node_enabled: exitAdvertised,
          exit_node_state_known: true, exit_node_approval: "unknown",
          ipv4_forwarding: exitAdvertised, ipv6_forwarding: exitAdvertised,
          ipv6_forwarding_available: true,
          package_version: "1.104.2-fnos.0.8.1", tailscale_version: "1.104.2"
        }
      : {
          backend_state: "NeedsLogin", connected: false, logged_in: false,
          tailscale_ips: [], devices: [], online_count: 0, total_count: 0,
          package_version: "1.104.2-fnos.0.8.1", tailscale_version: "1.104.2"
        };
  } else if (path.includes("api/login/browser")) {
    data = { auth_url: "https://login.tailscale.com/a/mock-test" };
  } else if (path.includes("api/update")) {
    data = { current: "1.104.2-fnos.0.8.1", published: false };
  } else if (path.includes("api/latency")) {
    data = { nearest_ms: 12, preferred_derp: 1 };
  } else if (path.includes("api/exit-node")) {
    const input = JSON.parse(options.body);
    exitRequests.push(input.enabled);
    if (exitResponse) await exitResponse;
    if (exitFailure) {
      return { ok: false, status: 502, async json() {
        const message = path.endsWith("lang=en") ? "Host forwarding operation failed" :
          path.endsWith("lang=zh-hant") ? "無法啟用主機轉送，已還原" : "无法启用主机转发，已回滚";
        return { ok: false, error: { code: "exit_node_failed", message, rollback: exitRollback } };
      } };
    }
    exitAdvertised = input.enabled;
    data = { enabled: exitAdvertised, warnings: [] };
  }
  return { ok: true, status: 200, async json() { return { ok: true, data }; } };
}

const context = vm.createContext({
  console,
  document,
  window: windowObject,
  fetch: fakeFetch
});

assert.match(indexSource, /id="fontScaleInput"[^>]+min="70"[^>]+max="160"/);
assert.match(indexSource, /id="uiZoomInput"[^>]+min="50"[^>]+max="160"/);
assert.match(indexSource, /id="fontScaleValue"[^>]+type="number"[^>]+min="70"[^>]+max="160"/);
assert.match(indexSource, /id="uiZoomValue"[^>]+type="number"[^>]+min="50"[^>]+max="160"/);
assert.match(indexSource, /<footer data-i18n="footer">fnOS原生应用 · 使用官方 Tailscale 二进制<\/footer>/);

for (const filename of ["i18n.js", "app.js"]) {
  const source = await readFile(new URL(`../internal/manager/web/${filename}`, import.meta.url), "utf8");
  vm.runInContext(source, context, { filename });
}

const flush = () => new Promise((resolve) => setImmediate(resolve));
await flush();
await flush();

assert.equal(elements.get("versionValue").textContent, "v0.8.1", "overview should show the community revision prominently");
assert.equal(elements.get("versionValue").title, "1.104.2-fnos.0.8.1", "the version tooltip should retain the complete package version");
assert.equal(elements.get("settingsVersion").textContent, "1.104.2-fnos.0.8.1", "settings should retain the complete package version");
assert.equal(document.documentElement.lang, "zh-Hans");
assert.equal(vm.runInContext('browserLocale("zh-HK")', context), "zh-hant");
assert.equal(vm.runInContext('browserLocale("zh-TW-u-nu-hanidec")', context), "zh-hant");
assert.equal(vm.runInContext('browserLocale("zh-Hans-TW")', context), "zh-hans");
assert.equal(vm.runInContext('browserLocale("en-GB")', context), "en");
assert.equal(vm.runInContext(`
  Object.values(messages).every((catalog) => Object.keys(catalog).sort().join() === Object.keys(messages.en).sort().join())
`, context), true, "all three catalogs must cover the same keys");

function assertSettingsTab(name) {
  for (const tab of settingsTabElements) {
    const selected = tab.dataset.settingsTab === name;
    assert.equal(tab.getAttribute("aria-selected"), String(selected), `${tab.id} selection should reflect ${name}`);
    assert.equal(tab.tabIndex, selected ? 0 : -1, "only the selected settings tab should be in the tab order");
    const panel = settingsPanelElements.find((item) => item.dataset.settingsPanel === tab.dataset.settingsTab);
    assert.ok(panel, `${tab.id} must have a corresponding panel`);
    assert.equal(tab.getAttribute("role"), "tab");
    assert.equal(panel.getAttribute("role"), "tabpanel");
    assert.equal(tab.getAttribute("aria-controls"), panel.id);
    assert.equal(panel.getAttribute("aria-labelledby"), tab.id);
    assert.equal(panel.hidden, !selected, "only the selected settings panel should be visible");
  }
}

assert.equal(settingsTabElements.length, 4, "all four settings categories should be represented");
assertSettingsTab("network");
for (const name of ["appearance", "account", "about", "network"]) {
  await settingsTabElements.find((tab) => tab.dataset.settingsTab === name).emit("click");
  assertSettingsTab(name);
}
for (const [from, key, to] of [
  ["network", "ArrowRight", "appearance"],
  ["appearance", "ArrowLeft", "network"],
  ["network", "ArrowLeft", "about"],
  ["about", "ArrowRight", "network"],
  ["network", "End", "about"],
  ["about", "Home", "network"]
]) {
  let prevented = false;
  await settingsTabElements.find((tab) => tab.dataset.settingsTab === from).emit("keydown", {
    key, preventDefault() { prevented = true; }
  });
  assert.equal(prevented, true, `${key} should prevent page scrolling`);
  assertSettingsTab(to);
  assert.equal(document.activeElement.dataset.settingsTab, to, `${key} should move keyboard focus to the selected tab`);
}
await settingsTabElements[0].emit("keydown", { key: "Enter" });
assertSettingsTab("network");
await settingsTabElements.find((tab) => tab.dataset.settingsTab === "about").emit("click");
await elements.get("overviewSettingsButton").emit("click");
assertSettingsTab("network");
assert.equal(elements.get("breadcrumbTitle").textContent, "设置", "overview settings shortcut should navigate to settings");

assert.equal(elements.get("fontScaleValue").value, "100", "legacy 120% font should migrate to the new 100%");
assert.equal(elements.get("uiZoomValue").value, "100", "legacy 80% zoom should migrate to the new 100%");
assert.equal(styleValues.get("--font-delta"), "4px");
assert.equal(styleValues.get("--ui-zoom"), "0.8");
assert.ok(localStorageValues.has("tailscale-fnos-appearance-v2"), "migrated display settings should use the v2 key");

elements.get("fontScaleInput").value = "160";
await elements.get("fontScaleInput").emit("input");
assert.equal(elements.get("fontScaleValue").value, "160", "font value should preview while dragging");
assert.equal(styleValues.get("--font-delta"), "4px", "font geometry should stay fixed while dragging");
await elements.get("fontScaleInput").emit("change");
assert.equal(styleValues.get("--font-delta"), "16px", "font range should extend above the old maximum");
elements.get("fontScaleValue").value = "125";
await elements.get("fontScaleValue").emit("input");
assert.equal(styleValues.get("--font-delta"), "16px", "typed font value should not apply before commit");
await elements.get("fontScaleValue").emit("change");
assert.equal(elements.get("fontScaleInput").value, "125", "typed font value should synchronize the slider");
assert.equal(styleValues.get("--font-delta"), "9px", "typed font value should apply after commit");
elements.get("uiZoomInput").value = "50";
await elements.get("uiZoomInput").emit("input");
assert.equal(elements.get("uiZoomValue").value, "50", "zoom value should preview while dragging");
assert.equal(styleValues.get("--ui-zoom"), "0.8", "page geometry should stay fixed while dragging");
await elements.get("uiZoomInput").emit("change");
assert.equal(styleValues.get("--ui-zoom"), "0.4", "interface zoom should extend below the old minimum");
elements.get("uiZoomValue").value = "125";
await elements.get("uiZoomValue").emit("input");
assert.equal(styleValues.get("--ui-zoom"), "0.4", "typed zoom value should not apply before commit");
await elements.get("uiZoomValue").emit("change");
assert.equal(elements.get("uiZoomInput").value, "125", "typed zoom value should synchronize the slider");
assert.equal(styleValues.get("--ui-zoom"), "1", "typed zoom value should apply after commit");
await elements.get("appearanceResetButton").emit("click");
assert.equal(elements.get("fontScaleValue").value, "100");
assert.equal(elements.get("uiZoomValue").value, "100");
assert.equal(styleValues.get("--font-delta"), "4px");
assert.equal(styleValues.get("--ui-zoom"), "0.8");

await elements.get("powerButton").emit("click");
assert.equal(elements.get("loginDialog").open, true, "login dialog should open for a logged-out device");

await elements.get("browserLoginButton").emit("click");
assert.deepEqual(openedURLs, ["https://login.tailscale.com/a/mock-test"]);
assert.equal(elements.get("authLink").hidden, true, "fallback link should stay hidden when the new window opens");
assert.equal(elements.get("browserLoginButton").textContent, "登录并打开授权页面");

loggedIn = true;
const loginPoll = [...intervals.values()].find((timer) => timer.delay === 2000);
assert.ok(loginPoll, "browser login should start a two-second status poll");
await loginPoll.callback();
await flush();
assert.equal(elements.get("loginDialog").open, false, "login dialog should close after status reports login success");
assert.equal([...intervals.values()].some((timer) => timer.delay === 2000), false, "login polling should stop after success");

await settingsTabElements.find((tab) => tab.dataset.settingsTab === "account").emit("click");
await elements.get("openExitSettings").emit("click");
assertSettingsTab("network");
assert.equal(elements.get("breadcrumbTitle").textContent, "设置", "Exit Node shortcut should navigate to settings");
assert.equal(document.activeElement, elements.get("exitNodeToggle"), "Exit Node shortcut should focus its switch");

elements.get("exitNodeToggle").checked = true;
await elements.get("exitNodeToggle").emit("change");
assert.deepEqual(exitRequests, [true], "enabling must request the host operation");
assert.equal(elements.get("exitNodeToggle").checked, true, "verified host status should keep the toggle enabled");
assert.equal(elements.get("exitNodeToggle").disabled, false, "toggle should recover after completion");

elements.get("exitNodeToggle").checked = false;
await elements.get("exitNodeToggle").emit("change");
assert.deepEqual(exitRequests, [true, false], "disabling must request local withdrawal");
assert.equal(elements.get("exitNodeToggle").checked, false);

exitFailure = true;
elements.get("exitNodeToggle").checked = true;
await elements.get("exitNodeToggle").emit("change");
assert.equal(elements.get("exitNodeToggle").checked, false, "failed enable should reflect the rolled-back host state");
assert.equal(elements.get("exitNodeToggle").disabled, false);
assert.ok(elements.get("toastRegion").children.some((item) => item.textContent.includes("已回滚")), "host failure should remain visible");

const languageSelect = elements.get("languageSelect");
const settingsLanguageSelect = elements.get("settingsLanguageSelect");
assert.equal(settingsLanguageSelect.value, "zh-hans");
const requestCount = apiRequests.length;
languageSelect.value = "en";
await languageSelect.emit("change");
assert.equal(document.documentElement.lang, "en");
assert.equal(languageSelect.getAttribute("aria-label"), "Language");
assert.equal(settingsLanguageSelect.value, "en", "changing the top picker should update Settings");
assert.equal(elements.get("breadcrumbTitle").textContent, "Settings");
assert.equal(elements.get("refreshButton").getAttribute("title"), "Refresh status");
assert.equal(elements.get("deviceSearch").getAttribute("placeholder"), "Search by name, OS, or IP");
assert.equal(elements.get("backendState").textContent, "Securely connected");
assert.equal(elements.get("devicePageLabel").textContent, "Page 1 of 1 · 2 total");
assert.match(elements.get("deviceCards").innerHTML, /Unnamed device/);
assert.equal(elements.get("latencyRegion").textContent, "Preferred DERP #1");
assert.equal(elements.get("updateState").textContent, "No release");
assert.equal(apiRequests.length, requestCount, "language changes should reuse loaded results");
assertSettingsTab("network");

await settingsTabElements.find((tab) => tab.dataset.settingsTab === "appearance").emit("click");
assertSettingsTab("appearance");
settingsLanguageSelect.value = "zh-hant";
await settingsLanguageSelect.emit("change");
assert.equal(document.documentElement.lang, "zh-Hant");
assert.equal(languageSelect.value, "zh-hant", "changing the Settings picker should update the top picker");
assertSettingsTab("appearance");
assert.equal(elements.get("breadcrumbTitle").textContent, "設定");
assert.match(elements.get("deviceCards").innerHTML, /未命名裝置/);
assert.equal(localStorageValues.get("tailscale-fnos-language"), "zh-hant");
assert.equal(vm.runInContext("preferredLocale()", context), "zh-hant", "saved preferences take precedence over browser language");
elements.get("exitNodeToggle").checked = true;
await elements.get("exitNodeToggle").emit("change");
assert.ok(apiRequests.some((path) => path.endsWith("/exit-node?lang=zh-hant")));
assert.ok(elements.get("toastRegion").children.some((item) => item.textContent.includes("已還原")));

for (const [rollback, expectedMessage] of [
  ["complete", "無法變更出口節點。已還原操作前的設定。"],
  ["incomplete", "無法變更出口節點，且部分設定未能還原。請重新整理狀態，再試著關閉出口節點。"],
  [undefined, "無法變更出口節點。請確認目前狀態後再試。"]
]) {
  languageSelect.value = "en";
  await languageSelect.emit("change");
  let respond;
  exitResponse = new Promise((resolve) => { respond = resolve; });
  exitRollback = rollback;
  const previousRequests = exitRequests.length;
  const toggle = elements.get("exitNodeToggle");
  toggle.checked = true;
  const pending = toggle.emit("change");
  assert.equal(apiRequests.at(-1), "./api/exit-node?lang=en");
  settingsLanguageSelect.value = "zh-hant";
  await settingsLanguageSelect.emit("change");
  assert.equal(toggle.disabled, true, "switching languages must keep a pending exit node mutation locked");
  respond();
  await pending;
  assert.equal(elements.get("toastRegion").children.at(-1).textContent, expectedMessage);
  assert.equal(exitRequests.length, previousRequests + 1, "switching languages must not repeat the mutation");
  assert.equal(toggle.checked, false);
  assert.equal(toggle.disabled, false);
}
exitResponse = undefined;
exitFailure = false;

loggedIn = false;
const statusPoll = [...intervals.values()].find((timer) => timer.delay === 10000);
assert.ok(statusPoll, "the regular status poll should remain active");
await statusPoll.callback();
await flush();
await elements.get("powerButton").emit("click");
popupBlocked = true;
await elements.get("browserLoginButton").emit("click");
assert.equal(elements.get("authLink").hidden, false, "a blocked pop-up should reveal the fallback link");
assert.equal(elements.get("authLink").href, "https://login.tailscale.com/a/mock-test");
assert.equal(elements.get("browserLoginButton").textContent, "登入並開啟授權頁面");
elements.get("loginDialog").close();

console.log("web UI interaction tests passed");
