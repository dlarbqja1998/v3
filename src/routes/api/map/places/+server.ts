import { json } from '@sveltejs/kit';
import { env } from '$env/dynamic/private';
import { getHomeData } from '$lib/server/db/queries';
import { readOutsideCatalog } from '$lib/server/restaurants';
import { filterPublicPlaces } from '$lib/server/public-places';

export async function GET({ url }) {
	const zone = url.searchParams.get('zone');
	const category = url.searchParams.get('category');
	const scopeValue = url.searchParams.get('scope');
	const query = url.searchParams.get('query');
	const [campus, outside] = await Promise.all([
		scopeValue === 'outside' ? null : getHomeData(env.DATABASE_URL),
		scopeValue === 'campus' ? null : readOutsideCatalog(env.DATABASE_URL ?? '')
	]);
	const scope = scopeValue === 'campus' || scopeValue === 'outside' ? scopeValue : undefined;
	const filteredPlaces = filterPublicPlaces([...(campus?.places ?? []), ...(outside?.restaurants.map(r => r.place) ?? [])], {
		scope,
		zone: zone ?? undefined,
		category: category ?? undefined,
		query: query ?? undefined,
		facilityOnly: url.searchParams.get('type') === 'facility'
	});

	return json({ places: filteredPlaces });
}
