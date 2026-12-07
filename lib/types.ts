export type Player = {
  id?: string | number;
  role?: string;
  is_verified?: boolean;
  is_admin?: boolean;
  is_organisation_admin?: boolean;
  custom_role?: CustomRoleAssignment | null;
  first_name?: string;
  last_name?: string;
  name?: string;
  email?: string;
  mobile_number?: string;
  profile_photo_url?: string | null;
  city?: string | null;
  state?: string | null;
  organization?: string | null;
  company_name?: string | null;
  playing_location?: string | null;
  organisations?: { id: number; name: string }[];
  playing_hand?: "right" | "left" | string;
  player_category?: string;
  date_of_birth?: string | null;
  gender?: string | null;
  forehand_rubber?: string | null;
  backhand_rubber?: string | null;
  blade?: string | null;
  stats?: PlayerStats;
};

export type CustomRoleAssignment = {
  name: string;
  scope: string;
  event_id: number | null;
  event_name: string | null;
};

export type TournamentCategory = {
  id: number;
  name: string;
  format: "league" | "knockout";
  team_size: number | null;
  entry_fee: number;
  day: number;
  players_required: number;
};

export type Tournament = {
  id: string | number;
  title: string;
  venue?: string | null;
  location?: string | null;
  start_date?: string | null;
  end_date?: string | null;
  season?: string | null;
  registration_deadline?: string | null;
  registration_status?: string | null;
  image_url?: string | null;
  description?: string | null;
  event_categories?: string[];
  categories?: TournamentCategory[];
  day_min_fees?: Record<string, number>;
  published_draws?: number[];
  rules?: string | null;
  registration_fee?: string | number | null;
  eligibility?: string | null;
};

export type EventStatus = "upcoming" | "ongoing" | "completed" | "cancelled";

export type Ranking = {
  rank: number;
  player_id?: string | number;
  player_name: string;
  profile_photo_url?: string | null;
  points: number;
};

export type GalleryItem = {
  id: string | number;
  image_url: string;
  title?: string | null;
  caption?: string | null;
};

export type GalleryMedia = {
  id: string | number;
  key: string;
  albumKey: string;
  title: string;
  url: string;
  kind: "image" | "video";
};

export type GalleryAlbum = {
  key: string;
  title: string;
  season?: string;
  items: GalleryMedia[];
};

export type PlayerStats = {
  tournaments_played?: number;
  matches_won?: number;
  current_ranking?: number;
  ranking_points?: number;
};

export type LeagueStats = {
  events_conducted: number;
  registered_players: number;
  organisations: number;
  tournaments_completed: number;
};

export type SiteSettings = {
  about_text?: string;
  contact_email?: string;
  instagram_url?: string;
  youtube_url?: string;
};

export type OrganisationOption = {
  id: number;
  name: string;
  city: string;
  state: string;
  logo_url: string | null;
};

export type Announcement = {
  id: number;
  title: string;
  flyer_url: string | null;
  event_date: string;
  event_time: string;
  venue: string;
  description: string | null;
  published: boolean;
};

export type OrganisationPackageOrder = {
  id: number;
  organisation_name: string;
  amount: number;
  status: "pending" | "paid" | "rejected" | string;
  payment_reference: string | null;
  payment_submitted_at: string | null;
  subscription_expires_at: string | null;
  merchant_vpa: string | null;
  upi_uri: string | null;
};
