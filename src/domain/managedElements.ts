/**
 * Elements Kept writes onto a note page carry a `userData` marker, so a later refresh finds them
 * again by marker, never by position (docs/dev/history/technical-design-day-page.md §2.3). A marker
 * is a prefix naming the feature, then a role and an id: `kept:day:row:<id>`. Pages also carry
 * elements Kept never wrote (handwriting, the user's own text boxes): the SDK gives those no
 * `userData`, so anything that is not a string is not Kept's. Pure.
 */

/** True when `userData` is a marker under `prefix`. */
export function isManaged(userData: unknown, prefix: string): boolean {
  return typeof userData === 'string' && userData.startsWith(prefix);
}

/** The marker of the element with this role and id under `prefix` (`prefix` ends with `:`). */
export function managedUserData(prefix: string, role: string, id: string): string {
  return `${prefix}${role}:${id}`;
}

/** `{role, id}` of a marker under `prefix`, or null for anything else. */
export function parseManagedUserData(userData: unknown, prefix: string): {role: string; id: string} | null {
  if (!isManaged(userData, prefix)) {return null;}
  const rest = (userData as string).slice(prefix.length);
  const colon = rest.indexOf(':');
  if (colon <= 0 || colon === rest.length - 1) {return null;}
  return {role: rest.slice(0, colon), id: rest.slice(colon + 1)};
}
