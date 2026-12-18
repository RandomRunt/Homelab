// Homelab touchscreen launcher.
// Shows a home screen with one button per app from config.js, and opens each
// app in a frame next to a navigation rail so there is always a way home.

(function () {
  "use strict";

  // config.js holds the shared defaults. config.local.js (optional, not in git)
  // holds this network's own addresses and wins where both set something.
  const local = window.TOUCHSCREEN_LOCAL || {};
  const config = Object.assign({}, window.TOUCHSCREEN_CONFIG || { apps: [] });
  if (local.language !== undefined) config.language = local.language;
  if (local.clock24h !== undefined) config.clock24h = local.clock24h;
  const localUrls = local.urls || {};
  const apps = (config.apps || []).map((app) =>
    Object.prototype.hasOwnProperty.call(localUrls, app.id)
      ? Object.assign({}, app, { url: localUrls[app.id] })
      : app
  );

  const PROBE_TIMEOUT_MS = 5000;
  const STATUS_INTERVAL_MS = 30000;
  const LANGUAGE_KEY = "touchscreen-language";

  // The launcher's own text. App names and descriptions are translated in config.js.
  const STRINGS = {
    en: {
      locale: undefined, // the browser's own
      switchTo: "中文",
      home: "Home",
      reload: "Reload",
      sleep: "Sleep",
      checking: "Checking…",
      ready: "Ready",
      notResponding: "Not responding",
      comingSoon: "Coming soon",
      opening: (name) => "Opening " + name + "…",
      cantReach: (name) => "Can’t reach " + name,
      cantReachDetail: (url) =>
        "Nothing answered at " + url + ". Check that it is running and on the network, then try again.",
      tryAgain: "Try again",
      backHome: "Back to home",
    },
    zh: {
      locale: "zh-CN",
      switchTo: "English",
      home: "主页",
      reload: "刷新",
      sleep: "熄屏",
      checking: "检查中…",
      ready: "正常",
      notResponding: "无响应",
      comingSoon: "即将推出",
      opening: (name) => "正在打开 " + name + "…",
      cantReach: (name) => "无法连接 " + name,
      cantReachDetail: (url) => url + " 没有响应。请确认它正在运行并已连接网络，然后重试。",
      tryAgain: "重试",
      backHome: "返回主页",
    },
  };

  const ICONS = {
    house:
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 9.8V20h13V9.8"/><path d="M10 20v-5.5h4V20"/></svg>',
    bulb:
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8.5 15.5a6 6 0 1 1 7 0c-.6.5-1 1.2-1 2V18h-5v-.5c0-.8-.4-1.5-1-2z"/><path d="M10 21h4"/></svg>',
    film:
      '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m10 9.5 5 2.5-5 2.500z"/></svg>',
    music:
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 17.500V5.500l10-2v12"/><circle cx="6.5" cy="17.5" r="2.5"/><circle cx="16.5" cy="15.5" r="2.5"/></svg>',
    gift:
      '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="8" width="17" height="4" rx="1"/><path d="M5 12v8h14v-8"/><path d="M12 8v12"/><path d="M12 8C10.5 4.5 7 4.5 7 6.500S10 8 12 8zM12 8c1.5-3.5 5-3.5 5-1.500S14 8 12 8z"/></svg>',
    grid:
      '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="6.5" height="6.5" rx="1"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1"/></svg>',
    reload:
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12a8 8 0 1 1-2.6-5.9"/><path d="M20 4v5h-5"/></svg>',
    moon:
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8.5 8.500 0 1 1 9.500 4a7 7 0 0 0 10.500 10.500z"/></svg>',
    globe:
      '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17"/><path d="M12 3.500c2.5 2.5 3.5 5.5 3.5 8.500s-1 6-3.5 8.500c-2.5-2.5-3.5-5.5-3.5-8.500s1-6 3.5-8.500z"/></svg>',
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
    railLanguage: $("rail-language"),
    topActions: $("top-actions"),
    sleep: $("sleep"),
    railSleep: $("rail-sleep"),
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
    language: $("language"),
  };

  // Per-app state: { frame, phase } where phase is "loading", "ready" or "error".
  const sessions = {};
  // Last known reachability per app id: true, false, or missing while unknown.
  const statuses = {};
  let currentId = null;
  let greetingApp = null;
  let language = loadLanguage();

  function icon(name) {
    return ICONS[name] || ICONS.grid;
  }

  function findApp(id) {
    return apps.find((a) => a.id === id);
  }

  // ---------- Language ----------

  function loadLanguage() {
    let saved = null;
    try {
      saved = localStorage.getItem(LANGUAGE_KEY);
    } catch (e) {
      // Storage can be unavailable; fall through to the default.
    }
    if (STRINGS[saved]) return saved;
    return STRINGS[config.language] ? config.language : "en";
  }

  function strings() {
    return STRINGS[language];
  }

  // Config text is either a plain string or { en: "...", zh: "..." }.
  function localized(value) {
    if (value && typeof value === "object") return value[language] || value.en || "";
    return value || "";
  }

  function toggleLanguage() {
    language = language === "en" ? "zh" : "en";
    try {
      localStorage.setItem(LANGUAGE_KEY, language);
    } catch (e) {
      // Not remembered across restarts, but the switch still works.
    }
    applyLanguage();
  }

  // Redraws every piece of text in the current language.
  function applyLanguage() {
    const s = strings();
    document.documentElement.lang = language === "zh" ? "zh-CN" : "en";

    el.language.innerHTML = icon("globe") + "<span></span>";
    el.language.querySelector("span").textContent = s.switchTo;
    el.railLanguage.innerHTML = icon("globe") + "<span></span>";
    el.railLanguage.querySelector("span").textContent = s.switchTo;
    el.sleep.innerHTML = icon("moon") + "<span></span>";
    el.sleep.querySelector("span").textContent = s.sleep;
    el.railSleep.innerHTML = icon("moon") + "<span></span>";
    el.railSleep.querySelector("span").textContent = s.sleep;
    el.railHome.innerHTML = icon("house") + "<span></span>";
    el.railHome.querySelector("span").textContent = s.home;
    el.railReload.innerHTML = icon("reload") + "<span></span>";
    el.railReload.querySelector("span").textContent = s.reload;
    el.noticeRetry.textContent = s.tryAgain;
    el.noticeHome.textContent = s.backHome;
    el.greetingHome.textContent = s.backHome;

    el.tiles.textContent = "";
    el.railApps.textContent = "";
    apps.forEach((app) => {
      buildTile(app);
      if (app.url) el.railApps.appendChild(buildRailButton(app));
    });

    if (greetingApp) el.greetingText.textContent = localized(greetingApp.message);
    updateClock();
    renderNotice();
  }

  // ---------- Clock ----------

  function updateClock() {
    const now = new Date();
    const locale = strings().locale || [];
    // 24-hour time reads the same in both languages; 12-hour follows the language.
    const time = config.clock24h
      ? now.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })
      : now.toLocaleTimeString(locale, { hour: "numeric", minute: "2-digit", hour12: true });
    el.homeTime.textContent = time;
    el.railTime.textContent = config.clock24h
      ? time
      : now.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", hour12: true }).replace(/\s?[AP]M$/i, "");
    el.homeDate.textContent = now.toLocaleDateString(locale, {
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
      probe(app.url).then((online) => {
        statuses[app.id] = online;
        renderTileStatus(app.id);
      });
    });
  }

  function renderTileStatus(id) {
    const tile = el.tiles.querySelector('[data-app="' + id + '"]');
    if (!tile) return;
    const text = tile.querySelector(".tile-status-text");
    const s = strings();
    if (statuses[id] === undefined) {
      delete tile.dataset.status;
      text.textContent = s.checking;
    } else {
      tile.dataset.status = statuses[id] ? "online" : "offline";
      text.textContent = statuses[id] ? s.ready : s.notResponding;
    }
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
    tile.querySelector(".tile-name").textContent = localized(app.name);
    tile.querySelector(".tile-description").textContent = localized(app.description);
    if (app.url) {
      tile.addEventListener("click", () => openApp(app.id));
    } else if (app.message) {
      tile.querySelector(".tile-status").remove();
      tile.addEventListener("click", () => showGreeting(app));
    } else {
      tile.disabled = true;
      tile.querySelector(".dot").remove();
      tile.querySelector(".tile-status-text").textContent = strings().comingSoon;
    }
    el.tiles.appendChild(tile);
    if (app.url) renderTileStatus(app.id);
    return tile;
  }

  function buildRailButton(app) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "rail-button";
    button.dataset.app = app.id;
    button.innerHTML = icon(app.icon) + "<span></span>";
    button.querySelector("span").textContent = localized(app.name);
    if (app.id === currentId) button.setAttribute("aria-current", "page");
    button.addEventListener("click", () => openApp(app.id));
    return button;
  }

  // ---------- Full-screen message ----------

  const CONFETTI_COLOURS = ["#5aa2f0", "#57b97a", "#e0a046", "#e06c75", "#f1f3f5"];

  function showGreeting(app) {
    greetingApp = app;
    el.greetingIcon.innerHTML = icon(app.icon);
    el.greetingText.textContent = localized(app.message);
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
    greetingApp = null;
    el.greeting.hidden = true;
    el.confetti.textContent = "";
    currentId = null;
    el.app.hidden = true;
    el.topActions.hidden = false;
    el.home.hidden = false;
    refreshStatuses();
  }

  // ---------- App screen ----------

  function openApp(id) {
    const app = findApp(id);
    if (!app || !app.url) return;
    currentId = id;
    el.home.hidden = true;
    el.topActions.hidden = true; // the rail has its own language and sleep buttons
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
      frame.title = localized(app.name);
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
    const s = strings();
    const name = localized(app.name);
    if (session.phase === "loading") {
      el.noticeTitle.textContent = s.opening(name);
      el.noticeText.textContent = "";
      el.noticeActions.hidden = true;
    } else {
      el.noticeTitle.textContent = s.cantReach(name);
      el.noticeText.textContent = s.cantReachDetail(app.url);
      el.noticeActions.hidden = false;
    }
    el.notice.hidden = false;
  }

  // ---------- Screen sleep ----------

  // A web page cannot switch a screen off by itself. On the kiosk, the start
  // script watches this page's title and turns the screen off when "[sleep]"
  // appears in it. The kiosk opens the page with #kiosk on the end of the
  // address, which is how the page knows to show the button.
  const PAGE_TITLE = document.title;
  const canSleep = /(^#|&)kiosk\b/.test(location.hash) || config.sleepButton === true || local.sleepButton === true;

  function sleepScreen() {
    // Wait for the finger to lift, or the tap itself would wake the screen again.
    setTimeout(() => {
      document.title = PAGE_TITLE + " [sleep]";
      setTimeout(() => {
        document.title = PAGE_TITLE;
      }, 1500);
    }, 500);
  }

  el.sleep.hidden = !canSleep;
  el.railSleep.hidden = !canSleep;
  el.sleep.addEventListener("click", sleepScreen);
  el.railSleep.addEventListener("click", sleepScreen);

  // ---------- Start ----------

  el.railHome.addEventListener("click", goHome);
  el.railReload.addEventListener("click", reloadCurrent);
  el.railLanguage.addEventListener("click", toggleLanguage);
  el.language.addEventListener("click", toggleLanguage);
  el.noticeRetry.addEventListener("click", reloadCurrent);
  el.noticeHome.addEventListener("click", goHome);
  el.greetingHome.addEventListener("click", goHome);

  // A long press should not pop up the browser's context menu on a kiosk.
  document.addEventListener("contextmenu", (e) => e.preventDefault());

  applyLanguage();
  setInterval(updateClock, 1000);
  refreshStatuses();
  setInterval(refreshStatuses, STATUS_INTERVAL_MS);
})();
