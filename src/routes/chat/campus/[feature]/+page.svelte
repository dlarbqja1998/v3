<script lang="ts">
	import { page } from '$app/state';
	import { enhance } from '$app/forms';
	import AppIcon from '$lib/icon/AppIcon.svelte';
	import { prototypeNames } from '$lib/domain/community-prototype';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const source = $derived(data.feature.id);
	const post = $derived(data.posts.find(item => item.id === data.postId));
	const path = $derived('/chat/campus/' + source);
	const accountHref = $derived('/chat/demo?next=' + encodeURIComponent(path + (post ? '?post=' + post.id : '')));
	const mine = $derived(page.url.searchParams.get('tab') === 'mine');
	const filters = $derived(source === 'contest' ? ['접수 중', '접수 예정', '마감', '확인 필요']
		: ['전체', ...new Set(data.posts.map(item => item.filter))]);
	const filter = $derived(page.url.searchParams.get('filter') ?? filters[0]);
	const visiblePosts = $derived(data.posts.filter(item => mine
		? item.owner === data.user || data.requests.some(r => r.post_id === item.id)
		: (filter === '전체' || item.filter === filter) && (source !== 'instating' || !data.taken.includes(item.id))));
	const entries = $derived(data.requests.filter(r => r.post_id === post?.id));
	const own = $derived(post?.owner === data.user);
	const myRequest = $derived(entries.find(r => r.applicant === data.user));
	const room = $derived(entries.find(r => r.room_id)?.room_id);
	const title = $derived(source === 'instating' ? '겨울 인스타팅' : source === 'roommate' ? '같이 지낼 룸메이트 찾기' : '공모전 찾아보기');
	const browseLabel = $derived(source === 'instating' ? '포스트잇 보기' : source === 'roommate' ? '전체 글' : '공모전 목록');
	const statusText = { pending: '수락 대기', accepted: '매칭 완료', declined: '신청 종료' };
	const listUrl = $derived(path + (mine ? '?tab=mine' : '?filter=' + encodeURIComponent(filter)));
	function detailHref(id: string) {
		return listUrl + '&post=' + encodeURIComponent(id);
	}
</script>

<svelte:head><title>{data.feature.name} | 골라바유</title></svelte:head>
<header class="chat-header">
	<a href={post ? listUrl : '/'} aria-label={post ? '목록으로' : '지도 홈으로'}><AppIcon name="chevron" size={20} /></a>
	<h1>{data.feature.name}</h1>
	{#if data.user}<a href="/chat" aria-label="내 채팅 목록"><AppIcon name="comment" size={20} /></a>{/if}
</header>

<div class="chat-scroll">
	{#if post}
		<article>
			<p class="meta">{post.context}</p>
			<h2>{post.title}</h2>
			<p class="byline">{source === 'instating' ? '익명 포스트잇' : prototypeNames[post.owner - 1] + (source === 'contest' ? '의 모집 팀' : '의 프로필')}</p>
			<section class="description">
				<h3>{source === 'instating' ? '소개' : source === 'roommate' ? '함께 지내고 싶은 생활 방식' : '팀원 모집'}</h3>
				<p>{post.description}</p>
			</section>
			{#if form?.message}<p role="alert">{form.message}</p>{/if}
			{#if own && source !== 'instating'}
				<h3>받은 신청</h3>
				{#each entries as entry (entry.applicant)}
					<div class="request">
						<strong>{prototypeNames[entry.applicant - 1]}</strong>
						{#if entry.status === 'pending'}
							<form method="POST" use:enhance action={'?/act&post=' + post.id}>
								<input type="hidden" name="post" value={post.id} />
								<input type="hidden" name="applicant" value={entry.applicant} />
								<button name="intent" value="decline">거절</button>
								<button class="accept" name="intent" value="accept">수락</button>
							</form>
						{:else}<span>{statusText[entry.status]}</span>{/if}
					</div>
				{:else}<p class="hint">아직 받은 신청이 없어요.</p>{/each}
			{/if}
			{#if room}
				<a class="primary" href={'/chat/' + room}>{source === 'contest' ? '팀 채팅방 열기' : '채팅방 열기'}</a>
			{:else if own && source === 'instating'}<p class="hint">내가 올린 포스트잇이에요. 상대가 떼어가면 여기서 대화할 수 있어요.</p>
			{:else if !own}
				{#if myRequest}<p class="state" role="status">{statusText[myRequest.status]}</p>
				{:else if data.taken.includes(post.id)}<p class="state">매칭이 완료됐어요.</p>
				{:else if source === 'contest' && post.filter !== '접수 중'}<p class="state">{post.filter}</p>
				{:else if data.user}
					{#if source === 'instating'}<p class="hint">한 사람만 떼어갈 수 있어요. 가져가면 작성자와 대화방이 열려요.</p>{/if}
					<form method="POST" use:enhance action={'?/act&post=' + post.id}>
						<input type="hidden" name="post" value={post.id} />
						<button class="primary" name="intent" value={source === 'instating' ? 'take' : 'apply'}>
							{source === 'instating' ? '포스트잇 떼어가기' : source === 'contest' ? '팀 합류 신청' : '룸메이트 신청'}
						</button>
					</form>
				{:else if data.demo}<a class="primary" href={accountHref}>테스트 계정 선택</a>{/if}
			{/if}
		</article>
	{:else}
		<div class="intro"><h2>{title}</h2><p class="hint">{source === 'roommate' ? '배정 전에도 희망 생활관으로 찾을 수 있어요.' : source === 'instating' ? '마음에 드는 소개를 골라 포스트잇을 떼어가세요.' : '접수 상태를 확인하고 함께 나갈 팀을 찾으세요.'}</p></div>
		<nav class="tabs" aria-label="보기 선택">
			<a class:active={!mine} aria-current={!mine ? 'page' : undefined} href={path}>{browseLabel}</a>
			<a class:active={mine} aria-current={mine ? 'page' : undefined} href={path + '?tab=mine'}>내 현황</a>
		</nav>
		{#if !mine}
			<nav class="filters" aria-label={source === 'contest' ? '접수 상태' : source === 'roommate' ? '희망 생활관' : 'MBTI'}>
				{#each filters as f}<a class:chosen={f === filter} aria-current={f === filter ? 'true' : undefined} href={path + '?filter=' + encodeURIComponent(f)}>{f}</a>{/each}
			</nav>
		{/if}
		<div class:notes={source === 'instating'} class="list">
			{#each visiblePosts as item (item.id)}
				<a class="entry" href={detailHref(item.id)}>
					<span class="meta">{source === 'contest' ? item.filter : source === 'instating' ? item.filter : item.context}</span>
					<strong>{item.title}</strong>
					<span class="byline">{source === 'roommate' ? prototypeNames[item.owner - 1] : item.context}</span>
					{#if mine}<span class="hint">{item.owner === data.user ? '내가 올린 글' : statusText[data.requests.find(r => r.post_id === item.id && r.applicant === data.user)!.status]}</span>{/if}
				</a>
			{:else}<p class="hint empty">{mine && !data.user ? '테스트 계정을 선택하면 내 현황을 볼 수 있어요.' : '표시할 글이 없어요.'}</p>{/each}
		</div>
	{/if}
</div>

<footer>
	<small>{data.user ? '테스트 계정 · ' + prototypeNames[data.user - 1] : '프로토타입 · 예시 데이터'}</small>
	{#if data.demo}<a href={accountHref}>{data.user ? '계정 전환' : '계정 선택'}</a>
	{:else}<small>매칭 체험은 로컬 채팅 서버에서 가능해요.</small>{/if}
</footer>

<style>
	.intro, article { padding-top: 24px; }
	h2 { margin: 0; font-size: 18px; line-height: 1.5; font-weight: 700; }
	h3 { margin: 0 0 10px; font-size: 15px; font-weight: 700; }
	.hint, .byline, footer { color: var(--color-brand-muted); font-size: 13px; }
	.hint { margin: 6px 0 16px; line-height: 1.6; }
	.tabs, .filters, .request, .request form, footer { display: flex; align-items: center; }
	.tabs a { flex: 1; padding: 14px 0; border-bottom: 2px solid var(--color-brand-border); text-align: center; font-size: 14px; }
	.tabs .active { color: var(--color-brand); border-color: currentColor; font-weight: 700; }
	.filters { gap: 8px; flex-wrap: wrap; margin: 12px 0; }
	.filters a { padding: 10px 12px; border-radius: 18px; font-size: 13px; }
	.chosen, .primary { color: white; background: var(--color-brand); }
	.entry { display: flex; flex-direction: column; gap: 7px; padding: 16px 0; border-bottom: 1px solid var(--color-brand-border); }
	.entry strong { font-size: 16px; }
	.meta { margin: 0 0 3px; font-size: 12px; color: var(--color-brand); font-weight: 600; }
	.notes { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
	.notes .entry { min-height: 148px; border: 1px solid var(--color-brand-border); padding: 14px; }
	.notes .byline { margin-top: auto; border-top: 1px solid var(--color-brand-border); padding-top: 8px; }
	.empty { grid-column: 1 / -1; padding: 32px 0; text-align: center; }
	.description { border-block: 1px solid var(--color-brand-border); margin: 24px 0; padding: 24px 0; }
	.description p { font-size: 14px; line-height: 1.75; }
	.primary { display: grid; width: 100%; min-height: 48px; place-items: center; border-radius: 12px; font-size: 14px; font-weight: 700; }
	.request, footer { justify-content: space-between; gap: 10px; border-top: 1px solid var(--color-brand-border); font-size: 13px; }
	.request { min-height: 52px; }
	.request button, footer a { min-height: 44px; padding: 0 10px; align-content: center; }
	.accept, footer a, .state { color: var(--color-brand); font-weight: 700; }
	footer { padding: 4px 20px max(6px, env(safe-area-inset-bottom)); flex-shrink: 0; }
	footer small { font-size: 12px; }
</style>
