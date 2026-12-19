/**
 * What the admin panel shows, section by section.
 *
 * The dashboard has no hand-written forms: it walks this description and
 * renders the right control for each field. To make something new editable,
 * give it a default in src/content/defaults.js, render it in src/main.js, and
 * add one line here.
 *
 * Field types:
 *   text, textarea, number, url, email, select (options), image (dark: true
 *   previews it on black, for white logos), strings (a list of plain lines;
 *   multiline: true for paragraphs), list (repeatable rows with add, delete,
 *   duplicate and reorder; `fields` describes one row, `blank` is a new row,
 *   `title(row)` names it in the collapsed view).
 */

const GLYPHS = [
  ["", "None"],
  ["maruti", "Maruti Suzuki mark"],
  ["kubota", "Escorts Kubota mark"],
  ["family", "People in conversation"],
  ["tractor", "Tractor"],
  ["coil", "Steel coil"],
  ["excavator", "Excavator"],
  ["defence", "Armoured vehicle"],
  ["ev", "Electric cargo three-wheeler"],
];

export const sections = [
  {
    id: "site",
    label: "Site & contact",
    preview: "/#contact",
    blurb: "The browser-tab title, the description search engines show, the header button and the contact details in the footer.",
    fields: [
      { type: "text", key: "title", label: "Page title", hint: "Shown on the browser tab and in search results." },
      { type: "textarea", key: "description", label: "Search description", hint: "One or two sentences. Google shows this under the title.", rows: 3 },
      { type: "email", key: "email", label: "Email address", hint: "Footer. Clicking it opens an email." },
      { type: "text", key: "phone", label: "Phone number", hint: "Footer. Clicking it on a phone starts a call." },
      { type: "text", key: "ctaLabel", label: "Header button", hint: "The blue button at the top right. It scrolls to the contact details." },
      { type: "text", key: "copyright", label: "Copyright line", hint: "After “© 2026”. The year updates by itself." },
    ],
  },
  {
    id: "hero",
    label: "Hero",
    preview: "/",
    blurb: "The opening screen over the video, the closing lines on the blue screen and the three numbers that count up.",
    fields: [
      { type: "textarea", key: "title", label: "Headline", hint: "Each line here is a line on the page.", rows: 2 },
      { type: "textarea", key: "lede", label: "Intro", rows: 3 },
      { type: "strings", key: "closing", label: "Closing lines", hint: "Typed out letter by letter on the blue screen.", add: "Add line" },
      {
        type: "list",
        key: "metrics",
        label: "Numbers",
        hint: "Shown under the closing lines. Three fit best.",
        add: "Add number",
        title: (m) => `${m.since ? `Years since ${m.since}` : m.value}${m.suffix || ""} · ${m.label || "Untitled"}`,
        blank: { value: 0, since: "", suffix: "+", label: "" },
        fields: [
          { type: "number", key: "value", label: "Number" },
          { type: "text", key: "since", label: "Or count the years since", hint: "A year like 1981. Fill this in and the number works itself out every year; leave it empty to use the number above." },
          { type: "text", key: "suffix", label: "After the number", hint: "Usually “+”, or leave empty." },
          { type: "text", key: "label", label: "Label" },
        ],
      },
    ],
  },
  {
    id: "about",
    label: "About",
    preview: "/#about",
    blurb: "The white section after the hero: heading, two paragraphs, the year and the photo.",
    fields: [
      { type: "text", key: "title", label: "Heading" },
      { type: "strings", key: "body", label: "Paragraphs", multiline: true, add: "Add paragraph" },
      { type: "strings", key: "highlights", label: "Words shown in blue", hint: "Copy each word or phrase exactly as it appears in the paragraphs.", add: "Add phrase" },
      { type: "text", key: "sinceLabel", label: "Label beside the year" },
      { type: "text", key: "since", label: "Year" },
      { type: "image", key: "image", label: "Photo", hint: "Landscape or square, at least 1600 px wide." },
      { type: "text", key: "imageAlt", label: "Photo description", hint: "For screen readers and search: what the photo shows." },
    ],
  },
  {
    id: "clients",
    label: "Clients",
    preview: "/#clients",
    blurb: "The black band of customer logos that scrolls across the page.",
    fields: [
      { type: "text", key: "titleBold", label: "Heading, bold part" },
      { type: "text", key: "title", label: "Heading, rest" },
      {
        type: "list",
        key: "logos",
        label: "Logos",
        hint: "White logos on a transparent background (PNG or SVG) look right on the black band.",
        add: "Add logo",
        title: (l) => l.name || "Untitled logo",
        blank: { name: "", image: "" },
        fields: [
          { type: "text", key: "name", label: "Company name", hint: "Read out by screen readers." },
          { type: "image", key: "image", label: "Logo", dark: true },
        ],
      },
    ],
  },
  {
    id: "companies",
    label: "Companies",
    preview: "/#companies",
    blurb: "One card per group company in the carousel. Cards alternate white and dark, so each needs a logo for both.",
    fields: [
      {
        type: "list",
        key: "items",
        label: "Companies",
        add: "Add company",
        title: (c) => c.name || "Untitled company",
        blank: {
          name: "", lockupTop: "", lockupBottom: "", logoOnLight: "/media/img/mark-blue-120.png", logoOnDark: "/media/img/mark-white-240.png",
          headline: "", meta: "", summary: "", figures: [{ value: "", label: "" }], category: "", image: "", imageAlt: "", url: "", buttonLabel: "Visit website",
        },
        fields: [
          { type: "text", key: "name", label: "Company name" },
          { type: "text", key: "lockupTop", label: "Logo text, top line", hint: "Shown in capitals beside the logo." },
          { type: "text", key: "lockupBottom", label: "Logo text, small line" },
          { type: "image", key: "logoOnLight", label: "Logo on a white card" },
          { type: "image", key: "logoOnDark", label: "Logo on a dark card", dark: true },
          { type: "text", key: "headline", label: "Headline" },
          { type: "text", key: "meta", label: "Place and year", hint: "For example: Faridabad, Haryana · Est. 1981" },
          { type: "textarea", key: "summary", label: "Description", rows: 3 },
          {
            type: "list",
            key: "figures",
            label: "Figures",
            hint: "Up to three fit on a card.",
            add: "Add figure",
            title: (f) => `${f.value || "—"} · ${f.label || "Untitled"}`,
            blank: { value: "", label: "" },
            fields: [
              { type: "text", key: "value", label: "Figure", hint: "Short: 1981, 30+, ±0.01" },
              { type: "text", key: "label", label: "Label" },
            ],
          },
          { type: "text", key: "category", label: "Industries line", hint: "Shown in italics, for example: Automotive · Tractor · Defence" },
          { type: "image", key: "image", label: "Photo", hint: "Landscape, at least 1600 px wide." },
          { type: "text", key: "imageAlt", label: "Photo description" },
          { type: "url", key: "url", label: "Website", hint: "Leave empty to hide the button." },
          { type: "text", key: "buttonLabel", label: "Button text" },
        ],
      },
    ],
  },
  {
    id: "story",
    label: "Our story",
    preview: "/#story",
    blurb: "The timeline. Years appear in the order listed here.",
    fields: [
      { type: "text", key: "title", label: "Heading" },
      {
        type: "list",
        key: "milestones",
        label: "Years",
        add: "Add year",
        title: (m) => `${m.year || "—"} · ${m.title || "Untitled"}`,
        blank: { year: "", title: "", points: [""], tags: [], art: "" },
        fields: [
          { type: "text", key: "year", label: "Year" },
          { type: "text", key: "title", label: "Title" },
          { type: "strings", key: "points", label: "Points", add: "Add point" },
          { type: "strings", key: "tags", label: "Tags", hint: "Short labels shown as boxes under the points.", add: "Add tag" },
          { type: "select", key: "art", label: "Picture beside it", hint: "The animated blue picture on computers.", options: GLYPHS },
        ],
      },
    ],
  },
  {
    id: "leadership",
    label: "Leadership",
    preview: "/#leadership",
    blurb: "The portrait grid. “Read about” opens each person’s full profile.",
    fields: [
      { type: "text", key: "titleLead", label: "Heading, first words" },
      { type: "text", key: "title", label: "Heading, last word" },
      {
        type: "list",
        key: "people",
        label: "People",
        add: "Add person",
        title: (p) => p.name || "Untitled person",
        blank: { name: "", role: "", company: "", chip: "", image: "", qualification: "", bio: "" },
        fields: [
          { type: "text", key: "name", label: "Full name", hint: "“Read about” uses the first word of the name." },
          { type: "text", key: "role", label: "Designation" },
          { type: "text", key: "company", label: "Company" },
          { type: "text", key: "chip", label: "Tag on the profile", hint: "For example: Promoter · Executive" },
          { type: "image", key: "image", label: "Portrait", hint: "Upright (3:4), face near the top." },
          { type: "text", key: "qualification", label: "Qualification" },
          { type: "textarea", key: "bio", label: "Profile", hint: "Leave an empty line between paragraphs.", rows: 8 },
        ],
      },
    ],
  },
];
