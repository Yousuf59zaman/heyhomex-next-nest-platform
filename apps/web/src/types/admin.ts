import type { PaginationMeta } from "./property";

export interface AdminCountCategory {
  total: number;
  percentage: number;
}

export interface AdminUserCountsResponse {
  status: boolean;
  data: {
    total_users: number;
    counts: Record<
      "kamaaina" | "military" | "investor" | "agent" | "advertiser" | "admin",
      AdminCountCategory
    >;
  };
}

export interface AdminTrendEntry {
  date: string;
  counts: Record<
    "kamaaina" | "military" | "investor" | "agent" | "advertiser",
    { total: number }
  >;
}

export interface AdminTrendResponse {
  status: boolean;
  data: {
    period: "daily" | "weekly" | "monthly";
    daily_counts: AdminTrendEntry[];
  };
}

export interface AdminUserItem {
  id: string;
  name: string;
  first_name: string;
  middle_name: string | null;
  last_name: string;
  email: string;
  ccode: string;
  mobile: string;
  phone: string | null;
  photo: string | null;
  avatar_url: string | null;
  profession: string | null;
  is_verified: boolean;
  is_verify: boolean;
  status: 0 | 1;
  user_role: { id: string; role_name: string } | null;
  user_type: { slug: string; name: string }[];
  created_at: string;
  deleted_at: string | null;
  user_info: {
    first_name: string;
    middle_name: string | null;
    last_name: string;
    dob: string | null;
    religion_id: string | null;
    gender: string | null;
    occupation: string | null;
    nationality_id: string | null;
    vulnerability_info: string | null;
    pre_country: string | null;
    pre_srteet_address: string | null;
    pre_city: string | null;
    pre_provience: string | null;
    pre_zip: string | null;
    same_as_present_address: boolean;
    per_country: string | null;
    per_srteet_address: string | null;
    per_city: string | null;
    per_provience: string | null;
    per_zip: string | null;
    genderInfo: { id: string; gender_name: string } | null;
    religionInfo: { id: string; religion_name: string } | null;
    nationalityInfo: { id: string; nationality: string } | null;
    presentCountryInfo: { id: string; en_short_name: string } | null;
    permanentCountryInfo: { id: string; en_short_name: string } | null;
  };
}

export interface AdminRecentUsersResponse {
  status: boolean;
  data: { data: AdminUserItem[]; permissions: AdminPermissions };
}

export type AdminUserListResponse = AdminListPayload<AdminUserItem>;

export interface AdminUserResponse {
  status: boolean;
  data: AdminUserItem;
}

export interface AdminPanelUserItem {
  id: string;
  name: string;
  email: string;
  ccode: string | null;
  mobile: string | null;
  phone: string | null;
  photo: string | null;
  profile_pic: string | null;
  rating: number | null;
  status: boolean;
  is_verify: boolean;
  subscription_status: boolean;
  active_subscription: { package: { title: string } } | null;
  user_type: Array<{ id: string; slug: string; name: string }>;
  user_info: {
    first_name: string;
    middle_name: string | null;
    last_name: string;
    mobile: string | null;
    profession_id: string | null;
    occupation: string | null;
    created_at: string;
  };
  created_at: string;
}

export type AdminPanelUserListResponse = AdminListPayload<AdminPanelUserItem>;

export interface AdminPanelUserResponse {
  status: boolean;
  data: AdminPanelUserItem;
  message?: string;
}

export interface AdminPanelUserDuplicateResponse {
  status: boolean;
  message: string;
  data: {
    user: AdminPanelUserItem | null;
    has_requested_user_type: boolean;
    can_create: boolean;
  };
}

export interface AdminUsersSummaryResponse {
  status: boolean;
  data: {
    total_users: number;
    total_verified_users: number;
    total_active_users: number;
    total_users_with_user_types: number;
  };
}

export interface AdminPermissions {
  add: boolean;
  edit: boolean;
  delete: boolean;
}

export interface AdminRole {
  id: string;
  role_name: string;
  status: 0 | 1;
  created_at: string;
  updated_at: string;
}

export type AdminRoleListResponse = AdminListPayload<AdminRole>;

export interface AdminCmsAuthClient {
  id: string;
  name: string;
  email: string;
  status: 0 | 1;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export type AdminCmsAuthClientListResponse =
  AdminListPayload<AdminCmsAuthClient>;

export interface AdminComplianceDetail {
  id?: string;
  title: string;
  details: string;
  price: number;
  status: 0 | 1;
}

export interface AdminCompliance {
  id: string;
  images: string;
  description: string;
  title: string;
  slug: string;
  status: 0 | 1;
  icon: string;
  color: string;
  totalPrice: number;
  details: AdminComplianceDetail[];
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export type AdminComplianceListResponse = AdminListPayload<AdminCompliance>;

export interface AdminRolePermission {
  id: string;
  pid: 0 | string;
  node_name: string;
  view: string;
  add: string | null;
  edit: string | null;
  delete: string | null;
  viewp: string | null;
  addp: string | null;
  editp: string | null;
  deletep: string | null;
}

export interface AdminRolePermissionsResponse {
  status: true;
  data: AdminRolePermission[];
}

export interface AdminLanguage {
  id: string;
  language_name: string;
  code: string;
  status: number;
}

export interface AdminFaqCategory {
  id: string;
  title: string;
  slug: string;
  parent_id: string | null;
  parent: { id: string; title: string } | null;
  status: number;
}

export interface AdminFaq {
  id: string;
  title: string;
  description: string;
  type: number;
  embed_url: string | null;
  attachment: string | null;
  cat_id: string;
  category: { id: string; title: string };
  status: number;
}

export interface AdminListPayload<T> {
  status: boolean;
  data: {
    data: T[];
    meta: PaginationMeta;
    permissions: AdminPermissions;
  };
}

export type AdminLanguageListResponse = AdminListPayload<AdminLanguage>;

export interface AdminSimpleCmsItem {
  id: string;
  gender_name?: string;
  religion_name?: string;
  tag_title?: string;
  year?: string;
  name?: string;
  status: 0 | 1;
}

export type AdminSimpleCmsListResponse = AdminListPayload<AdminSimpleCmsItem>;

export interface AdminCmsCategoryItem {
  id: string;
  title: string;
  slug: string;
  description?: string;
  parent_id?: string | null;
  parent?: { id: string; title: string } | null;
  category?: { id: string; title: string } | null;
  status: 0 | 1;
}

export type AdminCmsCategoryListResponse =
  AdminListPayload<AdminCmsCategoryItem>;

export interface AdminCountry {
  id: string;
  num_code: number;
  alpha_2_code: string;
  alpha_3_code: string;
  en_short_name: string;
  nationality: string;
  status: 0 | 1;
}

export interface AdminCurrency {
  id: string;
  name: string;
  code: string;
  exchange_rate: number;
  status: 0 | 1;
}

export type AdminReferenceDataItem = AdminCountry | AdminCurrency;
export type AdminReferenceDataListResponse =
  AdminListPayload<AdminReferenceDataItem>;

export interface AdminCustomerReview {
  id: string;
  plan_id: string;
  name: string;
  rating: number;
  review: string;
  plan: { id: string; name: string };
  created_at: string;
}

export type AdminCustomerReviewListResponse =
  AdminListPayload<AdminCustomerReview>;

export interface AdminLeadStatus {
  id: string;
  name: string;
  status: 0 | 1;
  created_at: string;
}

export type AdminLeadStatusListResponse = AdminListPayload<AdminLeadStatus>;

export interface AdminQuestionGroup {
  id: string;
  name: string;
  is_active: boolean;
  created_at: string;
}

export type AdminQuestionGroupListResponse =
  AdminListPayload<AdminQuestionGroup>;

export interface AdminQuestionBankAnswer {
  id: string;
  answer_text: string;
  user_type_id: number | null;
  minimum_amount: number | null;
  maximum_amount: number | null;
  area: string | null;
  is_active: boolean;
}

export interface AdminQuestionBank {
  id: string;
  question_group_id: string;
  question_text: string;
  is_active: boolean;
  question_group: Pick<AdminQuestionGroup, "id" | "name">;
  answers: AdminQuestionBankAnswer[];
  show_order: number | null;
  order_id: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface AdminQuestionBankListResponse {
  status: "success";
  data: {
    data: AdminQuestionBank[];
    meta: PaginationMeta;
    permissions: AdminPermissions;
  };
}

export interface AdminOrderedQuestion {
  id: string;
  question_bank_id: string;
  show_order: number;
  is_active: boolean;
  question_bank: AdminQuestionBank;
  created_at: string;
  updated_at: string;
}

export interface AdminOrderedQuestionsResponse {
  status: "success";
  data: AdminOrderedQuestion[];
}

export interface AdminFeature {
  id: string;
  name: string;
  description: string;
  icon: string;
  color: string;
  status: 0 | 1;
}

export interface AdminSocialLink {
  id: string;
  social_title: string;
  url: string;
  hierarchy: number;
  icon: string;
  display: 1 | 2 | 3;
  color: string;
  size: string;
  status: 0 | 1;
}

export type AdminIconContentItem = AdminFeature | AdminSocialLink;
export type AdminIconContentListResponse =
  AdminListPayload<AdminIconContentItem>;

export interface AdminTrustedBrand {
  id: string;
  title: string;
  slug: string;
  photo: string;
  status: 0 | 1;
  created_at: string;
}

export interface AdminPartner {
  id: string;
  name: string;
  short_desc: string;
  logo: string;
  status: 0 | 1;
  created_at: string;
}

export type AdminBrandAssetItem = AdminTrustedBrand | AdminPartner;
export type AdminBrandAssetListResponse = AdminListPayload<AdminBrandAssetItem>;

export interface AdminReleaseNote {
  id: string;
  title: string;
  version_name: string;
  slug: string;
  details: string;
  status: 0 | 1;
  created_at: string;
}

export type AdminReleaseNoteListResponse = AdminListPayload<AdminReleaseNote>;

export interface AdminEmailTemplate {
  id: string;
  name: string;
  slug: string;
  email_subject: string;
  email_body: string;
  status: 0 | 1;
  created_at: string;
}

export interface AdminSmsTemplate {
  id: string;
  name: string;
  slug: string;
  sms_body: string;
  status: 0 | 1;
  created_at: string;
}

export type AdminMessageTemplateItem = AdminEmailTemplate | AdminSmsTemplate;
export type AdminMessageTemplateListResponse =
  AdminListPayload<AdminMessageTemplateItem>;
export type AdminFaqCategoryListResponse = AdminListPayload<AdminFaqCategory>;
export type AdminFaqListResponse = AdminListPayload<AdminFaq>;

export interface AdminMutationResponse<T> {
  status: boolean;
  data: T;
  message?: string;
}

export interface AdminProperty {
  id: string;
  name: string;
  address: string;
  city: string;
  price: number;
  status: string;
  image_url: string | null;
  agent: string;
  created_at: string;
}

export type AdminPropertyListResponse = AdminListPayload<AdminProperty>;

export interface AdminAdvertisement {
  id: string;
  title: string;
  type: number;
  approved_admin_status: number;
  image_url: string;
  destination_url: string;
  starts_at: string;
  ends_at: string;
  created_at: string;
  budget: number;
  remaining_balance: number;
  cpc: number;
  cpm: number;
  total_impressions: number;
  total_clicks: number;
  advertiser: { id: string; name: string; email: string };
  placement: { id: string; name: string; width: number; height: number };
}

export interface AdminAdvertisementListResponse {
  status: "success";
  data: { data: AdminAdvertisement[]; meta: PaginationMeta };
}

export interface AdminAdPlacement {
  id: string;
  name: string;
  slug: string;
  status: 0 | 1;
  created_at: string;
}

export interface AdminAdPlacementListResponse {
  status: "success";
  data: {
    data: AdminAdPlacement[];
    meta: PaginationMeta;
    permissions: AdminPermissions;
  };
}

export interface AdminAdSettingsResponse {
  status: "success";
  data: {
    data: { cpc_value: number; cpm_value: number };
    permissions: { edit: boolean };
  };
}

export interface AdminAdSettingsMutationResponse {
  status: "success";
  data: { cpc_value: number; cpm_value: number };
  message?: string;
}

export interface AdminFrontendMenuPosition {
  id: string;
  name: string;
  slug: string;
  serials: number;
  status: 0 | 1;
  created_at: string;
}

export type AdminFrontendMenuPositionListResponse =
  AdminListPayload<AdminFrontendMenuPosition>;

export interface AdminProfileQuestionAnswer {
  id: string;
  answer_text: string;
  sort_order: number;
}

export interface AdminProfileQuestion {
  id: string;
  title: string;
  status: 0 | 1;
  answers: AdminProfileQuestionAnswer[];
  created_at: string;
}

export interface AdminProfileQuestionListResponse {
  status: "success";
  data: {
    data: AdminProfileQuestion[];
    meta: PaginationMeta;
    permissions: AdminPermissions;
  };
}

export interface AdminVideoCategory {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  category_image: string | null;
  is_active: 0 | 1;
  created_at: string;
}

export interface AdminVideoCategoryListResponse {
  status: "success";
  data: {
    data: AdminVideoCategory[];
    meta: PaginationMeta;
    permissions: AdminPermissions;
  };
}

export interface AdminVideoAudience {
  id: 1 | 2 | 3;
  slug: "KAMAINA" | "INVESTOR" | "MILITARY";
  name: string;
}

export interface AdminVideo {
  id: string;
  channel_id: 1;
  title: string;
  duration: string;
  video_url: string;
  description: string;
  video_image: string | null;
  address: string | null;
  location: { latitude: number; longitude: number } | null;
  tags: Array<{ id: string; tag_title: string }>;
  tag_ids: string[];
  categories: Array<{ id: string; name: string }>;
  category_ids: string[];
  user_types: AdminVideoAudience[];
  user_type_ids: Array<1 | 2 | 3>;
  status_label: "Published" | "Draft";
  created_at: string;
  updated_at: string;
}

export interface AdminVideoListResponse {
  status: "success";
  data: {
    data: AdminVideo[];
    meta: PaginationMeta;
    permissions: AdminPermissions;
  };
}

export type AdminCmsContentResource =
  "events" | "news" | "portfolios" | "tutorials";

export interface AdminCmsContentCategory {
  id: string;
  title: string;
  slug: string;
}

export interface AdminCmsEventDetail {
  id: string;
  year_id: string;
  venue: string;
  start_date: string;
  end_date: string;
  status: 0 | 1;
  year: { id: string; year: string };
}

export interface AdminCmsContentItem {
  id: string;
  title: string;
  slug: string;
  category_id: string;
  cat_id: string;
  category: AdminCmsContentCategory;
  status: 0 | 1;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  photo?: string | null;
  thumbnail_image?: string | null;
  description?: string | null;
  news_dtl?: string | null;
  is_external?: 0 | 1;
  external_url?: string | null;
  on_headline?: 0 | 1;
  is_seo?: 0 | 1;
  client_name?: string | null;
  project_url?: string | null;
  completion_date?: string | null;
  technologies?: string | null;
  cover_photo?: string | null;
  embed_code?: string | null;
  details?: AdminCmsEventDetail[];
  og_title?: string;
  og_description?: string;
  og_image?: string;
  og_image_alt?: string;
  og_url?: string;
  og_type?: string;
  og_locale?: string;
  twitter_card?: string;
  twitter_title?: string;
  twitter_site?: string;
  twitter_description?: string;
  twitter_image?: string;
  twitter_image_alt?: string;
  twitter_creator?: string;
  keywords?: string;
  robots?: string;
  author?: string;
  publisher?: string;
  canonical?: string;
}

export type AdminCmsContentListResponse = AdminListPayload<AdminCmsContentItem>;

export interface AdminCmsContentCategoryResponse {
  status: boolean;
  data: AdminCmsContentCategory[];
}

export interface AdminSeoMeta {
  id: string;
  title: string;
  description: string;
  og_title: string;
  og_description: string;
  og_image: string;
  og_image_alt: string;
  og_url: string;
  og_type: string;
  og_locale: string;
  twitter_card: string;
  twitter_title: string;
  twitter_site: string;
  twitter_description: string;
  twitter_image: string;
  twitter_image_alt: string;
  twitter_creator: string;
  keywords: string;
  robots: string;
  author: string;
  publisher: string;
  canonical: string;
  slug: string;
  status: 0 | 1;
  created_at: string;
}

export type AdminSeoMetaListResponse = AdminListPayload<AdminSeoMeta>;

export interface AdminEmailSubscriber {
  id: string;
  email: string;
  subscribed_at: string;
  expires_at: string | null;
  is_active: 0 | 1;
}

export interface AdminEmailSubscriberListResponse {
  status: true;
  data: {
    data: AdminEmailSubscriber[];
    meta: PaginationMeta;
  };
}

export interface AdminFeedbackImage {
  id: string;
  url: string;
  sort_order: number;
}

export interface AdminFeedback {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  created_at: string;
  images: AdminFeedbackImage[];
}

export interface AdminFeedbackListResponse {
  status: true;
  data: {
    data: AdminFeedback[];
    meta: PaginationMeta;
  };
}

export interface AdminPackageDetail {
  detail_title: string;
  description: string;
  order: number;
}

export interface AdminPackage {
  id: string;
  title: string;
  slug: string;
  stripe_product_type: "recurring" | "one_time";
  duration_in_days: number;
  package_for: 1 | 2 | 3;
  user_types: string[];
  price: number;
  interval: "MONTHLY" | "ANNUAL";
  trial_days: number;
  details: AdminPackageDetail[];
  status: 0 | 1;
}

export interface AdminPackageListResponse {
  status: "success";
  data: {
    data: AdminPackage[];
    meta: PaginationMeta;
    permissions: AdminPermissions;
  };
}

export interface AdminPackageMutationResponse {
  status: "success";
  data: AdminPackage;
  message?: string;
}

export interface AdminSubscription {
  id: string;
  user: { id: string; name: string; email: string };
  package: AdminPackage;
  status: string;
  provider: string | null;
  current_period_start: string;
  current_period_end: string;
  cancel_at_period_end: boolean;
  created_at: string;
}

export type AdminSubscriptionListResponse = AdminListPayload<AdminSubscription>;

export interface AdminPlanFeature {
  id?: string;
  feature: string;
  description: string;
  is_included: 0 | 1;
}

export interface AdminPlanPrice {
  id?: string;
  billing_cycle: "monthly" | "yearly";
  price: number;
  discount: number;
  final_price: number;
}

export interface AdminPlan {
  id: string;
  slug: string;
  name: string;
  description: string;
  status: 0 | 1;
  features: AdminPlanFeature[];
  prices: AdminPlanPrice[];
}

export type AdminPlanListResponse = AdminListPayload<AdminPlan>;

export interface AdminPlanMutationResponse {
  status: boolean | "success";
  data: AdminPlan;
  message?: string;
}

export interface AdminPaymentGateway {
  id: string;
  name: string;
  param: Record<string, string>;
  status: 0 | 1;
}

export type AdminPaymentGatewayListResponse =
  AdminListPayload<AdminPaymentGateway>;

export interface AdminPaymentGatewayMutationResponse {
  status: boolean;
  data: AdminPaymentGateway;
  message?: string;
}

export interface AdminPaymentInvoiceDetails {
  customer_email: string | null;
  invoice_number: string | null;
  invoice_pdf: string | null;
  hosted_invoice_url: string | null;
  created: string;
}

export interface AdminPayment {
  id: string;
  user_id: string;
  user: { id: string; name: string; email: string };
  amount: number;
  currency: string;
  status: "paid" | "pending" | "failed" | "refunded";
  stripe_invoice_id: string | null;
  stripe_invoice_details: AdminPaymentInvoiceDetails | null;
  created_at: string;
}

export type AdminPaymentListResponse = AdminListPayload<AdminPayment>;

export interface AdminMenuTreeItem {
  id: string;
  node_name: string;
  route_name: string | null;
  route_location: string | null;
  pid: string | number;
  icon: string;
  serials: number;
  status: 0 | 1;
  created_at: string;
  updated_at: string;
  menus: AdminMenuTreeItem[];
}

export interface AdminMenuTreeResponse {
  status: true;
  data: { data: AdminMenuTreeItem[] };
}

export interface FrontendMenuTreeItem {
  id: string;
  position_id: string;
  menu_name: string;
  path: string;
  external_url: string | null;
  sgv_icon: string | null;
  linktype: "internal" | "external";
  icon: string;
  img: string | null;
  pid: string | number;
  serials: number;
  status: 0 | 1;
  created_at: string;
  updated_at: string;
  child: FrontendMenuTreeItem[];
}

export interface FrontendMenuTreeResponse {
  status: true;
  data: { data: FrontendMenuTreeItem[] };
}
