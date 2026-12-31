import { dev } from '$app/environment';
import { error, fail, isHttpError, redirect } from '@sveltejs/kit';
import { communityFeatures } from '$lib/domain/community-prototype';
import { prototypePosts } from '$lib/server/chat/community-samples';
import { campusHref, type CommunityRequest } from '$lib/domain/community-browse';
import { koreanDate } from '$lib/domain/restaurants';
import { chatContext } from '$lib/server/chat/context';
import { chatDemo, demoUser } from '$lib/server/chat/demo';
import { actOnPrototype, prototypeRequests } from '$lib/server/chat/community-prototype';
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
	const postId = event.url.searchParams.get('post');
	if (postId && !posts.some(post => post.id === postId)) error(404, '글을 찾을 수 없어요.');
	event.depends('campus:matches');
	// 내 현황을 열 때 다른 계정이 보낸 신청과 수락을 다시 읽는다.
	const tab = event.url.searchParams.get('tab');
	const state = backend
		? await prototypeRequests(backend.db, posts, user)
		: { requests: [] as CommunityRequest[], taken: [] as string[] };
	return { feature, posts, postId, demo: Boolean(backend), user, today: koreanDate(), tab, ...state };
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
		try {
			await backend.transaction(post.id, db =>
				actOnPrototype(db, post, user, String(form.get('intent')), Number(form.get('applicant')))
			);
		} catch (err) {
			if (isHttpError(err)) return fail(err.status, { message: err.body.message });
			throw err;
		}
		redirect(303, campusHref(feature.id, event.url.searchParams, { post: post.id }));
	}
};
