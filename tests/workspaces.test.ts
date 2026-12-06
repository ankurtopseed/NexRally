import { describe, expect, it, jest } from '@jest/globals';
import { canManageOrganisations, canMatchDesk, isTrustedWebUrl, resolveWebOrigin, workspacePath } from '../lib/workspaces';

jest.mock('expo/virtual/env', () => ({ env: {} }));

describe('application workspace routes', () => {
  it('allows public content and legal pages without an account', () => {
    for (const path of ['privacy','terms','gallery','events','announcements','rankings','about']) expect(workspacePath(path)).toBe(`/${path}`);
    expect(workspacePath('mini-tournaments')).toBeNull();
    expect(workspacePath('admin:overview')).toBeNull();
  });
  it.each(['admin','super_admin','match_referee','umpire'])('allows match operations for %s', role => {
    expect(canMatchDesk({role})).toBe(true);
    expect(workspacePath('officials',{role})).toBe('/officials');
  });
  it.each(['user','volunteer'])('does not expose administration to %s', role => {
    expect(workspacePath('admin:overview',{role})).toBeNull();
    expect(workspacePath('officials',{role})).toBeNull();
    expect(workspacePath('organisations',{role})).toBeNull();
  });
  it('preserves organisation admin authority independently of role', () => {
    const player={role:'user',is_organisation_admin:true};
    expect(canManageOrganisations(player)).toBe(true);
    expect(workspacePath('organisations',player)).toBe('/admin/organisations');
    expect(workspacePath('officials',player)).toBe('/officials');
    expect(workspacePath('admin:overview',player)).toBeNull();
  });
  it('maps every dashboard module and preserves super admin restrictions', () => {
    const tabs=['overview','events','matches','officials','volunteers','attendance','players','registrations','rankings','ranking-import','manage-users','administrators','organisation-packages','settings','manage-gallery','announcements','manage-sponsors'];
    for (const tab of tabs) expect(workspacePath(`admin:${tab}`,{role:'super_admin'})).toBe(`/admin?tab=${tab}`);
    for (const tab of ['attendance','ranking-import','manage-sponsors','administrators']) expect(workspacePath(`admin:${tab}`,{role:'admin'})).toBeNull();
    expect(workspacePath('admin:events',{role:'admin'})).toBe('/admin?tab=events');
  });
  it('uses a valid organisation selection and known workspaces only', () => {
    expect(workspacePath('mini-tournaments',{role:'user'},'3')).toBe('/mini-tournaments?organisation=3');
    expect(workspacePath('mini-tournaments',{role:'user'},'unknown')).toBe('/mini-tournaments');
    expect(workspacePath('missing',{role:'super_admin'})).toBeNull();
  });
  it('only embeds the configured official website', () => {
    expect(isTrustedWebUrl('https://www.ttcl.co.in/admin')).toBe(true);
    expect(isTrustedWebUrl('https://ttcl.co.in/')).toBe(true);
    expect(isTrustedWebUrl('https://example.com/')).toBe(false);
    expect(isTrustedWebUrl('http://ttcl.co.in/')).toBe(false);
    expect(isTrustedWebUrl('not a URL')).toBe(false);
  });
  it('does not fall back to production web when a custom API is in use', () => {
    expect(resolveWebOrigin('https://uat-api.example.com',undefined)).toBeNull();
    expect(resolveWebOrigin('https://uat-api.example.com','https://www.ttcl.co.in')).toBeNull();
    expect(resolveWebOrigin('https://uat-api.example.com','https://uat.example.com')).toBe('https://uat.example.com');
    expect(resolveWebOrigin(undefined,undefined)).toBe('https://www.ttcl.co.in');
    expect(resolveWebOrigin(undefined,'http://ttcl.co.in')).toBeNull();
  });
});
