<script lang="ts">
	import type { PageData } from './$types';
	import { enhance } from '$app/forms';
	import AppIcon from '$lib/icon/AppIcon.svelte';
	import { prototypeNames as names } from '$lib/domain/community-prototype';
	let { data }: { data: PageData } = $props();
	const backUrl = $derived(data.next && (data.selected || data.next.startsWith('/chat/campus/')) ? data.next : '/');
	const actions = [
		{ source: 'instating', label: '포스트잇 수령하기' },
		{ source: 'roommate', label: '룸메이트 신청 수락하기' },
		{ source: 'contest', label: '공모전 팀 합류하기' }
	];
</script>

<svelte:head><title>테스트 계정 | 골라바유</title></svelte:head>
<header class="chat-header">
	<a href={backUrl} aria-label="뒤로 가기"><AppIcon name="chevron" /></a>
	<h1>테스트 계정</h1>
	<a href="/" aria-label="닫고 지도로"><AppIcon name="clear" /></a>
</header>
<div class="chat-scroll">
	<h2>어떤 계정으로 테스트할까요?</h2>
	{#if data.host}
		<p>다른 계정으로 신청하고, 모집자인 {names[data.host - 1]} 계정에서 수락해 보세요.</p>
	{:else}
		<p>한 기기에서 계정을 바꿔 가며 대화하거나 두 기기에서 서로 다른 계정을 선택해 보세요.</p>
	{/if}
	<form class="accounts" method="POST" use:enhance action={data.next ? '?/account&next=' + encodeURIComponent(data.next) : '?/account'}>
		{#each names as name, i}
			<button
				type="submit"
				name="account"
				value={i + 1}
				aria-pressed={data.selected === i + 1}
			>
				<span>{name}{#if data.host === i + 1}<small>모집자</small>{/if}</span>
				<span class="choice">
					{#if data.selected === i + 1}현재 계정{/if}
					<AppIcon name="chevron" size={20} class="rotate-180" />
				</span>
			</button>
		{/each}
	</form>
	{#if data.shared}<p class="guidance">팀이 신청과 대화 내용을 공유합니다. 개인정보는 입력하지 마세요.</p>{/if}
	{#if data.selected && !data.next}
		<h2>{names[data.selected - 1]}의 예시 채팅방</h2>
		<p>
			{[
				'다온의 포스트잇을 가져가면 1:1 방이 열립니다.',
				'하늘의 신청을 수락하면 두 사람에게 같은 방이 열립니다.',
				'합류하면 하늘·다온·가람이 함께하는 팀방이 열립니다.'
			][data.selected - 1]}
		</p>
		<form method="POST" action="?/match">
			<button class="primary" type="submit" name="source" value={actions[data.selected - 1].source}
				>{actions[data.selected - 1].label}</button
			>
		</form>
		<a href="/chat">내 채팅 목록<AppIcon name="chevron" size={20} class="rotate-180" /></a>
	{/if}
</div>

<style>
	h2 {
		margin: 24px 0 8px;
		font-size: 18px;
		line-height: 24px;
		font-weight: 700;
	}
	p,
	small {
		color: var(--color-brand-muted);
		font-size: 13px;
	}
	p { word-break: keep-all; line-height: 1.6; }
	.guidance { margin-top: 16px; font-size: 12px; }
	span small { margin-left: 8px; font-size: 12px; }
	form {
		margin: 12px 0;
	}
	.accounts { margin-top: 24px; border-top: 1px solid var(--color-brand-border); }
	.accounts button { font-size: 15px; min-height: 56px; font-weight: 600; }
	.accounts small { font-weight: 400; }
	.choice { display: flex; align-items: center; gap: 4px; color: var(--color-brand-muted); font-size: 12px; }
	button[aria-pressed='true'] .choice { color: inherit; }
	button,
	.chat-scroll a {
		min-height: 54px;
		display: flex;
		align-items: center;
		width: 100%;
		justify-content: space-between;
		border-bottom: 1px solid var(--color-brand-border);
		font-size: 14px;
	}
	button[aria-pressed='true'] {
		color: var(--color-brand);
		font-weight: 700;
	}
	.primary {
		justify-content: center;
		font-size: 15px;
		border-radius: 12px;
		border: none;
		background: var(--color-brand);
		color: white;
		font-weight: 700;
	}
</style>
