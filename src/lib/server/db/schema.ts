import {
	boolean,
	date,
	doublePrecision,
	index,
	integer,
	jsonb,
	pgTable,
	primaryKey,
	serial,
	text,
	time,
	timestamp,
	uniqueIndex,
	uuid,
	varchar
} from 'drizzle-orm/pg-core';
import type { CampusEventLocation } from '$lib/domain/event-locations';
import type { CandidateCover, CandidateSource, EventCandidateDraft } from '$lib/domain/event-candidates';
import { sql } from 'drizzle-orm';

export const users = pgTable(
	'users',
	{
		id: serial('id').primaryKey(),
		email: text('email').notNull(),
		password: text('password'),
		nickname: varchar('nickname', { length: 10 }),
		profileImg: text('profile_img'),
		provider: varchar('provider', { length: 40 }).notNull().default('local'),
		providerId: text('provider_id'),
		college: text('college'),
		department: text('department'),
		grade: varchar('grade', { length: 40 }),
		gender: varchar('gender', { length: 20 }),
		isOnboarded: boolean('is_onboarded').notNull().default(false),
		role: varchar('role', { length: 20 }).notNull().default('user'),
		isBanned: boolean('is_banned').notNull().default(false),
		status: varchar('status', { length: 20 }).notNull().default('ACTIVE'),
		createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
		updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull()
	},
	(table) => [
		uniqueIndex('users_email_unique').on(table.email),
		uniqueIndex('users_provider_id_unique').on(table.provider, table.providerId),
		uniqueIndex('users_nickname_unique').on(table.nickname)
	]
);

export const userSessions = pgTable(
	'user_sessions',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		tokenHash: varchar('token_hash', { length: 64 }).notNull(),
		userId: integer('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
		createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
	},
	(table) => [
		uniqueIndex('user_sessions_token_hash_unique').on(table.tokenHash),
		index('user_sessions_user_idx').on(table.userId),
		index('user_sessions_expires_idx').on(table.expiresAt)
	]
);

export const chatRooms = pgTable('chat_rooms', {
	id: uuid('id').defaultRandom().primaryKey(),
	source: text('source').notNull(),
	sourceKey: text('source_key').notNull(),
	title: text('title').notNull(),
	isGroup: boolean('is_group').default(false).notNull(),
	sequence: integer('sequence').default(0).notNull(),
	updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull()
}, (t) => [uniqueIndex('chat_rooms_source_key').on(t.source, t.sourceKey)]);

export const chatMembers = pgTable('chat_members', {
	roomId: uuid('room_id').notNull().references(() => chatRooms.id, { onDelete: 'cascade' }),
	userId: integer('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
	readThrough: integer('read_through').default(0).notNull()
}, (t) => [primaryKey({ columns: [t.roomId, t.userId] }), index('chat_members_user').on(t.userId)]);

export const chatMessages = pgTable('chat_messages', {
	roomId: uuid('room_id').notNull().references(() => chatRooms.id, { onDelete: 'cascade' }),
	sequence: integer('sequence').notNull(),
	senderId: integer('sender_id').references(() => users.id, { onDelete: 'set null' }),
	clientId: uuid('client_id').notNull(),
	body: text('body').notNull(),
	createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
}, (t) => [primaryKey({ columns: [t.roomId, t.sequence] }), uniqueIndex('chat_messages_retry').on(t.roomId, t.senderId, t.clientId)]);

export const chatBlocks = pgTable('chat_blocks', {
	userId: integer('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
	blockedId: integer('blocked_id').notNull().references(() => users.id, { onDelete: 'cascade' })
}, (t) => [primaryKey({ columns: [t.userId, t.blockedId] })]);

export const notices = pgTable(
	'notices',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		title: varchar('title', { length: 100 }).notNull(),
		content: text('content').notNull(),
		status: varchar('status', { length: 20 }).notNull().default('DRAFT'),
		isPinned: boolean('is_pinned').notNull().default(false),
		showOnHome: boolean('show_on_home').notNull().default(false),
		authorId: integer('author_id').references(() => users.id, { onDelete: 'set null' }),
		publishedAt: timestamp('published_at', { withTimezone: true }),
		createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
		updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull()
	},
	(table) => [
		index('notices_public_idx').on(table.status, table.isPinned, table.publishedAt),
		index('notices_home_idx').on(table.status, table.showOnHome, table.publishedAt)
	]
);

export const campusEvents = pgTable(
	'campus_events',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		title: varchar('title', { length: 120 }).notNull(),
		category: varchar('category', { length: 20 }).notNull(),
		organizer: varchar('organizer', { length: 120 }).notNull(),
		description: text('description').notNull(),
		externalUrl: text('external_url'),
		startsAt: timestamp('starts_at', { withTimezone: true }).notNull(),
		endsAt: timestamp('ends_at', { withTimezone: true }).notNull(),
		locationName: varchar('location_name', { length: 160 }).notNull(),
		location: jsonb('location').$type<CampusEventLocation>(),
		latitude: doublePrecision('latitude').notNull(),
		longitude: doublePrecision('longitude').notNull(),
		isVisible: boolean('is_visible').notNull().default(false),
		createdBy: integer('created_by').references(() => users.id, { onDelete: 'set null' }),
		createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
		updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull()
	},
	(table) => [index('campus_events_public_idx').on(table.isVisible, table.startsAt, table.endsAt)]
);

export const campusEventImages = pgTable(
	'campus_event_images',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		eventId: uuid('event_id')
			.notNull()
			.references(() => campusEvents.id, { onDelete: 'cascade' }),
		objectKey: text('object_key').notNull(),
		contentType: varchar('content_type', { length: 40 }).notNull(),
		byteSize: integer('byte_size').notNull(),
		displayOrder: integer('display_order').notNull().default(0),
		isCover: boolean('is_cover').notNull().default(false),
		createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
	},
	(table) => [
		uniqueIndex('campus_event_images_object_key_unique').on(table.objectKey),
		index('campus_event_images_event_order_idx').on(table.eventId, table.displayOrder)
	]
);

export const eventCandidates = pgTable('event_candidates', {
	id: uuid('id').defaultRandom().primaryKey(),
	dedupKey: text('dedup_key').unique(),
	draft: jsonb('draft').$type<EventCandidateDraft>().notNull(),
	suggestedDraft: jsonb('suggested_draft').$type<EventCandidateDraft>(),
	sources: jsonb('sources').$type<CandidateSource[]>().notNull().default([]),
	state: varchar('state', { length: 20 }).notNull().default('pending'),
	version: integer('version').notNull().default(1),
	coverImage: jsonb('cover_image').$type<CandidateCover>(),
	coverApproved: boolean('cover_approved').notNull().default(false),
	reviewFlags: jsonb('review_flags').$type<string[]>().notNull().default([]),
	manuallyEdited: boolean('manually_edited').notNull().default(false),
	publishedEventId: uuid('published_event_id').references(() => campusEvents.id, { onDelete: 'set null' }),
	publishedAt: timestamp('published_at', { withTimezone: true }),
	reviewedBy: integer('reviewed_by').references(() => users.id, { onDelete: 'set null' }),
	createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
	updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
}, (table) => [index('event_candidates_state_updated_idx').on(table.state, table.updatedAt)]);

export const eventCandidateSources = pgTable('event_candidate_sources', {
	identity: text('identity').primaryKey(),
	candidateId: uuid('candidate_id').notNull().references(() => eventCandidates.id, { onDelete: 'cascade' }),
	contentHash: text('content_hash').notNull(),
	updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
});

export const eventImportRuns = pgTable('event_import_runs', {
	id: uuid('id').defaultRandom().primaryKey(),
	slot: text('slot').notNull().unique(),
	status: varchar('status', { length: 20 }).notNull().default('running'),
	startedAt: timestamp('started_at', { withTimezone: true }).notNull().defaultNow(),
	finishedAt: timestamp('finished_at', { withTimezone: true }),
	newCount: integer('new_count').notNull().default(0),
	changedCount: integer('changed_count').notNull().default(0),
	message: text('message').notNull().default(''),
	checkedBoards: jsonb('checked_boards').$type<string[]>().notNull().default([]),
	checkpoint: jsonb('checkpoint').$type<import('../../domain/event-candidates').EventCollectionCheckpoint>()
}, (table) => [
	index('event_import_runs_started_idx').on(table.startedAt),
	uniqueIndex('event_import_runs_one_active').on(sql`(1)`).where(sql`${table.status} = 'running'`)
]);

export const eventNotificationSubscriptions = pgTable('event_notification_subscriptions', {
	id: uuid('id').defaultRandom().primaryKey(),
	userId: integer('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
	endpoint: text('endpoint').notNull().unique(),
	p256dh: text('p256dh').notNull(),
	auth: text('auth').notNull(),
	createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
}, (table) => [index('event_notification_subscriptions_user_idx').on(table.userId)]);

export const supportInquiries = pgTable(
	'support_inquiries',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		userId: integer('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		category: varchar('category', { length: 40 }).notNull(),
		title: varchar('title', { length: 60 }).notNull(),
		content: text('content').notNull(),
		status: varchar('status', { length: 20 }).notNull().default('WAITING'),
		answer: text('answer'),
		answeredBy: integer('answered_by').references(() => users.id, { onDelete: 'set null' }),
		answeredAt: timestamp('answered_at', { withTimezone: true }),
		answerUpdatedAt: timestamp('answer_updated_at', { withTimezone: true }),
		answerReadAt: timestamp('answer_read_at', { withTimezone: true }),
		createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
		updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull()
	},
	(table) => [
		index('support_inquiries_user_idx').on(table.userId, table.createdAt),
		index('support_inquiries_status_idx').on(table.status, table.createdAt)
	]
);

export const zones = pgTable('zones', {
	id: uuid('id').defaultRandom().primaryKey(),
	name: varchar('name', { length: 80 }).notNull(),
	slug: varchar('slug', { length: 80 }).notNull().unique(),
	centerLatitude: doublePrecision('center_latitude').notNull(),
	centerLongitude: doublePrecision('center_longitude').notNull(),
	polygon: jsonb('polygon'),
	displayOrder: integer('display_order').notNull().default(0),
	isVisible: boolean('is_visible').notNull().default(true),
	createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
	updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull()
});

export const campusSpots = pgTable('campus_spots', {
	id: varchar('id', { length: 120 }).primaryKey(),
	name: varchar('name', { length: 120 }).notNull(),
	type: varchar('type', { length: 20 }).notNull(),
	centerLatitude: doublePrecision('center_latitude').notNull(),
	centerLongitude: doublePrecision('center_longitude').notNull(),
	boundary: jsonb('boundary').notNull(),
	source: varchar('source', { length: 20 }).notNull(),
	osmId: varchar('osm_id', { length: 120 }),
	description: text('description').notNull().default(''),
	updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull()
});

export const placeCategories = pgTable('place_categories', {
	id: uuid('id').defaultRandom().primaryKey(),
	name: varchar('name', { length: 80 }).notNull(),
	slug: varchar('slug', { length: 80 }).notNull().unique(),
	icon: varchar('icon', { length: 40 }).notNull(),
	color: varchar('color', { length: 20 }).notNull(),
	displayOrder: integer('display_order').notNull().default(0),
	isVisible: boolean('is_visible').notNull().default(true),
	createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
	updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull()
});

export const places = pgTable('places', {
	id: uuid('id').defaultRandom().primaryKey(),
	type: varchar('type', { length: 40 }).notNull(),
	name: varchar('name', { length: 120 }).notNull(),
	categoryId: uuid('category_id')
		.notNull()
		.references(() => placeCategories.id),
	zoneId: uuid('zone_id')
		.references(() => zones.id),
	scope: varchar('scope', { length: 20 }).notNull().default('outside'),
	latitude: doublePrecision('latitude').notNull(),
	longitude: doublePrecision('longitude').notNull(),
	address: text('address'),
	roadAddress: text('road_address'),
	locationGuide: varchar('location_guide', { length: 160 }),
	operatingHours: varchar('operating_hours', { length: 240 }),
	phone: varchar('phone', { length: 40 }),
	description: text('description').notNull().default(''),
	isVisible: boolean('is_visible').notNull().default(true),
	displayPriority: integer('display_priority').notNull().default(0),
	createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
	updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull()
});

export const placeSources = pgTable('place_sources', {
	id: uuid('id').defaultRandom().primaryKey(),
	placeId: uuid('place_id')
		.notNull()
		.references(() => places.id),
	provider: varchar('provider', { length: 40 }).notNull(),
	providerPlaceId: varchar('provider_place_id', { length: 120 }),
	providerUrl: text('provider_url'),
	rawPayload: jsonb('raw_payload'),
	lastSyncedAt: timestamp('last_synced_at', { withTimezone: true }),
	createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
});

export const restaurantProfiles = pgTable('restaurant_profiles', {
	placeId: uuid('place_id')
		.primaryKey()
		.references(() => places.id),
	priceLevel: integer('price_level'),
	openingHours: jsonb('opening_hours'),
	menuSummary: text('menu_summary'),
	cuisine: varchar('cuisine', { length: 40 }).notNull().default('other'),
	sourceCategory: text('source_category').notNull().default(''),
	menus: jsonb('menus').notNull().default([]),
	catalogStatus: varchar('catalog_status', { length: 40 }).notNull().default('review_required'),
	catalogManaged: boolean('catalog_managed').notNull().default(false),
	naverPlaceUrl: text('naver_place_url'),
	kakaoPlaceUrl: text('kakao_place_url'),
	ratingAvg: doublePrecision('rating_avg'),
	reviewCount: integer('review_count').notNull().default(0),
	lastVerifiedAt: timestamp('last_verified_at', { withTimezone: true })
});

export const placeMemberships = pgTable('place_memberships', {
	id: varchar('id', { length: 160 }).primaryKey(),
	placeId: uuid('place_id').notNull().references(() => places.id),
	program: varchar('program', { length: 40 }).notNull().default('ku-membership'),
	periodLabel: varchar('period_label', { length: 80 }).notNull(),
	sourceName: text('source_name').notNull(),
	summary: text('summary').notNull(),
	benefits: jsonb('benefits').notNull(),
	conditions: jsonb('conditions').notNull(),
	sourceUrl: text('source_url').notNull(),
	sourceLabel: text('source_label').notNull(),
	checkedOn: date('checked_on').notNull(),
	status: varchar('status', { length: 20 }).notNull().default('active'),
	validFrom: date('valid_from'),
	validThrough: date('valid_through'),
	isPublished: boolean('is_published').notNull().default(false),
	verificationNote: text('verification_note').notNull(),
	updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull()
}, (table) => [index('place_memberships_place_idx').on(table.placeId)]);

export const shuttleStops = pgTable('shuttle_stops', {
	placeId: uuid('place_id')
		.primaryKey()
		.references(() => places.id),
	stopCode: varchar('stop_code', { length: 80 }).notNull(),
	direction: varchar('direction', { length: 80 }).notNull(),
	memo: text('memo')
});

export const shuttleSchedules = pgTable('shuttle_schedules', {
	id: uuid('id').defaultRandom().primaryKey(),
	stopId: uuid('stop_id')
		.notNull()
		.references(() => shuttleStops.placeId),
	dayType: varchar('day_type', { length: 40 }).notNull(),
	departureTime: time('departure_time').notNull(),
	routeName: varchar('route_name', { length: 120 }).notNull(),
	isActive: boolean('is_active').notNull().default(true)
});

export const cafeterias = pgTable('cafeterias', {
	placeId: uuid('place_id')
		.primaryKey()
		.references(() => places.id),
	name: varchar('name', { length: 120 }).notNull(),
	type: varchar('type', { length: 40 }).notNull()
});

export const cafeteriaMenus = pgTable('cafeteria_menus', {
	id: uuid('id').defaultRandom().primaryKey(),
	cafeteriaId: uuid('cafeteria_id')
		.notNull()
		.references(() => cafeterias.placeId),
	menuDate: varchar('menu_date', { length: 10 }).notNull(),
	mealType: varchar('meal_type', { length: 40 }).notNull(),
	items: jsonb('items').notNull(),
	source: varchar('source', { length: 80 }).notNull().default('manual'),
	updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull()
});

export const cafeteriaOperatingHours = pgTable(
	'cafeteria_operating_hours',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		cafeteriaCode: varchar('cafeteria_code', { length: 40 }).notNull(),
		label: varchar('label', { length: 40 }).notNull(),
		daysOfWeek: jsonb('days_of_week').notNull(),
		opensAt: time('opens_at').notNull(),
		closesAt: time('closes_at').notNull(),
		displayOrder: integer('display_order').notNull().default(0),
		updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull()
	},
	(table) => [
		uniqueIndex('cafeteria_operating_hours_code_order_unique').on(
			table.cafeteriaCode,
			table.displayOrder
		)
	]
);

export const cafeteriaMenuItems = pgTable(
	'cafeteria_menu_items',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		cafeteriaCode: varchar('cafeteria_code', { length: 40 }).notNull(),
		normalizedName: varchar('normalized_name', { length: 160 }).notNull(),
		displayName: varchar('display_name', { length: 160 }).notNull(),
		createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
	},
	(table) => [
		uniqueIndex('cafeteria_menu_items_code_name_unique').on(
			table.cafeteriaCode,
			table.normalizedName
		)
	]
);

export const cafeteriaMenuOfferings = pgTable(
	'cafeteria_menu_offerings',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		menuItemId: uuid('menu_item_id')
			.notNull()
			.references(() => cafeteriaMenuItems.id),
		cafeteriaCode: varchar('cafeteria_code', { length: 40 }).notNull(),
		menuDate: date('menu_date').notNull(),
		mealSlot: varchar('meal_slot', { length: 20 }).notNull(),
		menuSection: varchar('menu_section', { length: 40 }).notNull(),
		displayName: varchar('display_name', { length: 160 }).notNull(),
		isVotable: boolean('is_votable').notNull().default(false),
		source: varchar('source', { length: 20 }).notNull(),
		createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
		updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull()
	},
	(table) => [
		uniqueIndex('cafeteria_menu_offerings_unique').on(
			table.menuItemId,
			table.menuDate,
			table.mealSlot,
			table.menuSection
		)
	]
);

export const cafeteriaMenuVotes = pgTable(
	'cafeteria_menu_votes',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		offeringId: uuid('offering_id')
			.notNull()
			.references(() => cafeteriaMenuOfferings.id),
		userId: integer('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		reaction: varchar('reaction', { length: 10 }).notNull(),
		createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
		updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull()
	},
	(table) => [uniqueIndex('cafeteria_menu_votes_offering_user_unique').on(table.offeringId, table.userId)]
);
