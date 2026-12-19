/**
 * Saved edits are stored as overrides and merged over the shipped defaults.
 *
 * Objects merge key by key; arrays replace wholesale. Arrays here are ordered
 * lists someone curates in the admin panel (logos, companies, milestones,
 * people), and a merge that tried to be clever about them would make deleting
 * the third of four items impossible.
 *
 * Shared by the server (which renders the page) and the browser (which falls
 * back to the defaults when the page was served without a server).
 */

export function isPlainObject(value) {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value) &&
    Object.getPrototypeOf(value) !== null
  );
}

export function merge(base, override) {
  if (override === undefined) return base;
  if (Array.isArray(override)) return override;
  if (!isPlainObject(override) || !isPlainObject(base)) return override;
  const out = { ...base };
  for (const [key, value] of Object.entries(override)) out[key] = merge(base[key], value);
  return out;
}
