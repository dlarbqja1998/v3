<script lang="ts">
	import { onMount, tick, untrack } from 'svelte';
	import { roomComposer, type LocalMessage } from './composer-store';
	import { deliverMessage } from './resend';
	import ChatNotificationPreview from './ChatNotificationPreview.svelte';
	import {
		CHAT_BODY_LIMIT,
		CHAT_PAGE_SIZE,
		chatSources,
		type ChatMessage,
		type ChatRoom
	} from '$lib/domain/chat';
	let { data }: { data: { room: ChatRoom; messages: ChatMessage[]; user: number; demo: boolean; directSocket?: boolean } } =
		$props();
	let room = $state(untrack(() => data.room));
	let messages = $state<ChatMessage[]>(untrack(() => data.messages));
	let older = $state(untrack(() => data.messages.length === CHAT_PAGE_SIZE));
	let list: HTMLDivElement;
	let draft = $state(''),
		busy = $state(false),
		historyBusy = $state(false);
	let message = $state(''),
		connection = $state('연결 중'),
		menu = $state(false);
	let reporting = $state<ChatMessage | null>(null),
		reason = $state(''),
		reportMode = $state(false);
	let latestVisible = $state(true);
	let alive = false,
		syncing = false,
		pendingSync = false,
		readThrough = 0,
		reading = false;
	const composer = untrack(() => roomComposer(data.user, data.room.id, data.demo));
	let draftId = '';
	let pending = $state<LocalMessage[]>([]);
	let ready = $state(false);
	let queueing = $state(false);
	let storageNotice = $state('');
	const clock = new Intl.DateTimeFormat('ko-KR', {
		hour: 'numeric',
		minute: '2-digit',
		timeZone: 'Asia/Seoul'
	});
	const day = new Intl.DateTimeFormat('ko-KR', {
		year: 'numeric',
		month: 'long',
		day: 'numeric',
		timeZone: 'Asia/Seoul'
	});
	const endpoint = () => '/chat/' + room.id + '/messages';

	async function request<T>(suffix = '', body?: object): Promise<T> {
		const res = await fetch(
			endpoint() + suffix,
			body
				? {
						method: 'POST',
						headers: { 'Content-Type': 'application/json' },
						body: JSON.stringify(body),
						cache: 'no-store'
					}
				: { cache: 'no-store' }
		);
		const value = await res.json().catch(() => null);
		if (!res.ok || value === null)
			throw new Error(value?.message ?? '연결을 확인한 뒤 다시 시도해 주세요.');
		return value;
	}
	function feedback(e: unknown) {
		message = e instanceof Error ? e.message : '다시 시도해 주세요.';
	}
	function bottom() {
		if (list) list.scrollTop = list.scrollHeight;
	}
	async function recordRead() {
		const seq = messages.at(-1)?.sequence ?? 0;
		if (!alive || reading || !latestVisible || document.hidden || seq <= readThrough) return;
		reading = true;
		try {
			await request('', { action: 'read', through: seq });
			readThrough = seq;
		} catch {
			return;
		} finally {
			reading = false;
		}
		if ((messages.at(-1)?.sequence ?? 0) > seq) void recordRead();
	}
	function onScroll() {
		latestVisible = list.scrollHeight - list.scrollTop - list.clientHeight < 45;
		if (latestVisible) void recordRead();
	}
	async function sync() {
		pendingSync = true;
		if (syncing || !alive) return;
		syncing = true;
		try {
			while (pendingSync && alive) {
				pendingSync = false;
				const after = messages.at(-1)?.sequence ?? 0;
				const result = await request<{ room: ChatRoom; messages: ChatMessage[] }>('?after=' + after);
				if (!alive) return;
				room = result.room;
				const follow = latestVisible;
				messages = [...messages, ...result.messages.filter((m) => m.sequence > after)];
				if (result.messages.length === CHAT_PAGE_SIZE) pendingSync = true;
				await tick();
				if (follow) {
					bottom();
					void recordRead();
				}
			}
		} catch (e) {
			feedback(e);
		} finally {
			syncing = false;
		}
	}
	async function history() {
		if (historyBusy) return;
		historyBusy = true;
		try {
			const result = await request<{ messages: ChatMessage[] }>('?before=' + messages[0].sequence);
			const height = list.scrollHeight;
			messages = [...result.messages, ...messages];
			older = result.messages.length === CHAT_PAGE_SIZE;
			await tick();
			list.scrollTop += list.scrollHeight - height;
		} catch (e) {
			feedback(e);
		} finally {
			historyBusy = false;
		}
	}
	function storageFailed() {
		storageNotice = '기기에 저장할 수 없어요. 저장 공간과 브라우저 설정을 확인해 주세요.';
	}
	function editDraft(body: string) {
		draft = body;
		draftId = crypto.randomUUID();
		void composer.edit({ id: draftId, body, createdAt: Date.now() }).then(() => {
			storageNotice = '';
		}, storageFailed);
	}
	async function restoreComposer() {
		try {
			const saved = await composer.restore();
			if (!alive) return;
			draft = saved.draft?.body ?? '';
			draftId = saved.draft?.id ?? '';
			pending = saved.pending;
		} catch {
			storageFailed();
		}
		ready = true;
		await retryPending();
	}
	async function retryPending() {
		if (!alive || busy || document.hidden || !navigator.onLine || room.blocked || !pending.length)
			return;
		busy = true;
		message = '';
		try {
			while (alive && pending.length && !room.blocked) {
				const item = pending[0];
				const notified = await deliverMessage(data.user, room.id, data.demo, item);
				pending = pending.filter((entry) => entry.id !== item.id);
				latestVisible = true;
				await sync();
				if (!notified) message = '저장했습니다. 상대방의 실시간 연결을 확인하고 있어요.';
			}
		} catch (e) {
			if (e instanceof TypeError || (e instanceof DOMException && e.name === 'AbortError'))
				message = '연결을 확인한 뒤 다시 보낼 수 있어요.';
			else feedback(e);
		} finally {
			busy = false;
		}
	}
	async function send(event: SubmitEvent) {
		event.preventDefault();
		const body = draft.trim();
		if (!ready || !body || busy || queueing || pending.length || room.blocked) return;
		queueing = true;
		try {
			const item = { id: draftId, body, createdAt: Date.now() };
			await composer.queue(item);
			storageNotice = '';
			pending = [...pending, item];
			draft = '';
			draftId = '';
		} catch {
			storageFailed();
			return;
		} finally {
			queueing = false;
		}
		await retryPending();
	}
	async function cancelRetry(item: LocalMessage) {
		if (busy || !window.confirm('다시 보내기를 취소할까요? 이미 전달된 메시지는 대화방에 남습니다.'))
			return;
		busy = true;
		try {
			await composer.remove(item.id);
			pending = pending.filter((entry) => entry.id !== item.id);
			message = '';
		} catch {
			storageFailed();
		} finally {
			busy = false;
		}
	}
	async function block() {
		const action = room.blockedByMe ? 'unblock' : 'block';
		if (
			!window.confirm(
				action === 'block' ? '이 상대와의 모든 1:1 대화를 차단할까요?' : '이 상대의 차단을 해제할까요?'
			)
		)
			return;
		try {
			await request('', { action });
			menu = false;
			await sync();
		} catch (e) {
			feedback(e);
		}
	}
	async function report(event: SubmitEvent) {
		event.preventDefault();
		if (!reporting || busy) return;
		busy = true;
		try {
			await request('', { action: 'report', sequence: reporting.sequence, reason });
			reporting = null;
			reason = '';
			reportMode = false;
			message = '신고를 접수했습니다.';
		} catch (e) {
			feedback(e);
		} finally {
			busy = false;
		}
	}
	onMount(() => {
		alive = true;
		bottom();
		void restoreComposer();
		let socket: WebSocket | null = null,
			timer: ReturnType<typeof setTimeout> | undefined,
			generation = 0,
			attempts = 0;
		function stop() {
			generation++;
			clearTimeout(timer);
			socket?.close();
			socket = null;
		}
		function reconnect() {
			stop();
			if (!alive || document.hidden) return;
			connection = '재연결 중';
			timer = setTimeout(connect, Math.min(30000, 1000 * 2 ** Math.min(attempts++, 5)));
		}
		async function connect() {
			stop();
			if (!alive || document.hidden) return;
			const current = generation;
			if (!('WebSocket' in window)) {
				connection = '수동 새로고침';
				void sync();
				return;
			}
			try {
				const protocols = ['golabau-chat'];
				if (!data.directSocket) protocols.push((await request<{ ticket: string }>('?connect')).ticket);
				if (!alive || current !== generation) return;
				const url = new URL('/chat/socket/' + room.id, location.href);
				url.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
				socket = new WebSocket(url, protocols);
				socket.onopen = () => {
					if (current === generation) {
						attempts = 0;
						connection = '연결됨';
						void sync();
					}
				};
				socket.onmessage = () => {
					if (current === generation) void sync();
				};
				socket.onclose = () => {
					if (current === generation) reconnect();
				};
			} catch {
				if (current === generation) reconnect();
			}
		}
		function visibility() {
			if (document.hidden) stop();
			else {
				void sync();
				void connect();
				void retryPending();
			}
		}
		void connect();
		void recordRead();
		document.addEventListener('visibilitychange', visibility);
		window.addEventListener('online', visibility);
		return () => {
			alive = false;
			stop();
			document.removeEventListener('visibilitychange', visibility);
			window.removeEventListener('online', visibility);
		};
	});
</script>

<header class="chat-header">
	<a href="/chat" data-sveltekit-reload aria-label="채팅 목록으로">목록</a>
	<h1>{room.name}</h1>
	<button type="button" aria-expanded={menu} onclick={() => (menu = !menu)}>관리</button>
</header>
<div class="context"><strong>{chatSources[room.source]}</strong><span>{room.title}</span></div>
{#if menu}<div class="options">
		<button
			onclick={() => {
				reportMode = !reportMode;
				menu = false;
				reporting = null;
			}}>{reportMode ? '신고 선택 취소' : '메시지 신고'}</button
		>
		{#if !room.group}<button onclick={block}>{room.blockedByMe ? '상대 차단 해제' : '상대 차단'}</button
			>{/if}
		{#if data.demo}<ChatNotificationPreview roomId={room.id} />{/if}
	</div>{/if}
{#if reportMode}<div class="status">
		신고할 상대방의 메시지를 선택해 주세요. <button
			onclick={() => {
				reportMode = false;
				reporting = null;
			}}>취소</button
		>
	</div>{/if}
<div class="thread" bind:this={list} onscroll={onScroll} aria-label="대화 기록">
	{#if older}<button class="history" disabled={historyBusy} onclick={history}
			>{historyBusy ? '불러오는 중' : '이전 메시지 보기'}</button
		>{/if}
	{#each messages as item, i (item.sequence)}
		{#if i === 0 || day.format(new Date(messages[i - 1].sentAt)) !== day.format(new Date(item.sentAt))}
			<p class="date">{day.format(new Date(item.sentAt))}</p>
		{/if}
		<div class="entry" class:mine={item.senderId === data.user}>
			{#if item.senderId !== data.user && room.group}<small>{item.name}</small>{/if}
			<div class="bubble">{item.body}</div>
			<time datetime={item.sentAt}>{clock.format(new Date(item.sentAt))}</time>
			{#if reportMode && item.senderId !== data.user}<button
					class="minor"
					onclick={() => {
						reporting = item;
						reason = '';
					}}>이 메시지 신고</button
				>{/if}
		</div>
	{:else}<p class="empty">첫 메시지를 보내 보세요.</p>{/each}
</div>
{#if !latestVisible}<button class="minor" onclick={bottom}>최근 메시지로</button>{/if}
{#if connection !== '연결됨'}<div class="status" role="status">
		{connection}<button onclick={sync}>새로고침</button>
	</div>{/if}
{#if message}<div class="status" role="status">
		{message}<button onclick={() => (message = '')}>닫기</button>
	</div>{/if}
{#if storageNotice}<p class="status" role="status">{storageNotice}</p>{/if}
{#each pending as item (item.id)}
	<div class="pending">
		<p><strong>{busy ? '전송 확인 중' : '전송 대기'}</strong> {item.body}</p>
		<button type="button" disabled={busy || room.blocked} onclick={retryPending}>다시 보내기</button>
		<button type="button" disabled={busy} onclick={() => cancelRetry(item)}>재시도 취소</button>
	</div>
{/each}
{#if reporting}
	<form class="report" onsubmit={report}>
		<label>신고 사유<input required maxlength="300" bind:value={reason} /></label>
		<button type="submit" disabled={busy}>신고 접수</button><button
			type="button"
			onclick={() => (reporting = null)}>취소</button
		>
	</form>
{:else if room.blocked}
	<div class="blocked">차단된 상대와는 1:1 메시지를 주고받을 수 없어요.</div>
{:else}
	<form class="compose" onsubmit={send}>
		<textarea
			aria-label="메시지"
			rows="1"
			maxlength={CHAT_BODY_LIMIT}
			disabled={!ready || queueing}
			placeholder="메시지를 입력하세요"
			value={draft}
			oninput={(event) => editDraft(event.currentTarget.value)}
		></textarea>
		<button type="submit" disabled={!ready || busy || queueing || pending.length > 0 || !draft.trim()}
			>전송</button
		>
	</form>
{/if}

<style>
	.pending {
		border-top: 1px solid var(--color-brand-border);
		padding: 8px 20px 0;
		font-size: 13px;
	}
	.pending p {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.pending strong {
		color: var(--color-brand);
		margin-right: 6px;
	}
	.pending button {
		min-height: 44px;
		margin-right: 12px;
		color: var(--color-brand-muted);
	}
	.context,
	.options,
	.status,
	.report {
		padding: 10px 20px;
		border-bottom: 1px solid var(--color-brand-border);
	}
	.context {
		display: flex;
		align-items: baseline;
		gap: 10px;
	}
	.context strong {
		font-size: 15px;
	}
	.context span,
	.status,
	.options,
	.minor,
	.report {
		font-size: 13px;
	}
	.context span,
	.status,
	.minor {
		color: var(--color-brand-muted);
	}
	.options,
	.report {
		display: flex;
		gap: 16px;
		align-items: center;
	}
	.options button,
	.minor,
	.status button,
	.report button {
		min-height: 44px;
	}
	.thread {
		flex: 1;
		min-height: 0;
		overflow: auto;
		overflow-anchor: none;
		padding: 12px 20px;
	}
	.empty,
	.date,
	.history {
		display: block;
		text-align: center;
		margin: 12px auto;
		color: var(--color-brand-muted);
		font-size: 12px;
	}
	.history {
		min-height: 44px;
	}
	.empty {
		margin-top: 36px;
		font-size: 14px;
	}
	.entry {
		display: flex;
		align-items: flex-start;
		flex-direction: column;
		gap: 2px;
		margin: 8px 0;
	}
	.entry small {
		font-size: 12px;
		color: var(--color-brand-muted);
	}
	.entry.mine {
		align-items: flex-end;
	}
	.bubble {
		max-width: 83%;
		background: var(--color-brand-map);
		border-radius: 12px;
		padding: 8px 12px;
		font-size: 14px;
		line-height: 1.5;
		overflow-wrap: anywhere;
		white-space: pre-wrap;
	}
	.mine .bubble {
		background: #f8eaf0;
		color: var(--color-brand-deep);
	}
	time {
		font-size: 11px;
		color: var(--color-brand-muted);
	}
	.compose,
	.blocked {
		display: flex;
		gap: 10px;
		align-items: center;
		padding: 10px 16px max(10px, env(safe-area-inset-bottom));
		border-top: 1px solid var(--color-brand-border);
	}
	.compose textarea,
	.report input {
		flex: 1;
		min-width: 0;
		min-height: 44px;
		padding: 10px;
		border: 1px solid var(--color-brand-border-strong);
		border-radius: 10px;
		font: inherit;
		font-size: 16px;
		resize: none;
	}
	.compose button {
		min-width: 54px;
		min-height: 44px;
		border-radius: 10px;
		background: var(--color-brand);
		color: white;
		font-weight: 700;
	}
	.compose button:disabled {
		background: var(--color-brand-map);
		color: var(--color-brand-muted);
	}
	.status button {
		margin-left: 12px;
		text-decoration: underline;
	}
	.blocked {
		justify-content: center;
		font-size: 13px;
		color: var(--color-brand-muted);
	}
	.report {
		padding-bottom: max(12px, env(safe-area-inset-bottom));
	}
	.report label {
		flex: 1;
		min-width: 0;
	}
	.report input {
		width: 100%;
	}
</style>
