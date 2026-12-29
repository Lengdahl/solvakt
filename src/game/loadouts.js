import { itemOf, ownedItemId, slots } from './gear.js';

export const nameLimit = 28;
const clean = (name) => (typeof name === 'string' ? name.trim().replace(/\s+/gu, ' ') : '');
const sameName = (a, b) => a.toLowerCase() === b.toLowerCase();

// A snapshot is all or nothing. Never silently spend fewer points or strip an
// item when a stored choice is no longer available.
export function resolveGear(values, gear, necro) {
  if (!Array.isArray(values) || values.length !== slots.length) return null;
  const collected = new Set(gear.owned);
  const worn = [];
  for (const [slot, value] of values.entries()) {
    const id = ownedItemId(value, collected, necro);
    if (value !== null && itemOf(id)?.slot !== slot) return null;
    worn.push(id);
  }
  return worn;
}

export function readLoadouts(data, resolve) {
  const result = { talents: [], gear: [] };
  for (const kind of Object.keys(result)) {
    if (!Array.isArray(data?.[kind])) continue;
    const names = new Set();
    for (const entry of data[kind]) {
      const name = clean(entry?.name);
      if (!name || name.length > nameLimit || names.has(name.toLowerCase())) continue;
      const values = resolve(kind, entry.values);
      if (!values) continue;
      result[kind].push({ name, values });
      names.add(name.toLowerCase());
    }
  }
  return result;
}

// Bind a single class and category for the lifetime of the loadout dialog.
export function loadoutList(entries, current, resolve, persist) {
  const matches = (entry) => entry.values.every((v, i) => v === current[i]);
  function checkName(input, except) {
    const name = clean(input);
    if (!name) return 'Enter a loadout name.';
    if (name.length > nameLimit) return `Use up to ${nameLimit} characters.`;
    if (entries.some((entry) => entry !== except && sameName(entry.name, name)))
      return 'That name is already in use.';
  }
  return {
    entries,
    current,
    matches,
    save(input) {
      const error = checkName(input);
      if (error) return error;
      entries.push({ name: clean(input), values: current.slice() });
      persist();
    },
    rename(entry, input) {
      const error = checkName(input, entry);
      if (error) return error;
      entry.name = clean(input);
      persist();
    },
    update(entry) {
      entry.values = current.slice();
      persist();
    },
    remove(entry) {
      const i = entries.indexOf(entry);
      if (i === -1) return;
      entries.splice(i, 1);
      persist();
    },
    apply(entry) {
      if (!entries.includes(entry)) return false;
      const next = resolve(entry.values);
      if (!next) return false;
      current.splice(0, current.length, ...next);
      persist();
      return true;
    },
  };
}
