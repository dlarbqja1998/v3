import { dev } from '$app/environment';
import { error, fail, isHttpError, redirect } from '@sveltejs/kit';
import { communityFeatures, prototypePosts } from '$lib/domain/community-prototype';
import { chatContext } from '$lib/server/chat/context';
import { chatDemo, demoUser } from '$lib/server/chat/demo';
import { actOnPrototype, prototypeRequests, type PrototypeRequest } from '$lib/server/chat/community-prototype';
import type { Actions, PageServerLoad } from './$types';

function featureFor(id: string) {
	const feature = communityFeatures.find(item => item.id === id);
	if (!feature) error(404, '페이지를 찾을 수 없어요.');
	return feature;
}

export const load: PageServerLoad = async event => {
	const backend = chatDemo(event);
	if (!dev && !backend) error(404, '페이지를 찾을 수 없어요.');
	const feature = featureFor(event.params.feature);
	const posts = prototypePosts.filter(p => p.source === feature.id);
	const user = backend ? demoUser(event.cookies) : 0;
	let state = { requests: [] as PrototypeRequest[], taken: [] as string[] };
	if (backend) state = await prototypeRequests(backend.db, posts, user);
	const postId = event.url.searchParams.get('post');
	if (postId && !posts.some(post => post.id === postId)) error(404, '글을 찾을 수 없어요.');
	return { feature, posts, postId, demo: Boolean(backend), user, ...state };
};

export const actions: Actions = {
	act: async event => {
		const feature = featureFor(event.params.feature);
		const backend = chatDemo(event);
		if (!backend) error(404);
		const { user } = await chatContext(event);
		const form = await event.request.formData();
		const post = prototypePosts.find(p => p.id === form.get('post') && p.source === feature.id);
		if (!post) error(404);
		let room;
		try {
			room = await backend.transaction(post.id, db => actOnPrototype(db, post, user, String(form.get('intent')), Number(form.get('applicant'))));
		} catch (err) {
			if (isHttpError(err)) return fail(err.status, { message: err.body.message });
			throw err;
		}
		redirect(303, room ? '/chat/' + room : event.url.pathname + '?post=' + post.id);
	}
};
