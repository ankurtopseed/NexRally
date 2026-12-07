import { useQuery } from "@tanstack/react-query";
import { apiRequest, authedRequest, getApiBaseUrl, optionallyAuthedRequest } from "@/lib/api";
import { BackendEvent, BackendMatch, BackendPhotoGroup, BackendRanking, CurrentUser, imageUrl, mapEvent, mapGalleryAlbums, mapPlayer, mapRanking } from "@/lib/backend";
import { Announcement, EventStatus, GalleryAlbum, LeagueStats, OrganisationOption, OrganisationPackageOrder, SiteSettings } from "@/lib/types";
import { parseMyRegistrations, parseMyTickets, parsePendingPayment } from "@/lib/registration";
import { publishedDrawSchema } from "@/lib/draws";

export async function fetchPlayer() {
  return mapPlayer(await authedRequest<CurrentUser>("/api/auth/me"), getApiBaseUrl());
}

export async function fetchTournaments(status?: EventStatus) {
  const params = new URLSearchParams({ limit: "200" });
  if (status) params.set("status", status);
  return (await optionallyAuthedRequest<BackendEvent[]>(`/api/events?${params.toString()}`)).map(event => mapEvent(event, getApiBaseUrl()));
}

export function usePlayer(enabled = true) {
  return useQuery({ queryKey: ["player", "me"], queryFn: fetchPlayer, enabled });
}

export function useTournaments(status?: EventStatus) {
  return useQuery({ queryKey: ["tournaments", status ?? "all"], queryFn: () => fetchTournaments(status) });
}

export function useEventMatches(eventId: string | number, enabled = true) {
  return useQuery({
    queryKey: ["event-matches", eventId],
    queryFn: () => optionallyAuthedRequest<BackendMatch[]>(`/api/events/${eventId}/matches`),
    enabled,
  });
}

export function usePublishedDraw(categoryId: string | number, enabled = true) {
  return useQuery({
    queryKey: ["published-draw", categoryId],
    queryFn: async () => publishedDrawSchema.parse(await optionallyAuthedRequest<unknown>(`/api/draws/${categoryId}`)),
    enabled,
  });
}

export async function fetchMyRegistrations() {
  return parseMyRegistrations(await authedRequest<unknown>("/api/registrations/mine"));
}

export async function fetchMyTickets() {
  return parseMyTickets(await authedRequest<unknown>("/api/registrations/my-tickets"));
}

export async function fetchPendingPayment(eventId: string | number) {
  return parsePendingPayment(await authedRequest<unknown>(`/api/registrations/pending-payment/${eventId}`));
}

export function useMyRegistrations(enabled = true) {
  return useQuery({ queryKey: ["my-registrations"], queryFn: fetchMyRegistrations, enabled });
}

export function useMyTickets(enabled = true) {
  return useQuery({ queryKey: ["my-tickets"], queryFn: fetchMyTickets, enabled });
}

export function usePendingPayment(eventId: string | number, enabled = true) {
  return useQuery({
    queryKey: ["pending-payment", eventId],
    queryFn: () => fetchPendingPayment(eventId),
    enabled,
  });
}

export function usePlayerQr(enabled = true) {
  return useQuery({
    queryKey: ["player-qr"],
    queryFn: () => authedRequest<{ code: string }>("/api/players/me/qr"),
    enabled,
  });
}

export type VolunteerEvent = {
  id: number;
  name: string;
  starts_at: string;
  attendee_count: number;
  attendance_count: number;
  status: string;
  attendance_status: string;
};

export function useVolunteerEvents(enabled = true) {
  return useQuery({
    queryKey: ["volunteer-events"],
    queryFn: () => authedRequest<VolunteerEvent[]>("/api/volunteers/events"),
    enabled,
  });
}

export type RankingFilters = {
  year?: number;
  organisation_id?: number | null;
  category_id?: number | null;
};

export type RankingScope = {
  year: number;
  organisation_id: number | null;
  category_id: number | null;
  available_years: number[];
};

export function useRankings(filters?: RankingFilters) {
  return useQuery({
    queryKey: ["rankings", filters ?? "all"],
    queryFn: async () => {
      const params = new URLSearchParams({ limit: "200" });
      if (filters?.year !== undefined) {
        params.set("year", String(filters.year));
        params.set("page", "1");
        params.set("page_size", "100");
      }
      if (filters?.organisation_id) params.set("organisation_id", String(filters.organisation_id));
      if (filters?.category_id) params.set("category_id", String(filters.category_id));
      const response = await apiRequest<BackendRanking[] | { items: BackendRanking[] }>(`/api/rankings?${params.toString()}`);
      const entries = Array.isArray(response) ? response : response.items;
      return entries.map((item) => mapRanking(item, getApiBaseUrl()));
    },
  });
}

export function useDefaultRankingScope() {
  return useQuery({ queryKey: ["ranking-scope"], queryFn: () => apiRequest<RankingScope>("/api/rankings/default") });
}

export function useRankingOrganisations() {
  return useQuery({
    queryKey: ["ranking-organisations"],
    queryFn: () => apiRequest<{ id: number; name: string }[]>("/api/rankings/organisations"),
  });
}

export function useRankingCategories() {
  return useQuery({
    queryKey: ["ranking-categories"],
    queryFn: () => apiRequest<{ id: number; name: string; category_type: string }[]>("/api/public/categories"),
  });
}

const albumQuery = {
  queryKey: ["gallery-albums"],
  queryFn: async () => mapGalleryAlbums(await optionallyAuthedRequest<BackendPhotoGroup[]>("/api/public/photos"), getApiBaseUrl()),
};
const homeGalleryPhotos = (albums: GalleryAlbum[]) => albums.flatMap(album => album.items.filter(item => item.kind === "image").map(item => ({id:item.id,image_url:item.url,title:item.title})));

export function useGallery() {
  return useQuery({ ...albumQuery, select: homeGalleryPhotos });
}

export function useGalleryAlbums() {
  return useQuery(albumQuery);
}

export function useLeagueStats() {
  return useQuery({ queryKey: ["league-stats"], queryFn: () => apiRequest<LeagueStats>("/api/public/stats") });
}

export function useSiteSettings() {
  return useQuery({ queryKey: ["site-settings"], queryFn: () => apiRequest<SiteSettings>("/api/public/settings") });
}

export function usePublicOrganisations() {
  return useQuery({
    queryKey: ["public-organisations"],
    queryFn: async () => (await apiRequest<OrganisationOption[]>("/api/public/organisations")).map((organisation) => ({
      ...organisation,
      logo_url: imageUrl(organisation.logo_url, getApiBaseUrl()),
    })),
  });
}

export function useMyOrganisationPackage(enabled = true) {
  return useQuery({
    queryKey: ["organisation-package-order"],
    queryFn: () => authedRequest<OrganisationPackageOrder | null>("/api/organisations/package-orders/mine"),
    enabled,
  });
}

export function useAnnouncements() {
  return useQuery({
    queryKey: ["announcements"],
    queryFn: async () => (await apiRequest<Announcement[]>("/api/announcements")).map((item) => ({
      ...item,
      flyer_url: imageUrl(item.flyer_url, getApiBaseUrl()),
    })),
  });
}
