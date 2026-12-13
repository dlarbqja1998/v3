import { redirect } from '@sveltejs/kit';
import { chatContext, localDemo } from '$lib/server/chat/context';
import { roomFor, messagesFor } from '$lib/server/chat/store';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	if (localDemo(event.url) && !event.cookies.get('chat_demo_user'))
		redirect(303, '/chat/demo?next=' + encodeURIComponent(event.url.pathname));
	if (!localDemo(event.url) && !event.locals.user)
		redirect(303, '/login?next=' + encodeURIComponent(event.url.pathname));
	const { db, user } = await chatContext(event);
	const room = await roomFor(db, user, event.params.room);
	return { room, messages: await messagesFor(db, user, room.id), user, demo: localDemo(event.url) };
};
