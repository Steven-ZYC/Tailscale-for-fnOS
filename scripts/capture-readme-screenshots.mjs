import assert from "node:assert/strict";
import { mkdir, readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";

const { chromium } = createRequire(import.meta.url)("playwright");
const output = resolve(process.argv[2] || "assets/screenshots");
const web = new URL("../internal/manager/web/", import.meta.url);
const lock = await readFile(new URL("../upstream.lock", import.meta.url), "utf8");
const tailscaleVersion = lock.match(/^TAILSCALE_VERSION="?([\d.]+)"?\r?$/m)?.[1];
const packageRevision = lock.match(/^FNOS_PACKAGE_REVISION="?([\d.]+)"?\r?$/m)?.[1];
assert.ok(tailscaleVersion && packageRevision, "Expected Tailscale and fnOS versions in upstream.lock");
const packageVersion = `${tailscaleVersion}-fnos.${packageRevision}`;

const devices = [
  { name: "fnos-nas", os: "linux", self: true, connection: "idle", exit_node_option: true },
  { name: "MacBook Pro", os: "macos", connection: "direct" },
  { name: "iPhone", os: "ios", connection: "relay", relay: "sin" },
  { name: "Surface Laptop", os: "windows", connection: "direct" },
  { name: "Debian Server", os: "linux", connection: "direct" },
  { name: "Ubuntu Workstation", os: "linux", connection: "relay", relay: "hkg" },
  { name: "Pixel", os: "android", connection: "offline", relay: "sin" }
].map((device, index) => ({
  ...device,
  ips: [`100.64.0.${index + 10}`],
  online: device.connection !== "offline"
}));
const self = devices[0];
const responses = {
  status: {
    backend_state: "Running", connected: true, logged_in: true,
    tailnet: "example.ts.net", tailscale_ips: self.ips, self, devices,
    online_count: devices.filter((device) => device.online).length, total_count: devices.length,
    package_version: packageVersion, tailscale_version: tailscaleVersion, health: [],
    exit_node_state_known: true, exit_node_advertised: true, exit_node_enabled: true,
    exit_node_approval: "approved", ipv4_forwarding: true,
    ipv6_forwarding_available: true, ipv6_forwarding: true
  },
  latency: { nearest_ms: 18.4, preferred_derp: 3 },
  update: { published: true, current: packageVersion, available: false }
};

const index = new URL("index.html", web);
const appURL = "http://fnos.test/cgi/ThirdParty/TailscaleFnos/index.cgi/";
const files = new Map([
  ["", [index, "text/html; charset=utf-8"]],
  ["assets/styles.css", [new URL("styles.css", web), "text/css; charset=utf-8"]],
  ["assets/i18n.js", [new URL("i18n.js", web), "text/javascript; charset=utf-8"]],
  ["assets/app.js", [new URL("app.js", web), "text/javascript; charset=utf-8"]],
  ["icon.png", [new URL("../packaging/app/ui/images/icon_64.png", import.meta.url), "image/png"]]
]);

async function capture(browser, locale, screenshots) {
  const context = await browser.newContext({
    locale,
    timezoneId: "UTC",
    viewport: { width: 1440, height: 1020 },
    reducedMotion: "reduce"
  });
  try {
    await context.route(`${appURL}**`, async (route) => {
      const path = new URL(route.request().url()).pathname.slice(new URL(appURL).pathname.length);
      const response = path.startsWith("api/") ? responses[path.slice(4)] : undefined;
      if (response) {
        await route.fulfill({ json: { ok: true, data: response } });
      } else if (files.has(path)) {
        const [file, contentType] = files.get(path);
        await route.fulfill({ contentType, body: await readFile(file) });
      } else {
        await route.fulfill({ status: 404, body: "Not found" });
      }
    });
    const page = await context.newPage();
    const pageErrors = [];
    page.on("pageerror", (error) => pageErrors.push(error.message));
    await page.clock.setFixedTime(new Date("2026-10-26T10:30:00Z"));
    await page.goto(appURL);
    await page.waitForFunction(() =>
      document.getElementById("latencyValue").textContent === "18.4" &&
      document.getElementById("updateState").classList.contains("current"));
    assert.equal(await page.locator("html").getAttribute("lang"), locale);

    for (const { name, view, settings } of screenshots) {
      await page.setViewportSize({ width: 1440, height: view === "overview" ? 1020 : 820 });
      await page.locator(`[data-page="${view}"]`).click();
      if (settings) await page.locator(`[data-settings-tab="${settings}"]`).click();
      if (settings === "network") await page.locator("#exitDiagnostics summary").click();
      if (view === "devices") {
        assert.equal(await page.locator("#deviceCards .device-card").count(), devices.length);
      }
      const panel = settings === "appearance" ? page.locator("#settingsAppearance") : null;
      const screenshot = { path: join(output, `${name}.png`), animations: "disabled", scale: "css" };
      if (panel) await panel.screenshot(screenshot);
      else await page.screenshot(screenshot);
    }
    assert.deepEqual(pageErrors, []);
  } finally {
    await context.close();
  }
}

await mkdir(output, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH });
try {
  await capture(browser, "zh-Hans", [
    { name: "overview", view: "overview" },
    { name: "exit-node", view: "settings", settings: "network" }
  ]);
  await capture(browser, "en", [
    { name: "overview-en", view: "overview" },
    { name: "exit-node-en", view: "settings", settings: "network" }
  ]);
  await capture(browser, "zh-Hant", [
    { name: "overview-zh-hant", view: "overview" },
    { name: "devices-zh-hant", view: "devices" },
    { name: "language-settings-zh-hant", view: "settings", settings: "appearance" },
    { name: "exit-node-zh-hant", view: "settings", settings: "network" }
  ]);
} finally {
  await browser.close();
}
