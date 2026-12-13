import { error, redirect } from '@sveltejs/kit';
import { localDemo, chatContext } from '$lib/server/chat/context';
import { isChatId } from '$lib/domain/chat';
import { communityFeatures, prototypePosts } from '$lib/domain/community-prototype';
import { openMatchedChat } from '$lib/server/chat/store';
import type { Actions, PageServerLoad } from './$types';

function nextPage(url: URL) {
	const next = url.searchParams.get('next');
	if (next?.startsWith('/chat/campus/')) {
		const target = new URL(next, url.origin);
		const feature = communityFeatures.find(item => target.pathname === '/chat/campus/' + item.id);
		if (!feature) return null;
		const post = prototypePosts.find(item => item.source === feature.id && item.id === target.searchParams.get('post'));
		return target.pathname + (post ? '?post=' + post.id : '');
	}
	return next?.startsWith('/chat/') && isChatId(next.slice('/chat/'.length)) ? next : null;
}

export const load: PageServerLoad = async ({ url, cookies }) => {
	if (!localDemo(url)) error(404, '페이지를 찾을 수 없습니다.');
	return { selected: Number(cookies.get('chat_demo_user')) || 0, next: nextPage(url) };
};
export const actions: Actions = {
	account: async ({ url, cookies, request }) => {
		if (!localDemo(url)) error(404);
		const id = String((await request.formData()).get('account'));
		if (!['1', '2', '3'].includes(id)) error(400, '테스트 계정을 선택해 주세요.');
		cookies.set('chat_demo_user', id, {
			path: '/chat',
			httpOnly: true,
			sameSite: 'strict',
			secure: false
		});
		redirect(303, nextPage(url) ?? '/chat/demo');
	},
	match: async (event) => {
		if (!localDemo(event.url)) error(404);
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
