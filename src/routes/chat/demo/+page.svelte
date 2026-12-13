<script lang="ts">
	import type { PageData } from './$types';
	import { enhance } from '$app/forms';
	import { prototypeNames as names } from '$lib/domain/community-prototype';
	let { data }: { data: PageData } = $props();
	const actions = [
		{ source: 'instating', label: '포스트잇 수령하기' },
		{ source: 'roommate', label: '룸메이트 신청 수락하기' },
		{ source: 'contest', label: '공모전 팀 합류하기' }
	];
</script>

<svelte:head><title>로컬 채팅 테스트 | 골라바유</title></svelte:head>
<header class="chat-header">
	<span></span>
	<h1>로컬 채팅 테스트</h1>
</header>
<div class="chat-scroll">
	<h2>테스트 계정</h2>
	<p>일반 창과 시크릿 창에서 서로 다른 계정을 선택해 대화해 보세요.</p>
	<form method="POST" use:enhance action={data.next ? '?/account&next=' + encodeURIComponent(data.next) : '?/account'}>
		{#each names as name, i}<button
				type="submit"
				name="account"
				value={i + 1}
				aria-pressed={data.selected === i + 1}
				>{name}<small>{data.selected === i + 1 ? '선택됨' : '선택'}</small></button
			>{/each}
	</form>
	{#if data.selected}
		<h2>{names[data.selected - 1]}의 매칭</h2>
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
		<a href="/chat">내 채팅 목록</a>
	{/if}
</div>

<style>
	h2 {
		margin: 28px 0 6px;
		font-size: 16px;
		font-weight: 700;
	}
	p,
	small {
		color: var(--color-brand-muted);
		font-size: 13px;
	}
	form {
		margin: 12px 0;
	}
	button,
	a {
		min-height: 48px;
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
		border-radius: 10px;
		background: var(--color-brand);
		color: white;
		font-weight: 700;
	}
</style>
