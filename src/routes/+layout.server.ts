import type { LayoutServerLoad } from './$types';
import { env } from '$env/dynamic/private';
import { chatDemo, demoUser } from '$lib/server/chat/demo';

export const load: LayoutServerLoad = async ({ locals, url, platform, cookies }) => {
	const demo = Boolean(chatDemo({ url, platform }));
	let recoveryUser = locals.user && env.CHAT_HUB_URL && env.CHAT_HUB_SECRET ? locals.user.id : null;
	if (demo) recoveryUser = demoUser(cookies) || null;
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
