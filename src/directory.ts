/**
 * Known services: a cancel page and a usual trial length for each.
 * This is a plain list in the app. Nothing is fetched, and nothing leaves the phone.
 */

export type SubscriptionCategory =
  | "streaming"
  | "ai"
  | "productivity"
  | "design"
  | "cloud"
  | "gaming"
  | "shopping"
  | "fitness";

export interface ServiceTemplate {
  name: string;
  category: SubscriptionCategory;
  /** Usual free trial length. 0 = rarely offers a trial. */
  defaultTrialDays: number;
  defaultCycle: "monthly" | "yearly";
  cancelUrl: string;
  cancelNote?: string;
}

export const SERVICE_DIRECTORY: Record<string, ServiceTemplate> = {
  netflix: { name: "Netflix", category: "streaming", defaultTrialDays: 0, defaultCycle: "monthly", cancelUrl: "https://www.netflix.com/cancelplan", cancelNote: "Sign in on a browser. You cannot always cancel inside the mobile app." },
  spotify: { name: "Spotify Premium", category: "streaming", defaultTrialDays: 30, defaultCycle: "monthly", cancelUrl: "https://support.spotify.com/article/cancel-premium/", cancelNote: "Cancel under Account > Your plan. If Apple or Google billed you, cancel there." },
  youtube_premium: { name: "YouTube Premium", category: "streaming", defaultTrialDays: 30, defaultCycle: "monthly", cancelUrl: "https://www.youtube.com/paid_memberships", cancelNote: "If Apple or Google Play billed you, cancel in the store settings." },
  amazon_prime: { name: "Amazon Prime", category: "shopping", defaultTrialDays: 30, defaultCycle: "yearly", cancelUrl: "https://www.amazon.in/gp/primecentral", cancelNote: "Tap Manage Membership > Update, cancel and more > End Membership." },
  disney_plus_hotstar: { name: "Disney+ / JioHotstar", category: "streaming", defaultTrialDays: 0, defaultCycle: "monthly", cancelUrl: "https://www.hotstar.com/in/mypage", cancelNote: "Cancel auto-renewal under My Space > Help and Settings > Subscription." },
  apple_music: { name: "Apple Music", category: "streaming", defaultTrialDays: 30, defaultCycle: "monthly", cancelUrl: "https://apps.apple.com/account/subscriptions", cancelNote: "On iPhone or iPad: Settings > Your Name > Subscriptions." },
  apple_tv_plus: { name: "Apple TV+", category: "streaming", defaultTrialDays: 7, defaultCycle: "monthly", cancelUrl: "https://apps.apple.com/account/subscriptions" },
  crunchyroll: { name: "Crunchyroll", category: "streaming", defaultTrialDays: 7, defaultCycle: "monthly", cancelUrl: "https://www.crunchyroll.com/account/membership" },
  audible: { name: "Audible", category: "streaming", defaultTrialDays: 30, defaultCycle: "monthly", cancelUrl: "https://www.audible.in/account/overview", cancelNote: "Use a browser. The app hides the cancel button." },
  twitch_turbo: { name: "Twitch Turbo", category: "streaming", defaultTrialDays: 0, defaultCycle: "monthly", cancelUrl: "https://www.twitch.tv/subscriptions" },
  chatgpt_plus: { name: "ChatGPT Plus", category: "ai", defaultTrialDays: 0, defaultCycle: "monthly", cancelUrl: "https://chatgpt.com/#settings/Subscription", cancelNote: "Settings > Billing > Cancel plan on the web. If a store billed you, cancel there." },
  claude_pro: { name: "Claude Pro", category: "ai", defaultTrialDays: 0, defaultCycle: "monthly", cancelUrl: "https://claude.ai/settings/billing" },
  perplexity_pro: { name: "Perplexity Pro", category: "ai", defaultTrialDays: 7, defaultCycle: "monthly", cancelUrl: "https://www.perplexity.ai/settings/account" },
  midjourney: { name: "Midjourney", category: "ai", defaultTrialDays: 0, defaultCycle: "monthly", cancelUrl: "https://www.midjourney.com/account", cancelNote: "Open Manage Subscription and tap Cancel Plan." },
  github_copilot: { name: "GitHub Copilot", category: "ai", defaultTrialDays: 30, defaultCycle: "monthly", cancelUrl: "https://github.com/settings/copilot" },
  cursor_pro: { name: "Cursor Pro", category: "ai", defaultTrialDays: 14, defaultCycle: "monthly", cancelUrl: "https://www.cursor.com/settings" },
  adobe_cc: { name: "Adobe Creative Cloud", category: "design", defaultTrialDays: 7, defaultCycle: "monthly", cancelUrl: "https://account.adobe.com/plans", cancelNote: "Check for an early cancel fee on a yearly plan that bills each month." },
  canva_pro: { name: "Canva Pro", category: "design", defaultTrialDays: 30, defaultCycle: "monthly", cancelUrl: "https://www.canva.com/settings/billing-and-teams", cancelNote: "Settings > Billing and plans > Request cancellation." },
  figma_pro: { name: "Figma Professional", category: "design", defaultTrialDays: 0, defaultCycle: "monthly", cancelUrl: "https://www.figma.com/files/team", cancelNote: "Open Team > Admin > Settings tab > Cancel plan." },
  capcut_pro: { name: "CapCut Pro", category: "design", defaultTrialDays: 7, defaultCycle: "monthly", cancelUrl: "https://play.google.com/store/account/subscriptions", cancelNote: "Most people pay through Google Play or the App Store." },
  notion_plus: { name: "Notion Plus", category: "productivity", defaultTrialDays: 14, defaultCycle: "monthly", cancelUrl: "https://www.notion.so/my-account", cancelNote: "Settings and members > Billing > Change plan > Downgrade to Free." },
  microsoft_365: { name: "Microsoft 365", category: "productivity", defaultTrialDays: 30, defaultCycle: "yearly", cancelUrl: "https://account.microsoft.com/services" },
  grammarly: { name: "Grammarly Premium", category: "productivity", defaultTrialDays: 7, defaultCycle: "monthly", cancelUrl: "https://account.grammarly.com/subscription" },
  linkedin_premium: { name: "LinkedIn Premium", category: "productivity", defaultTrialDays: 30, defaultCycle: "monthly", cancelUrl: "https://www.linkedin.com/mypreferences/d/manage-subscription" },
  duolingo_super: { name: "Duolingo Super", category: "productivity", defaultTrialDays: 14, defaultCycle: "yearly", cancelUrl: "https://www.duolingo.com/settings/account", cancelNote: "If you paid on a phone, cancel in Google Play or Apple Subscriptions." },
  google_one: { name: "Google One", category: "cloud", defaultTrialDays: 30, defaultCycle: "monthly", cancelUrl: "https://one.google.com/settings", cancelNote: "Settings > Cancel membership, or Google Play Subscriptions." },
  icloud_plus: { name: "iCloud+", category: "cloud", defaultTrialDays: 0, defaultCycle: "monthly", cancelUrl: "https://apps.apple.com/account/subscriptions", cancelNote: "On iPhone: Settings > Your Name > iCloud > Manage Account Storage." },
  dropbox_plus: { name: "Dropbox Plus", category: "cloud", defaultTrialDays: 30, defaultCycle: "monthly", cancelUrl: "https://www.dropbox.com/account/plan" },
  xbox_game_pass: { name: "Xbox Game Pass", category: "gaming", defaultTrialDays: 14, defaultCycle: "monthly", cancelUrl: "https://account.microsoft.com/services", cancelNote: "Tap Manage next to Game Pass > Cancel subscription." },
  playstation_plus: { name: "PlayStation Plus", category: "gaming", defaultTrialDays: 0, defaultCycle: "monthly", cancelUrl: "https://store.playstation.com/subscriptions" },
};

/** Where a store keeps the list of subscriptions on a phone. */
export const PLAY_SUBSCRIPTIONS = "https://play.google.com/store/account/subscriptions";
export const APPLE_SUBSCRIPTIONS = "https://apps.apple.com/account/subscriptions";

/** Chips on the Home tab: the services people add most. */
export const QUICK_ADD: string[] = [
  "chatgpt_plus",
  "spotify",
  "netflix",
  "amazon_prime",
  "youtube_premium",
  "claude_pro",
  "canva_pro",
  "icloud_plus",
  "notion_plus",
  "google_one",
];

function tidy(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, "");
}

/**
 * Match a typed or pasted name to a known service.
 * "Netflix Premium" finds Netflix. A very short word finds nothing.
 */
export function findServiceTemplate(input: string): ServiceTemplate | undefined {
  const key = tidy(input);
  if (key.length < 3) return undefined;

  for (const [slug, service] of Object.entries(SERVICE_DIRECTORY)) {
    if (key === tidy(slug) || key === tidy(service.name)) return service;
  }

  let best: { service: ServiceTemplate; weight: number } | undefined;
  for (const [slug, service] of Object.entries(SERVICE_DIRECTORY)) {
    for (const candidate of [tidy(slug), tidy(service.name)]) {
      if (candidate.length < 3) continue;
      if (!key.includes(candidate) && !candidate.includes(key)) continue;
      if (best && best.weight >= candidate.length) continue;
      best = { service, weight: candidate.length };
    }
  }
  return best?.service;
}

/** Template for a directory slug, for the quick-add chips. */
export function templateFor(slug: string): ServiceTemplate | undefined {
  return SERVICE_DIRECTORY[slug];
}

/** The cancel page saved on an entry, or the one from the directory. */
export function cancelUrlFor(name: string, saved?: string): string | undefined {
  if (saved && /^https:\/\//i.test(saved)) return saved;
  return findServiceTemplate(name)?.cancelUrl;
}

export function cancelNoteFor(name: string, saved?: string): string | undefined {
  if (saved) return saved;
  return findServiceTemplate(name)?.cancelNote;
}
