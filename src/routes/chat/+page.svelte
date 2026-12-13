<script lang="ts">
	import { chatSources } from '$lib/domain/chat';
	import { communityFeatures, prototypeNames } from '$lib/domain/community-prototype';
	import { onMount } from 'svelte';
	import { invalidate } from '$app/navigation';
	import type { PageData } from './$types';
	let { data }: { data: PageData } = $props();
	let refreshing = $state(false);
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
	<a href={data.demo ? '/' : '/my'}>{data.demo ? '홈' : '뒤로'}</a>
	<h1>채팅</h1>
	<button disabled={refreshing} onclick={refresh}>{refreshing ? '갱신 중' : '새로고침'}</button>
</header>
<div class="chat-scroll">
	{#if data.demo}
		<div class="account">
			<strong>테스트 계정 · {prototypeNames[data.user - 1]}</strong>
			<a href="/chat/demo">계정 전환</a>
		</div>
	{/if}
	{#each data.rooms as room (room.id)}
		<a class="room" href={'/chat/' + room.id}>
			<small>{chatSources[room.source]}</small>
			<strong
				>{room.name}{#if room.unread}<span class="dot" aria-label="새 메시지"></span>{/if}</strong
			>
			<span>{room.lastBody ?? '첫 메시지를 보내 보세요.'}</span>
		</a>
	{:else}
		<p class="empty">
			아직 대화방이 없어요.<br /><small>매칭이 성립하면 이곳에서 대화를 시작할 수 있어요.</small>
		</p>
		{#if data.demo}
			{#each communityFeatures as feature}
				<a class="sample" href={'/chat/campus/' + feature.id}>{feature.name}</a>
			{/each}
			<a class="sample" href="/chat/demo">예시 채팅방 열기</a>
		{/if}
	{/each}
</div>

<style>
	.account, .sample {
		display: flex;
		align-items: center;
		justify-content: space-between;
		min-height: 48px;
		border-bottom: 1px solid var(--color-brand-border);
		font-size: 13px;
	}
	.account a {
		color: var(--color-brand);
		font-weight: 700;
		padding: 14px 0 14px 16px;
	}
	.room {
		display: grid;
		gap: 3px;
		padding: 14px 0;
		border-bottom: 1px solid var(--color-brand-border);
	}
	.room small,
	.empty small {
		font-size: 13px;
		color: var(--color-brand-muted);
	}
	.room strong {
		font-size: 16px;
	}
	.room > span {
		font-size: 13px;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.dot {
		display: inline-block;
		margin-left: 7px;
		vertical-align: middle;
		width: 7px;
		height: 7px;
		border-radius: 50%;
		background: var(--color-brand);
	}
	.empty {
		margin: 56px 0;
		font-size: 16px;
		line-height: 1.85;
		text-align: center;
	}
</style>
