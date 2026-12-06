import type { Player } from './types';

export function resolveWebOrigin(api: string | undefined, web: string | undefined): string | null {
  const backend = (api || 'https://api.ttcl.co.in').replace(/\/+$/, '');
  const configured = web || (backend === 'https://api.ttcl.co.in' ? 'https://www.ttcl.co.in' : '');
  try {
    const url = new URL(configured);
    if (url.protocol !== 'https:' || url.username || url.password || url.pathname !== '/' || url.search || url.hash) return null;
    if (backend !== 'https://api.ttcl.co.in' && ['https://www.ttcl.co.in','https://ttcl.co.in'].includes(url.origin)) return null;
    return url.origin;
  } catch { return null; }
}
export const WEB_ORIGIN = resolveWebOrigin(process.env.EXPO_PUBLIC_API_BASE_URL || process.env.EXPO_PUBLIC_API_URL, process.env.EXPO_PUBLIC_WEB_BASE_URL);
const adminTabs = ['overview','events','matches','officials','volunteers','attendance','players','registrations','rankings','ranking-import','manage-users','administrators','organisation-packages','settings','manage-gallery','announcements','manage-sponsors'] as const;
export type AdminTab = typeof adminTabs[number];
const superTabs = new Set<AdminTab>(['attendance','rankings','ranking-import','administrators','organisation-packages','settings','announcements','manage-sponsors']);
export const isAdmin = (player?: Player | null) => player?.role === 'admin' || player?.role === 'super_admin';
export const canManageOrganisations = (player?: Player | null) => player?.is_organisation_admin === true || player?.role === 'super_admin';
export const canMatchDesk = (player?: Player | null) => canManageOrganisations(player) || isAdmin(player) || ['match_referee','umpire'].includes(player?.role ?? '');

/** Only known web routes: caller-supplied URLs are never loaded directly. */
export function workspacePath(key: string, player?: Player | null, organisation?: string): string | null {
  if (['privacy','terms','gallery','events','announcements','rankings','about'].includes(key)) return `/${key}`;
  if (!player) return null;
  if (key === 'organisations') return canManageOrganisations(player) ? '/admin/organisations' : null;
  if (key === 'mini-tournaments') return `/mini-tournaments${organisation && /^\d+$/.test(organisation) ? `?organisation=${organisation}` : ''}`;
  if (key === 'officials') return canMatchDesk(player) ? '/officials' : null;
  if (key === 'profile') return '/profile';
  if (key === 'profile-personal') return '/profile/personal';
  if (key.startsWith('admin:')) {
    const tab = key.slice(6) as AdminTab;
    if (!isAdmin(player) || !adminTabs.includes(tab) || (superTabs.has(tab) && player.role !== 'super_admin')) return null;
    return `/admin?tab=${tab}`;
  }
  return null;
}

export function isTrustedWebUrl(value: string): boolean {
  try {
    const url = new URL(value);
    const official = WEB_ORIGIN === 'https://www.ttcl.co.in' || WEB_ORIGIN === 'https://ttcl.co.in';
    return url.protocol === 'https:' && !url.username && !url.password && (url.origin === WEB_ORIGIN || (official && ['https://www.ttcl.co.in','https://ttcl.co.in'].includes(url.origin)));
  } catch { return false; }
}
