import { error, redirect } from '@sveltejs/kit';
import { chatContext } from '$lib/server/chat/context';
import { chatDemo, demoUser } from '$lib/server/chat/demo';
import { isChatId } from '$lib/domain/chat';
import { communityFeatures } from '$lib/domain/community-prototype';
import { prototypePosts } from '$lib/server/chat/community-samples';
import { campusHref } from '$lib/domain/community-browse';
import { openMatchedChat } from '$lib/server/chat/store';
import type { Actions, PageServerLoad } from './$types';

function nextPage(url: URL) {
	const next = url.searchParams.get('next');
	if (next === '/chat') return next;
	if (next?.startsWith('/chat?')) {
		const source = new URL(next, url.origin).searchParams.get('source');
		return communityFeatures.some(item => item.id === source) ? '/chat?source=' + source : '/chat';
	}
	if (next?.startsWith('/chat/campus/')) {
		const target = new URL(next, url.origin);
		const feature = communityFeatures.find(item => target.pathname === '/chat/campus/' + item.id);
		if (!feature) return null;
		const post = prototypePosts.find(item => item.source === feature.id && item.id === target.searchParams.get('post'));
		return campusHref(feature.id, target.searchParams, { post: post?.id ?? null, panel: null });
	}
	return next?.startsWith('/chat/') && isChatId(next.slice('/chat/'.length)) ? next : null;
}

export const load: PageServerLoad = async (event) => {
	const demo = chatDemo(event);
	if (!demo) error(404, '페이지를 찾을 수 없습니다.');
	const next = nextPage(event.url);
	const postId = next && new URL(next, event.url.origin).searchParams.get('post');
	const post = prototypePosts.find(item => item.id === postId);
	return {
		selected: demoUser(event.cookies), next, shared: Boolean(demo.notify),
		host: post && post.source !== 'instating' ? post.owner : null
	};
};
export const actions: Actions = {
	account: async (event) => {
		if (!chatDemo(event)) error(404);
		const { url, cookies, request } = event;
		const id = String((await request.formData()).get('account'));
		if (!['1', '2', '3'].includes(id)) error(400, '테스트 계정을 선택해 주세요.');
		cookies.delete('chat_demo_user', { path: '/chat', secure: url.protocol === 'https:' });
		cookies.set('chat_demo_user', id, {
			path: '/',
			httpOnly: true,
			sameSite: 'lax',
			maxAge: 60 * 60 * 24 * 7,
			secure: url.protocol === 'https:'
		});
		redirect(303, nextPage(url) ?? '/chat/demo');
	},
	match: async (event) => {
		if (!chatDemo(event)) error(404);
		const { db, user } = await chatContext(event);
		const source = (await event.request.formData()).get('source');
		const samples = {
			roommate: { owner: 2, title: '자유관 · 2인실', members: [1, 2], group: false },
			contest: { owner: 3, title: '캠퍼스 아이디어팀', members: [1, 2, 3], group: true },
			instating: { owner: 1, title: '겨울 포스트잇', members: [1, 2], group: false }
		};
		if (source !== 'roommate' && source !== 'contest' && source !== 'instating') error(400);
		const sample = samples[source];
		if (sample.owner !== user) error(403, '이 계정의 매칭이 아닙니다.');
		const room = await openMatchedChat(db, { ...sample, source, key: 'local-example' });
		redirect(303, '/chat/' + room);
	}
};
