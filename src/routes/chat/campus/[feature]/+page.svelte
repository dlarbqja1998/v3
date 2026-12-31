<script lang="ts">
	import { afterNavigate, beforeNavigate, invalidate } from '$app/navigation';
	import { page } from '$app/state';
	import { onMount } from 'svelte';
	import AppIcon from '$lib/icon/AppIcon.svelte';
	import { prototypeNames } from '$lib/domain/community-prototype';
	import { activityFor, browseState, campusHref, type CampusLink } from '$lib/domain/community-browse';
	import Board from './Board.svelte';
	import Filters from './Filters.svelte';
	import Detail from './Detail.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const source = $derived(data.feature.id);
	const post = $derived(data.posts.find(item => item.id === data.postId));
	const view = $derived(browseState(source, page.url.searchParams));
	const expandResidence = $derived(view.recommend && page.url.searchParams.get('panel') === 'residence');
	const filtering = $derived(!post && (expandResidence || page.url.searchParams.get('panel') === 'filter'));
	const href: CampusLink = changes => campusHref(source, page.url.searchParams, changes);
	const listUrl = $derived(href({ post: null, panel: null }));
	const accountHref = $derived('/chat/demo?next=' + encodeURIComponent(href()));
	const browseUrl = $derived(href({ post: null, panel: null, tab: null }));
	const backUrl = $derived(post || filtering ? listUrl : view.mine || view.recommend ? browseUrl : '/');
	const pending = $derived(data.requests.filter(r => r.status === 'pending' && r.applicant !== data.user).length);
	const title = $derived.by(() => {
		if (filtering) return source === 'contest' ? '공모전 필터' : source === 'instating' ? 'MBTI 선택'
			: view.recommend ? '내 찾기 조건' : '생활관 선택';
		if (post) {
			const { room, own } = activityFor(post, data.user, data.requests);
			if (post.source === 'contest') return '공모전 상세';
			if (post.source === 'roommate') return '룸메이트 프로필';
			return room ? '매칭 결과' : own ? '내 포스트잇' : data.taken.includes(post.id) ? '포스트잇' : '떼어가기 확인';
		}
		if (view.mine && source !== 'instating') return source === 'contest' ? '공모전 내 현황' : '룸메이트 내 현황';
		return data.feature.name;
	});

	// 본문만 스크롤하므로 공고를 읽고 돌아와도 보던 위치가 유지되게 한다.
	let scroll = $state<HTMLDivElement>();
	const positions = new Map<string, number>();
	beforeNavigate(({ from }) => {
		if (from && scroll) positions.set(from.url.pathname + from.url.search, scroll.scrollTop);
	});
	afterNavigate(({ to }) => {
		if (to && scroll) scroll.scrollTop = positions.get(to.url.pathname + to.url.search) ?? 0;
	});
	onMount(() => {
		function refresh() {
			if (!document.hidden && data.demo) void invalidate('campus:matches');
		}
		document.addEventListener('visibilitychange', refresh);
		return () => document.removeEventListener('visibilitychange', refresh);
	});
</script>

<svelte:head><title>{title} | 골라바유</title></svelte:head>
<div class="campus">
	<header class="chat-header">
		<a href={backUrl} aria-label={backUrl === '/' ? '지도 홈으로' : post || filtering ? '목록으로' : '뒤로 가기'}>
			<AppIcon name="chevron" />
		</a>
		<h1>{title}</h1>
		{#if post || filtering || view.mine || source === 'instating' && data.user}
			<a href="/" aria-label="닫고 지도로"><AppIcon name="clear" /></a>
		{:else if data.demo}
			<a href="/chat" aria-label="내 채팅 목록"><AppIcon name="comment" size={20} /></a>
		{/if}
	</header>
	{#snippet account()}
		{#if data.user}
			<a class="account" href={accountHref} aria-label={'테스트 계정 전환 · ' + prototypeNames[data.user - 1]}>
				<AppIcon name="my" size={20} />
				<span>{prototypeNames[data.user - 1]} 계정</span>
				<AppIcon name="chevron" size={20} class="rotate-180" />
			</a>
		{:else}
			<span class="example">예시 데이터</span>
		{/if}
	{/snippet}
	{#if filtering}
		<Filters {data} initial={view} {href} {expandResidence} />
	{:else if post}
		{#key post.id}
			<Detail {data} {post} {form} {accountHref} {listUrl} {account} {href} />
		{/key}
	{:else}
		<div class="chat-scroll board" class:paper-board={source === 'instating'} class:profiles={source === 'roommate'} bind:this={scroll}>
			<Board {data} state={view} {href} {browseUrl} />
		</div>
		<footer class="action-bar">
			{@render account()}
			{#if !data.demo}
				<span class="subtle">채팅 테스트 서버에서 매칭할 수 있어요.</span>
			{:else if !data.user}
				<a class="primary" href={accountHref}>테스트 계정 선택</a>
			{:else if view.mine}
				<a class="primary" href={browseUrl}>{source === 'instating' ? '포스트잇 보러 가기' : source === 'contest' ? '공모전 둘러보기' : '전체 글 보기'}</a>
			{:else if source === 'instating'}
				<a class="primary" href="/chat">내 채팅 보기</a>
			{:else}
				<a class="primary" href={href({ tab: 'mine' })}>내 신청 현황{pending ? ' · 받은 신청 ' + pending : ''}</a>
			{/if}
		</footer>
	{/if}
</div>

<style>
	.campus {
		display: flex;
		flex-direction: column;
		flex: 1;
		min-height: 0;
		word-break: keep-all;
		overflow-wrap: anywhere;
		font-size: 13px;
		line-height: 20px;
	}
	.campus :global(.chat-scroll) {
		padding-bottom: 24px;
	}
	.board { display: flex; flex-direction: column; }
	.board > :global(*) { flex-shrink: 0; }
	.paper-board { --tab-height: 44px; }
	.profiles { --tab-label: 13px; }
	.campus :global(.subtle), .example {
		font-size: 13px;
		color: var(--color-brand-muted);
	}
	.campus :global(.eyebrow) {
		color: var(--color-brand);
		font-size: 12px;
		font-weight: 400;
	}
	.campus :global(.action-bar) {
		position: relative;
		display: flex;
		flex-shrink: 0;
		align-items: center;
		gap: 14px;
		background: white;
		padding: 12px 20px max(22px, env(safe-area-inset-bottom));
	}
	.campus :global(.action-bar)::before {
		content: '';
		position: absolute;
		inset: 0 20px auto;
		height: 1px;
		background: var(--color-brand-border);
	}
	.campus :global(.primary), .campus :global(.secondary) {
		display: flex;
		align-items: center;
		justify-content: center;
		min-height: 48px;
		flex: 1;
		padding: 8px 12px;
		border-radius: 12px;
		font-weight: 700;
		font-size: 15px;
		text-align: center;
	}
	.campus :global(.primary) { background: var(--color-brand); color: white; }
	.campus :global(.primary:disabled) { color: var(--color-brand-muted); background: var(--color-brand-map); }
	.campus :global(.secondary) { flex: 0 0 28%; color: var(--color-brand); border: 1px solid currentColor; }
	.account, .example { flex: 0 0 33.14%; }
	.account {
		display: flex;
		align-items: center;
		color: var(--color-brand-muted);
		min-height: 48px;
		font-size: 13px;
		white-space: nowrap;
	}
	.account > span { margin-left: 6px; }
	.account:active { color: var(--color-brand); }
	@media (max-height: 720px) {
		.campus :global(.action-bar) { padding-bottom: max(12px, env(safe-area-inset-bottom)); }
	}
	@media (max-width: 359px) {
		.campus :global(.action-bar) { gap: 10px; }
		.campus :global(.primary) { font-size: 14px; padding-inline: 8px; }
	}
	@media (max-height: 520px) {
		.campus :global(.action-bar) { padding-block: 6px max(6px, env(safe-area-inset-bottom)); }
	}
</style>
