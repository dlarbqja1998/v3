// 운영용 진입점은 SvelteKit 빌드가 생성한다. 개발 서버에서는 인증을 먼저 확인한다.
import application from './index';
import { developmentChat, developmentSocket } from '../src/lib/server/dev-chat';
import {
	checkDevelopmentAccess,
	type DevelopmentEnv
} from '../src/lib/server/dev-access';

export { ChatRoomSignal } from './chat-hub';

type TeamEnv = DevelopmentEnv & {
	CHAT_ROOMS: {
		idFromName(room: string): unknown;
		get(id: unknown): { fetch(input: string | Request, options?: RequestInit): Promise<Response> };
	};
};

export default {
	async fetch(request: Request, env: TeamEnv, ctx: Parameters<typeof application.fetch>[2]) {
		const denied = await checkDevelopmentAccess(request, env);
		if (denied) return denied;

		const signals = (room: string) => env.CHAT_ROOMS.get(env.CHAT_ROOMS.idFromName(room));
		const demo = developmentChat(env.DATABASE_URL!, async (room) => {
			try {
				return (await signals(room).fetch('https://chat.internal/changed', { method: 'POST' })).ok;
			} catch {
				return false;
			}
		});
		const platform = { ...env, TEAM_CHAT: demo };
		const serve = (req: Request) => application.fetch(req, platform, ctx);
		if (new URL(request.url).pathname.startsWith('/chat/socket/')) {
			// 101 응답을 복제하면 WebSocket이 사라지므로 그대로 반환한다.
			return developmentSocket(request, serve, room => signals(room).fetch(request));
		}
		const response = await serve(request);
		const result = new Response(response.body, response);
		result.headers.set('X-Robots-Tag', 'noindex, nofollow, noarchive');
		result.headers.set('Cache-Control', 'private, no-store');
		return result;
	}
};
