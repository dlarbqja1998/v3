<script lang="ts">
	import { page } from '$app/state';
	import { invalidate } from '$app/navigation';
	import { onMount } from 'svelte';
	import { chatSources } from '$lib/domain/chat';
	import { communityFeatures, prototypeNames } from '$lib/domain/community-prototype';
	import AppIcon from '$lib/icon/AppIcon.svelte';
	import ChatTabs from '$lib/chat/ChatTabs.svelte';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
	let refreshing = $state(false);
	const tabs = [
		{ name: '전체', href: '/chat' },
		...communityFeatures.map(feature => ({
			name: feature.id === 'roommate' ? '룸메이트' : feature.name, href: '/chat?source=' + feature.id
		}))
	];
	const selection = $derived(communityFeatures.findIndex(feature => feature.id === page.url.searchParams.get('source')));
	const feature = $derived(communityFeatures[selection]);
	const rooms = $derived(data.rooms.filter(room => !feature || room.source === feature.id));
	const date = new Intl.DateTimeFormat('ko-KR', {
		month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'Asia/Seoul'
	});

	async function refresh() {
		if (refreshing || document.hidden) return;
		refreshing = true;
		try {
			await invalidate('chat:rooms');
		} finally {
			refreshing = false;
		}
	}
	onMount(() => {
		document.addEventListener('visibilitychange', refresh);
		return () => document.removeEventListener('visibilitychange', refresh);
	});
</script>

<svelte:head><title>채팅 | 골라바유</title></svelte:head>
<header class="chat-header">
	<a href={data.demo ? '/' : '/my'} aria-label={data.demo ? '지도 홈으로' : '마이페이지로'}><AppIcon name="chevron" /></a>
	<h1>채팅</h1>
	<button type="button" disabled={refreshing} onclick={refresh}>{refreshing ? '갱신 중' : '새로고침'}</button>
</header>
<div class="tabs"><ChatTabs label="채팅 종류" {tabs} active={selection + 1} /></div>
<div class="chat-scroll">
	{#if data.demo}
		<a class="account" href={'/chat/demo?next=' + encodeURIComponent(tabs[selection + 1].href)}>
			<span><AppIcon name="my" size={20} class="mr-1.5" />테스트 계정 · <strong>{prototypeNames[data.user - 1]}</strong></span>
			<span>계정 전환 <AppIcon name="chevron" size={20} class="rotate-180" /></span>
		</a>
	{/if}
	{#each rooms as room (room.id)}
		<a class="room" href={'/chat/' + room.id} class:unread={room.unread}>
			<div class="meta">
				<small>{chatSources[room.source]}</small>
				{#if room.lastAt}<time datetime={room.lastAt}>{date.format(new Date(room.lastAt))}</time>{/if}
			</div>
			<div class="title">
				<strong>{room.name}</strong>
				{#if !room.group}<span>{room.title}</span>{/if}
				{#if room.unread}<span class="dot" role="img" aria-label="새 메시지"></span>{/if}
			</div>
			<p>{room.lastBody ?? '첫 메시지를 보내 보세요.'}</p>
		</a>
	{:else}
		<div class="empty">
			<h2>{feature ? feature.name + ' 채팅방이 없어요' : '아직 대화방이 없어요'}</h2>
			<p>매칭이 되면 여기에서 대화를 이어갈 수 있어요.</p>
		</div>
		{#if data.demo}
			{#each feature ? [feature] : communityFeatures as item}
				<a class="sample" href={'/chat/campus/' + item.id}>
					<AppIcon name={item.icon} size={20} />{item.name} 둘러보기
					<AppIcon name="chevron" size={20} class="ml-auto rotate-180" />
				</a>
			{/each}
			{#if !feature}<a class="sample" href="/chat/demo">예시 채팅방 열기<AppIcon name="chevron" size={20} class="ml-auto rotate-180" /></a>{/if}
		{/if}
	{/each}
</div>

<style>
	header.chat-header { --header-side: 76px; }
	header.chat-header a { width: 50px; }
	header.chat-header button { color: var(--color-brand-muted); padding-right: 12px; white-space: nowrap; }
	.tabs { padding-inline: 20px; }
	.account, .sample, .meta, .title, .account span { display: flex; align-items: center; }
	.account, .sample { min-height: 52px; border-bottom: 1px solid var(--color-brand-border); gap: 10px; font-size: 13px; }
	.account, .meta { justify-content: space-between; }
	.account { color: var(--color-brand-muted); }
	.account strong { margin-left: 4px; color: var(--color-brand-text); }
	.room { display: grid; grid-template-columns: minmax(0, 1fr); gap: 6px; padding: 18px 0; border-bottom: 1px solid var(--color-brand-border); }
	.meta small { color: var(--color-brand); font-size: 12px; font-weight: 500; }
	.meta time { font-size: 12px; color: var(--color-brand-muted); font-variant-numeric: tabular-nums; }
	.title { gap: 8px; line-height: 22px; }
	.title strong { min-width: 0; font-size: 16px; font-weight: 700; }
	.title span:not(.dot) { flex: 1; font-size: 12px; color: var(--color-brand-muted); }
	.title span, .title strong, .room p { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
	.room p, .empty p { font-size: 13px; color: var(--color-brand-muted); }
	.unread p { font-weight: 600; color: var(--color-brand-text); }
	.dot { flex: none; margin-left: auto; width: 7px; height: 7px; border-radius: 50%; background: var(--color-brand); }
	.empty { margin: 12vh 0 48px; text-align: center; word-break: keep-all; }
	.empty h2 { font-size: 16px; font-weight: 700; margin-bottom: 8px; }
	@media (hover: hover) {
		.room:hover strong, .account:hover, .sample:hover { color: var(--color-brand); }
	}
	@media (max-height: 600px) {
		.room { padding: 12px 0; gap: 4px; }
		.empty { margin: 32px 0 24px; }
	}
</style>
