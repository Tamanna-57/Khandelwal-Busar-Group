/**
 * The in-page editor: the live site, editable where it stands. A port of the
 * MCIL site's EditBar, with the same bar, switch, wording and behaviour.
 *
 * Loaded only for a signed-in admin (the server marks the page). With "Edit
 * mode" on, every element main.js has marked with data-edit="path" can be
 * changed in place: click the text and type. Text inside a button is edited
 * with a double-click in a small box, so the button keeps working; so is text
 * whose stored form differs from what is shown (data-edit-raw). Photographs
 * marked data-edit-image get a "Change image" button. Changes collect in the
 * bar until "Save", which writes each touched section through the same API
 * the full editor at /admin uses, then reloads the page.
 */
import "./editbar.css";

const STORAGE_KEY = "kbg-edit-mode";

function getAt(root, path) {
  let node = root;
  for (const key of path.split(".")) {
    if (node === null || typeof node !== "object") return undefined;
    node = node[key];
  }
  return node;
}

function setAt(root, path, value) {
  const keys = path.split(".");
  let node = root;
  for (const key of keys.slice(0, -1)) {
    node = node?.[key];
    if (node === null || typeof node !== "object") return false;
  }
  node[keys[keys.length - 1]] = value;
  return true;
}

/** Whether an element shows its value as one or more lines broken with <br>. */
const isLines = (el) => el.hasAttribute("data-edit-lines");

/** What a marked element currently says, in the form it is stored. */
function readElement(el) {
  if (el.hasAttribute("data-edit-multiline")) {
    return el.innerText
      .replace(/\r/g, "")
      .split(/\n\s*\n|\n/)
      .map((line) => line.trim())
      .filter(Boolean)
      .join("\n\n");
  }
  if (isLines(el)) return el.innerText.split("\n").map((l) => l.trim()).filter(Boolean).join("\n");
  return (el.textContent ?? "").replace(/\s+/g, " ").trim();
}

/** Put a stored value back into a marked element, as plain text. */
function writeElement(el, value) {
  value = String(value ?? "");
  if (el.hasAttribute("data-edit-multiline")) {
    el.replaceChildren(...value.split(/\n\s*\n/).map((para) => Object.assign(document.createElement("p"), { textContent: para })));
    return;
  }
  if (isLines(el)) {
    const parts = [];
    value.split("\n").forEach((line, i) => {
      if (i) parts.push(document.createElement("br"));
      parts.push(document.createTextNode(line));
    });
    el.replaceChildren(...parts);
    return;
  }
  if (el.textContent !== value || el.children.length) el.textContent = value;
}

const isPopoverField = (el) => el.hasAttribute("data-edit-raw") || Boolean(el.closest("button"));

function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === null || v === false) continue;
    if (k === "class") el.className = v;
    else if (k === "text") el.textContent = v;
    else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? "" : v);
  }
  for (const c of children.flat()) if (c !== null && c !== undefined && c !== false) el.append(c);
  return el;
}

export function initEditBar(content) {
  let on = false;
  let saving = false;
  const pending = new Map();
  let current = content;

  /* ------------------------------------------------------------ toast */
  let toastEl = null;
  let toastTimer = 0;
  function say(text, error = false) {
    toastEl?.remove();
    toastEl = h("div", { "data-edit-ui": true, role: "status", class: `eb-toast${error ? " is-error" : ""}`, text });
    document.body.append(toastEl);
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl?.remove(), error ? 5000 : 2600);
  }

  function record(path, value) {
    const stored = getAt(current, path);
    if (String(stored ?? "") === value) pending.delete(path);
    else pending.set(path, value);
    paint();
  }

  /* ------------------------------------------------------------ bar */
  const picker = h("input", { type: "file", accept: "image/*", hidden: true });
  let imageTarget = null;
  const bar = h("div", { "data-edit-ui": true, class: "eb-bar" });
  document.body.append(picker, bar);

  function paint() {
    const n = pending.size;
    const parts = [
      h("span", { class: "eb-name", text: "KBG Admin" }),
      h(
        "button",
        {
          type: "button",
          role: "switch",
          "aria-checked": String(on),
          class: `eb-btn eb-switch${on ? " is-on" : ""}`,
          onclick: () => {
            if (on && pending.size) return say("Save or discard your changes first", true);
            closePopover();
            setOn(!on);
            try {
              sessionStorage.setItem(STORAGE_KEY, on ? "1" : "0");
            } catch {
              /* private window: not remembered */
            }
          },
        },
        h("span", { class: "eb-dot" }),
        on ? "Editing" : "Edit mode"
      ),
      on ? h("span", { class: "eb-count", text: n === 0 ? "No changes" : `${n} unsaved change${n === 1 ? "" : "s"}` }) : null,
      on ? h("button", { type: "button", class: "eb-btn eb-soft", disabled: !n || saving, onclick: discard }, "Discard") : null,
      on ? h("button", { type: "button", class: "eb-btn eb-white", disabled: !n || saving, onclick: save }, saving ? "Saving…" : "Save") : null,
      h("a", { href: "/admin", class: "eb-btn eb-link", title: "Lists, logos, people and everything else" }, "Full editor"),
      h("button", { type: "button", class: "eb-btn eb-link", onclick: signOut }, "Sign out"),
    ];
    bar.replaceChildren(...parts.filter(Boolean));
  }

  /* ------------------------------------------------------------ marking the page up */
  function prepare(scope) {
    scope.querySelectorAll("[data-edit]").forEach((el) => {
      const path = el.dataset.edit;
      const held = pending.get(path);
      if (held !== undefined) writeElement(el, held);
      else if (on && el.querySelector(".rc, .hero__letter, .sr-only")) {
        // text the page has split into letters for an animation: flatten it
        // back to plain text so it can be typed into
        writeElement(el, getAt(current, path) ?? readElement(el));
      }
      if (!on || isPopoverField(el)) {
        el.removeAttribute("contenteditable");
        if (on && el.closest("button")) el.title = "Double-click to edit";
        else if (el.title === "Double-click to edit") el.removeAttribute("title");
      } else {
        el.setAttribute("contenteditable", "plaintext-only");
        if (el.contentEditable !== "plaintext-only") el.contentEditable = "true";
        el.spellcheck = true;
      }
    });
    scope.querySelectorAll("img[data-edit-image]").forEach((img) => {
      const held = pending.get(img.dataset.editImage);
      if (held !== undefined && img.getAttribute("src") !== held) {
        img.removeAttribute("srcset");
        img.src = held;
      }
    });
  }

  const onInput = (event) => {
    const el = event.target.closest?.("[data-edit]");
    if (!el) return;
    const path = el.dataset.edit;
    const value = readElement(el);
    record(path, value);
    // the same text shown in another place (a year on the timeline) follows
    document.querySelectorAll(`[data-edit="${CSS.escape(path)}"]`).forEach((other) => other !== el && writeElement(other, value));
  };
  const onKeyDown = (event) => {
    const el = event.target.closest?.("[data-edit]");
    if (!el) return;
    if (event.key === "Enter" && !el.hasAttribute("data-edit-multiline")) {
      event.preventDefault();
      el.blur();
    }
    if (event.key === " " && el.closest("button")) event.stopPropagation();
  };
  const onPaste = (event) => {
    const el = event.target.closest?.("[data-edit]");
    if (!el) return;
    event.preventDefault();
    document.execCommand("insertText", false, event.clipboardData?.getData("text/plain") ?? "");
  };
  const onClick = (event) => {
    const target = event.target;
    if (target.closest("[data-edit-ui]")) return;
    const el = target.closest("[data-edit]");
    if (!el) return;
    if (target.closest("a")) event.preventDefault();
    if (!el.hasAttribute("data-edit-raw")) return;
    event.preventDefault();
    event.stopPropagation();
    openPopover(el);
  };
  const onDoubleClick = (event) => {
    const target = event.target;
    if (target.closest("[data-edit-ui]")) return;
    const el = target.closest("[data-edit]");
    if (!el || !isPopoverField(el)) return;
    event.preventDefault();
    event.stopPropagation();
    openPopover(el);
  };

  const observer = new MutationObserver((records) => {
    for (const r of records) {
      r.addedNodes.forEach((node) => {
        if (!(node instanceof HTMLElement) || node.closest("[data-edit-ui]")) return;
        prepare(node.matches("[data-edit], img[data-edit-image]") ? node.parentElement ?? document : node);
      });
    }
  });
  observer.observe(document.body, { childList: true, subtree: true });
  // main.js says when it has filled something new in (a profile opening)
  document.addEventListener("kbg:shown", (e) => prepare(e.detail || document));

  function setOn(next) {
    on = next;
    const root = document.documentElement;
    if (on) root.setAttribute("data-editing", "");
    else root.removeAttribute("data-editing");
    prepare(document);
    const method = on ? "addEventListener" : "removeEventListener";
    document[method]("input", onInput, true);
    document[method]("keydown", onKeyDown, true);
    document[method]("paste", onPaste, true);
    document[method]("click", onClick, true);
    document[method]("dblclick", onDoubleClick, true);
    if (!on) document.querySelectorAll("[contenteditable][data-edit]").forEach((el) => el.removeAttribute("contenteditable"));
    placeChips();
    paint();
  }

  /* ------------------------------------------------------------ popover */
  let popover = null;
  function closePopover() {
    popover?.remove();
    popover = null;
  }
  function openPopover(el) {
    closePopover();
    const path = el.dataset.edit;
    const rect = el.getBoundingClientRect();
    const width = Math.min(420, window.innerWidth - 24);
    const multiline = el.hasAttribute("data-edit-multiline") || el.hasAttribute("data-edit-raw");
    const area = h("textarea", { rows: multiline ? 6 : 2, class: "eb-area", "aria-label": "Edit text" });
    area.value = pending.get(path) ?? String(getAt(current, path) ?? readElement(el));
    popover = h(
      "div",
      { "data-edit-ui": true, class: "eb-pop", style: `top:${Math.min(rect.bottom + 8, window.innerHeight - 220)}px;left:${Math.max(12, Math.min(rect.left, window.innerWidth - width - 12))}px` },
      area,
      isLines(el) ? h("p", { class: "eb-pop__help", text: "Each line here is a line on the page." }) : null,
      h(
        "div",
        { class: "eb-pop__btns" },
        h("button", { type: "button", class: "eb-btn eb-cancel", onclick: closePopover }, "Cancel"),
        h(
          "button",
          {
            type: "button",
            class: "eb-btn eb-done",
            onclick: () => {
              const value = multiline ? area.value.trim() : area.value.replace(/\s+/g, " ").trim();
              record(path, value);
              document.querySelectorAll(`[data-edit="${CSS.escape(path)}"]`).forEach((x) => writeElement(x, value));
              closePopover();
            },
          },
          "Done"
        )
      )
    );
    document.body.append(popover);
    area.focus();
  }

  /* ------------------------------------------------------------ image buttons */
  let chips = [];
  let frame = 0;
  function placeChips() {
    frame = 0;
    chips.forEach((c) => c.remove());
    chips = [];
    if (!on) return;
    const seen = new Set();
    document.querySelectorAll("[data-edit-image]").forEach((el) => {
      const rect = el.getBoundingClientRect();
      if (rect.width < 60 || rect.height < 40) return;
      if (rect.bottom < 60 || rect.top > window.innerHeight - 40) return;
      if (rect.right < 0 || rect.left > window.innerWidth - 40) return;
      if (typeof el.checkVisibility === "function" && !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return;
      if (el.closest("[inert]")) return;
      const path = el.dataset.editImage;
      const key = `${path}@${Math.round(rect.left)}`;
      if (seen.has(key)) return;
      seen.add(key);
      const chip = h(
        "button",
        {
          type: "button",
          "data-edit-ui": true,
          class: "eb-chip",
          style: `top:${Math.max(rect.top, 80) + 10}px;left:${Math.max(rect.left, 0) + 10}px`,
          onclick: () => {
            imageTarget = path;
            picker.click();
          },
        },
        h("span", { "aria-hidden": "true", class: "eb-chip__icon" }),
        "Change image"
      );
      document.body.append(chip);
      chips.push(chip);
    });
  }
  const schedule = () => {
    if (on && !frame) frame = requestAnimationFrame(placeChips);
  };
  setInterval(schedule, 600);
  window.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("resize", schedule);

  picker.addEventListener("change", async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || !imageTarget) return;
    const path = imageTarget;
    const body = new FormData();
    body.append("file", file);
    say("Uploading…");
    try {
      const res = await fetch("/api/admin/upload", { method: "POST", body });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.url) throw new Error(data.error || res.statusText);
      record(path, data.url);
      document.querySelectorAll(`img[data-edit-image="${CSS.escape(path)}"]`).forEach((img) => {
        img.removeAttribute("srcset");
        img.src = data.url;
      });
      say("Image replaced — press Save to publish it");
    } catch (err) {
      say(`Upload failed: ${err.message}`, true);
    }
  });

  /* ------------------------------------------------------------ saving */
  async function save() {
    if (!pending.size) return;
    saving = true;
    paint();
    const next = structuredClone(current);
    const sections = new Set();
    for (const [path, value] of pending) {
      const before = getAt(next, path);
      const typed = typeof before === "number" && value.trim() !== "" && !Number.isNaN(Number(value)) ? Number(value) : value;
      if (setAt(next, path, typed)) sections.add(path.split(".")[0]);
    }
    try {
      for (const section of sections) {
        const res = await fetch(`/api/admin/content/${section}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ value: next[section] }),
        });
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.error || res.statusText);
        }
      }
      current = next;
      pending.clear();
      say("Saved — the site is updated");
      setTimeout(() => window.location.reload(), 500);
    } catch (err) {
      say(`Save failed: ${err.message}`, true);
    } finally {
      saving = false;
      paint();
    }
  }

  function discard() {
    if (!pending.size) return;
    if (!confirm("Throw away the changes you have not saved?")) return;
    pending.clear();
    window.location.reload();
  }

  window.addEventListener("beforeunload", (event) => {
    if (pending.size) event.preventDefault();
  });

  async function signOut() {
    if (pending.size && !confirm("Sign out without saving?")) return;
    pending.clear();
    await fetch("/api/admin/logout", { method: "POST" });
    window.location.reload();
  }

  // the footer's own "Sign out" (signing out is a POST, never a plain link)
  document.getElementById("ftrSignOut")?.addEventListener("click", signOut);

  paint();
  // restore the switch as it was left, so a reload keeps it
  requestAnimationFrame(() => {
    try {
      if (sessionStorage.getItem(STORAGE_KEY) === "1") setOn(true);
    } catch {
      /* private window: starts off */
    }
  });
}
