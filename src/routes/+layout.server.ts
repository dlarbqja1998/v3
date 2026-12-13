import type { LayoutServerLoad } from './$types';
import { env } from '$env/dynamic/private';
import { localDemo } from '$lib/server/chat/context';

export const load: LayoutServerLoad = async ({ locals, url, cookies }) => {
	const demo = localDemo(url);
	let recoveryUser = locals.user && env.CHAT_HUB_URL && env.CHAT_HUB_SECRET ? locals.user.id : null;
	if (demo) {
		const id = Number(cookies.get('chat_demo_user'));
		recoveryUser = [1, 2, 3].includes(id) ? id : null;
	}
	return {
		chatRecovery: recoveryUser ? { user: recoveryUser, demo } : null,
		user: locals.user
			? {
					id: locals.user.id,
					nickname: locals.user.nickname,
					profileImg: locals.user.profileImg,
					isOnboarded: locals.user.isOnboarded,
					role: locals.user.role
				}
			: null
	};
};
