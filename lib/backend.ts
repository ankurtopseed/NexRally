import { GalleryAlbum, GalleryItem, GalleryMedia, Player, Ranking, Tournament, TournamentCategory } from "./types";

type BackendProfile = {
  first_name: string;
  last_name: string;
  mobile_number: string;
  organisation_name: string | null;
  company_name?: string | null;
  playing_location?: string | null;
  organisations?: { id: number; name: string }[];
  city: string;
  state: string;
  photo_url: string | null;
  date_of_birth: string | null;
  gender: string | null;
  forehand_rubber: string | null;
  backhand_rubber: string | null;
  blade: string | null;
};

export type CurrentUser = {
  id: number;
  email: string;
  role?: "user" | "admin" | "super_admin" | "match_referee" | "umpire" | "volunteer" | string;
  is_admin?: boolean;
  is_organisation_admin?: boolean;
  is_verified?: boolean;
  custom_role?: Player["custom_role"];
  profile: BackendProfile | null;
};
export type BackendEvent = {
  id: number;
  name: string;
  description: string | null;
  venue: string | null;
  city: string | null;
  starts_at: string;
  ends_at: string | null;
  season: string;
  status: string;
  image_url?: string | null;
  day_min_fees?: Record<string, number>;
  published_draws?: number[];
  tournament_categories: TournamentCategory[];
};
export type BackendMatch = {
  id: number;
  event_id: number;
  category_id: number;
  category_name: string;
  round_name: string;
  draw_number: number | null;
  participant_one: string | null;
  participant_two: string | null;
  scheduled_at: string | null;
  score_one: number | null;
  score_two: number | null;
  status: string;
  updated_at: string | null;
};
export type BackendRanking = {
  id: number;
  first_name: string;
  last_name: string;
  photo_url?: string | null;
  rank: number;
  ranking_points: number;
};
export type BackendPhotoGroup = {
  event_id?: number;
  event_name: string;
  season?: string;
  photos: { id: number; url: string; media_type: string }[];
};

export function imageUrl(url: string | null | undefined, baseUrl: string): string | null {
  if (!url) return null;
  if (/^https?:\/\//i.test(url)) return url;
  return `${baseUrl.replace(/\/+$/, "")}/${url.replace(/^\/+/, "")}`;
}

export function mapPlayer(user: CurrentUser, baseUrl: string): Player {
  return {
    ...(user.profile ?? {}),
    id: user.id,
    email: user.email,
    role: user.role,
    is_verified: user.is_verified,
    is_admin: user.is_admin,
    is_organisation_admin: user.is_organisation_admin,
    custom_role: user.custom_role,
    organization: user.profile?.organisation_name,
    organisations: user.profile?.organisations,
    company_name: user.profile?.company_name,
    playing_location: user.profile?.playing_location,
    profile_photo_url: imageUrl(user.profile?.photo_url, baseUrl),
  };
}

export function mapEvent(event: BackendEvent, baseUrl = ""): Tournament {
  return {
    id: event.id,
    title: event.name,
    description: event.description,
    venue: event.venue,
    location: event.city,
    start_date: event.starts_at,
    end_date: event.ends_at,
    season: event.season,
    registration_status: event.status,
    image_url: imageUrl(event.image_url, baseUrl),
    event_categories: event.tournament_categories.map((category) => category.name),
    categories: event.tournament_categories,
    day_min_fees: event.day_min_fees ?? {},
    published_draws: event.published_draws ?? [],
  };
}

export function mapRanking(entry: BackendRanking, baseUrl: string): Ranking {
  return {
    rank: entry.rank,
    player_id: entry.id,
    player_name: [entry.first_name, entry.last_name].filter(Boolean).join(" "),
    profile_photo_url: imageUrl(entry.photo_url, baseUrl),
    points: entry.ranking_points,
  };
}

export function mapPhotos(groups: BackendPhotoGroup[], baseUrl: string): GalleryItem[] {
  return groups.flatMap((group) => group.photos
    .filter((photo) => photo.media_type === "image")
    .map((photo) => ({ id: photo.id, image_url: imageUrl(photo.url, baseUrl)!, title: group.event_name })));
}

/** Preserve tournament identity and videos; the homepage remains photo-only. */
export function mapGalleryAlbums(groups: BackendPhotoGroup[], baseUrl: string): GalleryAlbum[] {
  return groups.map((group, index) => {
    const key = group.event_id != null ? `event:${group.event_id}` : `album:${group.event_name}:${index}`;
    const items: GalleryMedia[] = group.photos.flatMap(photo => {
      const url = imageUrl(photo.url, baseUrl);
      if (!url || (photo.media_type !== "image" && photo.media_type !== "video")) return [];
      return [{id:photo.id,key:`${key}:${photo.id}`,albumKey:key,title:group.event_name,url,kind:photo.media_type}];
    });
    return {key,title:group.event_name,season:group.season,items};
  }).filter(album => album.items.length > 0);
}
