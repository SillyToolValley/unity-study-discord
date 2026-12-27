import test from 'node:test';
import assert from 'node:assert/strict';
import { parseBoard } from '../src/collectors/greenhouse.js';
import { parseCareers } from '../src/collectors/cursor.js';
import { parseList as parseLg } from '../src/collectors/lg.js';

test('SpaceXSI 공고만 xAI에 연결하고 다른 Greenhouse 보드는 전체를 유지한다', () => {
  const jobs = [
    { title: 'A', company_name: 'SpaceX', metadata: [{ name: 'Program', value: ['Starlink', 'SpaceXSI'] }] },
    { title: 'B', company_name: 'SpaceX', metadata: [{ name: 'Program', value: ['SpaceX'] }] },
    { title: 'C' },
  ];
  const items = parseBoard({ jobs }, { program: 'SpaceXSI', company: 'xAI' });
  assert.deepEqual(items.map((item) => [item.title, item.organizer]), [['A', 'xAI']]);
  assert.equal(parseBoard({ jobs }, { name: '보드' }).length, 3);
});

test('Greenhouse 빈 공고와 깨진 응답을 구별한다', () => {
  assert.deepEqual(parseBoard({ jobs: [] }, {}), []);
  assert.throws(() => parseBoard({}, {}), /Greenhouse/);
});

const pageUrl = 'https://cursor.com/careers';

test('Cursor 공고 카드에서 제목, 근무지, 공식 상세 링크를 가져온다', () => {
  const html = `<a href="/careers" class="nav">Careers</a>
    <article><a class="card" href="/careers/software-engineer">
      <div><p class="type-base">Software &amp; AI</p></div>
      <div><span>Engineering</span><span>·</span><span>Full-time</span><span>·</span><span>Seoul</span></div>
      <span>Apply →</span></a></article>`;
  const [item] = parseCareers(html, pageUrl);
  assert.equal(item.title, 'Software & AI');
  assert.equal(item.location, 'Seoul');
  assert.deepEqual(item.tags, ['채용', 'Engineering', 'Full-time']);
  assert.equal(item.url, 'https://cursor.com/careers/software-engineer');
});

test('Cursor가 명시한 채용 없음만 정상 빈 목록으로 처리한다', () => {
  assert.deepEqual(parseCareers('<div aria-label="no open positions">No open positions at this time.</div>', pageUrl), []);
  assert.throws(() => parseCareers('<div>Loading</div>', pageUrl), /Cursor/);
  assert.throws(() => parseCareers('<a href="/careers/engineer"></a>', pageUrl), /Cursor/);
});

test('LG의 게시중 공고만 마감일과 함께 수집한다', () => {
  const items = parseLg({ status: 'S', data: { jobNoticeList: [
    { noticeStatus: 'POSTING', jobNoticeId: 8, jobNoticeName: '개발자', recEndDateTime: '2027.01.06 16:00' },
    { noticeStatus: 'SAVE', jobNoticeId: 9 },
  ] } });
  assert.equal(items.length, 1);
  assert.equal(items[0].deadline, '2027-01-06');
  assert.equal(items[0].url, 'https://careers.lg.com/apply/detail?id=8');
  assert.throws(() => parseLg({ status: 'S', data: {} }), /LG/);
});
