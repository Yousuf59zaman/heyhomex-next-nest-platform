import type { ListResponse } from "./property";

export type LeadStatus =
  | "NEW"
  | "CONTACTED"
  | "QUALIFIED"
  | "TOUR_SCHEDULED"
  | "CLOSED_WON"
  | "CLOSED_LOST";

export interface LeadItem {
  id: string;
  status: LeadStatus;
  subject: string;
  message: string | null;
  source: string | null;
  scheduled_at: string | null;
  date: string | null;
  time: string | null;
  add_to_calendar: boolean;
  google_event_id: string | null;
  lead_status: { id: LeadStatus; name: string };
  name: string;
  email: string;
  phone: string | null;
  notes: string | null;
  customer: { id: string; name: string; photo: string | null };
  created_at: string;
  requester: {
    id: string;
    name: string;
    email: string;
    phone: string | null;
    photo: string | null;
  };
  property: { id: string; name: string; slug: string; address: string } | null;
}

export interface LeadDashboardResponse {
  status: boolean;
  data: {
    total_leads: number;
    new_leads: number;
    qualified_leads: number;
    scheduled_tours: number;
    closed_won: number;
    recent_leads: LeadItem[];
  };
}

export type LeadListResponse = ListResponse<LeadItem>;

export interface AdvertisementItem {
  id: string;
  title: string;
  description: string;
  type: 1 | 2;
  media_url: string;
  media_path: string;
  image_url: string;
  redirect_url: string;
  destination_url: string;
  charge_for_impression: boolean;
  charge_for_click: boolean;
  status: 0 | 1;
  status_label: string;
  approved_admin_status: 0 | 1 | 2;
  approved_admin_status_name: "Pending" | "Approved" | "Denied";
  budget: number;
  remaining_balance: number;
  starts_at: string;
  ends_at: string;
  cpc: number;
  cpm: number;
  total_clicks: number;
  total_impressions: number;
  total_events: number;
  placement: AdvertisementPlacement;
  ads_places: AdvertisementAttachedPlacement[];
  videos: AdvertisementAttachedVideo[];
  created_at: string;
}

export interface AdvertisementPlacement {
  id: string;
  name: string;
  slug: string;
  width: number;
  height: number;
  status?: number;
}

export interface AdvertisementAttachedPlacement extends AdvertisementPlacement {
  ads_place_id: string;
  display_order: number;
  is_active: boolean;
}

export interface AdvertisementAttachedVideo {
  id: string;
  title: string;
  video_image: string | null;
  video_url: string;
  duration: string | null;
  display_time: number;
  display_order: number;
  is_active: boolean;
}

export interface AdvertisementVideoOption {
  id: string;
  title: string;
  description: string | null;
  video_image: string | null;
  video_url: string;
  duration: string | null;
  address: string | null;
  distance_km: number | null;
  user_types: string[];
  channel: { name: string };
  created_at: string;
}

export interface AdvertisementLedgerItem {
  id: string;
  type: 1 | 2;
  type_label: "Credit" | "Debit";
  action: 1 | 2 | 3;
  action_label: "Deposit" | "Click" | "Impression";
  amount: number;
  stripe_invoice_id: string | null;
  created_at: string;
}

export interface AdvertisementDashboardResponse {
  status: boolean;
  data: {
    total_campaigns: number;
    active_campaigns: number;
    impressions: number;
    clicks: number;
    click_through_rate: number;
    active_budget: number;
  };
}

export type AdvertisementListResponse = ListResponse<AdvertisementItem>;

export interface NotificationItem {
  id: string;
  type: string;
  title: string;
  message: string;
  link: string | null;
  is_read: boolean;
  read_at: string | null;
  created_at: string;
}

export interface NotificationListResponse extends ListResponse<NotificationItem> {
  data: ListResponse<NotificationItem>["data"] & { unread_count: number };
}

export interface AgentItem {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  profile_pic: string | null;
  profession: string | null;
  user_type: { id: string; slug: string; name: string }[];
  is_register: 0 | 1;
  subscription_status: boolean;
  property_count: number;
  lead_count: number;
}

export type AgentListResponse = ListResponse<AgentItem>;

export interface AgentProfileVideo {
  id: string;
  title: string;
  url: string;
  thumbnail: string | null;
  duration: string | null;
}

export interface AgentDetailItem {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  photo: string | null;
  profile_pic: string | null;
  profession: string | null;
  agent_type: string;
  bio: string;
  cover_pic: string | null;
  other_pic: string[];
  profile_video: AgentProfileVideo[];
  license_number: string | null;
  is_register: 0 | 1;
  subscription_status: boolean;
  property_count: number;
  lead_count: number;
  user_type: { id: string; slug: string; name: string }[];
  user_info: {
    about: string;
    bio: string;
    mobile: string | null;
    license_number: string | null;
  };
}

export interface AgentDetailResponse {
  status: boolean;
  data: AgentDetailItem;
}

export interface SubscriptionPlanItem {
  id: string;
  name: string;
  slug: string;
  description: string;
  user_type: string;
  price: number;
  interval: "MONTHLY" | "ANNUAL";
  trial_days: number;
  features: string[];
}

export interface SubscriptionItem {
  id: string;
  status: string;
  provider: string | null;
  current_period_start: string;
  current_period_end: string;
  cancel_at_period_end: boolean;
  plan: SubscriptionPlanItem;
}

export interface PaymentItem {
  id: string;
  amount: number;
  currency: string;
  status: string;
  provider: string | null;
  paid_at: string | null;
  created_at: string;
}

export interface ProfileMediaItem {
  id: string;
  url: string;
}

export interface ProfileItem {
  id: string;
  email: string;
  name: string;
  photo: string | null;
  profile_pic: string | null;
  cover_pic: string | null;
  ccode: string;
  other_pic: ProfileMediaItem[];
  profile_video: ProfileMediaItem[];
  premium_profile_access: boolean;
  current_user_type: { id: string; slug: string; name: string };
  user_info: {
    first_name: string;
    last_name: string;
    mobile: string | null;
    occupation: string | null;
    profession_id: { id: string; value: string } | null;
    license_number: string | null;
    broker_id: string | null;
    extension: string | null;
    pre_city: string | null;
    zip_code: string | null;
    about: string | null;
    created_at: string;
  };
}

export interface ProfessionItem {
  id: string;
  name: string;
}

export interface ProfileResponse {
  status: boolean | "success";
  message?: string;
  data: ProfileItem;
}

export interface AvailablePaymentGateway {
  id: string;
  name: string;
  slug: string;
  mode: string | null;
  currencies: string[];
}
