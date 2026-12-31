<script lang="ts">
	import { onMount, tick, untrack } from 'svelte';
	import { roomComposer, type LocalMessage } from './composer-store';
	import { deliverMessage } from './resend';
	import ChatNotificationPreview from './ChatNotificationPreview.svelte';
	import AppIcon from '$lib/icon/AppIcon.svelte';
	import {
		CHAT_BODY_LIMIT,
		CHAT_PAGE_SIZE,
		chatSources,
		type ChatMessage,
		type ChatRoom
	} from '$lib/domain/chat';
	let { data }: { data: { room: ChatRoom; messages: ChatMessage[]; user: number; demo: boolean; directSocket?: boolean; contestTitle?: string | null } } =
		$props();
	let room = $state(untrack(() => data.room));
	let messages = $state<ChatMessage[]>(untrack(() => data.messages));
	let older = $state(untrack(() => data.messages.length === CHAT_PAGE_SIZE));
	let list: HTMLDivElement;
	let input = $state<HTMLTextAreaElement>();
	const detail = $derived(data.demo && room.prototypeId
		? '/chat/campus/' + room.source + '?tab=mine&post=' + encodeURIComponent(room.prototypeId)
		: null);
	const context = $derived(room.group ? (data.contestTitle && data.contestTitle !== room.name ? data.contestTitle : '참여한 팀원과의 대화') : room.title);
	const greeting = $derived(room.source === 'contest' ? '함께 맡을 역할을 이야기해 보세요.'
		: room.source === 'roommate' ? '서로의 생활 습관을 이야기해 보세요.' : '포스트잇에서 마음에 들었던 이야기를 건네 보세요.');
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
	function resizeInput(field: HTMLTextAreaElement) {
		const follow = latestVisible;
		field.style.height = 'auto';
		field.style.height = field.scrollHeight + 'px';
		if (follow) bottom();
	}
	$effect(() => {
		// 입력 중이거나 보관한 초안을 복원했을 때 줄 수에 맞춘다.
		const field = input;
		if (field && field.value === draft) untrack(() => resizeInput(field));
	});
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
		function resize() {
			if (input) resizeInput(input);
		}
		window.addEventListener('resize', resize);
		document.addEventListener('visibilitychange', visibility);
		window.addEventListener('online', visibility);
		return () => {
			alive = false;
			stop();
			window.removeEventListener('resize', resize);
			document.removeEventListener('visibilitychange', visibility);
			window.removeEventListener('online', visibility);
		};
	});
</script>

<header class="chat-header">
	<a href="/chat" aria-label="채팅 목록으로"><AppIcon name="chevron" /></a>
	<h1>{room.name}</h1>
	<button type="button" aria-expanded={menu} onclick={() => (menu = !menu)}>관리</button>
</header>
{#if detail}
	<a class="context" href={detail} aria-label={chatSources[room.source] + ' 매칭 상세 보기'}>
		<strong>{chatSources[room.source]}</strong><span>{context}</span>
		<AppIcon name="chevron" size={20} class="ml-auto rotate-180" />
	</a>
{:else}
	<div class="context"><strong>{chatSources[room.source]}</strong><span>{context}</span></div>
{/if}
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
		{@const previous = messages[i - 1]}
		{@const next = messages[i + 1]}
		{@const minute = item.sentAt.slice(0, 16)}
		{@const consecutive = previous?.senderId === item.senderId && previous.sentAt.slice(0, 16) === minute}
		<div class="entry" class:mine={item.senderId === data.user} class:consecutive>
			{#if !consecutive && item.senderId !== data.user && room.group}<small>{item.name}</small>{/if}
			<div class="message-row">
				<div class="bubble">{item.body}</div>
				{#if next?.senderId !== item.senderId || next.sentAt.slice(0, 16) !== minute}
					<time datetime={item.sentAt}>{clock.format(new Date(item.sentAt))}</time>
				{/if}
			</div>
			{#if reportMode && item.senderId !== data.user}<button
					class="minor"
					onclick={() => {
						reporting = item;
						reason = '';
					}}>이 메시지 신고</button
				>{/if}
		</div>
	{:else}
		{#if !room.blocked}
			<div class="empty"><strong>첫 메시지를 보내 보세요.</strong><p>{greeting}</p></div>
		{/if}
	{/each}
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
			bind:this={input}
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
		align-items: center;
		min-height: 44px;
		flex-shrink: 0;
		gap: 10px;
	}
	.context strong {
		color: var(--color-brand);
		font-size: 13px;
		flex: none;
	}
	.context span {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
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
		gap: 4px 14px;
		align-items: center;
	}
	.options { flex-wrap: wrap; max-height: 38dvh; overflow: auto; flex: none; }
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
		overscroll-behavior: contain;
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
		margin-top: 12vh;
		font-size: 13px;
		word-break: keep-all;
	}
	.empty strong { display: block; color: var(--color-brand-text); margin-bottom: 6px; font-size: 16px; }
	.entry {
		display: flex;
		align-items: flex-start;
		flex-direction: column;
		gap: 4px;
		margin-top: 14px;
	}
	.entry.consecutive { margin-top: 4px; }
	.message-row { display: flex; gap: 6px; align-items: flex-end; width: 100%; }
	.mine .message-row { flex-direction: row-reverse; }
	.entry small {
		font-size: 12px;
		color: var(--color-brand-muted);
	}
	.entry.mine {
		align-items: flex-end;
	}
	.bubble {
		max-width: min(80%, calc(100% - 66px));
		background: var(--color-brand-map);
		border-radius: 12px;
		padding: 12px 14px;
		font-size: 13px;
		line-height: 20px;
		word-break: keep-all;
		overflow-wrap: anywhere;
		white-space: pre-wrap;
	}
	.mine .bubble {
		background: var(--message-mine);
	}
	time {
		flex: none;
		padding-bottom: 2px;
		font-size: 11px;
		color: var(--color-brand-muted);
	}
	.compose,
	.blocked {
		display: flex;
		gap: 12px;
		flex: none;
		align-items: flex-end;
		position: relative;
		padding: 12px 20px max(22px, env(safe-area-inset-bottom));
	}
	.compose::before, .blocked::before {
		content: '';
		position: absolute;
		inset: 0 20px auto;
		height: 1px;
		background: var(--color-brand-border);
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
		min-width: 68px;
		min-height: 48px;
		font-size: 14px;
		border-radius: 10px;
		background: var(--color-brand);
		color: white;
		font-weight: 700;
	}
	.compose button:disabled {
		background: var(--message-mine);
		color: var(--color-brand);
	}
	.compose textarea {
		min-height: 48px;
		max-height: min(136px, 28dvh);
		padding: 12px;
		line-height: 24px;
		border: none;
		background: var(--color-brand-map);
	}
	.compose textarea::placeholder { color: var(--color-brand-muted); font-size: 14px; }
	.compose textarea:focus-visible { outline: 1px solid var(--color-brand-border-strong); }
	@media (max-height: 500px) {
		.compose { padding-block: 6px max(6px, env(safe-area-inset-bottom)); }
		.context { padding-block: 4px; }
		.empty { margin-top: 12px; }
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
