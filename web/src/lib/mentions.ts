/** Finding who is mentioned in a text. Safe to import anywhere (no server deps). */

/** People whose "@Name" is in a comment. */
export function mentionedByName(text: string, people: { id: string; name: string }[]): string[] {
  const lower = text.toLowerCase();
  return people
    .filter((u) => {
      const needle = `@${u.name.trim().toLowerCase()}`;
      if (needle.length < 2) return false;
      for (let at = lower.indexOf(needle); at !== -1; at = lower.indexOf(needle, at + 1)) {
        // "@Sam" is not in "@Samantha".
        if (!/^[\p{L}\p{N}]/u.test(lower.slice(at + needle.length))) return true;
      }
      return false;
    })
    .map((u) => u.id);
}

/** Ids of the people mentioned in a docs page: "[@Name](user:id)". */
export function mentionedInDoc(markdown: string): string[] {
  return [...new Set([...markdown.matchAll(/\]\(user:([A-Za-z0-9_-]+)\)/g)].map((m) => m[1]))];
}
