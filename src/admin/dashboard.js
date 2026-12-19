/**
 * The admin dashboard: one tab per section of the site, a form for each built
 * from src/admin/schema.js, and a save bar. Edits collect in a draft per
 * section until "Save changes", which writes that section through the API;
 * "Restore original" drops a section's saved edits and brings back the copy
 * the site ships with.
 */
import "./admin.css";
import { sections } from "./schema.js";

const $ = (s, r = document) => r.querySelector(s);
const clone = (v) => JSON.parse(JSON.stringify(v ?? null));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

let saved = {};
let draft = {};
let edited = new Set();
let active = sections.some((s) => s.id === location.hash.slice(1)) ? location.hash.slice(1) : sections[0].id;
let uid = 0;
const nextId = (p) => `${p}-${++uid}`;

/* ------------------------------------------------------------- dom helper */

function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === null || v === false) continue;
    if (k === "class") el.className = v;
    else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (k === "text") el.textContent = v;
    else el.setAttribute(k, v === true ? "" : v);
  }
  for (const c of children.flat()) if (c !== null && c !== undefined && c !== false) el.append(c);
  return el;
}

async function api(path, options = {}) {
  try {
    const res = await fetch(path, { credentials: "same-origin", ...options });
    if (res.status === 401) {
      location.href = `/admin/login?next=${encodeURIComponent("/admin" + location.hash)}`;
      return { ok: false, data: { error: "Signed out." } };
    }
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, data };
  } catch {
    return { ok: false, data: { error: "Could not reach the server. Check the connection and try again." } };
  }
}

/* ----------------------------------------------------------------- fields */

function wrap(field, id, control, extra) {
  const hintId = field.hint ? `${id}-hint` : null;
  if (hintId && control.setAttribute) control.setAttribute("aria-describedby", hintId);
  return h(
    "div",
    { class: `f f--${field.type}` },
    h("label", { class: "f__label", for: id, text: field.label }),
    field.hint ? h("p", { class: "f__hint", id: hintId, text: field.hint }) : null,
    control,
    extra
  );
}

function inputField(field, obj) {
  const id = nextId("f");
  const type = { number: "number", url: "url", email: "email" }[field.type] || "text";
  const input = h("input", {
    id,
    type,
    class: "f__input",
    value: obj[field.key] ?? "",
    inputmode: field.type === "number" ? "decimal" : undefined,
    oninput: (e) => {
      obj[field.key] = field.type === "number" ? (e.target.value === "" ? 0 : Number(e.target.value)) : e.target.value;
      changed();
    },
  });
  return wrap(field, id, input);
}

function textareaField(field, obj) {
  const id = nextId("f");
  const ta = h("textarea", {
    id,
    class: "f__input f__input--area",
    rows: field.rows || 4,
    oninput: (e) => {
      obj[field.key] = e.target.value;
      changed();
    },
  });
  ta.value = obj[field.key] ?? "";
  return wrap(field, id, ta);
}

function selectField(field, obj) {
  const id = nextId("f");
  const sel = h(
    "select",
    { id, class: "f__input", onchange: (e) => ((obj[field.key] = e.target.value), changed()) },
    field.options.map(([value, label]) => h("option", { value, selected: (obj[field.key] ?? "") === value, text: label }))
  );
  return wrap(field, id, sel);
}

function imageField(field, obj) {
  const id = nextId("f");
  const status = h("p", { class: "f__status", "aria-live": "polite" });
  const preview = h("div", { class: `img${field.dark ? " img--dark" : ""}` });
  const showPreview = () => {
    preview.replaceChildren(obj[field.key] ? h("img", { src: obj[field.key], alt: "" }) : h("span", { class: "img__none", text: "No image" }));
  };
  showPreview();

  const pathInput = h("input", {
    id,
    type: "text",
    class: "f__input",
    value: obj[field.key] ?? "",
    spellcheck: "false",
    oninput: (e) => {
      obj[field.key] = e.target.value.trim();
      showPreview();
      changed();
    },
  });

  const fileId = nextId("file");
  const file = h("input", {
    id: fileId,
    type: "file",
    class: "sr-only",
    accept: "image/jpeg,image/png,image/webp,image/avif,image/gif,image/svg+xml",
    onchange: async (e) => {
      const chosen = e.target.files?.[0];
      e.target.value = "";
      if (!chosen) return;
      if (chosen.size > 8 * 1024 * 1024) {
        status.textContent = "That picture is over 8 MB. Make it smaller and try again.";
        status.className = "f__status is-error";
        return;
      }
      status.textContent = `Uploading ${chosen.name}…`;
      status.className = "f__status";
      const body = new FormData();
      body.append("file", chosen);
      const { ok, data } = await api("/api/admin/upload", { method: "POST", body });
      if (!ok || !data.url) {
        status.textContent = data.error || "Upload failed.";
        status.className = "f__status is-error";
        return;
      }
      obj[field.key] = data.url;
      pathInput.value = data.url;
      showPreview();
      status.textContent = "Uploaded. Save changes to put it on the site.";
      status.className = "f__status is-ok";
      changed();
    },
  });

  const control = h(
    "div",
    { class: "img-field" },
    preview,
    h(
      "div",
      { class: "img-field__side" },
      h("label", { class: "btn btn--ghost", for: fileId }, "Upload picture"),
      file,
      h("p", { class: "f__mini", text: "Or the address of a picture already on the site:" }),
      pathInput,
      status
    )
  );
  return wrap(field, id, control);
}

const moveIn = (arr, i, d) => {
  const j = i + d;
  if (j < 0 || j >= arr.length) return false;
  [arr[i], arr[j]] = [arr[j], arr[i]];
  return true;
};

function iconBtn(label, glyph, onclick, disabled) {
  return h("button", { type: "button", class: "icon", "aria-label": label, title: label, onclick, disabled }, glyph);
}

function stringsField(field, obj) {
  if (!Array.isArray(obj[field.key])) obj[field.key] = [];
  const arr = obj[field.key];
  const id = nextId("f");
  const list = h("ol", { class: "strs", id });

  const render = (focusAt = -1) => {
    list.replaceChildren(
      ...arr.map((value, i) => {
        const attrs = {
          class: `f__input${field.multiline ? " f__input--area" : ""}`,
          "aria-label": `${field.label} ${i + 1}`,
          oninput: (e) => {
            arr[i] = e.target.value;
            changed();
          },
        };
        const input = field.multiline ? h("textarea", { ...attrs, rows: 4 }) : h("input", { ...attrs, type: "text" });
        input.value = value ?? "";
        if (i === focusAt) requestAnimationFrame(() => input.focus());
        return h(
          "li",
          { class: "strs__row" },
          input,
          h(
            "div",
            { class: "strs__tools" },
            iconBtn(`Move ${field.label.toLowerCase()} ${i + 1} up`, "↑", () => moveIn(arr, i, -1) && (render(), changed()), i === 0),
            iconBtn(`Move ${field.label.toLowerCase()} ${i + 1} down`, "↓", () => moveIn(arr, i, 1) && (render(), changed()), i === arr.length - 1),
            iconBtn(`Remove ${field.label.toLowerCase()} ${i + 1}`, "×", () => {
              if (arr[i] && !confirm(`Remove “${String(arr[i]).slice(0, 60)}”?`)) return;
              arr.splice(i, 1);
              render();
              changed();
            })
          )
        );
      })
    );
  };
  render();

  const add = h("button", {
    type: "button",
    class: "btn btn--add",
    onclick: () => {
      arr.push("");
      render(arr.length - 1);
      changed();
    },
  }, `+ ${field.add || "Add"}`);

  const hintId = field.hint ? `${id}-hint` : null;
  if (hintId) list.setAttribute("aria-describedby", hintId);
  return h(
    "div",
    { class: "f f--strings", role: "group", "aria-labelledby": `${id}-label` },
    h("p", { class: "f__label", id: `${id}-label`, text: field.label }),
    field.hint ? h("p", { class: "f__hint", id: hintId, text: field.hint }) : null,
    list,
    add
  );
}

function listField(field, obj) {
  if (!Array.isArray(obj[field.key])) obj[field.key] = [];
  const arr = obj[field.key];
  const id = nextId("l");
  const list = h("ol", { class: "items", id });
  const titleOf = (item, i) => (field.title ? field.title(item, i) : `${field.label} ${i + 1}`);

  const render = (openAt = new Set()) => {
    list.replaceChildren(
      ...arr.map((item, i) => {
        const summaryText = h("span", { class: "item__title", text: titleOf(item, i) });
        const details = h(
          "details",
          { class: "item", open: openAt.has(i) },
          h("summary", { class: "item__sum" }, h("span", { class: "item__n", text: String(i + 1) }), summaryText),
          h(
            "div",
            { class: "item__body" },
            renderFields(field.fields, item),
            h(
              "div",
              { class: "item__tools" },
              h("button", { type: "button", class: "btn btn--small", disabled: i === 0, onclick: () => moveIn(arr, i, -1) && (render(new Set([i - 1])), changed()) }, "↑ Move up"),
              h("button", { type: "button", class: "btn btn--small", disabled: i === arr.length - 1, onclick: () => moveIn(arr, i, 1) && (render(new Set([i + 1])), changed()) }, "↓ Move down"),
              h("button", { type: "button", class: "btn btn--small", onclick: () => (arr.splice(i + 1, 0, clone(item)), render(new Set([i + 1])), changed()) }, "Duplicate"),
              h("button", {
                type: "button",
                class: "btn btn--small btn--danger",
                onclick: () => {
                  if (!confirm(`Remove “${titleOf(item, i)}”? You can still leave without saving to undo.`)) return;
                  arr.splice(i, 1);
                  render();
                  changed();
                },
              }, "Remove")
            )
          )
        );
        // keep the collapsed title in step with what is being typed
        details.addEventListener("input", () => (summaryText.textContent = titleOf(item, i)));
        details.addEventListener("change", () => (summaryText.textContent = titleOf(item, i)));
        return h("li", {}, details);
      })
    );
  };
  render();

  const add = h("button", {
    type: "button",
    class: "btn btn--add",
    onclick: () => {
      arr.push(clone(field.blank || {}));
      render(new Set([arr.length - 1]));
      changed();
      list.lastElementChild?.querySelector("input, textarea, select")?.focus();
    },
  }, `+ ${field.add || "Add"}`);

  return h(
    "div",
    { class: "f f--list", role: "group", "aria-labelledby": `${id}-label` },
    h("p", { class: "f__label", id: `${id}-label` }, field.label, h("span", { class: "f__count", text: ` (${arr.length})` })),
    field.hint ? h("p", { class: "f__hint", text: field.hint }) : null,
    list,
    add
  );
}

const RENDERERS = {
  text: inputField,
  email: inputField,
  url: inputField,
  number: inputField,
  textarea: textareaField,
  select: selectField,
  image: imageField,
  strings: stringsField,
  list: listField,
};

function renderFields(fields, obj) {
  return h("div", { class: "fields" }, fields.map((f) => RENDERERS[f.type](f, obj)));
}

/* -------------------------------------------------------------- dashboard */

const statusEl = () => $("#status");
function setStatus(text, kind = "") {
  const el = statusEl();
  el.textContent = text;
  el.className = `bar__status${kind ? ` is-${kind}` : ""}`;
}

const isDirty = (id) => !same(draft[id], saved[id]);

function changed() {
  const dirty = isDirty(active);
  $("#save").disabled = !dirty;
  setStatus(dirty ? "Unsaved changes" : "");
  document.querySelectorAll(".nav__btn").forEach((b) => b.classList.toggle("is-dirty", isDirty(b.dataset.id)));
}

function renderNav() {
  $("#nav").replaceChildren(
    ...sections.map((s) =>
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
              renderNav();
              renderSection();
              $("#editor").focus({ preventScroll: true });
              window.scrollTo({ top: 0 });
            },
          },
          h("span", { text: s.label }),
          h("i", { class: "nav__dot", title: "Unsaved changes", "aria-hidden": "true" })
        )
      )
    )
  );
  // on phones the tabs scroll sideways: keep the current one in view
  $(".nav__btn.is-on")?.scrollIntoView({ block: "nearest", inline: "nearest" });
}

function renderSection() {
  const s = sections.find((x) => x.id === active);
  if (!draft[s.id]) draft[s.id] = {};
  $("#secTitle").textContent = s.label;
  $("#secBlurb").textContent = s.blurb;
  $("#secEdited").hidden = !edited.has(s.id);
  $("#viewPage").href = s.preview;
  $("#form").replaceChildren(renderFields(s.fields, draft[s.id]));
  changed();
}

async function save() {
  const id = active;
  $("#save").disabled = true;
  setStatus("Saving…");
  const { ok, data } = await api(`/api/admin/content/${id}`, {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ value: draft[id] }),
  });
  if (!ok || !data.value) {
    setStatus(data.error || "Could not save.", "error");
    changed();
    $("#save").disabled = false;
    return;
  }
  saved[id] = clone(data.value);
  draft[id] = clone(data.value);
  edited.add(id);
  if (id === active) {
    $("#secEdited").hidden = false;
    changed();
  }
  renderNav();
  setStatus("Saved. The site is live with these changes.", "ok");
}

async function restore() {
  const s = sections.find((x) => x.id === active);
  if (!confirm(`Discard every saved change to “${s.label}” and go back to the text the site shipped with?`)) return;
  setStatus("Restoring…");
  const { ok, data } = await api(`/api/admin/content/${s.id}`, { method: "DELETE" });
  if (!ok || !data.value) return setStatus(data.error || "Could not restore.", "error");
  saved[s.id] = clone(data.value);
  draft[s.id] = clone(data.value);
  edited.delete(s.id);
  renderNav();
  renderSection();
  setStatus("Restored. The site is back to its original text for this section.", "ok");
}

async function boot() {
  const { ok, data } = await api("/api/admin/content");
  if (!ok) {
    $("#form").replaceChildren(h("p", { class: "f__status is-error", text: data.error || "Could not load the content." }));
    return;
  }
  saved = clone(data.content);
  draft = clone(data.content);
  edited = new Set(data.edited || []);
  if (data.updatedAt) $("#lastSaved").textContent = `Last saved ${new Date(data.updatedAt).toLocaleString()}`;
  renderNav();
  renderSection();
}

$("#save").addEventListener("click", save);
$("#restore").addEventListener("click", restore);
$("#signOut").addEventListener("click", async () => {
  if (sections.some((s) => isDirty(s.id)) && !confirm("You have unsaved changes. Sign out anyway?")) return;
  await api("/api/admin/logout", { method: "POST" });
  window.onbeforeunload = null;
  location.href = "/admin/login";
});
// Ctrl/Cmd+S saves the section on screen
window.addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
    e.preventDefault();
    if (!$("#save").disabled) save();
  }
});
window.onbeforeunload = (e) => {
  if (sections.some((s) => isDirty(s.id))) {
    e.preventDefault();
    return "";
  }
};

boot();
