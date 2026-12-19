import "./style.css";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { defaultContent } from "./content/defaults.js";
import { merge } from "./content/merge.js";
import { esc, fillSlots } from "./content/slots.js";
import glyphData from "./glyphs.json";
import { createGlyphArt } from "./glyphArt.js";
import { initHeroReveal } from "./heroReveal.js";

gsap.registerPlugin(ScrollTrigger);
// phones resize the window every time the address bar slides in or out;
// don't recalculate the scroll layout for that, only for real size changes
ScrollTrigger.config({ ignoreMobileResize: true });

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const pad2 = (i) => String(i).padStart(2, "0");

/* ------------------------------------------------------------
   Content: what the admin panel has saved, merged over the shipped
   defaults by the server and handed over in #site-content. Served
   without the server (plain Vite, a static host) it is the defaults.
   ------------------------------------------------------------ */
function readContent() {
  const el = document.getElementById("site-content");
  if (!el) return defaultContent;
  try {
    return merge(defaultContent, JSON.parse(el.textContent));
  } catch {
    return defaultContent;
  }
}
const content = readContent();
const { about } = content;
const firms = content.companies.items;
const clients = content.clients.logos;
const milestones = content.story.milestones;
const leaders = content.leadership.people;
const heroMetrics = content.hero.metrics.map((m) => ({
  // a metric tied to a year ("since 1981") counts itself up every January
  value: m.since ? new Date().getFullYear() - Number(m.since) : Number(m.value) || 0,
  suffix: m.suffix || "",
  label: m.label,
}));
fillSlots(document, content);

// A signed-in admin gets the in-page editor (the server marks the page);
// everyone else never downloads it.
if (document.getElementById("site-admin")) {
  import("./admin/editbar.js").then(({ initEditBar }) => initEditBar(content));
}

// Shipped photos come with an 800px copy for phones; uploaded ones don't.
const HAS_800 = new Set(["/media/img/kbi-plant-front.webp", "/media/img/kbi-shop-floor.webp", "/media/img/mcil-coil-line.webp", "/media/img/alwar-galvanizing.webp"]);
const srcsetFor = (src) => (HAS_800.has(src) ? `${src.replace(".webp", "-800.webp")} 800w, ${src} 1600w` : "");

$("#year").textContent = new Date().getFullYear();

$("#aboutTitle").textContent = about.title;
$("#aboutBody").innerHTML = about.body.map((p, i) => `<p data-edit="about.body.${i}">${esc(p)}</p>`).join("");
$("#aboutSinceLbl").textContent = about.sinceLabel;
$("#aboutSince").textContent = about.since;
// where each piece lives in the content, for the in-page editor
$("#aboutTitle").dataset.edit = "about.title";
$("#aboutSinceLbl").dataset.edit = "about.sinceLabel";
$("#aboutSince").dataset.edit = "about.since";
$("#aboutImg").dataset.editImage = "about.image";
$("#aboutImg").src = about.image;
$("#aboutImg").srcset = srcsetFor(about.image);
$("#aboutImg").sizes = "(max-width: 900px) 100vw, 50vw";
$("#aboutImg").decoding = "async";
$("#aboutImg").alt = about.imageAlt;

/* About: text reveal (after two26.studio). The copy starts as a pale blue tint;
   as the section scrolls in, a short band of letters turns KBI blue and the
   letters behind it settle into dark ink, top-left to bottom-right. Key phrases
   stay in blue. Screen readers get the plain text. */
const KEYWORDS = (about.highlights || []).filter(Boolean);
const revealChars = [];
["#aboutTitle", "#aboutBody p", "#aboutSinceLbl"].forEach((sel) => {
  $$(sel).forEach((el) => {
    const text = el.textContent;
    // mark which characters belong to a key phrase
    const key = new Array(text.length).fill(false);
    KEYWORDS.forEach((k) => {
      let at = text.indexOf(k);
      while (at !== -1) { for (let i = at; i < at + k.length; i++) key[i] = true; at = text.indexOf(k, at + k.length); }
    });
    let html = "", i = 0;
    text.split(/(\s+)/).forEach((part) => {
      if (/^\s+$/.test(part)) { html += part; i += part.length; return; }
      html += '<span class="rw" aria-hidden="true">';
      for (const ch of part) { html += `<span class="rc${key[i] ? " is-key" : ""}">${esc(ch)}</span>`; i += ch.length; }
      html += "</span>";
    });
    el.innerHTML = html;
    // screen readers get the sentence whole (aria-label isn't allowed on a <p>)
    const sr = document.createElement("span");
    sr.className = "sr-only";
    sr.textContent = text;
    el.prepend(sr);
    revealChars.push(...$$(".rc", el));
  });
});

const logoItems = clients.map((c) => `<li><img src="${esc(c.image)}" alt="${esc(c.name)}" loading="lazy" decoding="async" /></li>`).join("");
// Two copies make the loop seamless; the second copy is hidden from screen readers.
$("#logos").innerHTML = reduceMotion
  ? logoItems
  : logoItems + logoItems.replaceAll("<li>", '<li aria-hidden="true">').replaceAll('alt="', 'alt="" data-alt="');

const marqueePause = $(".marquee__pause");
if (reduceMotion) marqueePause.hidden = true;
marqueePause.addEventListener("click", () => {
  const paused = marqueePause.getAttribute("aria-pressed") !== "true";
  marqueePause.setAttribute("aria-pressed", String(paused));
  marqueePause.querySelector(".sr-only").textContent = paused ? "Play customer logos" : "Pause customer logos";
  $(".marquee").classList.toggle("is-paused", paused);
});

/* Companies: one card per company, text and logo on the left, photo on the right */
$("#cosList").innerHTML = firms
  .map(
    (f, i) => `<div class="co-card${i % 2 ? " is-dark" : ""}" id="co-${i}" role="group" aria-roledescription="slide" aria-label="${i + 1} of ${firms.length}: ${esc(f.name)}">
      <div class="co-card__body">
        <div class="co-card__brand">
          <img src="${esc(i % 2 ? f.logoOnDark : f.logoOnLight)}" alt="" width="44" height="35" decoding="async" />
          <span><b data-edit="companies.items.${i}.lockupTop">${esc(f.lockupTop)}</b><small data-edit="companies.items.${i}.lockupBottom">${esc(f.lockupBottom)}</small></span>
        </div>
        <h3 class="co-card__title" data-edit="companies.items.${i}.headline">${esc(f.headline)}</h3>
        <p class="co-card__meta" data-edit="companies.items.${i}.meta">${esc(f.meta)}</p>
        <p class="co-card__text" data-edit="companies.items.${i}.summary">${esc(f.summary)}</p>
        <dl class="co-card__figs">${(f.figures || []).map((g, k) => `<div style="--k:${k}"><dd data-edit="companies.items.${i}.figures.${k}.value">${esc(g.value)}</dd><dt data-edit="companies.items.${i}.figures.${k}.label">${esc(g.label)}</dt></div>`).join("")}</dl>
        <p class="co-card__cat" data-edit="companies.items.${i}.category">${esc(f.category)}</p>
        ${f.url ? `<a class="co-card__btn" href="${esc(f.url)}" target="_blank" rel="noopener">${esc(f.buttonLabel || "Visit website")}<span class="sr-only"> for ${esc(f.name)} (opens in a new tab)</span></a>` : ""}
      </div>
      <div class="co-card__media"><img data-edit-image="companies.items.${i}.image" src="${esc(f.image)}" srcset="${srcsetFor(f.image)}" sizes="(max-width: 900px) 90vw, 45vw" alt="${esc(f.imageAlt)}" loading="lazy" decoding="async" /></div>
    </div>`
  )
  .join("");

/* Our story timeline */
const storyEl = $("#story");
storyEl.style.setProperty("--years", milestones.length);
$("#storyYears").insertAdjacentHTML(
  "beforeend",
  milestones
    .map((m, i) => `<button type="button" class="story__year" aria-controls="ms-${i}" ${i === 0 ? 'aria-current="step"' : ""} data-i="${i}"><span data-edit="story.milestones.${i}.year">${esc(m.year)}</span></button>`)
    .join("")
);
$("#storyList").innerHTML = milestones
  .map(
    (m, i) => `<li class="story__item${i === 0 ? " is-active" : ""}" id="ms-${i}">
      <span class="story__dot" aria-hidden="true"></span>
      <p class="story__yr-sm" data-edit="story.milestones.${i}.year">${esc(m.year)}</p>
      <h3 class="story__h" data-edit="story.milestones.${i}.title">${esc(m.title)}</h3>
      <ul class="story__pts">${(m.points || []).map((pt, k) => `<li data-edit="story.milestones.${i}.points.${k}">${esc(pt)}</li>`).join("")}</ul>
      ${m.tags?.length ? `<ul class="story__tags">${m.tags.map((t, k) => `<li data-edit="story.milestones.${i}.tags.${k}">${esc(t)}</li>`).join("")}</ul>` : ""}
    </li>`
  )
  .join("");

/* Hero: scroll reveal through the KBI mark */
initHeroReveal({ hero: $(".hero"), metrics: heroMetrics, reduceMotion });

/* ------------------------------------------------------------
   Header: transparent over the hero, pill nav afterwards,
   logo colour follows the section underneath
   ------------------------------------------------------------ */
const hdr = $("#hdr");
const hero = $(".hero");
const surfaces = $$("main [data-surface], footer[data-surface]");
const navLinks = $$(".nav__link");
const ind = $(".nav__ind");
const sectionIds = navLinks.map((a) => a.getAttribute("href").slice(1));

function placeIndicator(link) {
  if (!link) return ind.classList.remove("is-on");
  // offset* ignores the pill's pop-in scale, so the highlight lands exactly on the link
  ind.style.setProperty("--ind-x", `${link.offsetLeft}px`);
  ind.style.setProperty("--ind-w", `${link.offsetWidth}px`);
  ind.classList.add("is-on");
}

let inContent = false;
let activeId = null;
function updateHeader() {
  const probe = hdr.offsetHeight / 2;

  const nowContent = hero.getBoundingClientRect().bottom <= hdr.offsetHeight;
  if (nowContent !== inContent) {
    inContent = nowContent;
    hdr.classList.toggle("is-content", inContent);
    if (inContent && !reduceMotion) {
      hdr.classList.remove("is-popping");
      void hdr.offsetWidth;
      hdr.classList.add("is-popping");
    }
  }

  // later sections can sit on top of earlier ones, so check from the bottom of the page up
  const under = [...surfaces].reverse().find((el) => {
    const r = el.getBoundingClientRect();
    return r.top <= probe && r.bottom > probe;
  });
  hdr.dataset.surface = under?.dataset.surface || "dark";

  let id = null;
  for (const sid of sectionIds) {
    const el = document.getElementById(sid);
    if (el && el.getBoundingClientRect().top <= window.innerHeight * 0.45) id = sid;
  }
  if (!inContent) id = null;
  if (id !== activeId) {
    activeId = id;
    navLinks.forEach((a) => a.classList.toggle("is-active", a.getAttribute("href") === "#" + id));
    placeIndicator(navLinks.find((a) => a.getAttribute("href") === "#" + id));
  }
}
hdr.addEventListener("animationend", () => hdr.classList.remove("is-popping"));
let hdrRaf = 0;
window.addEventListener("scroll", () => { if (!hdrRaf) hdrRaf = requestAnimationFrame(() => { hdrRaf = 0; updateHeader(); }); }, { passive: true });
window.addEventListener("resize", () => { activeId = undefined; updateHeader(); });
updateHeader();

const menuBtn = $(".hdr__menu");
const drawer = $("#drawer");
const setDrawer = (open) => {
  drawer.hidden = !open;
  menuBtn.setAttribute("aria-expanded", String(open));
  menuBtn.setAttribute("aria-label", open ? "Close menu" : "Open menu");
};
menuBtn.addEventListener("click", () => setDrawer(drawer.hidden));
$$("#drawer a").forEach((a) => a.addEventListener("click", () => setDrawer(false)));
window.addEventListener("keydown", (e) => e.key === "Escape" && setDrawer(false));
document.addEventListener("pointerdown", (e) => { if (!drawer.hidden && !hdr.contains(e.target)) setDrawer(false); });

/* ------------------------------------------------------------
   Companies carousel (after citadelgroup.org case studies):
   one card centred, its neighbours peeking either side; move with
   the arrows, the keyboard arrow keys or a swipe. No scroll hijack.
   ------------------------------------------------------------ */
const cos = $(".cos");
const cosViewport = $("#cosViewport");
const cosList = $("#cosList");
const cosCards = $$(".co-card", cosList);
const cosPrev = $(".cos__arrow--prev");
const cosNext = $(".cos__arrow--next");
const cosStatus = $("#cosStatus");
let cosIndex = 0;
let cosX = 0;

function showCompany(i, announce = true) {
  cosIndex = Math.max(0, Math.min(cosCards.length - 1, i));
  const card = cosCards[cosIndex];
  const x = cosViewport.clientWidth / 2 - (card.offsetLeft + card.offsetWidth / 2);
  cosX = x;
  cosList.style.transform = `translate3d(${x.toFixed(1)}px, 0, 0)`;
  cosCards.forEach((c, k) => {
    const on = k === cosIndex;
    c.classList.toggle("is-current", on);
    c.inert = !on; // only the centred card can be tabbed into or read out
  });
  cosPrev.disabled = cosIndex === 0;
  cosNext.disabled = cosIndex === cosCards.length - 1;
  if (announce) cosStatus.textContent = `${cosIndex + 1} of ${cosCards.length}: ${firms[cosIndex].name}`;
}
cosPrev.addEventListener("click", () => showCompany(cosIndex - 1));
cosNext.addEventListener("click", () => showCompany(cosIndex + 1));
cos.addEventListener("keydown", (e) => {
  if (e.key === "ArrowLeft") { e.preventDefault(); showCompany(cosIndex - 1); }
  if (e.key === "ArrowRight") { e.preventDefault(); showCompany(cosIndex + 1); }
});
// a peeking neighbour card is a shortcut to it
cosViewport.addEventListener("click", (e) => {
  if (cosDragged) { e.preventDefault(); e.stopPropagation(); cosDragged = false; return; }
  const k = cosCards.findIndex((c) => c.contains(e.target));
  if (k >= 0 && k !== cosIndex) showCompany(k);
});
// swipe: the cards follow the finger, then settle on the nearest one.
// Vertical scrolling stays with the browser (touch-action: pan-y in the CSS).
let drag = null, cosDragged = false;
cosViewport.addEventListener("pointerdown", (e) => {
  if (e.pointerType === "mouse" || document.documentElement.hasAttribute("data-editing")) return;
  drag = { x: e.clientX, t: performance.now(), dx: 0 };
  cosDragged = false;
});
cosViewport.addEventListener("pointermove", (e) => {
  if (!drag) return;
  let dx = e.clientX - drag.x;
  if (!cosDragged && Math.abs(dx) < 8) return;
  if (!cosDragged) { cosDragged = true; cosList.style.transition = "none"; }
  const atEdge = (cosIndex === 0 && dx > 0) || (cosIndex === cosCards.length - 1 && dx < 0);
  if (atEdge) dx *= 0.3; // resist past the first and last card
  drag.dx = dx;
  cosList.style.transform = `translate3d(${(cosX + dx).toFixed(1)}px, 0, 0)`;
});
const endDrag = () => {
  if (!drag) return;
  const { dx, t } = drag;
  drag = null;
  if (!cosDragged) return;
  cosList.style.transition = "";
  const fast = Math.abs(dx) / Math.max(1, performance.now() - t) > 0.35; // a quick flick counts
  const step = Math.abs(dx) > cosViewport.clientWidth * 0.18 || (fast && Math.abs(dx) > 24) ? (dx < 0 ? 1 : -1) : 0;
  showCompany(cosIndex + step, step !== 0);
};
cosViewport.addEventListener("pointerup", endDrag);
cosViewport.addEventListener("pointercancel", endDrag);
let cosResize = 0;
let cosW = cosViewport.clientWidth;
window.addEventListener("resize", () => {
  if (cosViewport.clientWidth === cosW) return; // address bar only
  cosW = cosViewport.clientWidth;
  clearTimeout(cosResize); cosResize = setTimeout(() => showCompany(cosIndex, false), 120);
});
showCompany(0, false);
new IntersectionObserver((entries, io) => entries.forEach((e) => {
  if (e.isIntersecting) { cos.classList.add("is-seen"); io.disconnect(); }
}), { threshold: 0.35 }).observe(cos);

/* Page transition (after the axiom reference): the companies section holds
   still at the end and dims while Our Story slides up over it. */
const cosDim = document.createElement("div");
cosDim.className = "cos__dim";
cosDim.setAttribute("aria-hidden", "true");
cos.append(cosDim);
gsap.matchMedia().add("(prefers-reduced-motion: no-preference)", () => {
  const holdAt = () => (cos.offsetHeight > window.innerHeight ? "bottom bottom" : "top top");
  const st = ScrollTrigger.create({
    trigger: cos,
    start: holdAt,
    end: () => "+=" + Math.min(cos.offsetHeight, window.innerHeight),
    pin: true,
    pinSpacing: false,
    invalidateOnRefresh: true,
    onUpdate: (self) => {
      const p = self.progress;
      cosDim.style.opacity = (p * 0.7).toFixed(3);
      $(".cos__carousel").style.transform = `translate3d(0, ${(-p * 40).toFixed(1)}px, 0) scale(${(1 - p * 0.06).toFixed(4)})`;
    },
  });
  return () => { cosDim.style.opacity = 0; $(".cos__carousel").style.transform = ""; st.kill(); };
});

/* ------------------------------------------------------------
   Our story: the section holds while you scroll; the active
   year grows on the left and its milestone fades in on the right
   ------------------------------------------------------------ */
const track = $("#storyTrack");
const years = $$(".story__year");
const items = $$(".story__item");
const bar = $("#storyBar");
const nYears = milestones.length;
const lerp = (a, b, t) => a + (b - a) * t;
let activeYear = 0;
const art = createGlyphArt($("#storyArt"), glyphData, milestones.map((m) => m.art), { reduceMotion });

function yearStyle(d) {
  // as in the reference: 4.5rem active, 2.75rem neighbours, 1.5rem the rest
  if (d < 1) return { size: lerp(4.5, 2.75, d), op: lerp(1, 0.825, d), x: lerp(1.25, 0.52, d) };
  if (d < 2) return { size: lerp(2.75, 1.5, d - 1), op: lerp(0.825, 0.7, d - 1), x: lerp(0.52, 0, d - 1) };
  return { size: 1.5, op: 0.7, x: 0 };
}

const storyMQ = window.matchMedia("(min-width: 901px) and (prefers-reduced-motion: no-preference)");

function updateStory() {
  if (!storyMQ.matches) return;
  const r = track.getBoundingClientRect();
  const span = track.offsetHeight - window.innerHeight;
  const prog = Math.min(1, Math.max(0, -r.top / Math.max(1, span)));
  const pos = prog * (nYears - 1);
  years.forEach((y, i) => {
    const st = yearStyle(Math.abs(i - pos));
    y.style.fontSize = `${st.size}rem`;
    y.style.opacity = st.op.toFixed(3);
    y.style.transform = `translateX(${st.x}rem)`;
  });
  bar.style.setProperty("--bar", pos.toFixed(4));
  const idx = Math.round(pos);
  if (idx !== activeYear) {
    activeYear = idx;
    items.forEach((it, i) => it.classList.toggle("is-active", i === idx));
    art.setShape(idx);
    years.forEach((y, i) => (i === idx ? y.setAttribute("aria-current", "step") : y.removeAttribute("aria-current")));
  }
}
years.forEach((y) =>
  y.addEventListener("click", () => {
    const i = Number(y.dataset.i);
    const span = track.offsetHeight - window.innerHeight;
    const top = track.getBoundingClientRect().top + window.scrollY;
    window.scrollTo({ top: top + span * (i / (nYears - 1)) + 1, behavior: "smooth" });
  })
);
let storyRaf = 0;
window.addEventListener("scroll", () => { if (!storyRaf) storyRaf = requestAnimationFrame(() => { storyRaf = 0; updateStory(); }); }, { passive: true });
window.addEventListener("resize", updateStory);
updateStory();

/* ------------------------------------------------------------
   Leadership grid + profile panel (after citadelgroup.org)
   ------------------------------------------------------------ */
$("#leadGrid").innerHTML = leaders
  .map(
    (m, i) => `<li class="lead__card">
      <button class="lead__img" type="button" data-i="${i}" tabindex="-1" aria-hidden="true"><img data-edit-image="leadership.people.${i}.image" src="${esc(m.image)}" alt="" width="480" height="640" loading="lazy" decoding="async" /></button>
      <h3 class="lead__name" data-edit="leadership.people.${i}.name">${esc(m.name)}</h3>
      <p class="lead__role" data-edit="leadership.people.${i}.role">${esc(m.role)}</p>
      <p class="lead__co" data-edit="leadership.people.${i}.company">${esc(m.company)}</p>
      <button class="lead__more" type="button" data-i="${i}" aria-haspopup="dialog">Read about ${esc(String(m.name).trim().split(/\s+/)[0])} <span aria-hidden="true">↗</span></button>
    </li>`
  )
  .join("");

const leadModal = $("#leadModal");
let leadReturn = null;
function openLeader(i) {
  const m = leaders[i];
  $("#leadModalImg").src = m.image;
  $("#leadModalImg").alt = m.name;
  $("#leadModalChip").textContent = m.chip;
  $("#leadModalName").textContent = m.name;
  $("#leadModalRole").textContent = `${m.role} · ${m.company}`;
  $("#leadModalBio").innerHTML = String(m.bio || "").split(/\n\s*\n/).map((p) => `<p>${esc(p)}</p>`).join("");
  $("#leadModalQual").textContent = m.qualification;
  // paths for the in-page editor: the panel shows whoever was opened
  const at = `leadership.people.${i}`;
  $("#leadModalImg").dataset.editImage = `${at}.image`;
  $("#leadModalChip").dataset.edit = `${at}.chip`;
  $("#leadModalName").dataset.edit = `${at}.name`;
  $("#leadModalBio").dataset.edit = `${at}.bio`;
  $("#leadModalBio").setAttribute("data-edit-multiline", "");
  $("#leadModalQual").dataset.edit = `${at}.qualification`;
  document.dispatchEvent(new CustomEvent("kbg:shown", { detail: leadModal }));
  leadReturn = document.activeElement;
  leadModal.hidden = false;
  document.documentElement.style.overflow = "hidden";
  $(".lead-modal__close", leadModal).focus();
}
function closeLeader() {
  if (leadModal.hidden) return;
  leadModal.hidden = true;
  document.documentElement.style.overflow = "";
  leadReturn?.focus?.();
}
$$(".lead__more, .lead__img").forEach((b) => b.addEventListener("click", () => openLeader(Number(b.dataset.i))));
$$("[data-close]", leadModal).forEach((el) => el.addEventListener("click", closeLeader));
window.addEventListener("keydown", (e) => {
  if (leadModal.hidden) return;
  if (e.key === "Escape") return closeLeader();
  if (e.key !== "Tab") return;
  // keep focus inside the open profile
  const f = $$('button, [href], [tabindex]:not([tabindex="-1"])', leadModal).filter((el) => el.offsetParent !== null);
  if (!f.length) return;
  const first = f[0], last = f[f.length - 1];
  if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
  else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
});

/* ------------------------------------------------------------
   Footer mosaic (after digitalmetal.io): black cells over the light
   band; their opacity shifts a few at a time. The logo and name are
   sized to run across the full width.
   ------------------------------------------------------------ */
const ftrEl = $(".ftr");
const mosaic = $("#ftrMosaic");
const ftrBrand = $("#ftrBrand");
let cells = [];

// solid cells away from the light (invisible on black), more open through the band
let bandY = 0, cellPx = 100;
function cellOpacity(row) {
  const y = row * (cellPx + 1) + cellPx / 2;
  const band = Math.exp(-Math.pow((y - bandY) / (cellPx * 1.25), 2)); // 1 on the band, 0 away from it
  const r = Math.random();
  if (r < 0.4 * band + 0.04) return 0;
  if (r < 0.75 * band + 0.1) return +(0.2 + Math.random() * 0.5).toFixed(2);
  return 1;
}

function buildMosaic() {
  const cs = getComputedStyle(mosaic);
  const cell = parseFloat(cs.gridAutoRows) || 100;
  cellPx = cell;
  bandY = parseFloat(getComputedStyle($(".ftr__in")).paddingTop) - 46;
  const cols = Math.ceil(ftrEl.offsetWidth / (cell + 1)) + 1;
  const rows = Math.ceil(ftrEl.offsetHeight / (cell + 1)) + 1;
  const frag = document.createDocumentFragment();
  cells = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const el = document.createElement("i");
      el.style.setProperty("--o", cellOpacity(r));
      el.dataset.row = r;
      frag.append(el);
      cells.push(el);
    }
  }
  mosaic.replaceChildren(frag);
  mosaic.dataset.rows = rows;
}

function fitBrand() {
  if (window.innerWidth <= 600) { ftrBrand.style.removeProperty("--brand-fs"); return; }
  ftrBrand.style.setProperty("--brand-fs", "100px");
  const natural = ftrBrand.scrollWidth;
  const avail = ftrBrand.parentElement.clientWidth - parseFloat(getComputedStyle(ftrBrand.parentElement).paddingLeft) - parseFloat(getComputedStyle(ftrBrand.parentElement).paddingRight);
  if (natural > 0) ftrBrand.style.setProperty("--brand-fs", `${(100 * avail / natural).toFixed(2)}px`);
}

buildMosaic();
fitBrand();
(document.fonts ? document.fonts.ready : Promise.resolve()).then(fitBrand);
let ftrResize = 0;
let ftrSize = `${ftrEl.offsetWidth}x${ftrEl.offsetHeight}`;
window.addEventListener("resize", () => {
  const now = `${ftrEl.offsetWidth}x${ftrEl.offsetHeight}`;
  if (now === ftrSize) return; // address bar only
  ftrSize = now;
  clearTimeout(ftrResize);
  ftrResize = setTimeout(() => { buildMosaic(); fitBrand(); }, 150);
});

if (!reduceMotion) {
  let shimmer = 0;
  const tick = () => {
    const n = Math.max(3, Math.round(cells.length * 0.06));
    for (let k = 0; k < n; k++) {
      const el = cells[(Math.random() * cells.length) | 0];
      if (el) el.style.setProperty("--o", cellOpacity(+el.dataset.row));
    }
  };
  new IntersectionObserver((entries) => entries.forEach((e) => {
    clearInterval(shimmer);
    if (e.isIntersecting) shimmer = setInterval(tick, 900);
  })).observe(ftrEl);
}

/* ------------------------------------------------------------
   Small touches
   ------------------------------------------------------------ */
if (!reduceMotion) {
  $(".about").classList.add("is-revealing");
  // group the letters into the lines they actually wrap onto, then reveal two
  // lines at a time: pale -> KBI blue -> ink, slow enough to follow while scrolling
  let pairs = [];
  function measureLines() {
    const lines = [];
    let top = null, cur = null;
    ["#aboutTitle", "#aboutBody p", "#aboutSinceLbl"].forEach((sel) => {
      $$(sel).forEach((el) => {
        top = null;
        $$(".rw", el).forEach((w) => {
          const t = w.offsetTop;
          if (top === null || Math.abs(t - top) > 4) { cur = []; lines.push(cur); top = t; }
          cur.push(...$$(".rc", w));
        });
      });
    });
    pairs = [];
    for (let i = 0; i < lines.length; i += 2) pairs.push(lines.slice(i, i + 2).flat());
  }
  measureLines();
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(measureLines);
  let aboutW = window.innerWidth;
  window.addEventListener("resize", () => {
    if (window.innerWidth === aboutW) return;
    aboutW = window.innerWidth;
    measureLines(); lastHead = -1;
  });
  let lastHead = -1;
  ScrollTrigger.create({
    trigger: ".about",
    start: "top 72%",
    end: "top 4%",
    scrub: true,
    onUpdate: (self) => {
      const head = Math.floor(self.progress * (pairs.length + 1)); // pairs before head are done, head is lighting up
      if (head === lastHead) return;
      lastHead = head;
      pairs.forEach((chars, k) => {
        const s = k < head - 0 ? (k === head - 1 ? 1 : 2) : 0;
        chars.forEach((ch) => {
          ch.classList.toggle("is-active", s === 1);
          ch.classList.toggle("is-done", s === 2);
        });
      });
    },
  });
  gsap.fromTo("#aboutImg", { yPercent: -4, scale: 1.08 }, {
    yPercent: 4, scale: 1.08, ease: "none",
    scrollTrigger: { trigger: ".about", start: "top bottom", end: "bottom top", scrub: true },
  });
}

window.addEventListener("load", () => { ScrollTrigger.refresh(); updateHeader(); });
