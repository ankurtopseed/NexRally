export function formatDateLabel(date?: string | null): string {
  if (!date) return "DATE TO BE ANNOUNCED";
  const parsed = new Date(date);
  return Number.isNaN(parsed.getTime())
    ? "DATE TO BE ANNOUNCED"
    : parsed.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }).toUpperCase();
}

/** Venue metadata sometimes includes a trailing [map: lat,lng] or (map: lat,lng). */
export function formatVenue(venue?: string | null, city?: string | null): string {
  const name = venue?.replace(/\s*[\[(]\s*map\s*:[\s\S]*$/i, "").trim();
  return name || city?.trim() || "Venue to be announced";
}

export function initials(name?: string | null): string {
  return name?.trim().split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0].toUpperCase()).join("") || "?";
}

export function normalizeList<T>(
  response: T[] | { items?: T[]; results?: T[] } | null | undefined,
): T[] {
  if (Array.isArray(response)) return response;
  return response?.items ?? response?.results ?? [];
}

// Mirrors the web SiteLayout role labels: a custom role name wins, otherwise
// the account role maps to its display label.
const roleLabels: Record<string, string> = {
  user: "Player",
  admin: "Tournament Admin",
  super_admin: "Super Admin",
  match_referee: "Match Referee",
  umpire: "Umpire",
  volunteer: "Volunteer",
};

export function formatRoleLabel(role?: string | null, customRoleName?: string | null): string {
  return customRoleName || roleLabels[role ?? "user"] || "Player";
}
