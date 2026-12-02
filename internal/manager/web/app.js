"use strict";

const elements = Object.fromEntries([
  "packageVersion", "refreshButton", "statusDot", "backendState", "connectionDescription",
  "identityRow", "selfName", "tailnetName", "powerButton", "powerLabel", "onlineCount",
  "totalCount", "latencyValue", "latencyUnit", "latencyButton", "tailscaleIP", "versionValue",
  "updateState", "overviewDeviceCards", "viewAllDevices", "deviceCards", "deviceSearch",
  "devicePagination", "devicePrev", "deviceNext", "devicePageLabel", "devicePageOnline",
  "hostnameForm", "hostnameInput", "saveHostnameButton", "exitNodeToggle", "exitNodeNote", "fontScaleInput",
  "fontScaleValue", "uiZoomInput", "uiZoomValue", "appearanceResetButton", "accountDeviceName",
  "accountTailnet", "accountIP", "logoutButton", "updateButton", "updateDescription",
  "releaseLink", "loginDialog", "browserTab", "keyTab", "browserPane", "keyPane",
  "browserLoginButton", "authLink", "authKeyInput", "keyLoginButton", "toastRegion",
  "breadcrumbTitle", "sidebarStatus", "sidebarDeviceName", "copyIPButton", "ipCopyLabel",
  "lastUpdated", "tailscaleVersion", "latencyRegion", "overviewExitStatus",
  "overviewExitDescription", "openExitSettings", "healthPanel", "healthList",
  "exitNodeState", "exitConnectionState", "exitAdvertiseState", "exitIPv4State",
  "exitIPv6State", "exitApprovalState", "settingsVersion", "exitDiagnostics",
  "connectionCard", "overviewSettingsButton"
].map((id) => [id, document.getElementById(id)]));

const languageSelectors = document.querySelectorAll("[data-language-select]");
const APPEARANCE_KEY = "tailscale-fnos-appearance-v2";
const LEGACY_APPEARANCE_KEY = "tailscale-fnos-appearance-v1";
const DEFAULT_APPEARANCE = Object.freeze({ fontScale: 100, uiZoom: 100 });
const validPages = new Set(["overview", "devices", "settings"]);
const settingsTabs = ["network", "appearance", "account", "about"];

const appState = {
  status: null,
  statusError: null,
  lastStatusSync: null,
  devices: [],
  refreshing: false,
  refreshPromise: null,
  statusEpoch: 0,
  connectionBusy: false,
  exitNodeBusy: false,
  hostnameDirty: false,
  hostnameBusy: false,
  latencyMeasured: false,
  latencyBusy: false,
  latencyResult: undefined,
  updateResult: undefined,
  statusTimer: null,
  loginTimer: null,
  currentPage: "overview",
  currentSettingsTab: "network",
  exitNeedsAttention: false,
  deviceFilter: "all",
  devicePage: 1,
  devicePageSize: 8,
  appearance: { ...DEFAULT_APPEARANCE }
};

async function request(path, options = {}) {
  const requestLocale = locale;
  let response;
  try {
    response = await fetch(`./api/${path}?lang=${requestLocale}`, {
      cache: "no-store",
      credentials: "same-origin",
      ...options,
      headers: {
        ...(options.body ? { "Content-Type": "application/json" } : {}),
        ...(options.headers || {})
      }
    });
  } catch {
    throw Object.assign(new Error(t("serviceRequestFailed")), { locale });
  }
  let payload;
  try {
    payload = await response.json();
  } catch {
    throw Object.assign(new Error(t("badResponse", { status: response.status })), { locale });
  }
  if (!response.ok || !payload?.ok) {
    const failure = payload?.error;
    throw Object.assign(new Error(failure?.message || t("requestFailed", { status: response.status })), {
      locale: failure?.message ? requestLocale : locale,
      rollback: failure?.rollback
    });
  }
  return payload.data;
}

function post(path, value = {}) {
  return request(path, { method: "POST", body: JSON.stringify(value) });
}

function clamp(value, minimum, maximum, fallback) {
  const number = Number(value);
  return Number.isFinite(number) ? Math.min(maximum, Math.max(minimum, number)) : fallback;
}

function setBusy(button, busy, key) {
  if (busy) button.dataset.i18nBusy = key;
  else delete button.dataset.i18nBusy;
  button.disabled = busy;
  button.textContent = t(button.dataset.i18nBusy || button.dataset.i18n);
}

function toast(message, type = "") {
  const item = document.createElement("div");
  item.className = `toast ${type}`.trim();
  item.textContent = message;
  elements.toastRegion.appendChild(item);
  window.setTimeout(() => item.remove(), 4200);
}

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>'"]/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;"
  })[char]);
}

function backendLabel(state) {
  return ({
    Running: t("securelyConnected"),
    Stopped: t("connectionPaused"),
    NeedsLogin: t("waitingForLogin"),
    NeedsMachineAuth: t("waitingForApproval"),
    Starting: t("establishingConnection"),
    NoState: t("notConfigured")
  })[state] || state || t("serviceUnavailable");
}

function navigate(page, updateHash = true) {
  const target = validPages.has(page) ? page : "overview";
  appState.currentPage = target;
  elements.breadcrumbTitle.textContent = t(target);
  document.querySelectorAll("[data-page-panel]").forEach((panel) => {
    const active = panel.dataset.pagePanel === target;
    panel.hidden = !active;
    panel.classList.toggle("active", active);
  });
  document.querySelectorAll("[data-page]").forEach((button) => {
    const active = button.dataset.page === target;
    button.classList.toggle("active", active);
    if (active) button.setAttribute("aria-current", "page");
    else button.removeAttribute("aria-current");
  });
  if (updateHash && window.location.hash !== `#${target}`) {
    window.history.replaceState(null, "", `#${target}`);
  }
  if (target === "devices") renderDevices();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function selectSettingsTab(name, focus = false) {
  const target = settingsTabs.includes(name) ? name : "network";
  appState.currentSettingsTab = target;
  document.querySelectorAll("[data-settings-tab]").forEach((tab) => {
    const active = tab.dataset.settingsTab === target;
    tab.classList.toggle("active", active);
    tab.setAttribute("aria-selected", String(active));
    tab.setAttribute("tabindex", active ? "0" : "-1");
    if (active && focus) tab.focus();
  });
  document.querySelectorAll("[data-settings-panel]").forEach((panel) => {
    panel.hidden = panel.dataset.settingsPanel !== target;
  });
}

function osDescriptor(device) {
  if (device.self) return { kind: "fnos", label: "fnOS" };
  const os = String(device.os || "").toLowerCase();
  if (os.includes("windows")) return { kind: "windows", label: "Windows" };
  if (os.includes("mac") || os.includes("darwin")) return { kind: "macos", label: "macOS" };
  if (os.includes("ios") || os.includes("iphone") || os.includes("ipad")) return { kind: "ios", label: "iOS / iPadOS" };
  if (os.includes("android")) return { kind: "android", label: "Android" };
  if (os.includes("freebsd") || os.includes("openbsd") || os.includes("netbsd")) return { kind: "bsd", label: "BSD" };
  if (os.includes("linux")) return { kind: "linux", label: "Linux" };
  return { kind: "other", label: device.os || t("unknownOS") };
}

function osIcon(kind) {
  const icons = {
    fnos: '<svg viewBox="0 0 32 32" aria-hidden="true"><rect x="6" y="6" width="20" height="8" rx="2"/><rect x="6" y="18" width="20" height="8" rx="2"/><path d="M10 10h.01M10 22h.01M14 10h8M14 22h8"/></svg>',
    windows: '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M5 7.5 14 6v9H5V7.5Zm12-2 10-1.5v11H17V5.5ZM5 18h9v9l-9-1.5V18Zm12 0h10v11l-10-1.5V18Z"/></svg>',
    macos: '<svg viewBox="0 0 32 32" aria-hidden="true"><rect x="5" y="6" width="22" height="16" rx="3"/><path d="M12 27h8m-4-5v5M9 10h14"/></svg>',
    ios: '<svg viewBox="0 0 32 32" aria-hidden="true"><rect x="9" y="4" width="14" height="24" rx="3"/><path d="M14 7h4M15 24h2"/></svg>',
    android: '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="m11 8-2-3m12 3 2-3M8 14h16v10a3 3 0 0 1-3 3H11a3 3 0 0 1-3-3V14Zm2 0a6 6 0 0 1 12 0M12 11h.01M20 11h.01M5 15v8m22-8v8"/></svg>',
    linux: '<svg viewBox="0 0 32 32" aria-hidden="true"><rect x="4" y="6" width="24" height="20" rx="3"/><path d="m9 12 4 4-4 4m7 0h7"/></svg>',
    bsd: '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 4 26 8v7c0 6-4.2 10.5-10 13-5.8-2.5-10-7-10-13V8l10-4Z"/><path d="m11 15 3 3 7-7"/></svg>',
    other: '<svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="8" r="4"/><circle cx="8" cy="23" r="4"/><circle cx="24" cy="23" r="4"/><path d="m14 11-4 8m8-8 4 8m-10 4h8"/></svg>'
  };
  return icons[kind] || icons.other;
}

function connectionDescriptor(device) {
  const kind = !device.online ? "offline" : ["direct", "relay", "offline", "idle"].includes(device.connection)
    ? device.connection
    : "idle";
  const label = kind === "direct"
    ? t("direct")
    : kind === "relay"
      ? t("derpRelay")
      : kind === "offline" ? t("disconnected") : device.self ? t("localNode") : t("waitingForConnection");
  return { kind, label };
}

function deviceCard(device, compact = false) {
  const system = osDescriptor(device);
  const connection = connectionDescriptor(device);
  const address = device.ips?.[0] || "—";
  const name = escapeHTML(device.name || t("unnamedDevice"));
  const online = escapeHTML(t(device.online ? "online" : "offline"));
  const route = device.relay ? `${device.online ? "DERP" : t("lastDERP")} · ${device.relay}`
    : t(device.self ? "localNetwork" : "noDERPInfo");
  return `<article class="device-card ${compact ? "compact-card" : ""}">
    <div class="device-identity"><div class="os-icon ${system.kind}">${osIcon(system.kind)}</div>
    <div class="device-card-copy">
      <div class="device-card-heading">
        <strong title="${name}">${name}</strong>
        ${device.self ? `<span class="self-tag">${escapeHTML(t("thisDevice"))}</span>` : ""}
      </div>
      <p>${escapeHTML(system.label)}${device.exit_node_option ? ` · ${escapeHTML(t("exitNode"))}` : ""}</p>
    </div></div>
    <div class="device-address mono">${escapeHTML(address)}</div>
    <div class="device-route"><span class="connection-badge ${connection.kind}">${escapeHTML(connection.label)}</span><small>${escapeHTML(route)}</small></div>
    <span class="device-online-indicator ${device.online ? "online" : ""}" title="${online}"><span></span>${online}</span>
  </article>`;
}

function filteredDevices() {
  const query = elements.deviceSearch.value.trim().toLowerCase();
  return appState.devices.filter((device) => {
    const haystack = [device.name || t("unnamedDevice"), device.dns_name, device.os, osDescriptor(device).label, ...(device.ips || [])].join(" ").toLowerCase();
    const matchesQuery = !query || haystack.includes(query);
    const matchesFilter = appState.deviceFilter !== "online" || device.online;
    return matchesQuery && matchesFilter;
  });
}

function renderDevices() {
  const preview = appState.devices.slice(0, 5);
  elements.overviewDeviceCards.innerHTML = preview.length
    ? preview.map((device) => deviceCard(device, true)).join("")
    : `<div class="empty-state">${escapeHTML(t("noDevices"))}</div>`;

  const devices = filteredDevices();
  const totalPages = Math.max(1, Math.ceil(devices.length / appState.devicePageSize));
  appState.devicePage = Math.min(Math.max(1, appState.devicePage), totalPages);
  const start = (appState.devicePage - 1) * appState.devicePageSize;
  const pageDevices = devices.slice(start, start + appState.devicePageSize);
  elements.deviceCards.innerHTML = pageDevices.length
    ? pageDevices.map((device) => deviceCard(device)).join("")
    : `<div class="empty-state">${escapeHTML(t(elements.deviceSearch.value.trim() || appState.deviceFilter === "online" ? "noDeviceMatches" : "noDevices"))}</div>`;
  const number = new Intl.NumberFormat(locale);
  elements.devicePageLabel.textContent = t("pageOf", {
    page: number.format(appState.devicePage),
    pages: number.format(totalPages),
    count: number.format(devices.length)
  });
  elements.devicePrev.disabled = appState.devicePage <= 1;
  elements.deviceNext.disabled = appState.devicePage >= totalPages;
  elements.devicePagination.classList.toggle("single-page", totalPages <= 1);
}

function setStateLabel(element, label, state = "") {
  element.textContent = label;
  element.classList.toggle("enabled", state === "enabled");
  element.classList.toggle("warning", state === "warning");
}

function renderExitNode(status) {
  const known = status.exit_node_state_known === true;
  const advertised = known && status.exit_node_advertised;
  const enabled = known && status.exit_node_enabled === true;
  const label = !known ? t("statusPending") : enabled ? t("enabledLocally") : advertised ? t("notReady") : t("off");
  const state = enabled ? "enabled" : !known || advertised ? "warning" : "";
  const needsAttention = !known || Boolean(advertised && !enabled);
  if (needsAttention && !appState.exitNeedsAttention) elements.exitDiagnostics.open = true;
  appState.exitNeedsAttention = needsAttention;
  if (!appState.exitNodeBusy) {
    // An unknown state stays visually mixed; the first click requests cleanup.
    elements.exitNodeToggle.checked = known ? Boolean(advertised) : true;
    elements.exitNodeToggle.indeterminate = !known;
    elements.exitNodeToggle.disabled = appState.connectionBusy || (!status.logged_in && known && !advertised);
    setStateLabel(elements.exitNodeState, label, state);
  } else {
    const enabled = elements.exitNodeToggle.checked;
    setStateLabel(elements.exitNodeState, t(enabled ? "enabling" : "disabling"), "warning");
  }
  setStateLabel(elements.overviewExitStatus, label, state);
  setStateLabel(elements.exitConnectionState, status.connected ? t("connected") : t("disconnected"), status.connected ? "enabled" : "warning");
  setStateLabel(elements.exitAdvertiseState, !known ? t("unreadable") : advertised ? t("advertising") : t("stopped"), advertised ? "enabled" : !known ? "warning" : "");
  setStateLabel(elements.exitIPv4State, status.ipv4_forwarding ? t("enabled") : t("disabled"), status.ipv4_forwarding ? "enabled" : advertised ? "warning" : "");
  setStateLabel(elements.exitIPv6State, status.ipv6_forwarding_available === false ? t("systemUnsupported") : status.ipv6_forwarding ? t("enabled") : t("disabled"), status.ipv6_forwarding ? "enabled" : advertised && status.ipv6_forwarding_available !== false ? "warning" : "");
  const approved = status.exit_node_approval === "approved";
  setStateLabel(elements.exitApprovalState, approved ? t("approved") : t("approvalRequired"), approved ? "enabled" : "");
  elements.exitNodeNote.textContent = appState.exitNodeBusy
    ? t(elements.exitNodeToggle.checked ? "enablingExitNote" : "disablingExitNote")
    : !known
    ? t("exitUnknownNote")
    : enabled
      ? approved
        ? t("exitApprovedNote")
        : t("exitApprovalNote")
      : advertised
        ? t("exitNotReadyNote")
        : t("exitOffNote");
  elements.overviewExitDescription.textContent = enabled
    ? approved ? t("exitApprovedSummary") : t("exitApprovalSummary")
    : advertised
      ? t("exitCheckSummary")
      : !known
        ? t("exitUnknownSummary")
        : t("exitSummary");
}

function renderStatus(status) {
  elements.packageVersion.textContent = status.package_version || t("devBuild");
  const revision = status.package_version?.match(/-fnos\.(.+)$/)?.[1];
  elements.versionValue.textContent = revision ? `v${revision}` : status.package_version || "—";
  elements.versionValue.title = status.package_version || "";
  elements.settingsVersion.textContent = status.package_version || "—";
  elements.tailscaleVersion.textContent = status.tailscale_version || "—";
  elements.lastUpdated.textContent = t("syncedAt", {
    time: appState.lastStatusSync.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" })
  });
  elements.backendState.textContent = backendLabel(status.backend_state);
  elements.connectionCard.classList.toggle("connected", Boolean(status.connected));
  elements.connectionCard.classList.toggle("warning", !status.connected && Boolean(status.logged_in));
  elements.statusDot.className = `status-dot ${status.connected ? "connected" : status.logged_in ? "warning" : "error"}`;
  elements.powerButton.disabled = appState.connectionBusy || appState.exitNodeBusy;
  elements.powerButton.classList.toggle("connected", status.connected);
  elements.powerLabel.textContent = appState.connectionBusy
    ? t(status.connected ? "disconnecting" : "connecting")
    : t(status.connected ? "disconnect" : status.logged_in ? "reconnect" : "signIn");
  elements.powerButton.setAttribute("aria-label", status.connected ? t("disconnectTailscale") : status.logged_in ? t("reconnectTailscale") : t("signInTailscale"));
  elements.connectionDescription.textContent = status.connected
    ? t("connectedHelp")
    : status.backend_state === "NeedsMachineAuth"
      ? t("waitingForApprovalHelp")
      : status.logged_in
      ? t("reconnectHelp")
      : t("signInHelp");

  const self = status.self;
  const primaryIP = status.tailscale_ips?.[0] || self?.ips?.[0] || "—";
  elements.identityRow.hidden = !self;
  elements.selfName.textContent = self?.name || t("unnamedDevice");
  elements.sidebarDeviceName.textContent = self?.name || t("localFnOS");
  elements.sidebarStatus.textContent = status.connected ? t("connectedToTailnet") : backendLabel(status.backend_state);
  elements.tailnetName.textContent = status.tailnet || "Tailnet";
  const number = new Intl.NumberFormat(locale);
  elements.onlineCount.textContent = number.format(status.online_count ?? 0);
  elements.totalCount.textContent = ` / ${number.format(status.total_count ?? 0)}`;
  elements.devicePageOnline.textContent = elements.onlineCount.textContent;
  elements.tailscaleIP.textContent = primaryIP;
  elements.copyIPButton.disabled = primaryIP === "—";
  if (!appState.hostnameDirty && document.activeElement !== elements.hostnameInput) elements.hostnameInput.value = self?.name || "";
  elements.hostnameInput.disabled = !status.logged_in;
  elements.saveHostnameButton.disabled = !status.logged_in || appState.hostnameBusy;
  renderExitNode(status);
  const health = status.health || [];
  elements.healthPanel.hidden = health.length === 0;
  elements.healthList.innerHTML = health.map((message) => `<li>${escapeHTML(message)}</li>`).join("");
  elements.accountDeviceName.textContent = self?.name || t(status.logged_in ? "unnamedDevice" : "signedOut");
  elements.accountTailnet.textContent = status.tailnet || "—";
  elements.accountIP.textContent = primaryIP;
  elements.logoutButton.disabled = !status.logged_in || appState.connectionBusy || appState.exitNodeBusy || Boolean(elements.logoutButton.dataset.i18nBusy);
  renderDevices();
}

function acceptStatus(status) {
  appState.status = status;
  appState.statusError = null;
  appState.devices = status.devices || [];
  appState.lastStatusSync = new Date();
  renderStatus(status);
  renderLatency();
  if (status.logged_in && elements.loginDialog.open) {
    stopLoginPolling();
    elements.loginDialog.close();
    toast(status.connected ? t("loginConnected") : t("loginWaiting"), "success");
  }

  if (status.connected && !appState.latencyMeasured) {
    appState.latencyMeasured = true;
    measureLatency(false);
  }
}

function renderUnavailable(error) {
  elements.backendState.textContent = t("localUnavailable");
  elements.connectionCard.classList.remove("connected", "warning");
  elements.statusDot.className = "status-dot error";
  elements.connectionDescription.textContent = error.locale === locale ? error.message : t("serviceRequestFailed");
  elements.powerButton.disabled = true;
  elements.powerButton.classList.remove("connected");
  elements.powerButton.setAttribute("aria-label", t("toggleConnection"));
  elements.powerLabel.textContent = t("unavailable");
  elements.onlineCount.textContent = "—";
  elements.totalCount.textContent = " / —";
  elements.devicePageOnline.textContent = "—";
  elements.tailscaleIP.textContent = "—";
  elements.identityRow.hidden = true;
  elements.sidebarDeviceName.textContent = t("localFnOS");
  elements.sidebarStatus.textContent = t("localUnavailable");
  elements.lastUpdated.textContent = t("syncFailed");
  elements.copyIPButton.disabled = true;
  elements.healthPanel.hidden = true;
  elements.exitNodeToggle.indeterminate = true;
  setStateLabel(elements.exitNodeState, t("unknownStatus"), "warning");
  setStateLabel(elements.overviewExitStatus, t("unknownStatus"), "warning");
  elements.overviewExitDescription.textContent = t("exitUnavailableSummary");
  elements.exitNodeNote.textContent = t("exitUnavailableNote");
  if (!appState.exitNeedsAttention) elements.exitDiagnostics.open = true;
  appState.exitNeedsAttention = true;
  [elements.exitConnectionState, elements.exitAdvertiseState, elements.exitIPv4State, elements.exitIPv6State].forEach((element) => setStateLabel(element, t("unreadable"), "warning"));
  setStateLabel(elements.exitApprovalState, t("unableToConfirm"), "warning");
  elements.hostnameInput.disabled = true;
  elements.saveHostnameButton.disabled = true;
  elements.exitNodeToggle.disabled = true;
  elements.logoutButton.disabled = true;
  elements.accountDeviceName.textContent = "—";
  elements.accountTailnet.textContent = "—";
  elements.accountIP.textContent = "—";
  renderDevices();
}

async function loadStatus(showError = false) {
  if (appState.refreshing) return appState.refreshPromise;
  appState.refreshing = true;
  elements.refreshButton.classList.add("loading");
  const epoch = appState.statusEpoch;
  appState.refreshPromise = (async () => {
    try {
      const status = await request("status");
      if (epoch === appState.statusEpoch) acceptStatus(status);
    } catch (error) {
      if (epoch === appState.statusEpoch) {
        appState.status = null;
        appState.statusError = error;
        appState.devices = [];
        appState.latencyMeasured = false;
        appState.latencyResult = undefined;
        renderUnavailable(error);
        renderLatency();
      }
      if (showError) toast(error.message, "error");
    } finally {
      appState.refreshing = false;
      elements.refreshButton.classList.remove("loading");
    }
  })();
  return appState.refreshPromise;
}

async function refreshAfterAction() {
  appState.statusEpoch += 1;
  await appState.refreshPromise;
  await loadStatus();
}

async function toggleConnection() {
  const status = appState.status;
  if (!status || appState.connectionBusy || appState.exitNodeBusy) return;
  if (!status.logged_in) {
    elements.loginDialog.showModal();
    return;
  }
  if (status.connected && !window.confirm(t("confirmDisconnect"))) return;
  appState.connectionBusy = true;
  appState.statusEpoch += 1;
  elements.powerButton.disabled = true;
  elements.exitNodeToggle.disabled = true;
  elements.logoutButton.disabled = true;
  elements.powerLabel.textContent = status.connected ? t("disconnecting") : t("connecting");
  try {
    const result = await post(status.connected ? "down" : "connect");
    if (result.auth_url) showAuthLink(result.auth_url);
    toast(status.connected ? t("tailscaleDisconnected") : t("tailscaleConnected"), "success");
  } catch (error) {
    toast(error.message, "error");
  } finally {
    appState.connectionBusy = false;
    await refreshAfterAction();
  }
}

async function logout() {
  if (!appState.status?.logged_in) return;
  const confirmed = window.confirm(t("confirmSignOut"));
  if (!confirmed) return;
  setBusy(elements.logoutButton, true, "signingOut");
  try {
    await post("logout");
    toast(t("accountSignedOut"), "success");
    navigate("overview");
  } catch (error) {
    toast(error.message, "error");
  } finally {
    setBusy(elements.logoutButton, false);
    await loadStatus();
  }
}

function selectLoginTab(mode) {
  const browser = mode === "browser";
  elements.browserTab.classList.toggle("active", browser);
  elements.keyTab.classList.toggle("active", !browser);
  elements.browserTab.setAttribute("aria-selected", String(browser));
  elements.keyTab.setAttribute("aria-selected", String(!browser));
  elements.browserTab.setAttribute("tabindex", browser ? "0" : "-1");
  elements.keyTab.setAttribute("tabindex", browser ? "-1" : "0");
  elements.browserPane.classList.toggle("active", browser);
  elements.keyPane.classList.toggle("active", !browser);
  elements.browserPane.hidden = !browser;
  elements.keyPane.hidden = browser;
}

function showAuthLink(url) {
  if (!url) return;
  elements.authLink.href = url;
  elements.authLink.hidden = false;
}

function stopLoginPolling() {
  if (!appState.loginTimer) return;
  window.clearInterval(appState.loginTimer);
  appState.loginTimer = null;
}

function startLoginPolling() {
  stopLoginPolling();
  const deadline = Date.now() + 5 * 60 * 1000;
  appState.loginTimer = window.setInterval(async () => {
    if (!elements.loginDialog.open || Date.now() >= deadline) {
      stopLoginPolling();
      return;
    }
    await loadStatus(false);
  }, 2000);
}

async function browserLogin() {
  elements.authLink.hidden = true;
  elements.authLink.removeAttribute("href");
  const authWindow = window.open("about:blank", "_blank");
  if (authWindow) {
    try {
      authWindow.opener = null;
    } catch {
      // The authorization window may already be isolated by the browser.
    }
  }
  setBusy(elements.browserLoginButton, true, "gettingAuthLink");
  try {
    const result = await post("login/browser");
    if (result.auth_url) {
      let opened = false;
      if (authWindow && !authWindow.closed) {
        try {
          authWindow.location.replace(result.auth_url);
          opened = true;
        } catch {
          authWindow.close();
        }
      }
      if (opened) {
        toast(t("authorizationOpened"), "success");
      } else {
        showAuthLink(result.auth_url);
        toast(t("popupBlocked"), "error");
      }
      startLoginPolling();
    } else {
      if (authWindow && !authWindow.closed) authWindow.close();
      toast(t("alreadyConnected"), "success");
      elements.loginDialog.close();
    }
  } catch (error) {
    if (authWindow && !authWindow.closed) authWindow.close();
    toast(error.message, "error");
  } finally {
    setBusy(elements.browserLoginButton, false);
    await loadStatus();
  }
}

async function authKeyLogin() {
  const authKey = elements.authKeyInput.value.trim();
  if (!authKey) {
    toast(t("enterAuthKey"), "error");
    return;
  }
  setBusy(elements.keyLoginButton, true, "signingIn");
  try {
    await post("login/auth-key", { auth_key: authKey });
    elements.authKeyInput.value = "";
    elements.loginDialog.close();
    toast(t("signedInWithKey"), "success");
  } catch (error) {
    toast(error.message, "error");
  } finally {
    setBusy(elements.keyLoginButton, false);
    await loadStatus();
  }
}

async function saveHostname(event) {
  event.preventDefault();
  if (appState.hostnameBusy) return;
  const hostname = elements.hostnameInput.value.trim();
  if (!/^[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?$/.test(hostname)) {
    toast(t("invalidHostname"), "error");
    return;
  }
  const button = elements.saveHostnameButton;
  appState.hostnameBusy = true;
  setBusy(button, true, "saving");
  try {
    await post("hostname", { hostname });
    appState.hostnameDirty = false;
    toast(t("nameUpdated"), "success");
    await refreshAfterAction();
  } catch (error) {
    toast(error.message, "error");
  } finally {
    appState.hostnameBusy = false;
    setBusy(button, false);
  }
}

async function toggleExitNode() {
  if (appState.exitNodeBusy || appState.connectionBusy) return;
  const enabled = elements.exitNodeToggle.checked;
  appState.exitNodeBusy = true;
  appState.statusEpoch += 1;
  elements.exitNodeToggle.indeterminate = false;
  elements.exitNodeToggle.disabled = true;
  elements.powerButton.disabled = true;
  elements.logoutButton.disabled = true;
  elements.exitNodeToggle.setAttribute("aria-busy", "true");
  setStateLabel(elements.exitNodeState, enabled ? t("enabling") : t("disabling"), "warning");
  elements.exitNodeNote.textContent = enabled ? t("enablingExitNote") : t("disablingExitNote");
  try {
    const result = await post("exit-node", { enabled });
    toast(result.enabled ? t("exitEnabled") : t("exitDisabled"), "success");
    if (result.warnings?.length) toast(result.warnings.join("\n"));
  } catch (error) {
    // The server rendered details in the language used when the operation started.
    const key = error.rollback === "complete" ? "exitFailureRestored" :
      error.rollback === "incomplete" ? "exitFailureRestoreIncomplete" : "exitFailure";
    toast(error.locale === locale ? error.message : t(key), "error");
  } finally {
    appState.exitNodeBusy = false;
    elements.exitNodeToggle.setAttribute("aria-busy", "false");
    await refreshAfterAction();
  }
}

async function copyIP() {
  const address = appState.status?.tailscale_ips?.[0] || appState.status?.self?.ips?.[0];
  if (!address) return;
  try {
    if (window.navigator?.clipboard?.writeText) {
      await window.navigator.clipboard.writeText(address);
    } else {
      const input = document.createElement("textarea");
      input.value = address;
      input.setAttribute("readonly", "");
      input.className = "clipboard-input";
      document.body.appendChild(input);
      input.select();
      const copied = document.execCommand("copy");
      input.remove();
      elements.copyIPButton.focus();
      if (!copied) throw new Error("copy unavailable");
    }
    toast(t("copiedAddress", { address }), "success");
  } catch {
    toast(t("copyAddressManually", { address }));
  }
}

function renderLatency() {
  const { latencyBusy, latencyResult: result, statusError } = appState;
  const milliseconds = Number(result?.nearest_ms);
  const hasLatency = Number.isFinite(milliseconds) && milliseconds > 0;
  let description = t(statusError ? "waitingForService" : "waitingNetworkCheck");
  if (result === null) description = t("latencyFailed");
  else if (result) description = result.preferred_derp
    ? t("preferredDERP", { region: result.preferred_derp }) : t("noDERP");
  elements.latencyButton.disabled = latencyBusy;
  elements.latencyButton.textContent = t(latencyBusy ? "measuring" : result === undefined ? "measure" : "retest");
  elements.latencyButton.title = result === undefined ? "" : description;
  elements.latencyValue.textContent = latencyBusy ? "…" : hasLatency
    ? new Intl.NumberFormat(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(milliseconds) : "—";
  elements.latencyUnit.textContent = !latencyBusy && hasLatency ? " ms" : "";
  elements.latencyRegion.textContent = description;
}

async function measureLatency(showError = true) {
  if (appState.latencyBusy) return;
  appState.latencyBusy = true;
  renderLatency();
  try {
    appState.latencyResult = await request("latency");
  } catch (error) {
    appState.latencyResult = null;
    if (showError) toast(error.message, "error");
  } finally {
    appState.latencyBusy = false;
    renderLatency();
  }
}

function renderUpdate() {
  const result = appState.updateResult;
  elements.updateState.className = "update-state";
  if (elements.updateButton.dataset.i18nBusy) {
    elements.updateState.textContent = t("checkingStatus");
  } else if (result === undefined) {
    elements.updateState.textContent = t("notChecked");
    elements.updateDescription.textContent = t("updateIntro");
  } else if (result === null) {
    elements.updateState.textContent = t("updateFailed");
    elements.updateDescription.textContent = t("updateFailedHelp");
  } else if (!result.published) {
    elements.updateState.textContent = t("noRelease");
    elements.updateDescription.textContent = t("noReleaseHelp");
  } else if (result.available) {
    elements.updateState.classList.add("available");
    elements.updateState.textContent = t("updateAvailable");
    elements.updateDescription.textContent = t("downloadNewVersion", { version: result.latest });
  } else {
    elements.updateState.classList.add("current");
    elements.updateState.textContent = t("upToDate");
    elements.updateDescription.textContent = t("upToDateHelp", { version: result.current });
  }
}

async function checkUpdate(showError = true) {
  setBusy(elements.updateButton, true, "checking");
  renderUpdate();
  try {
    const result = await request("update");
    appState.updateResult = result;
    if (result.release_url) elements.releaseLink.href = result.release_url;
    if (result.published && result.available) toast(t("newVersion", { version: result.latest }), "success");
  } catch (error) {
    appState.updateResult = null;
    if (showError) toast(error.message, "error");
  } finally {
    setBusy(elements.updateButton, false);
    renderUpdate();
  }
}

function applyLocale(language, save = false) {
  locale = language;
  languageSelectors.forEach((select) => { select.value = locale; });
  if (save) {
    try {
      window.localStorage.setItem(LOCALE_KEY, locale);
    } catch {
      // The current page can still use the selected language.
    }
  }
  translatePage();
  elements.breadcrumbTitle.textContent = t(appState.currentPage);
  if (appState.status) renderStatus(appState.status);
  else if (appState.statusError) renderUnavailable(appState.statusError);
  renderLatency();
  renderUpdate();
}

function applyAppearance(save = true) {
  const fontScale = clamp(appState.appearance.fontScale, 70, 160, 100);
  const uiZoom = clamp(appState.appearance.uiZoom, 50, 160, 100);
  appState.appearance = { fontScale, uiZoom };
  document.documentElement.style.setProperty("--font-delta", `${4 + (fontScale - 100) / 5}px`);
  document.documentElement.style.setProperty("--ui-zoom", String(Number((0.8 * uiZoom / 100).toFixed(3))));
  elements.fontScaleInput.value = String(fontScale);
  elements.fontScaleValue.value = String(fontScale);
  elements.uiZoomInput.value = String(uiZoom);
  elements.uiZoomValue.value = String(uiZoom);
  if (save) window.localStorage.setItem(APPEARANCE_KEY, JSON.stringify(appState.appearance));
}

function loadAppearance() {
  let stored = null;
  try {
    stored = JSON.parse(window.localStorage.getItem(APPEARANCE_KEY) || "null");
  } catch {
    window.localStorage.removeItem(APPEARANCE_KEY);
  }
  if (stored) {
    appState.appearance = stored;
    applyAppearance(false);
    return;
  }

  try {
    const legacy = JSON.parse(window.localStorage.getItem(LEGACY_APPEARANCE_KEY) || "null");
    if (legacy) {
      appState.appearance = {
        fontScale: clamp(Number(legacy.fontScale) - 20, 70, 160, 100),
        uiZoom: clamp(Number(legacy.uiZoom) / 0.8, 50, 160, 100)
      };
      applyAppearance(true);
      return;
    }
  } catch {
    window.localStorage.removeItem(LEGACY_APPEARANCE_KEY);
  }
  applyAppearance(false);
}

function resetAppearance() {
  appState.appearance = { ...DEFAULT_APPEARANCE };
  applyAppearance(true);
  toast(t("displayReset"), "success");
}

function previewAppearance(property, input, valueInput, minimum, maximum) {
  const value = clamp(input.value, minimum, maximum, DEFAULT_APPEARANCE[property]);
  appState.appearance[property] = value;
  valueInput.value = String(value);
}

function commitAppearance(property, input, valueInput, minimum, maximum) {
  previewAppearance(property, input, valueInput, minimum, maximum);
  applyAppearance(true);
}

function commitAppearanceValue(property, input, valueInput, minimum, maximum) {
  const fallback = clamp(appState.appearance[property], minimum, maximum, DEFAULT_APPEARANCE[property]);
  const value = clamp(valueInput.value, minimum, maximum, fallback);
  appState.appearance[property] = value;
  input.value = String(value);
  valueInput.value = String(value);
  applyAppearance(true);
}

function commitAppearanceValueOnEnter(event) {
  if (event.key !== "Enter") return;
  event.preventDefault();
  event.currentTarget.blur();
}

document.querySelectorAll("[data-page]").forEach((button) => button.addEventListener("click", () => navigate(button.dataset.page)));
document.querySelectorAll("[data-settings-tab]").forEach((tab) => {
  tab.addEventListener("click", () => selectSettingsTab(tab.dataset.settingsTab));
  tab.addEventListener("keydown", (event) => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const index = settingsTabs.indexOf(tab.dataset.settingsTab);
    const next = event.key === "Home" ? 0 : event.key === "End" ? settingsTabs.length - 1
      : (index + (event.key === "ArrowRight" ? 1 : -1) + settingsTabs.length) % settingsTabs.length;
    selectSettingsTab(settingsTabs[next], true);
  });
});
document.querySelectorAll("[data-device-filter]").forEach((button) => button.addEventListener("click", () => {
  appState.deviceFilter = button.dataset.deviceFilter;
  appState.devicePage = 1;
  document.querySelectorAll("[data-device-filter]").forEach((item) => {
    item.classList.toggle("active", item === button);
    item.setAttribute("aria-pressed", String(item === button));
  });
  renderDevices();
}));
elements.refreshButton.addEventListener("click", () => loadStatus(true));
languageSelectors.forEach((select) => select.addEventListener("change", () => {
  const language = select.value;
  if (!Object.hasOwn(messages, language) || language === locale) return;
  applyLocale(language, true);
  if (appState.statusError) loadStatus();
}));
elements.powerButton.addEventListener("click", toggleConnection);
elements.viewAllDevices.addEventListener("click", () => navigate("devices"));
elements.overviewSettingsButton.addEventListener("click", () => {
  selectSettingsTab("network");
  navigate("settings");
});
elements.openExitSettings.addEventListener("click", () => {
  selectSettingsTab("network");
  navigate("settings");
  elements.exitNodeToggle.focus();
});
elements.copyIPButton.addEventListener("click", copyIP);
elements.deviceSearch.addEventListener("input", () => { appState.devicePage = 1; renderDevices(); });
elements.devicePrev.addEventListener("click", () => { appState.devicePage -= 1; renderDevices(); });
elements.deviceNext.addEventListener("click", () => { appState.devicePage += 1; renderDevices(); });
elements.hostnameForm.addEventListener("submit", saveHostname);
elements.hostnameInput.addEventListener("input", () => { appState.hostnameDirty = true; });
elements.exitNodeToggle.addEventListener("change", toggleExitNode);
elements.logoutButton.addEventListener("click", logout);
elements.latencyButton.addEventListener("click", () => measureLatency(true));
elements.updateButton.addEventListener("click", () => checkUpdate(true));
elements.browserTab.addEventListener("click", () => selectLoginTab("browser"));
elements.keyTab.addEventListener("click", () => selectLoginTab("key"));
[elements.browserTab, elements.keyTab].forEach((tab) => tab.addEventListener("keydown", (event) => {
  if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
  event.preventDefault();
  const mode = event.key === "Home" ? "browser" : event.key === "End" ? "key" : tab === elements.browserTab ? "key" : "browser";
  selectLoginTab(mode);
  (mode === "browser" ? elements.browserTab : elements.keyTab).focus();
}));
elements.browserLoginButton.addEventListener("click", browserLogin);
elements.keyLoginButton.addEventListener("click", authKeyLogin);
// Keep the page geometry fixed while a range thumb is being dragged. Applying
// CSS zoom on every input event moves the range under the pointer and can make
// the browser recalculate an unintended value (most visibly the 50% minimum).
elements.fontScaleInput.addEventListener("input", () => previewAppearance("fontScale", elements.fontScaleInput, elements.fontScaleValue, 70, 160));
elements.fontScaleInput.addEventListener("change", () => commitAppearance("fontScale", elements.fontScaleInput, elements.fontScaleValue, 70, 160));
elements.uiZoomInput.addEventListener("input", () => previewAppearance("uiZoom", elements.uiZoomInput, elements.uiZoomValue, 50, 160));
elements.uiZoomInput.addEventListener("change", () => commitAppearance("uiZoom", elements.uiZoomInput, elements.uiZoomValue, 50, 160));
elements.fontScaleValue.addEventListener("change", () => commitAppearanceValue("fontScale", elements.fontScaleInput, elements.fontScaleValue, 70, 160));
elements.fontScaleValue.addEventListener("keydown", commitAppearanceValueOnEnter);
elements.uiZoomValue.addEventListener("change", () => commitAppearanceValue("uiZoom", elements.uiZoomInput, elements.uiZoomValue, 50, 160));
elements.uiZoomValue.addEventListener("keydown", commitAppearanceValueOnEnter);
elements.appearanceResetButton.addEventListener("click", resetAppearance);
elements.loginDialog.addEventListener("close", () => {
  stopLoginPolling();
  elements.authKeyInput.value = "";
  elements.authLink.hidden = true;
  elements.authLink.removeAttribute("href");
});
window.addEventListener("hashchange", () => navigate(window.location.hash.slice(1), false));

applyLocale(preferredLocale());
loadAppearance();
navigate(window.location.hash.slice(1), false);
loadStatus();
checkUpdate(false);
appState.statusTimer = window.setInterval(() => {
  if (!appState.exitNodeBusy && !appState.connectionBusy) return loadStatus(false);
}, 10000);
