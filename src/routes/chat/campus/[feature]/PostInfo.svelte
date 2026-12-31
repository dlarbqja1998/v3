<script lang="ts">
	import { prototypeNames, type CommunityPost } from '$lib/domain/community-prototype';
	import { deadline, sampleDate } from '$lib/domain/community-browse';
	import NoteCard from './NoteCard.svelte';

	let { post, today, own, taken, matched }: {
		post: CommunityPost; today: string; own: boolean; taken: boolean; matched: boolean;
	} = $props();
</script>

{#if post.source === 'contest'}
	<div class="heading contest">
		<div class="eyebrow"><span>{post.filter}</span><span>{deadline(post, today)}</span></div>
		<h2>{post.title}</h2>
		<p class="subtle">{post.host} · {post.category}</p>
	</div>
	<dl class="info">
		<div><dt>접수 기간</dt><dd>{post.opens !== null && post.closes !== null ? sampleDate(today, post.opens) + ' ~ ' + sampleDate(today, post.closes) + ' 23:59' : '일정 확인 필요'}</dd></div>
		<div><dt>참가 대상</dt><dd>{post.audience} · {post.context}</dd></div>
		<div><dt>제출 내용</dt><dd>{post.required}</dd></div>
		<div><dt>혜택</dt><dd>{post.reward}</dd></div>
	</dl>
	<section class="gb1-section">
		<h3 class="gb1-section-title">같이 나갈 팀</h3>
		<strong>{post.team} · {prototypeNames[post.owner - 1]}</strong>
		<p>{post.description}</p>
		<p class="subtle notice">예시 공고예요. 팀 합류를 신청해도 실제 공모전에 접수되지는 않아요.</p>
	</section>
{:else if post.source === 'roommate'}
	<div class="heading">
		<p class="eyebrow">{taken ? '모집 완료' : '모집 중'} · 배정 전</p>
		<h2>{prototypeNames[post.owner - 1]}</h2>
		<p class="subtle">{post.context} · {post.gender} · {post.year}학번</p>
	</div>
	<section class="gb1-section">
		<h3 class="gb1-section-title">생활과 관계</h3>
		<strong>{post.title}</strong>
		<p>{post.description}</p>
	</section>
	<section class="gb1-section">
		<h3 class="gb1-section-title">수면</h3>
		<p>{post.sleep} 취침 · {post.wake} 기상</p>
	</section>
	<section class="gb1-section">
		<h3 class="gb1-section-title">방 안 생활</h3>
		<p>{post.smoke} · {post.calls} · {post.sound}</p>
		<p>{post.clean} 청소</p>
		<p>{post.lifestyle}</p>
	</section>
{:else}
	{#if !matched}
		<div class="heading">
			<h2>{own ? '내가 올린 포스트잇' : taken ? '다른 사람이 먼저 떼어 갔어요' : '이 포스트잇을 떼어 갈까요?'}</h2>
			<p class="subtle">{own ? '누군가 떼어 가면 채팅을 시작할 수 있어요.' : taken ? '다른 포스트잇도 둘러보세요.' : '확정하면 작성자와 둘만의 채팅방이 열려요.'}</p>
		</div>
	{:else}
		<p class="matched">매칭된 포스트잇</p>
	{/if}
	<NoteCard note={post} expanded />
	{#if !matched && !own && !taken}
		<dl class="rules">
			<div><dt>이번 회차 수령 비용</dt><dd>무료</dd></div>
			<div><dt>수령 가능 인원</dt><dd>한 장당 1명</dd></div>
		</dl>
		<p class="subtle notice">작성자의 별도 수락 없이 바로 매칭돼요. 한 번 떼어 가면 되돌릴 수 없어요.</p>
	{/if}
{/if}

<style>
	.heading { margin: 20px 0 24px; }
	.eyebrow { display: flex; justify-content: space-between; }
	h2 { margin: 8px 0 6px; font-size: 18px; line-height: 1.4; font-weight: 700; text-wrap: balance; }
	.contest h2 { max-inline-size: 10em; line-height: 22px; margin-block: 10px; }
	.contest .subtle { font-size: 12px; }
	h3 { margin-bottom: 10px; }
	strong { display: block; margin-bottom: 6px; font-size: 14px; }
	section p + p { margin-top: 4px; }
	.info { padding: 12px 0 16px; border-top: 1px solid var(--color-brand-border); }
	dl div { display: flex; gap: 14px; padding: 14px 0; }
	dl div + div { border-top: 1px solid var(--color-brand-border); }
	dt { flex: 0 0 24%; color: var(--color-brand-muted); }
	.rules { margin-top: 24px; border-bottom: 1px solid var(--color-brand-border); }
	.rules dt { flex: 1; }
	.rules dd { font-weight: 700; }
	p.notice { margin-top: 20px; font-size: 12px; }
	.matched { margin: 24px 0; font-size: 15px; font-weight: 700; }
	@media (max-height: 640px) {
		.heading { margin-block: 10px 20px; }
		.contest h2 { max-inline-size: none; }
		.rules { margin-top: 10px; }
		.rules div { padding-block: 9px; }
		p.notice { margin-top: 12px; }
	}
</style>
