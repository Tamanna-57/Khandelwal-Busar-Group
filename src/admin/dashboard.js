/**
 * The admin dashboard, built to work and look exactly like the MCIL one:
 * a tab per section, a form for each generated from src/admin/schema.js, and
 * a save bar. Edits collect in a draft per section until "Save changes";
 * "Restore original" drops a section's saved edits.
 */
import "./admin.css";
import { tabs } from "./schema.js";

const $ = (s, r = document) => r.querySelector(s);
const clone = (v) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const isObject = (v) => typeof v === "object" && v !== null && !Array.isArray(v);

let saved = {};
let draft = {};
let status = { kind: "idle" };
let active = tabs.some((t) => t.id === location.hash.slice(1)) ? location.hash.slice(1) : tabs[0].id;
const tabOf = (id) => tabs.find((t) => t.id === id);
let uid = 0;
const nextId = () => `f${++uid}`;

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

const fail = (message) => setStatus({ kind: "error", message });

/* ---------------------------------------------------------------- fields */

function label(field, htmlFor) {
  return h(
    "div",
    { class: "lbl" },
    htmlFor ? h("label", { for: htmlFor, text: field.label }) : h("span", { text: field.label }),
    field.hint ? h("p", { text: field.hint }) : null
  );
}

/** Set or clear a key, then tell the dashboard something changed. */
function put(obj, key, value) {
  if (value === undefined) delete obj[key];
  else obj[key] = value;
  changed();
}

function textControl(field, obj) {
  const id = nextId();
  const area = field.type === "textarea";
  const el = h(area ? "textarea" : "input", {
    id,
    class: "input",
    type: area ? undefined : { number: "number", url: "url", email: "email" }[field.type] || "text",
    inputmode: field.type === "number" ? "decimal" : undefined,
    rows: area ? field.rows || 4 : undefined,
    placeholder: field.placeholder,
    oninput: (e) => {
      const raw = e.target.value;
      // an empty number box is "no value", not zero
      put(obj, field.key, field.type === "number" ? (raw === "" ? undefined : Number(raw)) : raw);
    },
  });
  el.value = obj[field.key] ?? "";
  return [label(field, id), el];
}

function selectControl(field, obj) {
  const id = nextId();
  const el = h(
    "select",
    { id, class: "input", onchange: (e) => put(obj, field.key, e.target.value === "" ? undefined : e.target.value) },
    field.options.map(([value, text]) => h("option", { value, text }))
  );
  el.value = obj[field.key] ?? "";
  return [label(field, id), el];
}

/** A list of plain lines, edited as one box with one per line (as on MCIL). */
function linesControl(field, obj) {
  const id = nextId();
  const lines = Array.isArray(obj[field.key]) ? obj[field.key].map(String) : [];
  const el = h("textarea", {
    id,
    class: "input input--lines",
    oninput: (e) =>
      put(
        obj,
        field.key,
        e.target.value
          .split("\n")
          .map((line) => line.trimEnd())
          .filter((line, i, all) => line !== "" || i < all.length - 1)
      ),
  });
  el.value = lines.join("\n");
  return [label(field, id), el];
}

function upload(file) {
  const body = new FormData();
  body.append("file", file);
  return fetch("/api/admin/upload", { method: "POST", body })
    .then(async (res) => {
      const data = await res.json().catch(() => ({}));
      if (res.status === 401) location.href = "/admin/login?next=/admin";
      if (!res.ok || !data.url) throw new Error(data.error || "Upload failed.");
      return data.url;
    })
    .catch((error) => {
      throw new Error(error.message === "Failed to fetch" ? "Upload failed — check the connection and try again." : error.message);
    });
}

function imageControl(field, obj) {
  const thumb = h("div", { class: `imgf__thumb${field.dark ? " imgf__thumb--dark" : ""}${field.contain ? " imgf__thumb--contain" : ""}` });
  const path = h("input", { class: "input", placeholder: "/media/img/photo.webp", "aria-label": field.label });
  const btns = h("div", { class: "imgf__btns" });
  const picker = h("input", { type: "file", accept: "image/*", hidden: true });

  const render = () => {
    const src = typeof obj[field.key] === "string" ? obj[field.key] : "";
    path.value = src;
    thumb.replaceChildren(src ? h("img", { src, alt: "" }) : h("span", { class: "imgf__empty", text: "Empty" }));
    btns.replaceChildren(
      h("button", { type: "button", class: "gbtn", onclick: () => picker.click() }, "Upload"),
      src ? h("button", { type: "button", class: "gbtn", onclick: () => (put(obj, field.key, ""), render()) }, "Clear") : null,
      picker
    );
  };
  path.addEventListener("input", (e) => {
    put(obj, field.key, e.target.value);
    const src = e.target.value;
    thumb.replaceChildren(src ? h("img", { src, alt: "" }) : h("span", { class: "imgf__empty", text: "Empty" }));
  });
  picker.addEventListener("change", async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const button = btns.firstElementChild;
    button.disabled = true;
    button.textContent = "Uploading…";
    try {
      put(obj, field.key, await upload(file));
      render();
    } catch (error) {
      fail(error.message);
      render();
    }
  });
  render();
  return [label(field), h("div", { class: "imgf" }, thumb, h("div", { class: "imgf__side" }, path, btns))];
}

function listControl(field, obj) {
  if (!Array.isArray(obj[field.key])) obj[field.key] = [];
  const rows = obj[field.key];
  const box = h("div", { class: "list" });
  let open = rows.length === 1 ? 0 : null;
  const titleOf = (row, i) => {
    const text = field.title ? field.title(isObject(row) ? row : {}, i) : "";
    return String(text ?? "").trim() || `Item ${i + 1}`;
  };

  const render = () => {
    const list = rows.length
      ? h(
          "ul",
          { class: "list__rows" },
          rows.map((row, i) => {
            const expanded = open === i;
            const title = h("span", { class: "row__title", text: titleOf(row, i) });
            const body = expanded ? h("div", { class: "row__body" }, renderFields(field.fields, row)) : null;
            // keep the row's title in step with what is being typed
            body?.addEventListener("input", () => (title.textContent = titleOf(row, i)));
            body?.addEventListener("change", () => (title.textContent = titleOf(row, i)));
            return h(
              "li",
              { class: "row" },
              h(
                "div",
                { class: "row__head" },
                h(
                  "button",
                  { type: "button", class: "row__toggle", "aria-expanded": String(expanded), onclick: () => ((open = expanded ? null : i), render()) },
                  h("span", { class: "row__chev", "aria-hidden": "true", text: "›" }),
                  title
                ),
                h("button", { type: "button", class: "gbtn", title: "Move up", "aria-label": `Move “${titleOf(row, i)}” up`, disabled: i === 0, onclick: () => move(i, -1) }, "↑"),
                h("button", { type: "button", class: "gbtn", title: "Move down", "aria-label": `Move “${titleOf(row, i)}” down`, disabled: i === rows.length - 1, onclick: () => move(i, 1) }, "↓"),
                h("button", { type: "button", class: "gbtn", title: "Duplicate", onclick: () => duplicate(i) }, "Copy"),
                h(
                  "button",
                  {
                    type: "button",
                    class: "gbtn gbtn--red",
                    title: "Delete",
                    onclick: () => {
                      if (confirm(`Delete “${titleOf(row, i)}”? This cannot be undone once you save.`)) remove(i);
                    },
                  },
                  "Delete"
                )
              ),
              body
            );
          })
        )
      : h("p", { class: "list__empty", text: "Nothing here yet." });
    box.replaceChildren(
      list,
      h(
        "button",
        {
          type: "button",
          class: "gbtn gbtn--dash list__add",
          onclick: () => {
            rows.push(clone(field.blank || {}));
            open = rows.length - 1;
            render();
            changed();
          },
        },
        `+ ${field.add || "Add"}`
      )
    );
  };
  const move = (i, by) => {
    const j = i + by;
    if (j < 0 || j >= rows.length) return;
    [rows[i], rows[j]] = [rows[j], rows[i]];
    if (open === i) open = j;
    render();
    changed();
  };
  const remove = (i) => {
    rows.splice(i, 1);
    open = null;
    render();
    changed();
  };
  const duplicate = (i) => {
    rows.splice(i + 1, 0, clone(rows[i]));
    open = i + 1;
    render();
    changed();
  };
  render();
  return [label(field), box];
}

const CONTROLS = {
  text: textControl,
  email: textControl,
  url: textControl,
  number: textControl,
  textarea: textControl,
  select: selectControl,
  strings: linesControl,
  image: imageControl,
  list: listControl,
};

function renderFields(fields, obj) {
  return h("div", { class: "fields" }, fields.map((field) => h("div", {}, CONTROLS[field.type](field, obj))));
}

/* ------------------------------------------------------------- dashboard */

const partDirty = (section) => !same(draft[section], saved[section]);
const isDirty = (id) => tabOf(id).parts.some((p) => partDirty(p.section));

function setStatus(next) {
  status = next;
  paintBar();
}

function paintBar() {
  const dirty = isDirty(active);
  const save = $("#save");
  save.disabled = !dirty || status.kind === "saving";
  save.textContent = status.kind === "saving" ? "Saving…" : "Save changes";
  const el = $("#status");
  el.className = `status${status.kind === "error" ? " is-error" : ""}`;
  el.textContent =
    status.kind === "error"
      ? status.message
      : status.kind === "saved" && !dirty
        ? "Saved — the site is live with these changes."
        : dirty
          ? "Unsaved changes"
          : "";
}

function changed() {
  if (status.kind === "saved") status = { kind: "idle" };
  paintBar();
  document.querySelectorAll(".nav__btn").forEach((b) => b.classList.toggle("is-dirty", isDirty(b.dataset.id)));
}

function renderNav() {
  $("#nav").replaceChildren(
    ...tabs.map((s) =>
      h(
        "li",
        {},
        h(
          "button",
          {
            type: "button",
            class: `nav__btn${s.id === active ? " is-on" : ""}${isDirty(s.id) ? " is-dirty" : ""}`,
            "data-id": s.id,
            "aria-current": s.id === active ? "page" : undefined,
            onclick: () => {
              active = s.id;
              history.replaceState(null, "", `#${s.id}`);
              status = { kind: "idle" };
              renderNav();
              renderSection();
            },
          },
          h("span", { text: s.label }),
          h("i", { class: "nav__dot", title: "Unsaved changes" })
        )
      )
    )
  );
}

function renderSection() {
  const t = tabOf(active);
  t.parts.forEach((p) => {
    if (!isObject(draft[p.section])) draft[p.section] = {};
  });
  $("#secTitle").textContent = t.label;
  $("#secBlurb").textContent = t.blurb;
  $("#viewPage").href = t.preview;
  const body =
    t.parts.length === 1 && !t.parts[0].label
      ? renderFields(t.parts[0].fields, draft[t.parts[0].section])
      : // several sections in one tab: a labelled box for each, as on MCIL's Home
        h("div", { class: "fields" }, t.parts.map((p) => h("div", {}, label({ label: p.label }), h("div", { class: "grp" }, renderFields(p.fields, draft[p.section])))));
  $("#form").replaceChildren(body);
  paintBar();
}

async function call(path, options) {
  try {
    const res = await fetch(path, options);
    if (res.status === 401) {
      location.href = "/admin/login?next=/admin";
      return null;
    }
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, data };
  } catch {
    fail("Could not reach the server.");
    return null;
  }
}

async function save() {
  const t = tabOf(active);
  setStatus({ kind: "saving" });
  for (const { section } of t.parts) {
    if (!partDirty(section)) continue;
    const res = await call(`/api/admin/content/${section}`, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ value: draft[section] }),
    });
    if (!res) return;
    if (!res.ok || !res.data.value) return fail(res.data.error || "Could not save.");
    saved[section] = clone(res.data.value);
  }
  setStatus({ kind: "saved" });
  renderNav();
}

async function reset() {
  const t = tabOf(active);
  if (!confirm(`Discard every saved change to “${t.label}” and go back to the text the site ships with?`)) return;
  setStatus({ kind: "saving" });
  for (const { section } of t.parts) {
    const res = await call(`/api/admin/content/${section}`, { method: "DELETE" });
    if (!res) return;
    if (!res.ok || !res.data.value) return fail(res.data.error || "Could not reset.");
    draft[section] = clone(res.data.value);
    saved[section] = clone(res.data.value);
  }
  status = { kind: "saved" };
  renderNav();
  renderSection();
}

$("#save").addEventListener("click", save);
$("#restore").addEventListener("click", reset);
$("#signOut").addEventListener("click", async () => {
  await fetch("/api/admin/logout", { method: "POST" });
  window.onbeforeunload = null;
  location.href = "/admin/login";
});
window.addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
    e.preventDefault();
    if (!$("#save").disabled) save();
  }
});
window.onbeforeunload = (e) => {
  if (tabs.some((t) => isDirty(t.id))) e.preventDefault();
};

(async () => {
  const res = await call("/api/admin/content");
  if (!res) return;
  if (!res.ok) return fail(res.data.error || "Could not load the content.");
  saved = clone(res.data.content);
  draft = clone(res.data.content);
  renderNav();
  renderSection();
})();
