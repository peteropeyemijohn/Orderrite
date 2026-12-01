/** A person's name ready to show, or null when there is none (missing, empty or only spaces). */
export function displayName(name?: string | null): string | null {
  const trimmed = name?.trim();
  return trimmed ? trimmed : null;
}
