const direct:Record<string,string>={events:'/api/admin/events','manage-users':'/api/admin/users',rankings:'/api/admin/rankings','ranking-import':'/api/rankings/historical-import/batches','manage-sponsors':'/api/admin/sponsors'};
const scoped:Record<string,string>={officials:'officials',volunteers:'volunteers',attendance:'attendance','manage-gallery':'photos'};
export const isEventScopedAdminModule=(module:string)=>Object.hasOwn(scoped,module);
export function nativeAdminEndpoint(module:string,eventId?:number):string {
  if(isEventScopedAdminModule(module))return Number.isSafeInteger(eventId)&&eventId!>0?`/api/admin/events/${eventId}/${scoped[module]}`:'';
  return Object.hasOwn(direct,module)?direct[module]:'';
}
