export const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api";

export function formatVersion(version?: string | null): string {
  const trimmed = (version || "").trim();
  if (!trimmed) return "v1.0";
  return /^v/i.test(trimmed) ? trimmed : `v${trimmed}`;
}

export function normalizeImageUrl(url?: string | null): string {
  const trimmed = (url || "").trim();
  if (!trimmed) return "";
  const driveFileMatch = trimmed.match(/drive\.google\.com\/(?:file\/(?:u\/\d+\/)?d|d)\/([a-zA-Z0-9_-]+)/i);
  if (driveFileMatch?.[1]) {
    return `https://lh3.googleusercontent.com/d/${driveFileMatch[1]}=s0`;
  }
  const driveIdMatch = trimmed.match(/(?:drive\.google\.com|drive\.usercontent\.google\.com)\/(?:uc|open|thumbnail|download)\b[^#]*?[?&]id=([a-zA-Z0-9_-]+)/i);
  if (driveIdMatch?.[1]) {
    return `https://lh3.googleusercontent.com/d/${driveIdMatch[1]}=s0`;
  }
  const lh3BareMatch = trimmed.match(/^https?:\/\/lh3\.googleusercontent\.com\/d\/([a-zA-Z0-9_-]+)$/i);
  if (lh3BareMatch?.[1]) {
    return `https://lh3.googleusercontent.com/d/${lh3BareMatch[1]}=s0`;
  }
  const ghBlobMatch = trimmed.match(/^https?:\/\/github\.com\/([^/]+)\/([^/]+)\/blob\/([^/]+)\/(.+)$/i);
  if (ghBlobMatch) {
    return `https://cdn.jsdelivr.net/gh/${ghBlobMatch[1]}/${ghBlobMatch[2]}@${ghBlobMatch[3]}/${ghBlobMatch[4]}`;
  }
  if (/^(https?:\/\/|\/(?!\/))/i.test(trimmed)) {
    return trimmed;
  }
  return "";
}

export type Category = {
  id: number;
  name: string;
  slug: string;
  description: string;
  icon: string;
  asset_count?: number;
};

export type Preview3DInterior = {
  label: string;
  url: string;
};

export type Preview3DVariant = {
  id: string;
  label: string;
  group?: string;
  mode?: "glb" | "turntable" | "panorama";
  glb_url?: string;
  poster_url?: string;
  camera_orbit?: string;
  interior_target?: string;
  panorama_url?: string;
  interior_panoramas?: Preview3DInterior[];
  turntable_frames?: string[];
};

export type Asset = {
  id: number;
  title: string;
  slug: string;
  category: Category;
  short_description: string;
  description?: string;
  simulator_type: "MSTS" | "OPEN_RAILS" | "BOTH";
  version: string;
  file_size: string;
  original_price: string;
  price: string;
  base_price?: string;
  deal_is_open?: boolean;
  deal_title?: string;
  deal_badge?: string;
  deal_status_text?: string;
  deal_starts_at?: string | null;
  deal_ends_at?: string | null;
  discount_percent?: number;
  savings_amount?: string;
  is_free: boolean;
  is_published?: boolean;
  is_featured: boolean;
  is_upcoming?: boolean;
  coming_soon_banner_title?: string;
  coming_soon_message?: string;
  coming_soon_button_text?: string;
  coming_soon_badge?: string;
  coming_soon_status_text?: string;
  release_date?: string | null;
  early_access_enabled?: boolean;
  early_access_starts_at?: string | null;
  early_access_ends_at?: string | null;
  is_early_access_active?: boolean;
  early_access_has_access?: boolean;
  early_access_has_discount?: boolean;
  early_access_discount_percent?: number;
  early_access_price?: string;
  early_access_badge?: string;
  early_access_message?: string;
  early_access_required_assets?: number[];
  early_access_required_asset_titles?: string[];
  user_is_eligible?: boolean;
  user_can_access_early?: boolean;
  user_early_access_pending?: boolean;
  user_has_early_discount?: boolean;
  user_effective_price?: string;
  user_discount_percent?: number;
  prebooking_enabled?: boolean;
  prebooking_price?: string | null;
  prebooking_badge?: string;
  prebooking_message?: string;
  prebooking_starts_at?: string | null;
  prebooking_ends_at?: string | null;
  prebooking_download_unlock_at?: string | null;
  prebooking_downloads_unlocked?: boolean;
  prebooking_slots?: number;
  prebooking_count?: number;
  user_has_prebooked?: boolean;
  prebooking_downloads_ready?: boolean;
  thumbnail?: string;
  thumbnail_url?: string;
  gallery_image_urls?: string;
  media_gallery_urls?: string;
  has_file?: boolean;
  has_paid_update?: boolean;
  update_price?: string;
  paid_update_version?: string;
  update_notes?: string;
  user_requires_update?: boolean;
  distribution_stopped?: boolean;
  distribution_stopped_reason?: string;
  distribution_stopped_message?: string;
  distribution_stop_downloads?: boolean;
  festival_price?: string | null;
  regular_price?: string;
  festival_offer_active?: boolean;
  festival_badge?: string | null;
  festival_ends_at?: string | null;
  festival_discount_percent?: number;
  user_festival_offer_active?: boolean;
  preview_video_url?: string;
  requirements?: string;
  installation_steps?: string;
  changelog?: string;
  manual_url?: string;
  manual_content?: string;
  download_count: number;
  average_rating: number;
  review_count: number;
  can_download?: boolean;
  board_template?: {
    id: string;
    name: string;
    category?: string;
    price?: string | number;
    is_paid?: boolean;
    target_texture_name?: string;
    is_bundled_free?: boolean;
    allow_separate_purchase?: boolean;
  } | null;
  board_template_id?: string | null;
  bundle_board_template_free?: boolean;
  allow_separate_board_purchase?: boolean;
  addons?: AssetFeatureAddon[];
  bundle_price?: string;
  user_owns_base?: boolean;
  festival_offer_enabled?: boolean;
  is_combo_pack?: boolean;
  combo_pass_type?: "COMBO" | "PASS";
  combo_items?: number[];
  combo_board_templates?: string[];
  combo_include_addons?: boolean;
  combo_include_board_templates?: boolean;
  combo_auto_grant_future_items?: boolean;
  combo_prorate_owned?: boolean;
  combo_proration_mode?: "NONE" | "REMAINING_VALUE_PERCENT" | "COUNT_SPLIT";
  combo_remaining_discount_percent?: number;
  combo_min_prorated_price?: string;
  combo_unowned_value?: string;
  combo_owned_value?: string;
  combo_max_buyers?: number;
  combo_manual_remaining_enabled?: boolean;
  combo_manual_remaining_slots?: number | null;
  combo_starts_at?: string | null;
  combo_ends_at?: string | null;
  combo_audience?: "ALL" | "EXISTING_ONLY" | "NEW_ONLY";
  combo_existing_rule?: "ANY_PURCHASE" | "ANY_PACK_ITEM" | "SPECIFIC_ASSETS";
  combo_required_assets?: number[];
  combo_required_asset_titles?: string[];
  combo_existing_user_price?: string | null;
  combo_sold_count?: number;
  combo_slots_remaining?: number | null;
  combo_real_slots_remaining?: number | null;
  combo_user_qualifies_existing?: boolean;
  combo_existing_user_price_applied?: boolean;
  combo_buy_blocked_reason?: string;
  combo_items_summary?: Array<{
    id: number;
    title: string;
    slug: string;
    version: string;
    price: string;
    thumbnail?: string;
    simulator_type: "MSTS" | "OPEN_RAILS" | "BOTH";
    is_upcoming: boolean;
    release_date?: string | null;
    already_owned?: boolean;
    can_download?: boolean;
    board_template?: { id: string; name: string } | null;
  }>;
  combo_total_value?: string;
  combo_savings_amount?: string;
  combo_proration_discount?: string;
  combo_owned_count?: number;
  has_3d_preview?: boolean;
  preview_3d_models?: Preview3DVariant[];
  created_at?: string;
  images?: Array<{ id: number; image?: string | null; alt_text: string; sort_order: number }>;
  updates?: Array<{ id: number; version: string; changelog: string; created_at: string }>;
  reviews?: Array<{
    id: number;
    rating: number;
    comment: string;
    created_at: string;
    user?: { username: string };
    admin_reply?: string;
    replied_at?: string;
    replied_by_name?: string;
  }>;
};

export type AssetFeatureAddon = {
  id: number;
  asset: number;
  title: string;
  slug: string;
  version: string;
  badge?: string;
  short_description: string;
  description?: string;
  upgrade_price: string;
  bundle_price_addition: string;
  file_size?: string;
  is_active: boolean;
  is_unlocked?: boolean;
  has_download_file?: boolean;
  created_at?: string;
  updated_at?: string;
};

export type CurrentUser = {
  id: number;
  username: string;
  email: string;
  first_name: string;
  last_name: string;
  phone_number?: string;
  is_staff: boolean;
  is_active: boolean;
  date_joined?: string;
  special_access?: {
    id?: number;
    is_all_access_free: boolean;
    expires_at?: string | null;
    granted_assets?: number[];
    granted_asset_titles?: string[];
    granted_board_templates?: string[];
    granted_board_template_names?: string[];
  } | null;
};

export type SiteSettings = {
  hero_image_url: string;
  hero_slideshow_urls: string;
  hero_image_alt: string;
  popup_enabled: boolean;
  popup_title: string;
  popup_message: string;
  popup_button_text: string;
  popup_button_url: string;
  scroller_enabled: boolean;
  scroller_message: string;
  maintenance_mode?: boolean;
  maintenance_title?: string;
  maintenance_message?: string;
  maintenance_estimated_end?: string;
  maintenance_bypass_token?: string;
  desktop_app_download_url?: string;
  desktop_app_version?: string;
  desktop_app_enabled?: boolean;
  board_studio_enabled?: boolean;
  enable_3d_viewer?: boolean;
  festival_theme_enabled?: boolean;
  festival_theme_type?: "ANNIVERSARY" | "DIWALI" | "PONGAL" | "CHRISTMAS" | "NEW_YEAR" | "INDEPENDENCE_DAY" | "CUSTOM";
  festival_title?: string;
  festival_subtitle?: string;
  festival_badge?: string;
  festival_button_text?: string;
  festival_button_url?: string;
  festival_effect?: "confetti" | "sparkles" | "snow" | "fireworks" | "diyas" | "skyshots" | "none";
  festival_banner_image?: string;
  festival_discount_percent?: number;
  festival_announcement_bar?: boolean;
  festival_popup_card?: boolean;
  festival_schedule_enabled?: boolean;
  festival_starts_at?: string | null;
  festival_ends_at?: string | null;
  festival_apply_discount_to_prices?: boolean;
  active_festival_schedule_id?: number | null;
  active_festival_name?: string | null;
  upcoming_festival?: {
    schedule_id?: number | null;
    name: string;
    title: string;
    badge: string;
    theme_type: string;
    discount_percent: number;
    starts_at: string | null;
    ends_at: string | null;
  } | null;
  server_time?: string;
  special_access_email_subject?: string;
  special_access_email_heading?: string;
  special_access_email_body?: string;
  special_access_email_footer?: string;
  updated_at?: string;
};

export const fallbackSiteSettings: SiteSettings = {
  hero_image_url: "",
  hero_slideshow_urls: "",
  hero_image_alt: "MSTS-GJS Production Store railway asset preview",
  popup_enabled: false,
  popup_title: "Welcome to MSTS-GJS Production Store",
  popup_message: "",
  popup_button_text: "Browse assets",
  popup_button_url: "/assets",
  scroller_enabled: false,
  scroller_message: "",
  maintenance_mode: false,
  maintenance_title: "System Under Scheduled Maintenance",
  maintenance_message: "We are currently upgrading server systems and performing essential depot maintenance. We'll be back online shortly!",
  maintenance_estimated_end: "Expected to return shortly",
  maintenance_bypass_token: "",
  desktop_app_download_url: "https://github.com/gjs24/msts-gjs-desktop-releases/releases/download/v1.0.0/MSTS-GJS.Production.Store.Setup.1.0.0.exe",
  desktop_app_version: "1.0.0",
  desktop_app_enabled: false,
  board_studio_enabled: true,
  enable_3d_viewer: false,
  festival_theme_enabled: false,
  festival_theme_type: "ANNIVERSARY",
  festival_title: "🎉 Celebrating 1 Year of MSTS-GJS Production Store!",
  festival_subtitle: "Thank you to our Indian Railways simulation community for 1 year of amazing support! Explore exclusive anniversary addons & special offers.",
  festival_badge: "1st Year Anniversary",
  festival_button_text: "Explore Anniversary Specials",
  festival_button_url: "/assets",
  festival_effect: "confetti",
  festival_banner_image: "",
  festival_discount_percent: 0,
  festival_announcement_bar: true,
  festival_popup_card: false,
  festival_schedule_enabled: false,
  festival_starts_at: null,
  festival_ends_at: null,
  festival_apply_discount_to_prices: true,
  special_access_email_subject: "🎉 You've Received VIP Special Access - MSTS-GJS Production Store",
  special_access_email_heading: "VIP Special Access Granted",
  special_access_email_body:
    "Great news! You have been granted exclusive Special Access on MSTS-GJS Production Store. You now have complimentary access to download premium Indian Railways train packs and simulator addons with VIP privileges. Log in to your account and explore the depot!",
  special_access_email_footer: "Happy Simulating! — MSTS-GJS Production Team",
};

export const AUTH_CHANGE_EVENT = "gjs_auth_change";

export function emitAuthChange() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(AUTH_CHANGE_EVENT));
  }
}

export function getStoredUser(): CurrentUser | null {
  if (typeof window === "undefined") return null;
  const raw = localStorage.getItem("currentUser");
  if (!raw) return null;
  try {
    return JSON.parse(raw) as CurrentUser;
  } catch {
    localStorage.removeItem("currentUser");
    return null;
  }
}

export function isLoggedIn(): boolean {
  if (typeof window === "undefined") return false;
  return Boolean(localStorage.getItem("accessToken"));
}

export function setStoredUser(user: CurrentUser | null) {
  if (typeof window === "undefined") return;
  if (user) {
    localStorage.setItem("currentUser", JSON.stringify(user));
    if (user.phone_number) {
      localStorage.setItem("gjs_customer_phone", user.phone_number.replace(/\D/g, "").slice(-10));
    }
  } else {
    localStorage.removeItem("currentUser");
    localStorage.removeItem("gjs_customer_phone");
  }
  emitAuthChange();
}

export function clearAuth() {
  if (typeof window === "undefined") return;
  localStorage.removeItem("accessToken");
  localStorage.removeItem("refreshToken");
  localStorage.removeItem("currentUser");
  localStorage.removeItem("gjs_customer_phone");
  emitAuthChange();
}


export type FestivalAssetPrice = {
  id?: number;
  asset: number;
  asset_title?: string;
  asset_slug?: string;
  asset_regular_price?: string;
  asset_original_price?: string | null;
  asset_is_free?: boolean;
  festival_price: string | null;
  is_included: boolean;
};

export type FestivalSchedule = {
  id: number;
  name: string;
  is_active: boolean;
  starts_at: string;
  ends_at: string;
  priority: number;
  theme_type: string;
  title: string;
  subtitle: string;
  badge: string;
  button_text: string;
  button_url: string;
  effect: string;
  banner_image: string;
  discount_percent: number;
  apply_discount_to_prices: boolean;
  announcement_bar: boolean;
  popup_card: boolean;
  status_label?: "live" | "upcoming" | "ended" | "paused";
  asset_prices: FestivalAssetPrice[];
  created_at?: string;
  updated_at?: string;
};

export async function apiGet<T>(path: string): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, { next: { revalidate: 60 } });
  if (!res.ok) throw new Error(`API request failed: ${path}`);
  return res.json();
}

export async function apiGetFresh<T>(path: string): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, { cache: "no-store" });
  if (!res.ok) throw new Error(`API request failed: ${path}`);
  return res.json();
}

export const fallbackCategories: Category[] = [
  { id: 1, name: "Trains", slug: "trains", description: "Locomotives, coaches, and consists", icon: "Train" },
  { id: 2, name: "Routes", slug: "routes", description: "Playable route packs", icon: "Map" },
  { id: 3, name: "Sounds", slug: "sounds", description: "Horn, engine, and rail audio", icon: "AudioLines" },
  { id: 4, name: "Cab Views", slug: "cab-views", description: "Cab panels and driving views", icon: "PanelTop" },
  { id: 5, name: "Textures", slug: "textures", description: "Liveries and scenery textures", icon: "Palette" },
  { id: 6, name: "Free Downloads", slug: "free-downloads", description: "Free assets for logged-in users", icon: "Download" },
  { id: 7, name: "Premium Downloads", slug: "premium-downloads", description: "Paid GJS Production packs", icon: "BadgeIndianRupee" },
  { id: 8, name: "Nameboard", slug: "nameboard", description: "Coach and locomotive LED dot-matrix destination nameboards & board templates", icon: "LayoutTemplate" },
  { id: 9, name: "Combo & Pass", slug: "combo-pass", description: "Discounted multi-product bundles and Season / VIP Passes", icon: "Layers" }
];

export const fallbackAssets: Asset[] = [
  {
    id: 1,
    title: "GJS WDM-3A Diesel Locomotive Pack",
    slug: "gjs-wdm-3a-diesel-locomotive-pack",
    category: fallbackCategories[0],
    short_description: "Premium Indian diesel locomotive with detailed textures and Open Rails tuning.",
    description: "A cinematic locomotive asset pack for MSTS and Open Rails with multiple liveries, tuned physics, cab references, and activities.",
    simulator_type: "BOTH",
    version: "2.1.0",
    file_size: "485 MB",
    original_price: "499.00",
    price: "349.00",
    discount_percent: 30,
    savings_amount: "150.00",
    is_free: false,
    is_published: true,
    is_featured: true,
    is_upcoming: false,
    download_count: 1240,
    average_rating: 4.8,
    review_count: 42,
    requirements: "MSTS Bin recommended. Open Rails latest stable build for OR physics.",
    installation_steps: "Extract the archive into your simulator folder and follow the included install notes.",
    changelog: "Improved cab alignment, updated textures, and refined engine physics."
  },
  {
    id: 2,
    title: "Konkan Coastal Route Demo",
    slug: "konkan-coastal-route-demo",
    category: fallbackCategories[1],
    short_description: "Free route demo with coastal scenery, tunnels, and monsoon ambience.",
    description: "A compact route demo with tunnels, bridges, scenic coastal sections, and starter activities.",
    simulator_type: "OPEN_RAILS",
    version: "1.0.0",
    file_size: "720 MB",
    original_price: "0.00",
    price: "0.00",
    discount_percent: 0,
    savings_amount: "0.00",
    is_free: true,
    is_published: true,
    is_featured: true,
    is_upcoming: false,
    download_count: 3580,
    average_rating: 4.6,
    review_count: 87
  },
  {
    id: 3,
    title: "Indian Rail Horn and Track Sound Suite",
    slug: "indian-rail-horn-and-track-sound-suite",
    category: fallbackCategories[2],
    short_description: "Layered horn, engine idle, brake, flange, and track ambience sound pack.",
    simulator_type: "BOTH",
    version: "1.4.2",
    file_size: "160 MB",
    original_price: "199.00",
    price: "149.00",
    discount_percent: 25,
    savings_amount: "50.00",
    is_free: false,
    is_published: true,
    is_featured: false,
    is_upcoming: false,
    download_count: 860,
    average_rating: 4.5,
    review_count: 25
  }
];

function filterFallbackAssets(path: string) {
  const [, queryString = ""] = path.split("?");
  const params = new URLSearchParams(queryString);
  const search = params.get("search")?.trim().toLowerCase();
  const category = params.get("category")?.trim();
  const simulator = params.get("simulator_type")?.trim();
  const price = params.get("price")?.trim();
  const version = params.get("version")?.trim().toLowerCase();

  return fallbackAssets.filter((asset) => {
    const matchesSearch = !search || [
      asset.title,
      asset.short_description,
      asset.description,
      asset.category?.name,
      asset.category?.slug,
      asset.simulator_type
    ].filter(Boolean).join(" ").toLowerCase().includes(search);
    const matchesCategory = !category || asset.category?.slug === category;
    const matchesSimulator = !simulator || asset.simulator_type === simulator || asset.simulator_type === "BOTH";
    const matchesPrice = !price || (price === "free" ? asset.is_free : price === "premium" ? !asset.is_free : true);
    const matchesVersion = !version || asset.version.toLowerCase().includes(version);

    return matchesSearch && matchesCategory && matchesSimulator && matchesPrice && matchesVersion;
  });
}

export async function getAssets(path = "/assets/") {
  try {
    return await apiGet<Asset[]>(path);
  } catch {
    return filterFallbackAssets(path);
  }
}

export async function getCategories() {
  try {
    return await apiGet<Category[]>("/categories/");
  } catch {
    return fallbackCategories;
  }
}

export async function getSiteSettings() {
  try {
    return await apiGetFresh<SiteSettings>("/site-settings/");
  } catch {
    return fallbackSiteSettings;
  }
}

export type CommunityStats = {
  total_simmers: number;
  monthly_new_simmers: number;
  total_downloads: number;
  monthly_downloads: number;
  total_addons: number;
  review_count?: number;
  community_rating: number;
  satisfaction_rate: number;
};

export async function getCommunityStats(): Promise<CommunityStats> {
  try {
    return await apiGet<CommunityStats>("/community-stats/");
  } catch {
    return {
      total_simmers: 0,
      monthly_new_simmers: 0,
      total_downloads: 0,
      monthly_downloads: 0,
      total_addons: 0,
      review_count: 0,
      community_rating: 5.0,
      satisfaction_rate: 100,
    };
  }
}

export async function verifyMaintenanceBypass(token: string): Promise<boolean> {
  if (!token) return false;
  try {
    const res = await fetch(`${API_URL}/verify-maintenance-bypass/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token: token.trim() }),
      cache: "no-store",
    });
    return res.ok;
  } catch {
    return false;
  }
}

export function hasOffer(asset: Pick<Asset, "is_free" | "original_price" | "price" | "discount_percent">) {
  return !asset.is_free && Number(asset.original_price) > Number(asset.price) && Number(asset.discount_percent || 0) > 0;
}

export function priceLabel(asset: Pick<Asset, "is_free" | "price">) {
  return asset.is_free ? "Free" : `₹${asset.price}`;
}
