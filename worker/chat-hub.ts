import { jwtVerify } from 'jose';
import type {
	DurableObjectNamespace,
	DurableObjectState,
	Request as WorkerRequest,
	Response as WorkerResponse,
	WebSocket as WorkerSocket
} from '@cloudflare/workers-types';

interface ChatEnv {
	CHAT_ROOMS: DurableObjectNamespace;
	CHAT_HUB_SECRET: string;
}
declare const WebSocketPair: { new (): { 0: WorkerSocket; 1: WorkerSocket } };

export class ChatRoomSignal {
	constructor(private readonly state: DurableObjectState) {}

	async fetch(request: WorkerRequest) {
		if (request.method === 'POST') {
			for (const socket of this.state.getWebSockets()) {
				try {
					socket.send('changed');
				} catch {
					socket.close(1011, '다시 연결해 주세요.');
				}
			}
			return new Response(null, { status: 204 });
		}
		const pair = new WebSocketPair();
		this.state.acceptWebSocket(pair[1]);
		return new Response(null, {
			status: 101,
			webSocket: pair[0],
			headers: { 'Sec-WebSocket-Protocol': 'golabau-chat' }
		} as ResponseInit);
	}
	webSocketMessage(socket: WorkerSocket) {
		socket.close(1008, '수신 전용 연결입니다.');
	}
	webSocketClose(socket: WorkerSocket, code: number) {
		socket.close([1005, 1006, 1015].includes(code) ? 1000 : code);
	}
	webSocketError(socket: WorkerSocket) {
		socket.close(1011);
	}
}

export default {
	async fetch(request: WorkerRequest, env: ChatEnv): Promise<Response | WorkerResponse> {
		const url = new URL(request.url);
		const match = /^\/(chat\/socket|internal\/rooms)\/([a-f0-9-]{36})$/.exec(url.pathname);
		if (!match || !env.CHAT_HUB_SECRET) return new Response(null, { status: 404 });
		const [, route, room] = match;
		if (route === 'internal/rooms') {
			if (
				request.method !== 'POST' ||
				request.headers.get('Authorization') !== 'Bearer ' + env.CHAT_HUB_SECRET
			)
				return new Response(null, { status: 403 });
		} else {
			if (request.method !== 'GET' || request.headers.get('Upgrade')?.toLowerCase() !== 'websocket')
				return new Response(null, { status: 426 });
			const [protocol, token] = (request.headers.get('Sec-WebSocket-Protocol') ?? '').split(/,\s*/);
			try {
				const { payload } = await jwtVerify(token, new TextEncoder().encode(env.CHAT_HUB_SECRET), {
					algorithms: ['HS256'],
					audience: 'chat-live'
				});
				if (protocol !== 'golabau-chat' || payload.room !== room)
					return new Response(null, { status: 403 });
			} catch {
				return new Response(null, { status: 403 });
			}
		}
		return env.CHAT_ROOMS.get(env.CHAT_ROOMS.idFromName(room)).fetch(request);
	}
};
