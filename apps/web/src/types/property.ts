export interface PropertyItem {
  id: string;
  slug: string;
  name: string;
  description: string;
  address: string;
  city: string;
  state: string;
  price: number;
  beds: number;
  baths: number;
  square_feet: number;
  category: string;
  home_type: string;
  listing_type: "SALE" | "RENT";
  status?: "DRAFT" | "PUBLISHED" | "PENDING_REVIEW" | "ARCHIVED";
  image_url: string | null;
  other_images: string[];
  location: { latitude: number; longitude: number } | null;
  featured: boolean;
  is_favorite: boolean;
  agent: { id: string; name: string; avatar_url: string | null };
}

export interface VideoItem {
  id: string;
  title: string;
  description: string | null;
  channel: { name: string };
  video_image: string | null;
  video_url: string;
  duration: string | null;
  address: string | null;
  location: { latitude: number; longitude: number } | null;
  tags: Array<{ id: string; name: string }>;
  categories: Array<{ id: string; name: string; slug: string }>;
  user_types: string[];
  is_favorite: boolean;
}

export interface PaginationMeta {
  current_page: number;
  last_page: number;
  per_page: number;
  from: number | null;
  to: number | null;
  total: number;
}

export interface ListResponse<T> {
  status: boolean;
  data: { data: T[]; meta: PaginationMeta };
}

export interface LifestyleReportHome {
  id: string;
  slug: string;
  name: string;
  address: string;
  city: string;
  price: number;
  price_display: string;
  beds: number;
  baths: number;
  square_feet: number;
  image_url: string | null;
  match_pct: number;
}

export interface LifestyleReportVideo {
  id: string;
  title: string;
  description: string | null;
  channel: { name: string };
  video_image: string | null;
  video_url: string;
  categories: string[];
}

export interface LifestyleReportPayload {
  property_id: string;
  property_name: string;
  property_location: string;
  price: number;
  price_display: string;
  beds: number;
  baths: number;
  square_feet: number;
  property_type: string;
  image_url: string | null;
  fit_score: number;
  lifestyle_match: string;
  conversational_summary: string;
  life_style_text: string;
  score_breakdown: Record<string, number>;
  why_fits: Array<{ title: string; description: string; icon: string }>;
  neighborhood_snapshot: Record<string, string>;
  commute_family_living_heading: string;
  commute_family_living: Array<{ icon: string; description: string }>;
  tags: string[];
  banner_tags: string[];
  similar_homes: LifestyleReportHome[];
  recommended_videos: LifestyleReportVideo[];
  nearby_places: unknown[];
  nearby_provider: { enabled: boolean; message: string };
  scoring_method: string;
}

export interface LifestyleReportResponse {
  status: "success";
  data: LifestyleReportPayload;
  meta: {
    cached: boolean;
    generated_at: string;
    daily_limit: number;
    remaining: number;
    reset_at: string;
  };
}
