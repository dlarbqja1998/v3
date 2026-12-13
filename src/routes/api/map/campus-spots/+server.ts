import { env } from '$env/dynamic/private';
import { json } from '@sveltejs/kit';
import { listCampusSpots } from '$lib/server/campus-spots';
import { readCampusAreaBoundary } from '$lib/server/campus-area-boundary';

export async function GET({ platform }: { platform: App.Platform | undefined }) {
	const [spots, campusAreaBoundary] = await Promise.all([
		listCampusSpots(env.DATABASE_URL, platform?.env?.GOLABAU_CACHE),
		readCampusAreaBoundary(env.DATABASE_URL)
	]);
	return json({ spots, campusAreaBoundary }, { headers: { 'cache-control': 'no-cache' } });
}
