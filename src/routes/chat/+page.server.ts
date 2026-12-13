import { redirect } from '@sveltejs/kit';
import { chatContext } from '$lib/server/chat/context';
import { chatDemo, demoUser } from '$lib/server/chat/demo';
import { roomsFor } from '$lib/server/chat/store';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	event.depends('chat:rooms');
	const demo = Boolean(chatDemo(event));
	if (demo && !demoUser(event.cookies)) redirect(303, '/chat/demo?next=/chat');
	if (!demo && !event.locals.user) redirect(303, '/login?next=/chat');
	const { db, user } = await chatContext(event);
	return { rooms: await roomsFor(db, user), demo, user };
};
