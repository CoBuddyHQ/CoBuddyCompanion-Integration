/**
 * Centralized Admin Configuration Values — CoBuddy Companion App
 * Live-synced from Admin Panel via /master-data and /companion/config.
 */
import { useEffect, useState } from 'react';

export interface CompanionCityItem {
  id: string;
  cityCode: string;
  name: string;
  state?: string;
  serviceHoursOpen?: string;
  serviceHoursClose?: string;
  areas: Array<{ id: string; name: string }>;
}

export interface CompanionPolicyDoc {
  id: string;
  docKey: string;
  type?: string;
  version: string;
  title: string;
  content: string;
  effectiveOn?: string;
  updatedAt?: string;
}

export const AdminConfig = {
  version: 0,
  serviceHours: { start: '08:00', end: '23:00' },
  safety: { sosHoldToTriggerSeconds: 3 },
  refundTiers: [
    { code: 'tier_48h', label: '48+ hrs notice', refundPercent: 100 },
    { code: 'tier_24_48h', label: '24-48 hrs notice', refundPercent: 50 },
    { code: 'tier_lt_24h', label: 'Less than 24 hrs notice', refundPercent: 0 },
  ],
  communicationStyles: [
    { code: 'chatty', label: 'Chatty', icon: 'chat' },
    { code: 'balanced', label: 'Balanced', icon: 'compare-arrows' },
    { code: 'comfortable_with_quiet', label: 'Comfortable with quiet', icon: 'volume-off' },
    { code: 'deep_conversations', label: 'Deep Conversations', icon: 'forum' },
    { code: 'listener', label: 'Good Listener', icon: 'hearing' },
  ],
  activityPaces: [
    { code: 'relaxed', label: 'Relaxed & unhurried', icon: 'wb-sunny' },
    { code: 'moderate', label: 'Moderate pace', icon: 'directions-walk' },
    { code: 'active', label: 'Active & on-the-go', icon: 'directions-run' },
    { code: 'very_active', label: 'Very Active', icon: 'directions-bike' },
    { code: 'slow_paced', label: 'Slow Paced', icon: 'self-improvement' },
  ],
  incidentTypes: [
    { code: 'harassment', label: 'Harassment' },
    { code: 'safety_concern', label: 'Safety Concern' },
    { code: 'no_show', label: 'No Show' },
    { code: 'payment_dispute', label: 'Payment Dispute' },
    { code: 'inappropriate_behavior', label: 'Inappropriate Behavior' },
    { code: 'emergency', label: 'Emergency' },
    { code: 'unauthorized_recording', label: 'Unauthorized Recording' },
    { code: 'privacy_violation', label: 'Privacy Violation' },
    { code: 'scam', label: 'Scam/Fraud' },
    { code: 'no_show_customer', label: 'Customer No-Show' },
    { code: 'other', label: 'Other' },
    { code: 'identity_mismatch', label: 'Identity Mismatch / Fake Profile' },
  ],
  ticketCategories: [
    { code: 'payment_payout', label: 'Payment & Payout', icon: 'payment' },
    { code: 'booking_session', label: 'Booking & Session Issue', icon: 'event-busy' },
    { code: 'safety_incident', label: 'Safety Concern', icon: 'security' },
    { code: 'verification', label: 'Verification', icon: 'verified-user' },
    { code: 'account_access', label: 'Account & Tech Support', icon: 'account-balance' },
    { code: 'dispute', label: 'Dispute', icon: 'gavel' },
    { code: 'general', label: 'General', icon: 'help-outline' },
    { code: 'age_minor_escalation', label: 'Age / Minor Escalation', icon: 'warning' },
    { code: 'marketing_promo', label: 'Promotions & Offers', icon: 'local-offer' },
    { code: 'feedback', label: 'Feedback & Suggestions', icon: 'feedback' },
  ],
  kycDocumentTypes: [
    { code: 'AADHAAR', label: 'Aadhaar Card', icon: 'badge', recommended: true, requiresBackDoc: true },
    { code: 'DRIVING_LICENSE', label: 'Driving Licence', icon: 'directions-car', recommended: false, requiresBackDoc: true },
    { code: 'VOTER_ID', label: 'Voter ID', icon: 'how-to-vote', recommended: false, requiresBackDoc: true },
    { code: 'PASSPORT', label: 'Passport', icon: 'flight', recommended: false, requiresBackDoc: false },
  ],
  companionCategorySelectionLimits: { min: 1, max: 3 },
  companionServiceAreaLimits: { min: 1, max: 8 },
  commission: {
    platformFeePercentage: 20,
    minimumWithdrawalAmount: 1000,
    minimumPayoutThreshold: 100,
    taxPercentage: 18,
  },
  pricing: {
    baseHourlyRateLimit: { min: 200, max: 2000 },
    newCitySuggestedRateFallback: { min: 500, max: 900 },
    cancellationFeePercentage: 10,
  },
  feedbackTags: {
    praise: [
      { code: 'punctual', label: 'Punctual' },
      { code: 'respectful', label: 'Respectful' },
      { code: 'good_communicator', label: 'Good Communicator' },
      { code: 'fun', label: 'Fun' },
    ],
    concern: [
      { code: 'late', label: 'Late' },
      { code: 'rude_unprofessional', label: 'Rude / Unprofessional' },
      { code: 'made_uncomfortable', label: 'Made me uncomfortable' },
      { code: 'no_show_risk', label: 'No-show risk' },
    ],
  },
  sessionDurations: [60, 120, 180, 240],
  sessionReasons: [
    { code: 'other', label: 'Other', appliesTo: ['COMPANION_REJECT'] },
    { code: 'schedule_conflict', label: 'Schedule conflict / Unavailable', appliesTo: ['COMPANION_REJECT'] },
    { code: 'location_too_far', label: 'Location is too far', appliesTo: ['COMPANION_REJECT'] },
    { code: 'not_comfortable_activity', label: 'Not comfortable with activity type', appliesTo: ['COMPANION_REJECT'] },
    { code: 'incomplete_profile', label: 'Customer profile seems incomplete', appliesTo: ['COMPANION_REJECT'] },
    { code: 'health_issue', label: 'Health issue', appliesTo: ['COMPANION_CANCEL'] },
    { code: 'transport_problem', label: 'Transport problem', appliesTo: ['COMPANION_CANCEL'] },
    { code: 'personal_emergency', label: 'Personal emergency', appliesTo: ['ANY'] },
    { code: 'unresponsive', label: 'Unresponsive', appliesTo: ['ANY'] },
    { code: 'customer_request', label: 'Customer request', appliesTo: ['COMPANION_EARLY_END'] },
    { code: 'safety_concern', label: 'Safety concern', appliesTo: ['COMPANION_EARLY_END'] },
    { code: 'mutual_agreement', label: 'Mutual agreement', appliesTo: ['COMPANION_EARLY_END'] },
  ],
  blockReasons: [
    'Made me uncomfortable',
    'Inappropriate behavior',
    'Harassment',
    'Repeated cancellations',
    'Other',
  ],
  cities: [] as CompanionCityItem[],
  areas: [] as Array<{ id: string; cityId?: string; name: string }>,
  spokenLanguages: [] as Array<{ code: string; name: string }>,
  appLanguages: [{ id: 'en', code: 'en', name: 'English' }] as Array<{ id: string; code: string; name: string }>,
  placeTypes: [] as Array<{ id: string; typeName: string; isAllowed?: boolean }>,
  publishedPolicies: [] as CompanionPolicyDoc[],
  specialEvents: [] as any[],
  trainingModules: [] as any[],
  configLoaded: false,
  appConfig: {
    maintenanceMode: false,
    maintenanceMessage: 'We are currently performing scheduled maintenance. Please check back shortly.',
    forceUpdateIos: false,
    minVersionIos: '1.0.0',
    forceUpdateAndroid: false,
    minVersionAndroid: '1.0.0',
    storeUrlAndroid: 'https://play.google.com/store/apps/details?id=com.cobuddycompanion',
  },
  categoryPriceMultipliers: {
    'INT-1': 1.0,
    'INT-2': 1.2,
    'INT-3': 1.0,
    'INT-4': 1.0,
    'INT-5': 1.5,
    'INT-6': 1.0,
    'INT-7': 1.2,
    'INT-8': 1.5,
    'INT-9': 1.2,
    'INT-10': 1.5,
    'INT-11': 1.0,
    'INT-12': 1.2,
    'INT-13': 1.0,
  } as Record<string, number>,
  categoryDetails: {
    'INT-1': { label: 'Italian Cuisine', icon: 'restaurant' },
    'INT-2': { label: 'Museums', icon: 'bank' },
    'INT-3': { label: 'Cafe Hopping', icon: 'local-cafe' },
    'INT-4': { label: 'Movies', icon: 'movie' },
    'INT-5': { label: 'Concerts', icon: 'music-note' },
    'INT-6': { label: 'Parks', icon: 'park' },
    'INT-7': { label: 'Sightseeing', icon: 'photo-camera' },
    'INT-8': { label: 'Clubbing', icon: 'nightlife' },
    'INT-9': { label: 'Art Galleries', icon: 'palette' },
    'INT-10': { label: 'Hiking', icon: 'hiking' },
    'INT-11': { label: 'Board Games', icon: 'casino' },
    'INT-12': { label: 'Karaoke', icon: 'mic' },
    'INT-13': { label: 'Gaming', icon: 'sports-esports' },
  } as Record<string, { label: string; icon: string }>,
};

const listeners = new Set<() => void>();

export function subscribeAdminConfig(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useAdminConfig() {
  const [, setTick] = useState(AdminConfig.version);
  useEffect(() => subscribeAdminConfig(() => setTick(AdminConfig.version)), []);
  return AdminConfig;
}

function labelText(val: any, fallback = ''): string {
  if (typeof val === 'string') return val.trim() || fallback;
  if (val && typeof val === 'object') {
    if (typeof val.en === 'string' && val.en.trim()) return val.en.trim();
    const first = Object.values(val).find((v) => typeof v === 'string' && v.trim());
    if (typeof first === 'string') return first.trim();
  }
  return fallback;
}

function mapCategoryIcon(rawIcon?: string, name?: string): string {
  const s = `${rawIcon || ''} ${name || ''}`.toLowerCase();
  if (s.includes('coffee') || s.includes('cafe')) return 'local-cafe';
  if (s.includes('silverware') || s.includes('food') || s.includes('dining')) return 'restaurant';
  if (s.includes('cupcake') || s.includes('bakery') || s.includes('dessert')) return 'cake';
  if (s.includes('map') || s.includes('walk') || s.includes('city')) return 'directions-walk';
  if (s.includes('palette') || s.includes('art') || s.includes('museum')) return 'palette';
  if (s.includes('movie') || s.includes('cinema')) return 'movie';
  if (s.includes('shopping') || s.includes('style')) return 'shopping-bag';
  if (s.includes('dumbbell') || s.includes('fitness')) return 'fitness-center';
  if (s.includes('briefcase') || s.includes('tech') || s.includes('network')) return 'work';
  if (s.includes('gamepad') || s.includes('gaming') || s.includes('comic')) return 'sports-esports';
  if (s.includes('book') || s.includes('study')) return 'menu-book';
  if (s.includes('music') || s.includes('concert')) return 'music-note';
  return 'category';
}

export function updateAdminConfig(bundle: any) {
  if (!bundle || typeof bundle !== 'object') return;
  const cfg = bundle.adminConfig && typeof bundle.adminConfig === 'object' ? bundle.adminConfig : {};
  const src = { ...bundle, ...cfg };
  const sysCfg = src.systemConfig || {};

  if (Array.isArray(src.cities) && src.cities.length > 0) {
    AdminConfig.cities = src.cities.map((c: any) => ({
      id: c.id,
      cityCode: c.cityCode || '',
      name: labelText(c.name, c.cityCode || ''),
      state: c.state,
      serviceHoursOpen: c.serviceHoursOpen,
      serviceHoursClose: c.serviceHoursClose,
      areas: Array.isArray(c.areas)
        ? c.areas.map((a: any) => ({ id: a.id, name: labelText(a.name) }))
        : [],
    }));
  }
  if (Array.isArray(src.areas) && src.areas.length > 0) {
    AdminConfig.areas = src.areas.map((a: any) => ({
      id: a.id,
      cityId: a.cityId,
      name: labelText(a.name),
    }));
  }
  if (Array.isArray(src.languages) && src.languages.length > 0) {
    AdminConfig.spokenLanguages = src.languages.map((l: any) => ({
      code: l.code || l.id,
      name: labelText(l.name, l.code || ''),
    }));
  }
  if (Array.isArray(src.appLanguages) && src.appLanguages.length > 0) {
    AdminConfig.appLanguages = src.appLanguages.map((al: any) => ({
      id: al.id || al.code,
      code: al.code || al.id,
      name: labelText(al.name, al.code || ''),
    }));
  }
  if (Array.isArray(src.placeTypes) && src.placeTypes.length > 0) {
    AdminConfig.placeTypes = src.placeTypes;
  }

  const serviceHours = src.serviceHours || sysCfg.serviceHours;
  if (serviceHours?.openTime && serviceHours?.closeTime) {
    AdminConfig.serviceHours = {
      start: String(serviceHours.openTime),
      end: String(serviceHours.closeTime),
    };
  } else if (src.defaults?.serviceHoursOpen && src.defaults?.serviceHoursClose) {
    AdminConfig.serviceHours = {
      start: String(src.defaults.serviceHoursOpen),
      end: String(src.defaults.serviceHoursClose),
    };
  }

  const commission = src.commission || sysCfg.commission;
  if (commission?.platformFeePercentage != null) {
    AdminConfig.commission.platformFeePercentage = Number(commission.platformFeePercentage);
  } else if (typeof src.defaults?.platformFeePercent === 'number') {
    AdminConfig.commission.platformFeePercentage = src.defaults.platformFeePercent;
  }
  if (commission?.minimumWithdrawalAmount != null) {
    AdminConfig.commission.minimumWithdrawalAmount = Number(commission.minimumWithdrawalAmount);
  }
  if (commission?.minimumPayoutThreshold != null) {
    AdminConfig.commission.minimumPayoutThreshold = Number(commission.minimumPayoutThreshold);
  }
  if (commission?.taxPercentage != null) {
    AdminConfig.commission.taxPercentage = Number(commission.taxPercentage);
  }

  const pricing = src.pricing || sysCfg.pricing;
  if (pricing?.baseHourlyRateLimit?.min != null && pricing?.baseHourlyRateLimit?.max != null) {
    AdminConfig.pricing.baseHourlyRateLimit = {
      min: Number(pricing.baseHourlyRateLimit.min),
      max: Number(pricing.baseHourlyRateLimit.max),
    };
  }
  if (pricing?.newCitySuggestedRateFallback?.min != null && pricing?.newCitySuggestedRateFallback?.max != null) {
    AdminConfig.pricing.newCitySuggestedRateFallback = {
      min: Number(pricing.newCitySuggestedRateFallback.min),
      max: Number(pricing.newCitySuggestedRateFallback.max),
    };
  }
  if (pricing?.cancellationFeePercentage != null) {
    AdminConfig.pricing.cancellationFeePercentage = Number(pricing.cancellationFeePercentage);
  }

  const catLimits = src.companionCategorySelectionLimits || sysCfg.companionCategorySelectionLimits;
  if (catLimits?.min != null && catLimits?.max != null) {
    AdminConfig.companionCategorySelectionLimits = {
      min: Number(catLimits.min),
      max: Number(catLimits.max),
    };
  }
  const areaLimits = src.companionServiceAreaLimits || sysCfg.companionServiceAreaLimits;
  if (areaLimits?.min != null && areaLimits?.max != null) {
    AdminConfig.companionServiceAreaLimits = {
      min: Number(areaLimits.min),
      max: Number(areaLimits.max),
    };
  }
  const safety = src.safety || sysCfg.safety;
  if (safety?.sosHoldToTriggerSeconds != null) {
    AdminConfig.safety.sosHoldToTriggerSeconds = Number(safety.sosHoldToTriggerSeconds);
  }

  if (Array.isArray(src.cancellationRefundTiers) && src.cancellationRefundTiers.length > 0) {
    AdminConfig.refundTiers = src.cancellationRefundTiers;
  }
  if (Array.isArray(src.sessionDurations) && src.sessionDurations.length > 0) {
    AdminConfig.sessionDurations = src.sessionDurations
      .map((d: any) => (typeof d === 'number' ? d : d.minutes || 60))
      .sort((a: number, b: number) => a - b);
  }
  if (Array.isArray(src.cancellationReasons) && src.cancellationReasons.length > 0) {
    AdminConfig.sessionReasons = src.cancellationReasons.map((r: any) => ({
      code: r.code,
      label: labelText(r.labelText, labelText(r.label, labelText(r.reason, r.code))),
      appliesTo: r.appliesTo ? [String(r.appliesTo)] : ['ANY'],
    }));
  }
  if (Array.isArray(src.ticketCategories) && src.ticketCategories.length > 0) {
    AdminConfig.ticketCategories = src.ticketCategories.map((tc: any) => ({
      code: tc.code,
      label: labelText(tc.labelText, labelText(tc.label, labelText(tc.name, tc.code))),
      icon: tc.icon || 'help-outline',
    }));
  }
  if (Array.isArray(src.incidentTypes) && src.incidentTypes.length > 0) {
    AdminConfig.incidentTypes = src.incidentTypes.map((it: any) => ({
      code: it.code,
      label: labelText(it.labelText, labelText(it.label, labelText(it.name, it.code))),
    }));
  }
  if (Array.isArray(src.kycDocumentTypes) && src.kycDocumentTypes.length > 0) {
    AdminConfig.kycDocumentTypes = src.kycDocumentTypes.map((kd: any) => ({
      code: kd.code,
      label: labelText(kd.name, labelText(kd.label, kd.code)),
      icon: kd.icon || 'badge',
      recommended: kd.code === 'AADHAAR',
      requiresBackDoc:
        kd.requiresBackDoc !== undefined
          ? Boolean(kd.requiresBackDoc)
          : ['AADHAAR', 'DRIVING_LICENSE', 'DL', 'VOTER_ID'].includes(String(kd.code).toUpperCase()),
    }));
  }
  if (Array.isArray(src.communicationStyles) && src.communicationStyles.length > 0) {
    AdminConfig.communicationStyles = src.communicationStyles.map((cs: any) => ({
      code: cs.code,
      label: labelText(cs.label, labelText(cs.name, cs.code)),
      icon: cs.icon || 'chat',
    }));
  }
  if (Array.isArray(src.activityPaces) && src.activityPaces.length > 0) {
    AdminConfig.activityPaces = src.activityPaces.map((ap: any) => ({
      code: ap.code,
      label: labelText(ap.label, labelText(ap.name, ap.code)),
      icon: ap.icon || 'directions-walk',
    }));
  }
  if (Array.isArray(src.reviewTags) && src.reviewTags.length > 0) {
    const applicable = src.reviewTags.filter(
      (r: any) => !r.appliesTo || r.appliesTo === 'COMPANION_RATING_CUSTOMER' || r.appliesTo === 'BOTH',
    );
    const source = applicable.length > 0 ? applicable : src.reviewTags;
    const praise = source
      .filter((r: any) => String(r.polarity || '').toUpperCase() === 'PRAISE')
      .map((r: any) => ({ code: r.code, label: labelText(r.labelText, labelText(r.label, r.code)) }))
      .filter((r: any) => r.code);
    const concern = source
      .filter((r: any) => String(r.polarity || '').toUpperCase() === 'CONCERN')
      .map((r: any) => ({ code: r.code, label: labelText(r.labelText, labelText(r.label, r.code)) }))
      .filter((r: any) => r.code);
    if (praise.length > 0) AdminConfig.feedbackTags.praise = praise;
    if (concern.length > 0) AdminConfig.feedbackTags.concern = concern;
  }
  if (Array.isArray(src.interests) && src.interests.length > 0) {
    const details: Record<string, { label: string; icon: string }> = {};
    const multipliers: Record<string, number> = {};
    src.interests.forEach((item: any, idx: number) => {
      const id = item.id || `INT-${idx + 1}`;
      const label = labelText(item.name, labelText(item.label, id));
      details[id] = {
        label,
        icon: mapCategoryIcon(item.icon, label),
      };
      multipliers[id] = Number(item.multiplier ?? item.basePriceMultiplier ?? 1) || 1.0;
    });
    AdminConfig.categoryDetails = details;
    AdminConfig.categoryPriceMultipliers = multipliers;
  }
  if (Array.isArray(bundle.publishedPolicies)) {
    AdminConfig.publishedPolicies = bundle.publishedPolicies;
  }
  if (Array.isArray(bundle.specialEvents)) {
    AdminConfig.specialEvents = bundle.specialEvents;
  }
  if (Array.isArray(bundle.trainingModules)) {
    AdminConfig.trainingModules = bundle.trainingModules;
  }

  const appCfg = src.appConfig || bundle.appConfig;
  if (appCfg && typeof appCfg === 'object') {
    AdminConfig.appConfig = {
      maintenanceMode: Boolean(appCfg.maintenanceMode ?? appCfg.isMaintenanceMode ?? false),
      maintenanceMessage: appCfg.maintenanceMessage || AdminConfig.appConfig.maintenanceMessage,
      forceUpdateIos: Boolean(appCfg.forceUpdateIos ?? false),
      minVersionIos: appCfg.minVersionIos || '1.0.0',
      forceUpdateAndroid: Boolean(appCfg.forceUpdateAndroid ?? appCfg.forceUpdate ?? false),
      minVersionAndroid: appCfg.minVersionAndroid || appCfg.minAppVersion || '1.0.0',
      storeUrlAndroid: appCfg.storeUrlAndroid || AdminConfig.appConfig.storeUrlAndroid,
    };
  } else if (
    'isMaintenanceMode' in bundle ||
    'maintenanceMode' in bundle ||
    'forceUpdateAndroid' in bundle ||
    'minVersionAndroid' in bundle ||
    'minAppVersion' in bundle
  ) {
    AdminConfig.appConfig = {
      maintenanceMode: Boolean(bundle.isMaintenanceMode ?? bundle.maintenanceMode ?? false),
      maintenanceMessage: bundle.maintenanceMessage || AdminConfig.appConfig.maintenanceMessage,
      forceUpdateIos: Boolean(bundle.forceUpdateIos ?? false),
      minVersionIos: bundle.minVersionIos || '1.0.0',
      forceUpdateAndroid: Boolean(bundle.forceUpdateAndroid ?? bundle.forceUpdate ?? false),
      minVersionAndroid: bundle.minVersionAndroid || bundle.minAppVersion || '1.0.0',
      storeUrlAndroid: bundle.storeUrlAndroid || AdminConfig.appConfig.storeUrlAndroid,
    };
  }
  AdminConfig.configLoaded = true;

  AdminConfig.version += 1;
  listeners.forEach((cb) => {
    try {
      cb();
    } catch {
      // Ignore individual subscriber errors
    }
  });
}

const CATEGORY_SLUG_LABELS: Record<string, string> = {
  cafe_conversation: 'Cafe & Conversation',
  city_walk: 'City Walk',
  art_culture: 'Art & Culture',
  food_experience: 'Food & Dining',
  shopping_assistance: 'Shopping & Styling',
  events: 'Events & Concerts',
  business_networking: 'Business Networking',
  bookstore: 'Bookstore & Study',
  wellness_walk: 'Wellness Walk',
  movies: 'Movies & Cinema',
};

/** Resolve category ID or snake_case enum slug into a human-readable title. */
export function formatCategoryLabel(cat?: string | null): string {
  const raw = typeof cat === 'string' ? cat.trim() : '';
  if (!raw) return 'Session';
  const configured = AdminConfig.categoryDetails[raw]?.label;
  if (configured) return configured;
  const normalized = raw.toLowerCase().replace(/[-\s]+/g, '_');
  if (CATEGORY_SLUG_LABELS[normalized]) {
    return CATEGORY_SLUG_LABELS[normalized];
  }
  const byConfiguredLower = Object.values(AdminConfig.categoryDetails).find(
    (entry) => entry.label.toLowerCase().replace(/[^a-z0-9]+/g, '_') === normalized,
  );
  if (byConfiguredLower) return byConfiguredLower.label;
  return raw
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

/** Build a clean single-line venue location without stray separators when fields are empty. */
export function formatVenueLocation(venue?: {
  name?: string | null;
  area?: string | null;
  city?: string | null;
} | null): string {
  const area = venue?.area?.trim();
  const city = venue?.city?.trim();
  const name = venue?.name?.trim();
  const areaCity = [area, city].filter(Boolean).join(', ');
  if (areaCity) return areaCity;
  return name || 'Public Venue';
}
