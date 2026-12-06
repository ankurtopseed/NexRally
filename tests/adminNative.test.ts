import {describe,expect,it} from '@jest/globals';
import {isEventScopedAdminModule,nativeAdminEndpoint} from '../lib/adminNative';

describe('native dashboard API destinations',()=>{
  it.each([['events','/api/admin/events'],['manage-users','/api/admin/users'],['rankings','/api/admin/rankings'],['ranking-import','/api/rankings/historical-import/batches'],['manage-sponsors','/api/admin/sponsors']])('maps %s locally', (module,path)=>{expect(nativeAdminEndpoint(module)).toBe(path);expect(isEventScopedAdminModule(module)).toBe(false)});
  it.each([['officials','officials'],['volunteers','volunteers'],['attendance','attendance'],['manage-gallery','photos']])('scopes %s to the selected tournament',(module,suffix)=>{expect(isEventScopedAdminModule(module)).toBe(true);expect(nativeAdminEndpoint(module)).toBe('');expect(nativeAdminEndpoint(module,23)).toBe(`/api/admin/events/23/${suffix}`)});
  it('does not accept invalid event IDs or unknown modules',()=>{expect(nativeAdminEndpoint('officials',-1)).toBe('');expect(nativeAdminEndpoint('officials',1.5)).toBe('');expect(nativeAdminEndpoint('unknown')).toBe('');expect(nativeAdminEndpoint('constructor')).toBe('')});
});
