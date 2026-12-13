import { redirect } from '@sveltejs/kit';
import { chatContext, localDemo } from '$lib/server/chat/context';
import { roomsFor } from '$lib/server/chat/store';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	event.depends('chat:rooms');
	const demo = localDemo(event.url);
	if (demo && !event.cookies.get('chat_demo_user')) redirect(303, '/chat/demo');
	if (!demo && !event.locals.user) redirect(303, '/login?next=/chat');
	const { db, user } = await chatContext(event);
	return { rooms: await roomsFor(db, user), demo, user };
};
