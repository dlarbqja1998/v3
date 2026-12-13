// See https://svelte.dev/docs/kit/types#app.d.ts
// for information about these interfaces
declare global {
	interface Window {
		posthog?: import('$lib/analytics/posthog.client').PostHogClient;
		naver?: {
			maps: {
				Event: {
					addListener(target: unknown, eventName: 'click', listener: (event: { coord: { lat(): number; lng(): number } }) => void): unknown;
					addListener(target: unknown, eventName: string, listener: () => void): unknown;
				};
				LatLng: new (latitude: number, longitude: number) => unknown;
				Map: new (element: HTMLElement, options: Record<string, unknown>) => {
					getCenter: () => { lat: () => number; lng: () => number };
					getZoom: () => number;
					panTo?: (center: unknown) => void;
					setCenter: (center: unknown) => void;
					setSize: (size: unknown) => void;
					setZoom: (zoom: number) => void;
					fitBounds: (bounds: unknown, options?: Record<string, number>) => void;
				};
				LatLngBounds: new (southWest: unknown, northEast: unknown) => unknown;
				Marker: new (options: Record<string, unknown>) => {
					setMap: (map: unknown | null) => void;
				};
				Polygon: new (options: Record<string, unknown>) => {
					setMap: (map: unknown | null) => void;
				};
				Point: new (x: number, y: number) => unknown;
				Position: {
					BOTTOM_LEFT: unknown;
					BOTTOM_RIGHT: unknown;
				};
				Size: new (width: number, height: number) => unknown;
			};
		};
	}

	namespace App {
		// interface Error {}
		interface Locals {
			user: {
				id: number;
				email: string;
				nickname: string | null;
				profileImg: string | null;
				isOnboarded: boolean;
				role: string;
				college: string | null;
				department: string | null;
				grade: string | null;
				gender: string | null;
			} | null;
		}
		// interface PageData {}
		interface PageState {
			lifestyleDepth?: number;
			lifestyleHref?: string;
			festivalBooth?: string;
			campusDirectory?: import('$lib/domain/campus-facilities').CampusDirectoryView;
			outsideDirectory?: import('$lib/domain/restaurants').OutsideDirectoryView;
			fromOutsideMap?: boolean;
			restaurantDetail?: import('$lib/domain/restaurants').RestaurantDetail;
			restaurantPreview?: import('$lib/domain/restaurants').RestaurantSummary;
		}
		interface Platform {
			env?: {
				TEAM_CHAT?: import('$lib/server/chat/demo').ChatDemo;
				ADMIN_LOGIN_RATE_LIMITER?: {
					limit(options: { key: string }): Promise<{ success: boolean }>;
				};
				PUBLIC_WRITE_RATE_LIMITER?: {
					limit(options: { key: string }): Promise<{ success: boolean }>;
				};
				EVENT_MEDIA?: import('$lib/server/event-media').EventMediaBucket;
				GOLABAU_CACHE?: {
					get(key: string): Promise<string | null>;
					put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>;
				};
				CACHE_CLEAR_SECRET?: string;
				ADMIN_SECRET_KEY?: string;
				KMA_SERVICE_KEY?: string;
			};
			context?: {
				waitUntil(promise: Promise<unknown>): void;
			};
		}
	}
}

export {};
