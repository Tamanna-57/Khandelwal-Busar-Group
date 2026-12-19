/**
 * Reading and writing the site's editable content.
 *
 * getContent() is what the page render calls: the shipped defaults with
 * whatever an admin has saved merged over the top. saveSection() is what the
 * admin panel calls, and it stores only the overrides: the defaults are never
 * copied into the store, so a section nobody has edited keeps tracking the
 * repo, and clearing an override restores the original copy exactly.
 */
import { defaultContent } from "../src/content/defaults.js";
import { isPlainObject, merge } from "../src/content/merge.js";
import { getBackend } from "./storage.js";

/* Every request reads fresh by default, so a save shows up on the next page
   load. CONTENT_CACHE_MS lets a busy deployment hold the last read instead. */
const CACHE_MS = Number(process.env.CONTENT_CACHE_MS ?? 0);
let held = null;

async function readOverrides() {
  if (CACHE_MS > 0 && held && Date.now() - held.at < CACHE_MS) return held;
  let overrides = {};
  let updatedAt = null;
  try {
    const doc = await getBackend().read();
    if (isPlainObject(doc.data)) overrides = doc.data;
    updatedAt = doc.updatedAt;
  } catch (error) {
    // An unreachable store or malformed JSON must not take the public site
    // down with it: fall back to the copy in the repo and say so in the log.
    console.error("[content] could not read saved content:", error);
  }
  held = { at: Date.now(), overrides, updatedAt };
  return held;
}

export async function getContent() {
  const { overrides, updatedAt } = await readOverrides();
  return { content: merge(defaultContent, overrides), overrides, updatedAt };
}

/** Serialise writes, so two quick saves of different sections can't drop each other. */
let queue = Promise.resolve();
const exclusive = (fn) => (queue = queue.then(fn, fn));

export function saveSection(section, value) {
  return exclusive(async () => {
    held = null;
    const { overrides } = await readOverrides();
    const next = { ...overrides, [section]: value };
    await getBackend().write(next);
    held = null;
    return merge(defaultContent, next);
  });
}

export function resetSection(section) {
  return exclusive(async () => {
    held = null;
    const { overrides } = await readOverrides();
    const next = { ...overrides };
    delete next[section];
    await getBackend().write(next);
    held = null;
    return merge(defaultContent, next);
  });
}
