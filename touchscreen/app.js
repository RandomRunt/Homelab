// Homelab touchscreen launcher.
// Shows a home screen with one button per app from config.js, and opens each
// app in a frame next to a navigation rail so there is always a way home.

(function () {
  "use strict";

  const config = window.TOUCHSCREEN_CONFIG || { apps: [] };
  const apps = config.apps || [];

  const PROBE_TIMEOUT_MS = 5000;
  const STATUS_INTERVAL_MS = 30000;

  const ICONS = {
    house:
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 9.8V20h13V9.8"/><path d="M10 20v-5.5h4V20"/></svg>',
    bulb:
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8.5 15.5a6 6 0 1 1 7 0c-.6.5-1 1.2-1 2V18h-5v-.5c0-.8-.4-1.5-1-2z"/><path d="M10 21h4"/></svg>',
    film:
      '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m10 9.5 5 2.5-5 2.5z"/></svg>',
    music:
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 17.5V5.5l10-2v12"/><circle cx="6.5" cy="17.5" r="2.5"/><circle cx="16.5" cy="15.5" r="2.5"/></svg>',
    gift:
      '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="8" width="17" height="4" rx="1"/><path d="M5 12v8h14v-8"/><path d="M12 8v12"/><path d="M12 8C10.5 4.5 7 4.5 7 6.5S10 8 12 8zM12 8c1.500-3.500 5-3.500 5-1.500S14 8 12 8z"/></svg>',
    grid:
      '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="6.5" height="6.5" rx="1"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1"/></svg>',
    reload:
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12a8 8 0 1 1-2.6-5.9"/><path d="M20 4v5h-5"/></svg>',
  };

  const $ = (id) => document.getElementById(id);
  const el = {
    home: $("home"),
    homeTime: $("home-time"),
    homeDate: $("home-date"),
    tiles: $("tiles"),
    app: $("app"),
    railHome: $("rail-home"),
    railApps: $("rail-apps"),
    railReload: $("rail-reload"),
    railTime: $("rail-time"),
    stage: $("stage"),
    notice: $("notice"),
    noticeTitle: $("notice-title"),
    noticeText: $("notice-text"),
    noticeActions: $("notice-actions"),
    noticeRetry: $("notice-retry"),
    noticeHome: $("notice-home"),
    greeting: $("greeting"),
    greetingIcon: $("greeting-icon"),
    greetingText: $("greeting-text"),
    greetingHome: $("greeting-home"),
    confetti: $("confetti"),
  };

  // Per-app state: { frame, phase } where phase is "loading", "ready" or "error".
  const sessions = {};
  let currentId = null;

  function icon(name) {
    return ICONS[name] || ICONS.grid;
  }

  function findApp(id) {
    return apps.find((a) => a.id === id);
  }

  // ---------- Clock ----------

  function updateClock() {
    const now = new Date();
    const time = now.toLocaleTimeString([], {
      hour: "numeric",
      minute: "2-digit",
      hour12: !config.clock24h,
    });
    el.homeTime.textContent = time;
    el.railTime.textContent = time.replace(/\s?[ap]\.?m\.?$/i, "");
    el.homeDate.textContent = now.toLocaleDateString([], {
      weekday: "long",
      day: "numeric",
      month: "long",
    });
  }

  // ---------- Reachability ----------

  // Resolves true if anything answers at the URL. The reply itself is opaque
  // (different origin), but a failed connection rejects, which is all we need.
  function probe(url) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), PROBE_TIMEOUT_MS);
    return fetch(url, { mode: "no-cors", cache: "no-store", signal: controller.signal })
      .then(() => true)
      .catch(() => false)
      .finally(() => clearTimeout(timer));
  }

  function refreshStatuses() {
    if (el.home.hidden) return;
    apps.forEach((app) => {
      if (!app.url) return;
      probe(app.url).then((online) => setTileStatus(app.id, online));
    });
  }

  function setTileStatus(id, online) {
    const tile = el.tiles.querySelector('[data-app="' + id + '"]');
    if (!tile) return;
    tile.dataset.status = online ? "online" : "offline";
    tile.querySelector(".tile-status-text").textContent = online ? "Ready" : "Not responding";
  }

  // ---------- Home screen ----------

  function buildTile(app) {
    const tile = document.createElement("button");
    tile.type = "button";
    tile.className = "tile";
    tile.dataset.app = app.id;
    tile.innerHTML =
      icon(app.icon) +
      '<div><div class="tile-name"></div><div class="tile-description"></div>' +
      '<div class="tile-status"><span class="dot"></span><span class="tile-status-text"></span></div></div>';
    tile.querySelector(".tile-name").textContent = app.name;
    tile.querySelector(".tile-description").textContent = app.description || "";
    if (app.url) {
      tile.querySelector(".tile-status-text").textContent = "Checking…";
      tile.addEventListener("click", () => openApp(app.id));
    } else if (app.message) {
      tile.querySelector(".tile-status").remove();
      tile.addEventListener("click", () => showGreeting(app));
    } else {
      tile.disabled = true;
      tile.querySelector(".dot").remove();
      tile.querySelector(".tile-status-text").textContent = "Coming soon";
    }
    return tile;
  }

  function buildRailButton(app) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "rail-button";
    button.dataset.app = app.id;
    button.innerHTML = icon(app.icon) + "<span></span>";
    button.querySelector("span").textContent = app.name;
    button.addEventListener("click", () => openApp(app.id));
    return button;
  }

  // ---------- Full-screen message ----------

  const CONFETTI_COLOURS = ["#5aa2f0", "#57b97a", "#e0a046", "#e06c75", "#f1f3f5"];

  function showGreeting(app) {
    el.greetingIcon.innerHTML = icon(app.icon);
    el.greetingText.textContent = app.message;
    el.confetti.textContent = "";
    for (let i = 0; i < 60; i++) {
      const piece = document.createElement("span");
      piece.style.left = Math.random() * 100 + "%";
      piece.style.background = CONFETTI_COLOURS[i % CONFETTI_COLOURS.length];
      piece.style.animationDuration = 3 + Math.random() * 3 + "s";
      piece.style.animationDelay = -Math.random() * 6 + "s";
      el.confetti.appendChild(piece);
    }
    el.home.hidden = true;
    el.greeting.hidden = false;
  }

  function goHome() {
    el.greeting.hidden = true;
    el.confetti.textContent = "";
    currentId = null;
    el.app.hidden = true;
    el.home.hidden = false;
    refreshStatuses();
  }

  // ---------- App screen ----------

  function openApp(id) {
    const app = findApp(id);
    if (!app || !app.url) return;
    currentId = id;
    el.home.hidden = true;
    el.app.hidden = false;

    el.railApps.querySelectorAll(".rail-button").forEach((b) => {
      if (b.dataset.app === id) b.setAttribute("aria-current", "page");
      else b.removeAttribute("aria-current");
    });
    Object.keys(sessions).forEach((key) => {
      if (sessions[key].frame) sessions[key].frame.hidden = key !== id;
    });

    if (!sessions[id]) loadApp(app);
    else renderNotice();
  }

  function loadApp(app) {
    const session = { frame: null, phase: "loading" };
    sessions[app.id] = session;
    renderNotice();

    probe(app.url).then((online) => {
      if (sessions[app.id] !== session) return; // reloaded or replaced meanwhile
      if (!online) {
        session.phase = "error";
        renderNotice();
        return;
      }
      const frame = document.createElement("iframe");
      frame.title = app.name;
      frame.allow = "autoplay; fullscreen; encrypted-media; picture-in-picture";
      frame.allowFullscreen = true;
      frame.hidden = currentId !== app.id;
      frame.addEventListener("load", () => {
        session.phase = "ready";
        renderNotice();
      });
      frame.src = app.url;
      session.frame = frame;
      el.stage.appendChild(frame);
    });
  }

  function closeApp(id) {
    const session = sessions[id];
    if (session && session.frame) session.frame.remove();
    delete sessions[id];
  }

  function reloadCurrent() {
    const app = findApp(currentId);
    if (!app) return;
    closeApp(app.id);
    loadApp(app);
  }

  // The notice covers the app area while the current app is loading or unreachable.
  function renderNotice() {
    const app = findApp(currentId);
    const session = app && sessions[app.id];
    if (!session || session.phase === "ready") {
      el.notice.hidden = true;
      return;
    }
    if (session.phase === "loading") {
      el.noticeTitle.textContent = "Opening " + app.name + "…";
      el.noticeText.textContent = "";
      el.noticeActions.hidden = true;
    } else {
      el.noticeTitle.textContent = "Can’t reach " + app.name;
      el.noticeText.textContent =
        "Nothing answered at " + app.url + ". Check that it is running and on the network, then try again.";
      el.noticeActions.hidden = false;
    }
    el.notice.hidden = false;
  }

  // ---------- Start ----------

  el.railHome.innerHTML = icon("house") + "<span>Home</span>";
  el.railReload.innerHTML = icon("reload") + "<span>Reload</span>";
  el.railHome.addEventListener("click", goHome);
  el.railReload.addEventListener("click", reloadCurrent);
  el.noticeRetry.addEventListener("click", reloadCurrent);
  el.noticeHome.addEventListener("click", goHome);
  el.greetingHome.addEventListener("click", goHome);

  apps.forEach((app) => {
    el.tiles.appendChild(buildTile(app));
    if (app.url) el.railApps.appendChild(buildRailButton(app));
  });

  // A long press should not pop up the browser's context menu on a kiosk.
  document.addEventListener("contextmenu", (e) => e.preventDefault());

  updateClock();
  setInterval(updateClock, 1000);
  refreshStatuses();
  setInterval(refreshStatuses, STATUS_INTERVAL_MS);
})();
