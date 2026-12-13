import type { Cookies } from '@sveltejs/kit';
import { env } from '$env/dynamic/private';
import type { ChatDatabase } from './store';

// 팀 서버에서는 접근 인증을 통과한 요청에만 전용 저장소를 주입한다.
export interface ChatDemo {
	db: ChatDatabase;
	transaction<T>(post: string, work: (db: ChatDatabase) => Promise<T>): Promise<T>;
	notify?: (room: string) => Promise<boolean>;
}

export function demoUser(cookies: Pick<Cookies, 'get'>) {
	const id = cookies.get('chat_demo_user');
	return id === '1' || id === '2' || id === '3' ? Number(id) : 0;
}

export function chatDemo({ url, platform }: { url: URL; platform?: Pick<App.Platform, 'env'> }): ChatDemo | null {
	const team = platform?.env?.TEAM_CHAT;
	if (url.origin === 'https://dev.golabau.com' && team && typeof team.notify === 'function') {
		return team;
	}
	if (import.meta.env.DEV && env.CHAT_LOCAL_DEMO === '1' &&
		['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname)) {
		return {
			async db(statements) {
				const { localDatabase } = await import('./local');
				return (await localDatabase())(statements);
			},
			async transaction(_post, work) {
				const { localChatTransaction } = await import('./local');
				return localChatTransaction(work);
			}
		};
	}
	return null;
}
