// On-screen keyboard for the touchscreen kiosk.
//
// Chromium loads this into every page and every embedded frame. When a text
// field gets focus it shows a keyboard along the bottom of that frame, and
// typing on it puts text into the field as if a real keyboard had been used.

(function () {
  "use strict";

  if (window.__touchscreenKeyboard) return;
  window.__touchscreenKeyboard = true;

  const TEXT_INPUT_TYPES = new Set([
    "text", "search", "email", "url", "password", "tel", "number", "",
  ]);

  const LAYOUTS = {
    letters: [
      ["q", "w", "e", "r", "t", "y", "u", "i", "o", "p"],
      ["a", "s", "d", "f", "g", "h", "j", "k", "l"],
      ["{shift}", "z", "x", "c", "v", "b", "n", "m", "{backspace}"],
      ["{symbols}", ",", "{space}", ".", "{enter}", "{hide}"],
    ],
    symbols: [
      ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"],
      ["@", "#", "$", "%", "&", "*", "-", "+", "(", ")"],
      ["!", "\"", "'", ":", ";", "/", "?", "_", "=", "{backspace}"],
      ["{letters}", ",", "{space}", ".", "{enter}", "{hide}"],
    ],
  };

  const LABELS = {
    "{shift}": "⇧",
    "{backspace}": "⌫",
    "{symbols}": "123",
    "{letters}": "ABC",
    "{space}": "",
    "{enter}": "⏎",
    "{hide}": "▼",
  };

  const STYLE = `
    :host { all: initial; }
    .kb {
      position: fixed; left: 0; right: 0; bottom: 0; z-index: 2147483647;
      box-sizing: border-box; padding: 10px 10px 12px;
      background: #14161a; border-top: 1px solid #2b2f36;
      font: 500 26px/1 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
      color: #f2f3f5; user-select: none; -webkit-user-select: none;
      touch-action: none;
    }
    .kb.top { bottom: auto; top: 0; border-top: 0; border-bottom: 1px solid #2b2f36; }
    .kb[hidden] { display: none; }
    .row { display: flex; justify-content: center; gap: 8px; margin-top: 8px; }
    .row:first-child { margin-top: 0; }
    .key {
      flex: 1 1 0; max-width: 150px; height: 68px; min-width: 0;
      display: flex; align-items: center; justify-content: center;
      background: #23262c; border: 1px solid #30343c; border-radius: 10px;
      color: inherit; font: inherit; padding: 0; margin: 0;
    }
    .key.wide { flex-grow: 1.6; max-width: 240px; background: #1b1e23; }
    .key.space { flex-grow: 6; max-width: 900px; }
    .key.on { background: #f2f3f5; color: #14161a; }
    .key.down { background: #3a3f48; }
    @media (max-height: 560px) { .key { height: 46px; } .kb { font-size: 20px; } }
  `;

  let host = null;      // element holding the keyboard's shadow root
  let panel = null;     // the keyboard itself
  let layout = "letters";
  let shift = false;
  let target = null;    // the field being typed into
  let dockedTop = false; // keyboard moved to the top because the field is low down
  let repeatTimer = null;
  let hideTimer = null;

  // ---- finding the focused field ----------------------------------------

  function shadowOf(el) {
    if (el.shadowRoot) return el.shadowRoot;
    try {
      if (typeof chrome !== "undefined" && chrome.dom && chrome.dom.openOrClosedShadowRoot) {
        return chrome.dom.openOrClosedShadowRoot(el);
      }
    } catch (e) { /* not available here */ }
    return null;
  }

  // The focused element, looking inside web components (Home Assistant puts
  // every field inside several).
  function deepActiveElement() {
    let el = document.activeElement;
    while (el) {
      const root = shadowOf(el);
      if (!root || !root.activeElement) break;
      el = root.activeElement;
    }
    return el;
  }

  function isEditable(el) {
    if (!el || el === document.body) return false;
    if (el.getAttribute && el.getAttribute("inputmode") === "none") return false;
    if (el instanceof HTMLTextAreaElement) return !el.readOnly && !el.disabled;
    if (el instanceof HTMLInputElement) {
      return TEXT_INPUT_TYPES.has((el.getAttribute("type") || "").toLowerCase())
        && !el.readOnly && !el.disabled;
    }
    return !!el.isContentEditable;
  }

  // ---- building the keyboard --------------------------------------------

  function build() {
    host = document.createElement("div");
    host.setAttribute("data-touchscreen-keyboard", "");
    const root = host.attachShadow({ mode: "open" });
    const style = document.createElement("style");
    style.textContent = STYLE;
    panel = document.createElement("div");
    panel.className = "kb";
    panel.hidden = true;
    root.append(style, panel);

    // Keep focus in the text field while keys are pressed.
    panel.addEventListener("mousedown", (e) => e.preventDefault());
    panel.addEventListener("pointerdown", onPointerDown);
    for (const type of ["pointerup", "pointercancel", "pointerleave"]) {
      panel.addEventListener(type, stopRepeat);
    }
    panel.addEventListener("contextmenu", (e) => e.preventDefault());

    document.documentElement.appendChild(host);
    render();
  }

  function render() {
    panel.textContent = "";
    for (const keys of LAYOUTS[layout]) {
      const row = document.createElement("div");
      row.className = "row";
      for (const key of keys) {
        const button = document.createElement("div");
        button.className = "key";
        button.setAttribute("role", "button");
        button.dataset.key = key;
        if (key.startsWith("{")) {
          button.classList.add(key === "{space}" ? "space" : "wide");
          button.textContent = LABELS[key];
          if (key === "{shift}" && shift) button.classList.add("on");
        } else {
          button.textContent = shift ? key.toUpperCase() : key;
        }
        row.appendChild(button);
      }
      panel.appendChild(row);
    }
  }

  // ---- showing and hiding -----------------------------------------------

  function show(el) {
    clearTimeout(hideTimer);
    if (!host) build();
    // Some apps replace the whole page; make sure the keyboard is still in it.
    if (!host.isConnected) document.documentElement.appendChild(host);
    if (panel.hidden || el !== target) {
      // Start number fields on the number keys, everything else on letters.
      const type = (el.getAttribute("type") || "").toLowerCase();
      layout = type === "number" || type === "tel" ? "symbols" : "letters";
      shift = false;
      render();
      panel.hidden = false;
    }
    target = el;
    keepVisible();
  }

  function hide() {
    stopRepeat();
    if (panel) panel.hidden = true;
    target = null;
  }

  // Keep the field in view. The keyboard normally sits along the bottom. When
  // the field is down there too and the page cannot scroll it clear (a pop-up
  // dialog, for example), the keyboard moves to the top instead.
  function dock(top) {
    if (top === dockedTop) return;
    dockedTop = top;
    panel.classList.toggle("top", top);
  }

  function keepVisible() {
    if (!target || !panel || panel.hidden) return;
    const keyboardHeight = panel.getBoundingClientRect().height;
    const limit = window.innerHeight - keyboardHeight - 16;
    if (target.getBoundingClientRect().bottom > limit || target.getBoundingClientRect().top < 0) {
      try { target.scrollIntoView({ block: "center", inline: "nearest" }); } catch (e) { /* ignore */ }
    }
    const field = target.getBoundingClientRect();
    if (field.bottom <= limit) dock(false);
    else if (field.top >= keyboardHeight + 16) dock(true);
    // Otherwise the frame is too short to show both; stay where we are.
  }

  // ---- typing -----------------------------------------------------------

  function fireKey(type, key, code, keyCode) {
    return target.dispatchEvent(new KeyboardEvent(type, {
      key, code, keyCode, which: keyCode,
      bubbles: true, cancelable: true, composed: true,
    }));
  }

  // Changes a field's value the way the browser does, so that apps built
  // with frameworks notice the change. Used when execCommand is refused.
  function setValueDirectly(el, change) {
    if (!("value" in el)) return;
    let start = el.value.length, end = el.value.length;
    try {
      if (el.selectionStart != null) { start = el.selectionStart; end = el.selectionEnd; }
    } catch (e) { /* number and email fields have no selection */ }
    const next = change(el.value, start, end);
    const proto = el instanceof HTMLTextAreaElement
      ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, "value").set.call(el, next.value);
    try { el.setSelectionRange(next.caret, next.caret); } catch (e) { /* ignore */ }
    el.dispatchEvent(new InputEvent("input", { bubbles: true, composed: true }));
  }

  function insertText(text) {
    if (document.execCommand("insertText", false, text)) return;
    setValueDirectly(target, (value, start, end) => ({
      value: value.slice(0, start) + text + value.slice(end),
      caret: start + text.length,
    }));
  }

  function backspace() {
    if (!fireKey("keydown", "Backspace", "Backspace", 8)) return;
    if (!document.execCommand("delete", false)) {
      setValueDirectly(target, (value, start, end) => {
        if (start !== end) return { value: value.slice(0, start) + value.slice(end), caret: start };
        if (start === 0) return { value, caret: 0 };
        return { value: value.slice(0, start - 1) + value.slice(end), caret: start - 1 };
      });
    }
    fireKey("keyup", "Backspace", "Backspace", 8);
  }

  // What a real Enter key does in a single-line field: press the form's
  // submit button if it has one, or submit a form that has only one text
  // field. Anything else is left to the app, which has already been sent the
  // key press. Submitting in other cases would reload the page.
  function submitLikeEnter(el) {
    const form = el.form;
    if (!form) return;
    const button = Array.from(form.elements).find((item) =>
      (item instanceof HTMLButtonElement && item.type === "submit") ||
      (item instanceof HTMLInputElement && (item.type === "submit" || item.type === "image")));
    if (button) {
      if (!button.disabled) button.click();
      return;
    }
    const textFields = Array.from(form.elements).filter((item) =>
      item instanceof HTMLInputElement && TEXT_INPUT_TYPES.has(item.type));
    if (textFields.length === 1) form.requestSubmit();
  }

  function enter() {
    const el = target;
    const proceed = fireKey("keydown", "Enter", "Enter", 13) && fireKey("keypress", "Enter", "Enter", 13);
    if (proceed && el.isConnected) {
      if (el instanceof HTMLInputElement) {
        submitLikeEnter(el);
      } else if (!document.execCommand("insertLineBreak", false)) {
        insertText("\n");
      }
    }
    if (el.isConnected) el.dispatchEvent(new KeyboardEvent("keyup", {
      key: "Enter", code: "Enter", keyCode: 13, which: 13, bubbles: true, composed: true,
    }));
  }

  function press(key) {
    if (key === "{hide}") { hide(); return; }
    if (key === "{shift}") { shift = !shift; render(); return; }
    if (key === "{symbols}" || key === "{letters}") {
      layout = key === "{symbols}" ? "symbols" : "letters";
      shift = false;
      render();
      return;
    }
    // Typing needs the field to still be the focused one.
    if (!target || !target.isConnected) { hide(); return; }
    if (deepActiveElement() !== target) target.focus();

    if (key === "{backspace}") backspace();
    else if (key === "{enter}") enter();
    else if (key === "{space}") insertText(" ");
    else {
      insertText(shift ? key.toUpperCase() : key);
      if (shift) { shift = false; render(); }
    }
    keepVisible();
  }

  function stopRepeat() {
    clearTimeout(repeatTimer);
    repeatTimer = null;
    if (panel) for (const el of panel.querySelectorAll(".down")) el.classList.remove("down");
  }

  function onPointerDown(event) {
    event.preventDefault();
    const button = event.target.closest && event.target.closest(".key");
    if (!button) return;
    const key = button.dataset.key;
    stopRepeat();
    press(key);
    // press() may have redrawn the keys, so look the pressed one up again.
    for (const el of panel.querySelectorAll(".key")) {
      if (el.dataset.key === key) el.classList.add("down");
    }
    if (key === "{backspace}") {
      // Hold to keep deleting.
      const again = () => { press(key); repeatTimer = setTimeout(again, 70); };
      repeatTimer = setTimeout(again, 450);
    }
  }

  // ---- reacting to the page ---------------------------------------------

  function update() {
    const el = deepActiveElement();
    if (isEditable(el)) {
      show(el);
    } else if (panel && !panel.hidden) {
      // Wait a moment: focus often passes through nothing on its way to the next field.
      clearTimeout(hideTimer);
      hideTimer = setTimeout(() => {
        if (!isEditable(deepActiveElement())) hide();
      }, 150);
    }
  }

  document.addEventListener("focusin", update, true);
  document.addEventListener("focusout", update, true);
  // Tapping a field that already has focus brings back a hidden keyboard.
  document.addEventListener("pointerup", (event) => {
    const path = event.composedPath();
    if (host && path.includes(host)) return;
    setTimeout(() => {
      const el = deepActiveElement();
      if (panel && panel.hidden && !path.includes(el)) return;
      update();
    }, 0);
  }, true);
  window.addEventListener("resize", keepVisible);

  update();
})();
