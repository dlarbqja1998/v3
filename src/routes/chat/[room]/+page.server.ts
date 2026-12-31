import { redirect } from '@sveltejs/kit';
import { chatContext } from '$lib/server/chat/context';
import { chatDemo, demoUser } from '$lib/server/chat/demo';
import { roomFor, messagesFor } from '$lib/server/chat/store';
import { prototypePosts } from '$lib/server/chat/community-samples';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	const demo = chatDemo(event);
	if (demo && !demoUser(event.cookies))
		redirect(303, '/chat/demo?next=' + encodeURIComponent(event.url.pathname));
	if (!demo && !event.locals.user)
		redirect(303, '/login?next=' + encodeURIComponent(event.url.pathname));
	const { db, user } = await chatContext(event);
	const room = await roomFor(db, user, event.params.room);
	const post = demo && room.prototypeId ? prototypePosts.find(p => p.id === room.prototypeId && p.source === room.source) : null;
	return { room, messages: await messagesFor(db, user, room.id), user, demo: Boolean(demo),
		directSocket: Boolean(demo?.notify), contestTitle: post?.source === 'contest' ? post.title : null };
};
