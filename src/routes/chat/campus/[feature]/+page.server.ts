import { dev } from '$app/environment';
import { error, fail, isHttpError, redirect } from '@sveltejs/kit';
import { communityFeatures, prototypePosts } from '$lib/domain/community-prototype';
import { chatContext, localDemo } from '$lib/server/chat/context';
import { actOnPrototype, prototypeRequests, type PrototypeRequest } from '$lib/server/chat/community-prototype';
import type { Actions, PageServerLoad } from './$types';

function featureFor(id: string) {
	const feature = communityFeatures.find(item => item.id === id);
	if (!dev || !feature) error(404, '페이지를 찾을 수 없어요.');
	return feature;
}

export const load: PageServerLoad = async event => {
	const feature = featureFor(event.params.feature);
	const posts = prototypePosts.filter(p => p.source === feature.id);
	const demo = localDemo(event.url);
	const selected = demo ? Number(event.cookies.get('chat_demo_user')) : 0;
	const user = [1, 2, 3].includes(selected) ? selected : 0;
	let state = { requests: [] as PrototypeRequest[], taken: [] as string[] };
	if (import.meta.env.DEV && demo) {
		const { localDatabase } = await import('$lib/server/chat/local');
		state = await prototypeRequests(await localDatabase(), posts, user);
	}
	const postId = event.url.searchParams.get('post');
	if (postId && !posts.some(post => post.id === postId)) error(404, '글을 찾을 수 없어요.');
	return { feature, posts, postId, demo, user, ...state };
};

export const actions: Actions = {
	act: async event => {
		const feature = featureFor(event.params.feature);
		if (!import.meta.env.DEV || !localDemo(event.url)) error(404);
		const { user } = await chatContext(event);
		const form = await event.request.formData();
		const post = prototypePosts.find(p => p.id === form.get('post') && p.source === feature.id);
		if (!post) error(404);
		const { localChatTransaction } = await import('$lib/server/chat/local');
		let room;
		try {
			room = await localChatTransaction(db => actOnPrototype(db, post, user, String(form.get('intent')), Number(form.get('applicant'))));
		} catch (err) {
			if (isHttpError(err)) return fail(err.status, { message: err.body.message });
			throw err;
		}
		redirect(303, room ? '/chat/' + room : event.url.pathname + '?post=' + post.id);
	}
};
