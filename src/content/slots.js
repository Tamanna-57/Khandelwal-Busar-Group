/**
 * Pieces of index.html whose text comes from the content store.
 *
 * Each is an element marked `data-c="name"` in index.html. The server fills
 * them in before the page is sent, so visitors and search engines get the
 * edited text in the HTML itself with nothing to swap after load; main.js
 * fills them again from the same content, which keeps the plain Vite dev
 * server and a static host (no admin) rendering correctly too.
 *
 * Everything that comes from the store is escaped: the admin panel holds
 * plain text, never markup.
 */

export function esc(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

const lines = (text) => String(text ?? "").split(/\n+/).map((l) => l.trim()).filter(Boolean);
const telHref = (phone) => "tel:" + String(phone ?? "").replace(/[^\d+]/g, "");

/** name -> (content) => inner HTML */
export const slots = {
  "hero.title": (c) => lines(c.hero.title).map(esc).join("<br />"),
  "hero.lede": (c) => esc(c.hero.lede),
  "hero.closing": (c) =>
    `<span class="sr-only">${esc(c.hero.closing.join(" "))}</span>` +
    c.hero.closing.map((l, i) => `<span class="hero__final-line" data-edit="hero.closing.${i}">${esc(l)}</span>`).join(""),
  "clients.title": (c) =>
    `<strong data-edit="clients.titleBold">${esc(c.clients.titleBold)}</strong> <span data-edit="clients.title">${esc(c.clients.title)}</span>`,
  "story.title": (c) => esc(c.story.title),
  "leadership.title": (c) =>
    `<span data-edit="leadership.titleLead">${esc(c.leadership.titleLead)}</span> <span data-edit="leadership.title">${esc(c.leadership.title)}</span>`,
  "site.cta": (c) => esc(c.site.ctaLabel),
  "site.reach": (c) =>
    [
      c.site.email ? `<a href="mailto:${esc(c.site.email)}" data-edit="site.email">${esc(c.site.email)}</a>` : "",
      c.site.phone ? `<a href="${esc(telHref(c.site.phone))}" data-edit="site.phone">${esc(c.site.phone)}</a>` : "",
    ].join(""),
  "site.copyright": (c) => esc(c.site.copyright),
};

/** Server side: fill every slot, the <title> and the meta description in an HTML string. */
export function renderSlots(html, content) {
  let out = html.replace(
    /<(\w+)([^>]*\sdata-c="([^"]+)"[^>]*)>([\s\S]*?)<\/\1>/g,
    (whole, tag, attrs, name) => (slots[name] ? `<${tag}${attrs}>${slots[name](content)}</${tag}>` : whole)
  );
  out = out.replace(/<title>[\s\S]*?<\/title>/, `<title>${esc(content.site.title)}</title>`);
  out = out.replace(/(<meta name="description" content=")[^"]*(")/, `$1${esc(content.site.description)}$2`);
  return out;
}

/** Browser side: the same, on the live document. */
export function fillSlots(doc, content) {
  doc.querySelectorAll("[data-c]").forEach((el) => {
    const render = slots[el.dataset.c];
    if (render) {
      const html = render(content);
      if (el.innerHTML !== html) el.innerHTML = html;
    }
  });
  doc.title = content.site.title;
  doc.querySelector('meta[name="description"]')?.setAttribute("content", content.site.description);
}
