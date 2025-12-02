import { 
  pgTable, 
  text, 
  varchar,
  serial, 
  integer, 
  boolean, 
  real, 
  timestamp, 
  jsonb,
  index,
  unique,
  decimal,
  date,
  time
} from "drizzle-orm/pg-core";
import { relations, sql } from "drizzle-orm";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Session storage table for authentication
export const sessions = pgTable(
  "sessions",
  {
    sid: varchar("sid").primaryKey(),
    sess: jsonb("sess").notNull(),
    expire: timestamp("expire").notNull(),
  },
  (table) => [index("IDX_session_expire").on(table.expire)],
);

// User storage table
export const users = pgTable("users", {
  id: varchar("id").primaryKey().notNull(),
  email: varchar("email").unique(),
  firstName: varchar("first_name"),
  lastName: varchar("last_name"),
  profileImageUrl: varchar("profile_image_url"),
  defaultCityId: integer("default_city_id").references(() => cities.id),
  subscriptionPlan: varchar("subscription_plan").notNull().default("explorer"), // explorer, traveler, pro
  subscriptionStatus: varchar("subscription_status").notNull().default("active"), // active, cancelled, expired
  subscriptionStartDate: timestamp("subscription_start_date").defaultNow(),
  subscriptionEndDate: timestamp("subscription_end_date"),
  stripeCustomerId: varchar("stripe_customer_id"),
  stripeSubscriptionId: varchar("stripe_subscription_id"),
  aiMessagesUsedToday: integer("ai_messages_used_today").notNull().default(0),
  lastMessageResetDate: timestamp("last_message_reset_date").defaultNow(),
  
  // Rachel AI & Notification Settings (stored in users table for performance)
  userTimezone: text("user_timezone").notNull().default("UTC"), // Current/active timezone - auto-switches between home and destination
  homeTimezone: text("home_timezone"), // Permanent home timezone (e.g., America/Los_Angeles)
  rachelProactivityLevel: text("rachel_proactivity_level").notNull().default("always_engaged"),
  locationTrackingConsent: boolean("location_tracking_consent").notNull().default(true),
  pushNotificationsEnabled: boolean("push_notifications_enabled").notNull().default(true),
  emailNotificationsEnabled: boolean("email_notifications_enabled").notNull().default(true),
  journeyNotificationsEnabled: boolean("journey_notifications_enabled").notNull().default(true),
  
  // User Gmail Connection (for automatic booking import from personal Gmail)
  connectedGmailEmail: text("connected_gmail_email"), // The Gmail address they connected
  gmailRefreshToken: text("gmail_refresh_token"), // OAuth refresh token (encrypted)
  gmailConnectedAt: timestamp("gmail_connected_at"), // When they connected their Gmail
  gmailLastSyncAt: timestamp("gmail_last_sync_at"), // Last time we scanned their Gmail
  gmailHistoryId: text("gmail_history_id"), // Last processed Gmail historyId for incremental sync
  gmailWatchExpiration: timestamp("gmail_watch_expiration"), // When the Gmail Watch subscription expires
  gmailWatchResourceId: text("gmail_watch_resource_id"), // Gmail Watch resource ID for cleanup
  
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const cities = pgTable("cities", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  country: text("country").notNull(),
  countryCode: text("country_code").notNull(), // ISO country code
  currency: text("currency").notNull(),
  currencySymbol: text("currency_symbol").notNull(),
  language: text("language").notNull(),
  latitude: real("latitude").notNull().default(0),
  longitude: real("longitude").notNull().default(0),
  timezone: text("timezone").notNull(),
  imageUrl: text("image_url").notNull(),
  description: text("description").notNull(),
  landmarks: text("landmarks").notNull().default(""),
  isHidden: boolean("is_hidden").notNull().default(false),
});

export const destinations = pgTable("destinations", {
  id: serial("id").primaryKey(),
  cityId: integer("city_id").notNull().references(() => cities.id),
  name: text("name").notNull(),
  description: text("description").notNull(),
  category: text("category").notNull(), // landmark, cultural, observation, etc.
  rating: real("rating").notNull(),
  imageUrl: text("image_url").notNull(),
  estimatedDuration: text("estimated_duration").notNull(), // "2 hours"
  cost: text("cost").notNull(), // "Free", "¥2,100", etc.
  website: text("website"),
  placeId: text("place_id"), // Google Places API place_id for real-time data
});

export const restaurants = pgTable("restaurants", {
  id: serial("id").primaryKey(),
  cityId: integer("city_id").notNull().references(() => cities.id),
  name: text("name").notNull(),
  description: text("description").notNull(),
  cuisine: text("cuisine").notNull(), // sushi, ramen, tempura, etc.
  rating: real("rating").notNull(),
  reviewCount: integer("review_count").notNull(),
  priceLevel: text("price_level").notNull(), // $, $$, $$$, $$$$, $$$$$
  estimatedTime: text("estimated_time").notNull(), // "45 min"
  location: text("location").notNull(), // "Ginza", "Shibuya", etc.
  imageUrl: text("image_url").notNull(),
  // Verification fields for authentic restaurant tracking
  providerPlaceId: text("provider_place_id"), // Google Places ID, Foursquare ID, etc.
  verifiedAt: timestamp("verified_at"), // When restaurant was last verified as real
  sourceProvider: text("source_provider"), // "google_places", "foursquare", "manual", etc.
  verificationStatus: text("verification_status").notNull().default("pending"), // "verified", "pending", "failed"
});

export const userPreferences = pgTable("user_preferences", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull(), // Session-based user ID
  selectedCityId: integer("selected_city_id").references(() => cities.id),
  homeCurrency: text("home_currency").notNull().default("USD"),
  preferredLanguage: text("preferred_language").notNull().default("en"),
  interests: jsonb("interests").$type<string[]>().notNull().default([]), // ["cultural", "food", "nature"]
  visitedDestinations: jsonb("visited_destinations").$type<number[]>().notNull().default([]),
  favoriteRestaurants: jsonb("favorite_restaurants").$type<number[]>().notNull().default([]),
  
  // Enhanced onboarding preferences
  travelStyle: text("travel_style"), // "adventurer", "luxury", "budget", "cultural", "foodie", "spontaneous", "planner"
  budgetPreference: text("budget_preference"), // "budget", "moderate", "luxury", "no-limit"
  accommodationStyle: text("accommodation_style"), // "hotels", "boutique", "hostels", "airbnb", "resorts"
  diningPreference: text("dining_preference"), // "fine-dining", "local-authentic", "street-food", "mix"
  activityInterests: jsonb("activity_interests").$type<string[]>().notNull().default([]), // ["museums", "hiking", "nightlife", "shopping", "adventure"]
  
  // Trip planning preferences
  planningStyle: text("planning_style"), // "detailed-planner", "flexible", "spontaneous"
  travelPace: text("travel_pace"), // "relaxed", "moderate", "packed"
  groupPreference: text("group_preference"), // "solo", "couple", "family", "friends", "group"
  
  // Onboarding status
  onboardingCompleted: boolean("onboarding_completed").notNull().default(false),
  onboardingStep: integer("onboarding_step").notNull().default(0),
  
  // Gender preference for voice selection
  userGender: text("user_gender"), // "male", "female", null = unknown
  
  // Voice preference fields for Rachel AI
  preferredVoiceGender: text("preferred_voice_gender"), // "male", "female", null = default to Rachel (female)
  preferredVoicePersonality: text("preferred_voice_personality"), // "calm", "enthusiastic", "professional", "warm", null = default to calm
  
  // Passport/Nationality for visa requirements
  passportCountry: text("passport_country"), // ISO country name (e.g., "United States", "United Kingdom", "India")
  passportExpiryDate: text("passport_expiry_date"), // ISO date string (YYYY-MM-DD) for passport expiry tracking
  
  // Note: Rachel AI settings (proactivity, notifications, timezone) are stored in users table for performance
  
  // Location Sharing Settings (Premium Feature - Explorer Pro)
  locationSharingEnabled: boolean("location_sharing_enabled").notNull().default(false), // Master toggle for location sharing
  locationSharingMode: text("location_sharing_mode").notNull().default("selected_trips"), // "all_journeys" | "selected_trips" | "never"
  defaultSharingDuration: text("default_sharing_duration").notNull().default("until_end_of_trip"), // "1_hour" | "end_of_day" | "until_end_of_trip" | "custom"
  locationAccuracyLevel: text("location_accuracy_level").notNull().default("precise"), // "precise" (GPS 3-30m) | "approximate" (WiFi 50-200m)
  batteryOptimization: boolean("battery_optimization").notNull().default(true), // Auto-pause location sharing when battery < 20%
  notifyArriveDeparture: boolean("notify_arrive_departure").notNull().default(true), // Notify when participants arrive/depart locations
  notifyOffline: boolean("notify_offline").notNull().default(true), // Alert if participant goes offline unexpectedly
  
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const itineraries = pgTable("itineraries", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull(),
  cityId: integer("city_id").notNull().references(() => cities.id),
  title: text("title").notNull(),
  startDate: text("start_date").notNull(),
  endDate: text("end_date").notNull(),
  totalCost: text("total_cost").notNull(),
  activities: jsonb("activities").$type<{
    day: number;
    time: string;
    title: string;
    description: string;
    duration: string;
    cost: string;
    type: 'destination' | 'restaurant' | 'activity';
    itemId?: number;
  }[]>().notNull().default([]),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// Bulletproof image management system
export const imageAssets = pgTable("image_assets", {
  id: serial("id").primaryKey(),
  entityType: text("entity_type").notNull(), // 'destination', 'restaurant', 'city'  
  entityId: integer("entity_id").notNull(),
  entityName: text("entity_name").notNull(), // For search queries
  cityName: text("city_name").notNull(), // For location context
  
  // Multi-level fallback URLs
  primaryUrl: text("primary_url"), // Validated working URL
  secondaryUrl: text("secondary_url"), // Backup URL
  fallbackUrl: text("fallback_url"), // Curated failsafe URL
  genericUrl: text("generic_url").notNull(), // Always-working generic
  
  // Validation tracking
  primaryStatus: text("primary_status").notNull().default("unchecked"), // unchecked, valid, invalid, expired
  secondaryStatus: text("secondary_status").notNull().default("unchecked"),
  fallbackStatus: text("fallback_status").notNull().default("unchecked"),
  
  // Refresh tracking
  lastValidated: timestamp("last_validated").defaultNow(),
  lastRefreshed: timestamp("last_refreshed").defaultNow(),
  validationCount: integer("validation_count").notNull().default(0),
  failureCount: integer("failure_count").notNull().default(0),
  
  // Image metadata
  width: integer("width").default(600),
  height: integer("height").default(400),
  sourceProvider: text("source_provider").default("unsplash"), // unsplash, static, storage
  searchQuery: text("search_query"), // Original search used
  
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// Trip Journeys - Parent container for multi-city trips
export const tripJourneys = pgTable("trip_journeys", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull().default("anonymous"),
  name: text("name").notNull(), // e.g., "Turkey & Egypt Adventure"
  description: text("description"),
  startDate: text("start_date"), // Journey-wide start date
  endDate: text("end_date"), // Journey-wide end date
  heroImageUrl: text("hero_image_url"), // Overall journey GIF/image
  heroImageAuthor: text("hero_image_author"), // Photo credit
  isShared: boolean("is_shared").notNull().default(false), // Sharing enabled
  shareableSegments: jsonb("shareable_segments").$type<number[]>().notNull().default([]), // Trip IDs that can be shared
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// Trips - Now represents city segments within a journey
export const trips = pgTable("trips", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull().default("anonymous"),
  journeyId: integer("journey_id").references(() => tripJourneys.id, { onDelete: 'set null' }), // Link to parent journey (nullable for backward compatibility)
  name: text("name").notNull(),
  description: text("description"),
  cityId: integer("city_id").references(() => cities.id),
  cityName: text("city_name"), // Store city name for display
  startDate: text("start_date"),
  endDate: text("end_date"),
  imageUrl: text("image_url"), // City-specific GIF/image
  imageAuthor: text("image_author"), // Photo credit
  aiGenerated: boolean("ai_generated").notNull().default(false), // AI vs manual planning
  destinations: jsonb("destinations").$type<string[]>().notNull().default([]),
  
  // Collaborative editing fields
  syncScope: text("sync_scope").notNull().$type<'local' | 'global'>().default('local'), // Local = personal copy, Global = shared across group
  globalOwnerId: text("global_owner_id"), // User who initiated global edit mode for this trip
  lastGlobalEditAt: timestamp("last_global_edit_at"), // Last time anyone edited in global mode
  lastGlobalEditBy: text("last_global_edit_by"), // User who made last global edit
  
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const tripGuests = pgTable("trip_guests", {
  id: serial("id").primaryKey(),
  tripId: integer("trip_id").notNull().references(() => trips.id),
  userId: text("user_id"), // Guest's user ID (null if not registered)
  email: text("email").notNull(), // Guest's email
  permission: text("permission").notNull().$type<'view_only' | 'can_edit' | 'admin'>().default('view_only'),
  invitedBy: text("invited_by").notNull(), // User ID of who invited them
  invitedAt: timestamp("invited_at").notNull().defaultNow(),
  acceptedAt: timestamp("accepted_at"), // When they accepted the invite
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// Trip Documents - Store links, photos, PDFs, and email documents
export const tripDocuments = pgTable("trip_documents", {
  id: serial("id").primaryKey(),
  tripId: integer("trip_id").notNull().references(() => trips.id, { onDelete: 'cascade' }),
  userId: text("user_id").notNull(),
  
  // Document metadata
  type: text("type").notNull().$type<'link' | 'photo' | 'pdf' | 'email'>(),
  title: text("title").notNull(),
  description: text("description"),
  
  // Type-specific fields
  url: text("url"), // For links
  filePath: text("file_path"), // For uploaded photos/PDFs (relative to server/public/documents/)
  fileName: text("file_name"), // Original file name
  fileSize: integer("file_size"), // File size in bytes
  mimeType: text("mime_type"), // e.g., image/jpeg, application/pdf
  
  // Email-specific fields
  emailSubject: text("email_subject"),
  emailFrom: text("email_from"),
  emailBody: text("email_body"),
  
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// Journey Guests - Track guests invited to journeys via email (mirrors tripGuests structure)
export const journeyGuests = pgTable("journey_guests", {
  id: serial("id").primaryKey(),
  journeyId: integer("journey_id").notNull().references(() => tripJourneys.id, { onDelete: 'cascade' }),
  userId: text("user_id"), // Guest's user ID (null if not registered)
  email: text("email").notNull(), // Guest's email
  permission: text("permission").notNull().$type<'view_only' | 'can_edit' | 'admin'>().default('view_only'),
  invitedBy: text("invited_by").notNull(), // User ID of who invited them
  invitedAt: timestamp("invited_at").notNull().defaultNow(),
  acceptedAt: timestamp("accepted_at"), // When they accepted the invite
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => [
  // Prevent duplicate guests per journey (unique combination of journey + email)
  unique("journey_guests_journey_email_unique").on(table.journeyId, table.email)
]);

// Journey Sharing - Track shared journeys and invite links
export const journeyShares = pgTable("journey_shares", {
  id: serial("id").primaryKey(),
  journeyId: integer("journey_id").notNull().references(() => tripJourneys.id, { onDelete: 'cascade' }),
  ownerId: text("owner_id").notNull(), // User who owns this journey
  shareCode: varchar("share_code", { length: 32 }).notNull().unique(), // Unique shareable link code
  shareType: text("share_type").notNull().$type<'view_only' | 'fork_copy' | 'collaborative_edit'>().default('fork_copy'),
  status: text("status").notNull().$type<'active' | 'expired' | 'revoked'>().default('active'),
  expiresAt: timestamp("expires_at"), // Optional expiration date
  maxUses: integer("max_uses"), // Optional usage limit
  useCount: integer("use_count").notNull().default(0),
  
  // Selective sharing - specify which parts to share
  selectedSegmentIds: integer("selected_segment_ids").array(), // null = all segments shared
  selectedBookingIds: integer("selected_booking_ids").array(), // null = all bookings shared
  
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// Journey Members - Track all members of a shared journey
export const journeyMembers = pgTable("journey_members", {
  id: serial("id").primaryKey(),
  journeyId: integer("journey_id").notNull().references(() => tripJourneys.id, { onDelete: 'cascade' }),
  userId: text("user_id").notNull(),
  role: text("role").notNull().$type<'owner' | 'editor' | 'viewer'>().default('viewer'),
  joinedVia: text("joined_via").$type<'created' | 'invited' | 'link'>(), // How they joined
  joinedAt: timestamp("joined_at").notNull().defaultNow(),
  lastAccessedAt: timestamp("last_accessed_at"),
  
  // Collaboration preferences
  canInviteOthers: boolean("can_invite_others").notNull().default(false),
  canEditGlobal: boolean("can_edit_global").notNull().default(false), // Can edit globally synced items
  
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
}, (table) => [
  unique("journey_user_unique").on(table.journeyId, table.userId)
]);

// Journey Version Roots - Track forked journeys to originals
export const journeyVersionRoots = pgTable("journey_version_roots", {
  id: serial("id").primaryKey(),
  journeyId: integer("journey_id").notNull().references(() => tripJourneys.id, { onDelete: 'cascade' }), // The forked journey
  originJourneyId: integer("origin_journey_id").notNull().references(() => tripJourneys.id, { onDelete: 'set null' }), // Original source
  forkedAt: timestamp("forked_at").notNull().defaultNow(),
  forkedBy: text("forked_by").notNull(), // User who created the fork
  divergenceCount: integer("divergence_count").notNull().default(0), // How many changes made since fork
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// User Trip Overlays - Personal customizations for shared trips
export const userTripOverlays = pgTable("user_trip_overlays", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull(), // User making the customization
  tripId: integer("trip_id").notNull().references(() => trips.id, { onDelete: 'cascade' }), // Base trip being customized
  
  // Fields that can be overridden (null = use base value)
  name: text("name"),
  description: text("description"),
  startDate: text("start_date"),
  endDate: text("end_date"),
  notes: text("notes"),
  imageUrl: text("image_url"),
  destinations: jsonb("destinations").$type<string[]>(),
  
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
}, (table) => [
  unique("user_trip_overlay_unique").on(table.userId, table.tripId)
]);

// User Booking Overlays - Personal customizations for shared bookings
export const userBookingOverlays = pgTable("user_booking_overlays", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull(), // User making the customization
  bookingId: integer("booking_id").notNull().references(() => travelBookings.id, { onDelete: 'cascade' }), // Base booking being customized
  
  // Fields that can be overridden (null = use base value)
  title: text("title"),
  location: text("location"),
  startDate: text("start_date"),
  endDate: text("end_date"),
  startTime: text("start_time"),
  endTime: text("end_time"),
  notes: text("notes"),
  confirmationNumber: text("confirmation_number"),
  status: text("status").$type<'confirmed' | 'pending' | 'cancelled'>(),
  
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
}, (table) => [
  unique("user_booking_overlay_unique").on(table.userId, table.bookingId)
]);

export const travelBookings = pgTable("travel_bookings", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull().default("anonymous"),
  tripId: integer("trip_id").references(() => trips.id),
  type: text("type").notNull().$type<'flight' | 'hotel' | 'car' | 'activity' | 'restaurant' | 'transport' | 'train'>(),
  title: text("title").notNull(),
  confirmationNumber: text("confirmation_number").notNull(),
  startDate: text("start_date").notNull(),
  endDate: text("end_date"),
  startTime: text("start_time"),
  endTime: text("end_time"),
  location: text("location").notNull(),
  notes: text("notes"),
  details: jsonb("details").$type<Record<string, any>>().notNull().default({}),
  status: text("status").notNull().default("confirmed").$type<'confirmed' | 'pending' | 'cancelled'>(),
  
  // Timezone-aware flight metadata (computed on server, primarily for flights)
  departureTimezone: text("departure_timezone"), // e.g., "America/Los_Angeles" (PST/PDT)
  arrivalTimezone: text("arrival_timezone"), // e.g., "America/Phoenix" (MST, no DST)
  departureUtc: timestamp("departure_utc", { withTimezone: true }), // Canonical UTC departure instant
  arrivalUtc: timestamp("arrival_utc", { withTimezone: true }), // Canonical UTC arrival instant
  durationText: text("duration_text"), // Precomputed "2h 5m" format for flights
  
  // Collaborative editing fields
  syncScope: text("sync_scope").notNull().$type<'local' | 'global'>().default('local'), // Local = personal copy, Global = shared across group
  globalOwnerId: text("global_owner_id"), // User who initiated global edit mode for this booking
  lastGlobalEditAt: timestamp("last_global_edit_at"), // Last time anyone edited in global mode
  lastGlobalEditBy: text("last_global_edit_by"), // User who made last global edit
  
  // Expense tracking fields (auto-parsed from booking emails or manually entered)
  // NOTE: These fields are nullable because not all bookings have cost data (free events, manually added bookings without cost info)
  totalCost: decimal("total_cost", { precision: 10, scale: 2 }), // Total cost of booking (nullable - not all bookings have cost data)
  currency: text("currency"), // ISO currency code (USD, EUR, GBP, etc.) - nullable
  paymentMethod: text("payment_method"), // e.g., "Visa •••• 1234", "Amex", "Cash" - nullable
  
  // Check-in status for flights (TripIt-style feature)
  checkInStatus: text("check_in_status").$type<'available' | 'checked_in' | null>(), // null = not applicable/not in check-in window
  checkedInAt: timestamp("checked_in_at"), // When user marked as checked in
  
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const flightTracking = pgTable("flight_tracking", {
  id: serial("id").primaryKey(),
  bookingId: integer("booking_id").notNull().references(() => travelBookings.id),
  userId: text("user_id").notNull(),
  tripId: integer("trip_id").references(() => trips.id),
  
  // Flight identification (multiple provider IDs)
  airline: text("airline").notNull(),
  flightNumber: text("flight_number").notNull(),
  departureAirport: text("departure_airport").notNull(), // IATA code (e.g., SFO)
  arrivalAirport: text("arrival_airport").notNull(), // IATA code (e.g., IST)
  
  // Provider-specific identifiers
  icao24: text("icao24"), // OpenSky Network unique identifier (hex code)
  callsign: text("callsign"), // Aircraft callsign from ADS-B
  flightIataId: text("flight_iata_id"), // AviationStack IATA identifier
  flightIcaoId: text("flight_icao_id"), // AviationStack ICAO identifier
  
  // Timezone-aware scheduled times (stored in UTC)
  scheduledDepartureUtc: timestamp("scheduled_departure_utc", { withTimezone: true }).notNull(),
  scheduledArrivalUtc: timestamp("scheduled_arrival_utc", { withTimezone: true }).notNull(),
  departureTimezone: text("departure_timezone"), // e.g., "America/Los_Angeles"
  arrivalTimezone: text("arrival_timezone"), // e.g., "Europe/Istanbul"
  
  // Timezone-aware actual times (updated from APIs)
  actualDepartureUtc: timestamp("actual_departure_utc", { withTimezone: true }),
  actualArrivalUtc: timestamp("actual_arrival_utc", { withTimezone: true }),
  estimatedDepartureUtc: timestamp("estimated_departure_utc", { withTimezone: true }),
  estimatedArrivalUtc: timestamp("estimated_arrival_utc", { withTimezone: true }),
  
  // Status tracking
  flightStatus: text("flight_status").notNull().default("scheduled").$type<'scheduled' | 'delayed' | 'boarding' | 'departed' | 'in_air' | 'landed' | 'cancelled' | 'diverted'>(),
  delayMinutes: integer("delay_minutes"), // Delay in minutes
  gate: text("gate"), // Departure gate
  terminal: text("terminal"), // Departure terminal
  arrivalGate: text("arrival_gate"), // Arrival gate (captured when flight lands)
  arrivalTerminal: text("arrival_terminal"), // Arrival terminal
  baggageClaim: text("baggage_claim"), // Baggage claim area
  
  // Real-time position (from OpenSky Network)
  lastPosition: jsonb("last_position").$type<{
    latitude: number;
    longitude: number;
    altitude: number;
    velocity: number;
    heading: number;
    timestamp: number;
  }>(),
  
  // Tracking metadata
  trackingEnabled: boolean("tracking_enabled").notNull().default(true),
  lastCheckedAt: timestamp("last_checked_at", { withTimezone: true }),
  nextCheckAt: timestamp("next_check_at", { withTimezone: true }),
  checkCount: integer("check_count").notNull().default(0),
  
  // Multi-source data tracking
  lastDataSource: text("last_data_source").$type<'opensky' | 'aviationstack' | 'flightaware' | 'manual'>(),
  dataSourceHistory: jsonb("data_source_history").$type<Array<{
    source: string;
    timestamp: number;
    status: string;
  }>>().notNull().default([]),
  lastApiPayload: jsonb("last_api_payload").$type<Record<string, any>>().notNull().default({}), // Raw API response for reconciliation
  
  // Alerts
  alertsSent: jsonb("alerts_sent").$type<string[]>().notNull().default([]), // Types of alerts sent
  lastAlertSentAt: timestamp("last_alert_sent_at", { withTimezone: true }),
  
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const flightAlerts = pgTable("flight_alerts", {
  id: serial("id").primaryKey(),
  flightTrackingId: integer("flight_tracking_id").notNull().references(() => flightTracking.id),
  userId: text("user_id").notNull(),
  
  // Alert details
  alertType: text("alert_type").notNull().$type<'delay' | 'cancellation' | 'gate_change' | 'boarding' | 'departed' | 'landed' | 'emergency' | 'check_in_reminder'>(),
  severity: text("severity").notNull().$type<'info' | 'warning' | 'critical'>().default('info'),
  title: text("title").notNull(),
  message: text("message").notNull(),
  aiSummary: text("ai_summary"), // AI-generated natural language summary
  
  // Notification status
  notificationSent: boolean("notification_sent").notNull().default(false),
  emailSent: boolean("email_sent").notNull().default(false),
  pushSent: boolean("push_sent").notNull().default(false),
  
  // Alert data
  alertData: jsonb("alert_data").$type<Record<string, any>>().notNull().default({}),
  
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const rachelAlerts = pgTable("rachel_alerts", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull(),
  
  // Alert identification
  alertKey: text("alert_key").notNull(), // Unique key like "daily_briefing_2025-11-08_user123"
  alertType: text("alert_type").notNull().$type<'daily_briefing' | 'welcome_message' | 'departure_reminder' | 'check_in_reminder' | 'safe_travels'>(),
  
  // Alert content
  title: text("title").notNull(),
  message: text("message").notNull(),
  
  // Notification status
  emailSent: boolean("email_sent").notNull().default(false),
  pushSent: boolean("push_sent").notNull().default(false),
  
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  unique("unique_rachel_alert").on(table.userId, table.alertKey)
]);

export const pushSubscriptions = pgTable("push_subscriptions", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull(),
  subscription: jsonb("subscription").notNull().$type<{
    endpoint: string;
    keys: {
      p256dh: string;
      auth: string;
    };
  }>(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// Rachel Learning System - tracks what Rachel learns about users over time
// This enables personalized, context-aware responses based on accumulated knowledge
export const rachelLearnings = pgTable("rachel_learnings", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull(),
  
  // Learning category for grouping related insights
  category: text("category").notNull().$type<
    'communication_style' |      // How user prefers to communicate (brief/detailed, formal/casual)
    'travel_preference' |         // Travel habits (window/aisle, early flights, airline preferences)
    'dietary' |                   // Food restrictions and preferences
    'activity' |                  // Activity preferences (adventure vs relaxation)
    'budget' |                    // Spending patterns and budget sensitivity
    'accommodation' |             // Hotel vs Airbnb, amenity preferences
    'packing' |                   // Packing habits, common forgotten items
    'scheduling' |                // Time preferences (early bird, night owl)
    'destination' |               // Destination preferences (beach, city, nature)
    'companion' |                 // Who they travel with, family needs
    'health' |                    // Medical needs, accessibility requirements
    'feedback' |                  // Direct feedback about Rachel's suggestions
    'other'
  >(),
  
  // The specific insight learned
  key: text("key").notNull(),           // e.g., "airline_preference", "seat_preference", "dietary_restriction"
  value: text("value").notNull(),       // e.g., "Delta", "window", "vegetarian"
  
  // Confidence and source tracking
  confidence: real("confidence").notNull().default(0.5), // 0.0 to 1.0 - how confident Rachel is
  source: text("source").notNull().$type<
    'explicit_statement' |    // User directly told Rachel
    'booking_pattern' |       // Inferred from booking behavior
    'conversation_inference' | // Inferred from chat conversation
    'correction' |            // User corrected Rachel's assumption
    'feedback' |              // Direct positive/negative feedback
    'preference_setting'      // From user preference settings
  >(),
  
  // Context for when this was learned
  context: text("context"),             // The conversation/situation where this was learned
  tripId: integer("trip_id").references(() => trips.id, { onDelete: 'set null' }),
  
  // Tracking
  learnedAt: timestamp("learned_at", { withTimezone: true }).notNull().defaultNow(),
  lastValidated: timestamp("last_validated", { withTimezone: true }), // Last time this preference was confirmed
  validationCount: integer("validation_count").notNull().default(1), // How many times validated
  contradictionCount: integer("contradiction_count").notNull().default(0), // How many times contradicted
  
  // Whether this learning is still active (user might change preferences)
  isActive: boolean("is_active").notNull().default(true),
}, (table) => [
  index("rachel_learnings_user_idx").on(table.userId),
  index("rachel_learnings_category_idx").on(table.category),
]);

// Rachel Conversation History - for context across sessions
export const rachelConversations = pgTable("rachel_conversations", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull(),
  tripId: integer("trip_id").references(() => trips.id, { onDelete: 'set null' }),
  
  // Conversation content
  role: text("role").notNull().$type<'user' | 'rachel'>(),
  message: text("message").notNull(),
  
  // Extracted insights from this message (if any were learned)
  extractedInsights: jsonb("extracted_insights").$type<Array<{
    category: string;
    key: string;
    value: string;
    confidence: number;
  }>>(),
  
  // Metadata
  sessionId: text("session_id"), // To group conversations in the same session
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index("rachel_conversations_user_idx").on(table.userId),
  index("rachel_conversations_session_idx").on(table.sessionId),
]);

// Expense categories table (for managing expense types)
export const expenseCategories = pgTable("expense_categories", {
  id: serial("id").primaryKey(),
  code: text("code").notNull().unique(), // e.g., "flight", "hotel", "food"
  label: text("label").notNull(), // Display name, e.g., "Flights", "Hotels"
  icon: text("icon"), // Optional icon (emoji or icon name)
  color: text("color"), // Optional color for UI (hex code)
  parentCategoryId: integer("parent_category_id").references((): any => expenseCategories.id, { onDelete: 'set null' }), // For hierarchical categories
  isActive: boolean("is_active").notNull().default(true),
  displayOrder: integer("display_order").notNull().default(0), // For sorting in UI
  
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// Standalone expense tracking table (for manual entries and receipts)
export const expenses = pgTable("expenses", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull(),
  
  // Optional links to bookings/trips/journeys
  bookingId: integer("booking_id").references(() => travelBookings.id, { onDelete: 'set null' }), // Link to specific booking
  tripId: integer("trip_id").references(() => trips.id, { onDelete: 'set null' }), // Link to trip
  journeyId: integer("journey_id").references(() => tripJourneys.id, { onDelete: 'set null' }), // Link to journey
  
  // Expense details
  title: text("title").notNull(), // e.g., "Airport Parking", "Taxi to Hotel"
  description: text("description"), // Optional notes
  categoryId: integer("category_id").notNull().references(() => expenseCategories.id), // Foreign key to categories table
  
  // Financial details
  amount: decimal("amount", { precision: 10, scale: 2 }).notNull(),
  currency: text("currency").notNull().default('USD'), // ISO currency code
  paymentMethod: text("payment_method"), // e.g., "Visa •••• 1234", "Cash"
  
  // Date/time (proper date/timestamp columns for efficient reporting)
  expenseDate: date("expense_date").notNull(), // Date expense occurred (efficient for date-range queries)
  expenseTime: time("expense_time"), // Optional time (HH:MM:SS)
  expenseTimestamp: timestamp("expense_timestamp", { withTimezone: true }), // Optional full timestamp
  
  // Receipt upload (PDF, image)
  receiptUrl: text("receipt_url"), // Path to uploaded receipt file
  receiptFilename: text("receipt_filename"), // Original filename
  
  // Metadata
  source: text("source").notNull().default('manual').$type<'manual' | 'auto_parsed' | 'receipt_scan'>(), // How expense was created
  
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const flightArrivalTracking = pgTable("flight_arrival_tracking", {
  id: serial("id").primaryKey(),
  flightTrackingId: integer("flight_tracking_id").notNull().references(() => flightTracking.id),
  bookingId: integer("booking_id").notNull().references(() => travelBookings.id),
  userId: text("user_id").notNull(),
  tripId: integer("trip_id").references(() => trips.id),
  
  // Flight identification
  flightNumber: text("flight_number").notNull(),
  icao24: text("icao24"), // OpenSky aircraft identifier
  callsign: text("callsign"),
  
  // Monitoring window (activate 60-90 mins before scheduled arrival)
  monitoringWindowStart: timestamp("monitoring_window_start", { withTimezone: true }),
  monitoringWindowEnd: timestamp("monitoring_window_end", { withTimezone: true }),
  
  // Tracking status
  status: text("status").notNull().$type<'scheduled' | 'monitoring' | 'landed' | 'completed' | 'timeout' | 'error'>().default('scheduled'),
  lastState: jsonb("last_state").$type<{
    onGround?: boolean;
    altitude?: number;
    velocity?: number;
    latitude?: number;
    longitude?: number;
    timestamp?: number;
  }>().notNull().default({}),
  
  // Landing detection
  landingDetectedAt: timestamp("landing_detected_at", { withTimezone: true }),
  landedAt: timestamp("landed_at", { withTimezone: true }), // Confirmed landing time
  landingMethod: text("landing_method").$type<'opensky' | 'aerodatabox' | 'scheduled_timeout'>(), // How landing was detected
  
  // Notification tracking
  notificationsSent: boolean("notifications_sent").notNull().default(false),
  pushNotificationSent: boolean("push_notification_sent").notNull().default(false),
  emailSent: boolean("email_sent").notNull().default(false),
  notificationsSentAt: timestamp("notifications_sent_at", { withTimezone: true }),
  
  // Polling metadata
  pollCount: integer("poll_count").notNull().default(0),
  lastPolledAt: timestamp("last_polled_at", { withTimezone: true }),
  errorCount: integer("error_count").notNull().default(0),
  lastError: text("last_error"),
  
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const currencyRates = pgTable("currency_rates", {
  id: serial("id").primaryKey(),
  baseCurrency: text("base_currency").notNull(),
  targetCurrency: text("target_currency").notNull(),
  rate: real("rate").notNull(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const translations = pgTable("translations", {
  id: serial("id").primaryKey(),
  sourceText: text("source_text").notNull(),
  sourceLang: text("source_lang").notNull(),
  targetLang: text("target_lang").notNull(),
  translatedText: text("translated_text").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const travelMemories = pgTable("travel_memories", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull(),
  cityId: integer("city_id").references(() => cities.id),
  title: text("title").notNull(),
  description: text("description"),
  visitDate: timestamp("visit_date").notNull(),
  photos: jsonb("photos").$type<string[]>().default([]).notNull(),
  notes: text("notes"),
  rating: real("rating"),
  mood: text("mood"),
  weather: text("weather"),
  companions: jsonb("companions").$type<string[]>().default([]).notNull(),
  expenses: real("expenses"),
  tags: jsonb("tags").$type<string[]>().default([]).notNull(),
  isPublic: boolean("is_public").default(false).notNull(),
  location: jsonb("location").$type<{lat: number, lng: number, address: string}>(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const memoryComments = pgTable("memory_comments", {
  id: serial("id").primaryKey(),
  memoryId: integer("memory_id").notNull().references(() => travelMemories.id),
  userId: text("user_id").notNull(),
  userName: text("user_name").notNull(),
  comment: text("comment").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const memoryLikes = pgTable("memory_likes", {
  id: serial("id").primaryKey(),
  memoryId: integer("memory_id").notNull().references(() => travelMemories.id),
  userId: text("user_id").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// DEPRECATED: Preserved for data migration. Migrated to Mapbox + OSM Nominatim (Nov 2025)
// This table is no longer actively used but is preserved to maintain existing cached data.
// New POI data is sourced from Mapbox and OSM Nominatim providers instead.
// Google Places Cache Tables - for authentic destination and restaurant data
export const googlePlacesCache = pgTable("google_places_cache", {
  id: serial("id").primaryKey(),
  cityId: integer("city_id").notNull().references(() => cities.id),
  placeId: text("place_id").notNull().unique(), // Google Places API place_id
  name: text("name").notNull(),
  entityType: text("entity_type").notNull(), // 'destination' or 'restaurant'
  rating: real("rating"),
  priceLevel: integer("price_level"), // 0-4 from Google
  photoReference: text("photo_reference"), // Google photo reference
  photoUrl: text("photo_url"), // Generated photo URL
  address: text("address"),
  website: text("website"),
  phoneNumber: text("phone_number"),
  businessStatus: text("business_status"), // OPERATIONAL, CLOSED_TEMPORARILY, etc
  
  // Metadata
  types: jsonb("types").$type<string[]>().default([]).notNull(), // Google place types
  geometry: jsonb("geometry").$type<{
    lat: number;
    lng: number;
  }>().notNull(),
  
  // Cache management
  lastFetched: timestamp("last_fetched").defaultNow().notNull(),
  isStale: boolean("is_stale").default(false).notNull(),
  fetchAttempts: integer("fetch_attempts").default(1).notNull(),
  
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// City ingestion status - tracks which cities have been populated with Google Places data
export const cityIngestionStatus = pgTable("city_ingestion_status", {
  id: serial("id").primaryKey(),
  cityId: integer("city_id").notNull().references(() => cities.id).unique(),
  destinationsIngested: boolean("destinations_ingested").default(false).notNull(),
  restaurantsIngested: boolean("restaurants_ingested").default(false).notNull(),
  lastIngestedDestinations: timestamp("last_ingested_destinations"),
  lastIngestedRestaurants: timestamp("last_ingested_restaurants"),
  destinationCount: integer("destination_count").default(0).notNull(),
  restaurantCount: integer("restaurant_count").default(0).notNull(),
  
  // Tracking for refresh policies
  nextDestinationRefresh: timestamp("next_destination_refresh"),
  nextRestaurantRefresh: timestamp("next_restaurant_refresh"),
  
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Restaurant snapshots - denormalized display-ready restaurant records per city/cuisine
export const restaurantSnapshots = pgTable("restaurant_snapshots", {
  id: serial("id").primaryKey(),
  cityId: integer("city_id").notNull().references(() => cities.id),
  cuisine: text("cuisine").notNull(), // pakistani, indian, chinese, etc.
  name: text("name").notNull(),
  description: text("description").notNull(),
  rating: real("rating").notNull(),
  reviewCount: integer("review_count").notNull(),
  priceLevel: text("price_level").notNull(), // $, $$, $$$, $$$$, $$$$$
  estimatedTime: text("estimated_time").notNull(), // "15-20 min"
  location: text("location").notNull(),
  imageUrl: text("image_url").notNull(),
  searchUrl: text("search_url").notNull(), // Google search URL with city name
  
  // Provider metadata
  sourceProvider: text("source_provider").notNull(), // 'google_places', 'curated', 'fallback'
  sourcePlaceId: text("source_place_id"), // Original provider place ID
  sourceRating: real("source_rating"), // Original provider rating
  isVerified: boolean("is_verified").default(false).notNull(), // Editorial verification flag
  
  // Cache management  
  lastFetched: timestamp("last_fetched").defaultNow().notNull(),
  isStale: boolean("is_stale").default(false).notNull(),
  refreshNeededAt: timestamp("refresh_needed_at"), // When data should be refreshed
  
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Restaurant curations - editorial overrides for guaranteed real establishments
export const restaurantCurations = pgTable("restaurant_curations", {
  id: serial("id").primaryKey(),
  cityId: integer("city_id").notNull().references(() => cities.id),
  cuisine: text("cuisine").notNull(),
  name: text("name").notNull(),
  description: text("description").notNull(),
  rating: real("rating").notNull(),
  reviewCount: integer("review_count").notNull(),
  priceLevel: text("price_level").notNull(),
  estimatedTime: text("estimated_time").notNull(),
  location: text("location").notNull(),
  imageUrl: text("image_url").notNull(),
  searchUrl: text("search_url").notNull(),
  
  // Curation metadata
  curatedBy: text("curated_by").notNull(), // Who added this curation
  curatedReason: text("curated_reason"), // Why this restaurant was curated
  isActive: boolean("is_active").default(true).notNull(), // Can be disabled
  priority: integer("priority").default(0).notNull(), // Higher priority shows first
  
  // Real restaurant verification
  realEstablishment: boolean("real_establishment").default(true).notNull(), // Must be real
  verifiedWebsite: text("verified_website"), // Confirmed restaurant website
  verifiedPhone: text("verified_phone"), // Confirmed phone number
  verifiedAddress: text("verified_address"), // Confirmed address
  
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Insert schemas
export const insertCitySchema = createInsertSchema(cities).omit({ id: true });
export const insertDestinationSchema = createInsertSchema(destinations).omit({ id: true });
export const insertRestaurantSchema = createInsertSchema(restaurants).omit({ id: true });
export const insertUserPreferencesSchema = createInsertSchema(userPreferences).omit({ id: true, createdAt: true, updatedAt: true });
export const insertItinerarySchema = createInsertSchema(itineraries).omit({ id: true, createdAt: true });
export const insertCurrencyRateSchema = createInsertSchema(currencyRates).omit({ id: true, updatedAt: true });
export const insertTranslationSchema = createInsertSchema(translations).omit({ id: true, createdAt: true });
export const insertTravelMemorySchema = createInsertSchema(travelMemories).omit({ id: true, createdAt: true, updatedAt: true });
export const insertMemoryCommentSchema = createInsertSchema(memoryComments).omit({ id: true, createdAt: true });
export const insertMemoryLikeSchema = createInsertSchema(memoryLikes).omit({ id: true, createdAt: true });
export const insertTravelBookingSchema = createInsertSchema(travelBookings).omit({ id: true, createdAt: true, updatedAt: true });
// Expense tracking insert schemas with strict validation
export const insertExpenseCategorySchema = createInsertSchema(expenseCategories).omit({ id: true, createdAt: true, updatedAt: true }).extend({
  code: z.string().trim().min(1, "Category code is required"),
  label: z.string().trim().min(1, "Category label is required"),
  icon: z.string().optional(),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/, "Color must be a valid hex code").optional(),
  isActive: z.boolean().default(true),
  displayOrder: z.number().int().default(0),
});

export const insertExpenseSchema = createInsertSchema(expenses).omit({ id: true, createdAt: true, updatedAt: true }).extend({
  categoryId: z.number().int().positive("Category is required"),
  amount: z.coerce.number().positive("Amount must be greater than zero"),
  currency: z.string().regex(/^[A-Z]{3}$/, "Currency must be a 3-letter uppercase ISO code (e.g., USD)").default('USD'),
  source: z.enum(['manual', 'auto_parsed', 'receipt_scan', 'booking_cost']).default('manual'),
  expenseDate: z.coerce.date(),
  title: z.string().trim().min(1, "Title is required"),
});
export const insertTripJourneySchema = createInsertSchema(tripJourneys).omit({ id: true, createdAt: true, updatedAt: true });
export const insertTripSchema = createInsertSchema(trips).omit({ id: true, createdAt: true, updatedAt: true });
export const insertTripGuestSchema = createInsertSchema(tripGuests).omit({ id: true, createdAt: true, invitedAt: true });
export const insertTripDocumentSchema = createInsertSchema(tripDocuments).omit({ id: true, createdAt: true, updatedAt: true });
export const insertJourneyGuestSchema = createInsertSchema(journeyGuests).omit({ id: true, createdAt: true, invitedAt: true });
export const insertJourneyShareSchema = createInsertSchema(journeyShares).omit({ id: true, createdAt: true, updatedAt: true });
export const insertJourneyMemberSchema = createInsertSchema(journeyMembers).omit({ id: true, createdAt: true, updatedAt: true, joinedAt: true });
export const insertJourneyVersionRootSchema = createInsertSchema(journeyVersionRoots).omit({ id: true, createdAt: true, forkedAt: true });
export const insertUserTripOverlaySchema = createInsertSchema(userTripOverlays).omit({ id: true, createdAt: true, updatedAt: true });
export const insertUserBookingOverlaySchema = createInsertSchema(userBookingOverlays).omit({ id: true, createdAt: true, updatedAt: true });
export const insertImageAssetSchema = createInsertSchema(imageAssets).omit({ id: true, createdAt: true, updatedAt: true });
export const insertGooglePlacesCacheSchema = createInsertSchema(googlePlacesCache).omit({ id: true, createdAt: true, updatedAt: true });
export const insertCityIngestionStatusSchema = createInsertSchema(cityIngestionStatus).omit({ id: true, createdAt: true, updatedAt: true });
export const insertFlightTrackingSchema = createInsertSchema(flightTracking).omit({ id: true, createdAt: true, updatedAt: true });
export const insertFlightAlertSchema = createInsertSchema(flightAlerts).omit({ id: true, createdAt: true });
export const insertRestaurantSnapshotSchema = createInsertSchema(restaurantSnapshots).omit({ id: true, createdAt: true, updatedAt: true });
export const insertRestaurantCurationSchema = createInsertSchema(restaurantCurations).omit({ id: true, createdAt: true, updatedAt: true });

// Rachel Learning System schemas
export const insertRachelLearningSchema = createInsertSchema(rachelLearnings).omit({ id: true, learnedAt: true });
export const insertRachelConversationSchema = createInsertSchema(rachelConversations).omit({ id: true, createdAt: true });

// Replit Auth schemas
export const insertUserSchema = createInsertSchema(users);
export const upsertUserSchema = insertUserSchema.omit({ createdAt: true, updatedAt: true });

// Types
export type City = typeof cities.$inferSelect;
export type Destination = typeof destinations.$inferSelect;
export type Restaurant = typeof restaurants.$inferSelect;
export type UserPreferences = typeof userPreferences.$inferSelect;
export type Itinerary = typeof itineraries.$inferSelect;
export type CurrencyRate = typeof currencyRates.$inferSelect;
export type Translation = typeof translations.$inferSelect;
export type TravelMemory = typeof travelMemories.$inferSelect;
export type MemoryComment = typeof memoryComments.$inferSelect;
export type MemoryLike = typeof memoryLikes.$inferSelect;
export type ImageAsset = typeof imageAssets.$inferSelect;
export type TravelBooking = typeof travelBookings.$inferSelect;
export type ExpenseCategory = typeof expenseCategories.$inferSelect;
export type Expense = typeof expenses.$inferSelect;
export type InsertExpense = z.infer<typeof insertExpenseSchema>;
export type InsertExpenseCategory = z.infer<typeof insertExpenseCategorySchema>;
export type TripJourney = typeof tripJourneys.$inferSelect;
export type Trip = typeof trips.$inferSelect;
export type TripGuest = typeof tripGuests.$inferSelect;
export type TripDocument = typeof tripDocuments.$inferSelect;
export type JourneyGuest = typeof journeyGuests.$inferSelect;
export type JourneyShare = typeof journeyShares.$inferSelect;
export type JourneyMember = typeof journeyMembers.$inferSelect;
export type JourneyVersionRoot = typeof journeyVersionRoots.$inferSelect;
export type UserTripOverlay = typeof userTripOverlays.$inferSelect;
export type UserBookingOverlay = typeof userBookingOverlays.$inferSelect;
export type FlightTracking = typeof flightTracking.$inferSelect;
export type FlightAlert = typeof flightAlerts.$inferSelect;
export type GooglePlacesCache = typeof googlePlacesCache.$inferSelect;
export type CityIngestionStatus = typeof cityIngestionStatus.$inferSelect;
export type RestaurantSnapshot = typeof restaurantSnapshots.$inferSelect;
export type RestaurantCuration = typeof restaurantCurations.$inferSelect;

// Rachel Learning System types
export type RachelLearning = typeof rachelLearnings.$inferSelect;
export type InsertRachelLearning = z.infer<typeof insertRachelLearningSchema>;
export type RachelConversation = typeof rachelConversations.$inferSelect;
export type InsertRachelConversation = z.infer<typeof insertRachelConversationSchema>;

// Visa Requirements Cache Table
export const visaRequirements = pgTable("visa_requirements", {
  id: serial("id").primaryKey(),
  passportCountry: varchar("passport_country", { length: 100 }).notNull(),
  destinationCountry: varchar("destination_country", { length: 100 }).notNull(),
  visaRequired: text("visa_required").notNull(), // "not_required", "visa_required", "eta_required", "visa_on_arrival", etc.
  allowedStay: text("allowed_stay"), // "90 days", "30 days", etc.
  visaFreeStay: text("visa_free_stay"), // Additional info about visa-free duration
  requirements: text("requirements"), // Additional requirements text
  processingTime: text("processing_time"), // "1-5 days", "instant", etc.
  eVisaUrl: text("e_visa_url"), // Official eVisa application URL
  additionalInfo: text("additional_info"), // Any extra notes
  color: varchar("color", { length: 50 }), // "green", "yellow", "red" for UI
  lastUpdated: timestamp("last_updated").notNull().defaultNow(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => [
  unique("visa_passport_destination_unique").on(table.passportCountry, table.destinationCountry)
]);

export const insertVisaRequirementsSchema = createInsertSchema(visaRequirements);

export type VisaRequirement = typeof visaRequirements.$inferSelect;
export type InsertVisaRequirement = z.infer<typeof insertVisaRequirementsSchema>;

// ================================
// LOCATION SHARING SYSTEM (Premium Feature)
// ================================

// Journey-level location sharing permissions
export const journeyLocationSharing = pgTable("journey_location_sharing", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  journeyId: varchar("journey_id").notNull(), // References tripJourneys.id
  userId: varchar("user_id").notNull(), // Who's sharing their location
  isEnabled: boolean("is_enabled").notNull().default(false),
  shareAllTrips: boolean("share_all_trips").notNull().default(true), // Share location in all trips within this journey
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// Trip-level (city-specific) location sharing permissions
export const tripLocationSharing = pgTable("trip_location_sharing", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tripId: varchar("trip_id").notNull(), // References trips.id
  userId: varchar("user_id").notNull(), // Who's sharing their location
  isEnabled: boolean("is_enabled").notNull().default(true),
  startDate: timestamp("start_date"), // Optional: custom start date for sharing
  endDate: timestamp("end_date"), // Optional: custom end date for sharing
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// Real-time location data (ephemeral - auto-delete after 30 days)
export const locationHistory = pgTable("location_history", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  journeyId: varchar("journey_id"), // Optional: associate with journey
  tripId: varchar("trip_id"), // Optional: associate with specific trip
  latitude: decimal("latitude", { precision: 10, scale: 8 }).notNull(), // Max: ±90.00000000 (8 decimal places = ~1mm precision)
  longitude: decimal("longitude", { precision: 11, scale: 8 }).notNull(), // Max: ±180.00000000
  accuracy: integer("accuracy"), // Accuracy in meters (from Geolocation API)
  batteryLevel: integer("battery_level"), // Battery percentage (0-100)
  isCharging: boolean("is_charging"), // Whether device is charging
  timestamp: timestamp("timestamp").notNull().defaultNow(),
}, (table) => [
  index("location_history_user_idx").on(table.userId),
  index("location_history_journey_idx").on(table.journeyId),
  index("location_history_timestamp_idx").on(table.timestamp), // For cleanup cron
]);

// Active location sharing sessions
export const activeSharingSessions = pgTable("active_sharing_sessions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  journeyId: varchar("journey_id"),
  tripId: varchar("trip_id"), // Optional: specific trip if sharing only one city
  contextType: text("context_type").$type<'journey' | 'trip'>().notNull().default('journey'), // NEW FIELD: Context type for location sharing
  isActive: boolean("is_active").notNull().default(true),
  startedAt: timestamp("started_at").notNull().defaultNow(),
  expiresAt: timestamp("expires_at"), // Null = shares until manually stopped
  lastLocationUpdate: timestamp("last_location_update"), // Last time we received location from this user
  lastLatitude: decimal("last_latitude", { precision: 10, scale: 8 }), // Cache for quick display
  lastLongitude: decimal("last_longitude", { precision: 11, scale: 8 }),
  lastAccuracy: integer("last_accuracy"),
  lastBatteryLevel: integer("last_battery_level"),
}, (table) => [
  index("active_sessions_journey_idx").on(table.journeyId),
  index("active_sessions_user_idx").on(table.userId),
]);

// Rachel's POI suggestions tracking (prevent spam)
export const rachelPOISuggestions = pgTable("rachel_poi_suggestions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  journeyId: varchar("journey_id"),
  tripId: varchar("trip_id"),
  poiName: varchar("poi_name").notNull(),
  poiType: varchar("poi_type"), // "destination" | "restaurant" | "activity"
  proximityMeters: integer("proximity_meters"), // How close user was when suggestion was made
  userLatitude: decimal("user_latitude", { precision: 10, scale: 8 }),
  userLongitude: decimal("user_longitude", { precision: 11, scale: 8 }),
  suggestedAt: timestamp("suggested_at").notNull().defaultNow(),
  userResponse: varchar("user_response"), // "accepted" | "declined" | "saved_for_later" | "ignored"
  respondedAt: timestamp("responded_at"),
}, (table) => [
  index("poi_suggestions_user_idx").on(table.userId),
  index("poi_suggestions_journey_idx").on(table.journeyId),
]);

// Completed activities tracking (for "you just finished X, here's what's nearby" feature)
export const completedActivities = pgTable("completed_activities", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  journeyId: varchar("journey_id"),
  tripId: varchar("trip_id"),
  itineraryId: integer("itinerary_id"), // Optional reference to itinerary
  activityTitle: varchar("activity_title").notNull(),
  activityType: varchar("activity_type"), // "destination" | "restaurant" | "activity"
  completedAt: timestamp("completed_at").notNull().defaultNow(),
  completionLatitude: decimal("completion_latitude", { precision: 10, scale: 8 }), // Where they marked it complete
  completionLongitude: decimal("completion_longitude", { precision: 11, scale: 8 }),
  durationMinutes: integer("duration_minutes"), // How long they spent there
}, (table) => [
  index("completed_activities_user_idx").on(table.userId),
  index("completed_activities_journey_idx").on(table.journeyId),
]);

export const insertJourneyLocationSharingSchema = createInsertSchema(journeyLocationSharing).omit({ id: true, createdAt: true, updatedAt: true });
export const insertTripLocationSharingSchema = createInsertSchema(tripLocationSharing).omit({ id: true, createdAt: true });
export const insertLocationHistorySchema = createInsertSchema(locationHistory).omit({ id: true, timestamp: true });
export const insertActiveSharingSessionSchema = createInsertSchema(activeSharingSessions).omit({ id: true, startedAt: true });
export const insertRachelPOISuggestionSchema = createInsertSchema(rachelPOISuggestions).omit({ id: true, suggestedAt: true });
export const insertCompletedActivitySchema = createInsertSchema(completedActivities).omit({ id: true, completedAt: true });

export type JourneyLocationSharing = typeof journeyLocationSharing.$inferSelect;
export type TripLocationSharing = typeof tripLocationSharing.$inferSelect;
export type LocationHistory = typeof locationHistory.$inferSelect;
export type ActiveSharingSession = typeof activeSharingSessions.$inferSelect;
export type RachelPOISuggestion = typeof rachelPOISuggestions.$inferSelect;
export type CompletedActivity = typeof completedActivities.$inferSelect;

export type InsertJourneyLocationSharing = z.infer<typeof insertJourneyLocationSharingSchema>;
export type InsertTripLocationSharing = z.infer<typeof insertTripLocationSharingSchema>;
export type InsertLocationHistory = z.infer<typeof insertLocationHistorySchema>;
export type InsertActiveSharingSession = z.infer<typeof insertActiveSharingSessionSchema>;
export type InsertRachelPOISuggestion = z.infer<typeof insertRachelPOISuggestionSchema>;
export type InsertCompletedActivity = z.infer<typeof insertCompletedActivitySchema>;

// API Usage Tracking Table
export const apiUsageTracking = pgTable("api_usage_tracking", {
  id: serial("id").primaryKey(),
  apiProvider: varchar("api_provider").notNull(), // amadeus, kiwi, expedia, etc.
  monthYear: varchar("month_year").notNull(), // Format: YYYY-MM
  callCount: integer("call_count").notNull().default(0),
  limit: integer("limit").notNull(), // Monthly limit for this API
  lastCallAt: timestamp("last_call_at"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => [
  // Unique constraint to ensure one row per provider per month
  unique("api_usage_provider_month_unique").on(table.apiProvider, table.monthYear)
]);

export const insertApiUsageTrackingSchema = createInsertSchema(apiUsageTracking);

export type ApiUsageTracking = typeof apiUsageTracking.$inferSelect;
export type InsertApiUsageTracking = z.infer<typeof insertApiUsageTrackingSchema>;

// Flight API Comparisons - Track dual-source validation for data-driven API decision
export const flightApiComparisons = pgTable("flight_api_comparisons", {
  id: serial("id").primaryKey(),
  flightTrackingId: integer("flight_tracking_id").references(() => flightTracking.id, { onDelete: 'cascade' }),
  
  // Flight identification
  airline: text("airline").notNull(),
  flightNumber: text("flight_number").notNull(),
  departureAirport: text("departure_airport").notNull(),
  arrivalAirport: text("arrival_airport").notNull(),
  flightDate: text("flight_date").notNull(), // YYYY-MM-DD
  
  // AeroDataBox data (source: aerodatabox)
  aeroScheduledDeparture: timestamp("aero_scheduled_departure", { withTimezone: true }),
  aeroEstimatedDeparture: timestamp("aero_estimated_departure", { withTimezone: true }),
  aeroActualDeparture: timestamp("aero_actual_departure", { withTimezone: true }),
  aeroScheduledArrival: timestamp("aero_scheduled_arrival", { withTimezone: true }),
  aeroEstimatedArrival: timestamp("aero_estimated_arrival", { withTimezone: true }),
  aeroActualArrival: timestamp("aero_actual_arrival", { withTimezone: true }),
  aeroDepartureGate: text("aero_departure_gate"),
  aeroArrivalGate: text("aero_arrival_gate"),
  aeroDepartureTerminal: text("aero_departure_terminal"),
  aeroArrivalTerminal: text("aero_arrival_terminal"),
  aeroStatus: text("aero_status"),
  aeroConfidence: text("aero_confidence").$type<'high' | 'medium' | 'low'>(),
  aeroResponseTime: integer("aero_response_time"), // API response time in ms
  aeroError: text("aero_error"), // Error message if API failed
  
  // Aviationstack data (source: aviationstack)
  avioScheduledDeparture: timestamp("avio_scheduled_departure", { withTimezone: true }),
  avioEstimatedDeparture: timestamp("avio_estimated_departure", { withTimezone: true }),
  avioActualDeparture: timestamp("avio_actual_departure", { withTimezone: true }),
  avioScheduledArrival: timestamp("avio_scheduled_arrival", { withTimezone: true }),
  avioEstimatedArrival: timestamp("avio_estimated_arrival", { withTimezone: true }),
  avioActualArrival: timestamp("avio_actual_arrival", { withTimezone: true }),
  avioDepartureGate: text("avio_departure_gate"),
  avioArrivalGate: text("avio_arrival_gate"),
  avioDepartureTerminal: text("avio_departure_terminal"),
  avioArrivalTerminal: text("avio_arrival_terminal"),
  avioStatus: text("avio_status"),
  avioDelayMinutes: integer("avio_delay_minutes"),
  avioResponseTime: integer("avio_response_time"), // API response time in ms
  avioError: text("avio_error"), // Error message if API failed
  
  // Decision tracking
  chosenSource: text("chosen_source").notNull().$type<'aerodatabox' | 'aviationstack' | 'both_agree'>(),
  chosenReason: text("chosen_reason").notNull(), // Why we chose this source
  
  // Discrepancy metrics
  arrivalTimeDiffMinutes: integer("arrival_time_diff_minutes"), // Difference in estimated arrival (signed)
  departureTimeDiffMinutes: integer("departure_time_diff_minutes"), // Difference in estimated departure (signed)
  gateMatch: boolean("gate_match"), // Do arrival gates match?
  terminalMatch: boolean("terminal_match"), // Do arrival terminals match?
  statusMatch: boolean("status_match"), // Do statuses match?
  hasSignificantDiscrepancy: boolean("has_significant_discrepancy").notNull(), // >10 min difference or gate mismatch
  
  // Metadata
  sampledAt: timestamp("sampled_at").notNull().defaultNow(),
  
  // Optional: Ground truth for validation (can be updated later)
  groundTruthSource: text("ground_truth_source"), // e.g., "tripit_pro", "alaska_airlines", "manual"
  groundTruthArrival: timestamp("ground_truth_arrival", { withTimezone: true }),
  groundTruthGate: text("ground_truth_gate"),
  correctSource: text("correct_source").$type<'aerodatabox' | 'aviationstack' | 'both' | 'neither' | 'unknown'>(),
}, (table) => [
  // Index for time-based analysis
  index("flight_api_comparisons_sampled_idx").on(table.sampledAt),
  // Index for flight lookup
  index("flight_api_comparisons_flight_idx").on(table.airline, table.flightNumber, table.flightDate),
  // Index for discrepancy analysis
  index("flight_api_comparisons_discrepancy_idx").on(table.hasSignificantDiscrepancy, table.sampledAt)
]);

export const insertFlightApiComparisonSchema = createInsertSchema(flightApiComparisons).omit({ 
  id: true, 
  sampledAt: true 
});

export type FlightApiComparison = typeof flightApiComparisons.$inferSelect;
export type InsertFlightApiComparison = z.infer<typeof insertFlightApiComparisonSchema>;

// Location Sessions - Standalone location sharing sessions
export const locationSessions = pgTable("location_sessions", {
  id: serial("id").primaryKey(),
  ownerId: varchar("owner_id").notNull().references(() => users.id),
  label: text("label").notNull(), // e.g., "Family Road Trip"
  status: text("status").notNull().$type<'active' | 'paused' | 'ended'>().default('active'),
  visibility: text("visibility").notNull().$type<'private' | 'invite_only'>().default('invite_only'),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
  // Track when we last sent a wake-up push notification to all participants
  // Only send push every 24 hours to avoid spam; WebSocket + Periodic Background Sync handles the rest
  lastActivationPing: timestamp("last_activation_ping"),
});

export const insertLocationSessionSchema = createInsertSchema(locationSessions).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type LocationSession = typeof locationSessions.$inferSelect;
export type InsertLocationSession = z.infer<typeof insertLocationSessionSchema>;

// Location Session Members - Participants in location sharing sessions
export const locationSessionMembers = pgTable("location_session_members", {
  id: serial("id").primaryKey(),
  sessionId: integer("session_id").notNull().references(() => locationSessions.id, { onDelete: 'cascade' }),
  userId: varchar("user_id").references(() => users.id), // Nullable for pending invites
  role: text("role").notNull().$type<'owner' | 'member'>().default('member'),
  joinedAt: timestamp("joined_at"), // Nullable until invite accepted
  inviteStatus: text("invite_status").notNull().$type<'pending' | 'accepted' | 'declined'>().default('pending'),
  inviteEmail: text("invite_email").notNull(), // Email address for pending invites
  inviteToken: varchar("invite_token", { length: 64 }).unique(), // Unique token for invitation link
  expiresAt: timestamp("expires_at"), // Token expiration
  timezone: text("timezone"), // User's current timezone (e.g., "America/New_York")
  registeredUserId: varchar("registered_user_id").references(() => users.id), // Links to user if they're registered
  isRegisteredAtInvite: boolean("is_registered_at_invite").notNull().default(false), // Tracks if they were registered when invited
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => [
  // Prevent duplicate members per session
  unique("location_session_members_session_email_unique").on(table.sessionId, table.inviteEmail)
]);

export const insertLocationSessionMemberSchema = createInsertSchema(locationSessionMembers).omit({
  id: true,
  createdAt: true,
});

export type LocationSessionMember = typeof locationSessionMembers.$inferSelect;
export type InsertLocationSessionMember = z.infer<typeof insertLocationSessionMemberSchema>;

// Location Fixes - GPS location updates from participants with enhanced tracking
export const locationFixes = pgTable("location_fixes", {
  id: serial("id").primaryKey(),
  sessionId: integer("session_id").notNull().references(() => locationSessions.id, { onDelete: 'cascade' }),
  userId: varchar("user_id").notNull().references(() => users.id),
  journeyId: varchar("journey_id"),
  tripId: varchar("trip_id"),
  contextType: text("context_type").$type<'session' | 'trip' | 'journey'>().notNull().default('session'),
  latitude: real("latitude").notNull(),
  longitude: real("longitude").notNull(),
  accuracy: real("accuracy").notNull(), // GPS accuracy in meters
  speed: real("speed"),
  heading: real("heading"),
  altitude: real("altitude"),
  altitudeAccuracy: real("altitude_accuracy"),
  battery: integer("battery"), // Battery percentage (nullable)
  isCharging: boolean("is_charging"),
  deviceModel: text("device_model"),
  osVersion: text("os_version"),
  appVersion: text("app_version"),
  source: text("source").$type<'foreground' | 'background' | 'periodic_sync' | 'push'>().notNull().default('foreground'),
  timestamp: timestamp("timestamp").notNull(), // When location was captured
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => [
  // Composite index for efficient latest-fix-per-user queries
  index("location_fixes_session_user_time_idx").on(table.sessionId, table.userId, table.timestamp),
  // Index for user lookup
  index("location_fixes_user_time_idx").on(table.userId, table.timestamp),
  // Index for timestamp-based queries
  index("location_fixes_timestamp_idx").on(table.timestamp)
]);

export const insertLocationFixSchema = createInsertSchema(locationFixes).omit({
  id: true,
  createdAt: true,
});

export type LocationFix = typeof locationFixes.$inferSelect;
export type InsertLocationFix = z.infer<typeof insertLocationFixSchema>;

// Trusted Contacts - Recurring location sharing contacts
export const trustedContacts = pgTable("trusted_contacts", {
  id: serial("id").primaryKey(),
  ownerId: varchar("owner_id").notNull().references(() => users.id, { onDelete: 'cascade' }),
  contactUserId: varchar("contact_user_id").references(() => users.id), // Nullable if contact hasn't joined yet
  contactEmail: text("contact_email").notNull(), // Email for invitations
  nickname: text("nickname"), // Optional friendly name
  sharingDefault: text("sharing_default").notNull().$type<'always' | 'scheduled' | 'manual'>().default('manual'),
  status: text("status").notNull().$type<'active' | 'pending' | 'blocked'>().default('pending'),
  lastSharedSessionId: integer("last_shared_session_id").references(() => locationSessions.id),
  notes: text("notes"), // Personal notes about this contact
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
}, (table) => [
  // Prevent duplicate contacts per owner-email pair
  unique("trusted_contacts_owner_email_unique").on(table.ownerId, table.contactEmail)
]);

export const insertTrustedContactSchema = createInsertSchema(trustedContacts).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type TrustedContact = typeof trustedContacts.$inferSelect;
export type InsertTrustedContact = z.infer<typeof insertTrustedContactSchema>;

// Location Alerts - Notifications and alerts for location sharing sessions
export const locationAlerts = pgTable("location_alerts", {
  id: serial("id").primaryKey(),
  sessionId: integer("session_id").notNull().references(() => locationSessions.id, { onDelete: 'cascade' }),
  senderId: varchar("sender_id").notNull().references(() => users.id),
  alertType: text("alert_type").notNull().$type<'sos' | 'eta_share' | 'im_here' | 'battery_low' | 'geofence_enter' | 'geofence_exit'>(),
  message: text("message"),
  latitude: real("latitude"),
  longitude: real("longitude"),
  metadata: jsonb("metadata"), // Extra data like ETA minutes, battery level, geofence name
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => [
  index("location_alerts_session_created_idx").on(table.sessionId, table.createdAt)
]);

export const insertLocationAlertSchema = createInsertSchema(locationAlerts).omit({
  id: true,
  createdAt: true,
});

export type LocationAlert = typeof locationAlerts.$inferSelect;
export type InsertLocationAlert = z.infer<typeof insertLocationAlertSchema>;

// Location Geofences - Geographic boundaries for alerts
export const locationGeofences = pgTable("location_geofences", {
  id: serial("id").primaryKey(),
  sessionId: integer("session_id").notNull().references(() => locationSessions.id, { onDelete: 'cascade' }),
  creatorId: varchar("creator_id").notNull().references(() => users.id),
  name: text("name").notNull(), // e.g., "Home", "Airport", "Hotel"
  latitude: real("latitude").notNull(),
  longitude: real("longitude").notNull(),
  radiusMeters: integer("radius_meters").notNull().default(100), // Geofence radius
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => [
  index("location_geofences_session_idx").on(table.sessionId)
]);

export const insertLocationGeofenceSchema = createInsertSchema(locationGeofences).omit({
  id: true,
  createdAt: true,
});

export type LocationGeofence = typeof locationGeofences.$inferSelect;
export type InsertLocationGeofence = z.infer<typeof insertLocationGeofenceSchema>;

// Location Staleness Notifications - Track notification history for staleness alerts
export const locationStalenessNotifications = pgTable("location_staleness_notifications", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: 'cascade' }),
  sessionId: integer("session_id").notNull().references(() => locationSessions.id, { onDelete: 'cascade' }),
  urgencyLevel: text("urgency_level").notNull().$type<'normal' | 'urgent'>(),
  notificationType: text("notification_type").notNull().$type<'email' | 'push'>(),
  sentAt: timestamp("sent_at").notNull().defaultNow(),
}, (table) => [
  // Index for cooldown checks (find latest notification for user+session+urgency)
  index("staleness_notif_user_session_urgency_idx").on(table.userId, table.sessionId, table.urgencyLevel, table.sentAt)
]);

export const insertLocationStalenessNotificationSchema = createInsertSchema(locationStalenessNotifications).omit({
  id: true,
  sentAt: true,
});

export type LocationStalenessNotification = typeof locationStalenessNotifications.$inferSelect;
export type InsertLocationStalenessNotification = z.infer<typeof insertLocationStalenessNotificationSchema>;

// ============================================================================
// RACHEL'S SHARED KNOWLEDGE SYSTEM
// Verified facts that Rachel learns and shares across all users
// ============================================================================

// Knowledge Facts - Verified facts with confidence scoring and scope
export const knowledgeFacts = pgTable("knowledge_facts", {
  id: serial("id").primaryKey(),
  
  // Fact categorization
  category: text("category").notNull().$type<'visa' | 'entry_requirements' | 'vaccination' | 'currency' | 'customs' | 'safety' | 'transportation' | 'general'>(),
  subject: text("subject").notNull(), // e.g., "visa_policy", "entry_requirement", "vaccination_required"
  
  // Scope determines who can see this fact
  scope: text("scope").notNull().$type<'user' | 'cohort' | 'global'>().default('user'),
  
  // Fact parameters (for querying/matching)
  params: jsonb("params").$type<{
    passportCountry?: string;
    destinationCountry?: string;
    durationDays?: number;
    purpose?: string;
    [key: string]: any;
  }>().notNull().default({}),
  
  // The actual fact content
  factValue: text("fact_value").notNull(), // e.g., "US passport holders can stay visa-free for 90 days"
  referenceText: text("reference_text"), // Original text from source document
  
  // Confidence and verification
  confidence: real("confidence").notNull().default(0.5), // 0-1 scale
  status: text("status").notNull().$type<'verified' | 'weakly_verified' | 'unverified'>().default('unverified'),
  
  // Versioning
  validFrom: timestamp("valid_from").defaultNow(),
  validTo: timestamp("valid_to"), // null = still valid
  supersedesId: integer("supersedes_id").references((): any => knowledgeFacts.id), // Previous version this replaces
  
  // Provenance
  createdByUserId: varchar("created_by_user_id").references(() => users.id),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
}, (table) => [
  index("knowledge_facts_category_idx").on(table.category),
  index("knowledge_facts_scope_status_idx").on(table.scope, table.status),
  index("knowledge_facts_params_idx").on(table.params), // GIN index for JSONB queries
]);

export const insertKnowledgeFactSchema = createInsertSchema(knowledgeFacts).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type KnowledgeFact = typeof knowledgeFacts.$inferSelect;
export type InsertKnowledgeFact = z.infer<typeof insertKnowledgeFactSchema>;

// Fact Sources - Track where facts came from for verification
export const factSources = pgTable("fact_sources", {
  id: serial("id").primaryKey(),
  factId: integer("fact_id").notNull().references(() => knowledgeFacts.id, { onDelete: 'cascade' }),
  
  // Source type and trust level
  sourceType: text("source_type").notNull().$type<'user_document' | 'official_api' | 'gov_website' | 'agent_research' | 'curated_ruleset'>(),
  trustScore: real("trust_score").notNull().default(0.5), // 0-1 scale based on source type
  
  // Source details
  sourceUrl: text("source_url"), // URL if from web
  sourceDomain: text("source_domain"), // e.g., "state.gov", "evisa.gov.tr"
  documentRef: text("document_ref"), // Reference to uploaded document if applicable
  extractedText: text("extracted_text"), // The exact text that was extracted
  
  // Verification metadata
  checksum: text("checksum"), // Hash of source content for change detection
  extractedAt: timestamp("extracted_at").notNull().defaultNow(),
  lastVerifiedAt: timestamp("last_verified_at"),
}, (table) => [
  index("fact_sources_fact_idx").on(table.factId),
  index("fact_sources_type_idx").on(table.sourceType),
]);

export const insertFactSourceSchema = createInsertSchema(factSources).omit({
  id: true,
  extractedAt: true,
});

export type FactSource = typeof factSources.$inferSelect;
export type InsertFactSource = z.infer<typeof insertFactSourceSchema>;

// Fact Feedback - User votes on fact accuracy
export const factFeedback = pgTable("fact_feedback", {
  id: serial("id").primaryKey(),
  factId: integer("fact_id").notNull().references(() => knowledgeFacts.id, { onDelete: 'cascade' }),
  userId: varchar("user_id").notNull().references(() => users.id),
  
  vote: text("vote").notNull().$type<'accurate' | 'inaccurate' | 'outdated'>(),
  reason: text("reason"), // Optional explanation
  
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => [
  index("fact_feedback_fact_idx").on(table.factId),
  unique("fact_feedback_user_fact_unique").on(table.factId, table.userId), // One vote per user per fact
]);

export const insertFactFeedbackSchema = createInsertSchema(factFeedback).omit({
  id: true,
  createdAt: true,
});

export type FactFeedback = typeof factFeedback.$inferSelect;
export type InsertFactFeedback = z.infer<typeof insertFactFeedbackSchema>;

export type InsertCity = z.infer<typeof insertCitySchema>;
export type InsertDestination = z.infer<typeof insertDestinationSchema>;
export type InsertRestaurant = z.infer<typeof insertRestaurantSchema>;
export type InsertUserPreferences = z.infer<typeof insertUserPreferencesSchema>;
export type InsertItinerary = z.infer<typeof insertItinerarySchema>;
export type InsertCurrencyRate = z.infer<typeof insertCurrencyRateSchema>;
export type InsertTranslation = z.infer<typeof insertTranslationSchema>;
export type InsertTravelMemory = z.infer<typeof insertTravelMemorySchema>;
export type InsertMemoryComment = z.infer<typeof insertMemoryCommentSchema>;
export type InsertMemoryLike = z.infer<typeof insertMemoryLikeSchema>;
export type InsertTravelBooking = z.infer<typeof insertTravelBookingSchema>;
export type InsertTripJourney = z.infer<typeof insertTripJourneySchema>;
export type InsertTrip = z.infer<typeof insertTripSchema>;
export type InsertTripGuest = z.infer<typeof insertTripGuestSchema>;
export type InsertTripDocument = z.infer<typeof insertTripDocumentSchema>;
export type InsertJourneyShare = z.infer<typeof insertJourneyShareSchema>;
export type InsertJourneyMember = z.infer<typeof insertJourneyMemberSchema>;
export type InsertJourneyVersionRoot = z.infer<typeof insertJourneyVersionRootSchema>;
export type InsertUserTripOverlay = z.infer<typeof insertUserTripOverlaySchema>;
export type InsertUserBookingOverlay = z.infer<typeof insertUserBookingOverlaySchema>;
export type InsertFlightTracking = z.infer<typeof insertFlightTrackingSchema>;
export type InsertFlightAlert = z.infer<typeof insertFlightAlertSchema>;
export type InsertGooglePlacesCache = z.infer<typeof insertGooglePlacesCacheSchema>;
export type InsertCityIngestionStatus = z.infer<typeof insertCityIngestionStatusSchema>;
export type InsertRestaurantSnapshot = z.infer<typeof insertRestaurantSnapshotSchema>;
export type InsertRestaurantCuration = z.infer<typeof insertRestaurantCurationSchema>;
export type UpsertUser = z.infer<typeof upsertUserSchema>;
export type User = typeof users.$inferSelect;
