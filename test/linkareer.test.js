import test from 'node:test';
import assert from 'node:assert/strict';
import { extractItemLists } from '../src/collectors/jsonld-list.js';

const pageUrl = 'https://linkareer.com/list/contest?page=1';
const activity = (id, extra = {}) => ({ __typename: 'Activity', id, recruitType: 'NORMAL', recruitCloseAt: Date.parse('2027-01-10T14:59:59.999Z'), ...extra });
const html = (items, state) => `<script type="application/ld+json">${JSON.stringify({ '@type': 'ItemList', itemListElement: items.map(([id, extra]) => ({ item: { name: '공고', url: `/activity/${id}`, ...extra } })) })}</script><script type="application/json" id="__NEXT_DATA__">${JSON.stringify({ props: { pageProps: { __APOLLO_STATE__: state } } })}</script>`;

test('links SSR deadlines by exact activity ID and converts epoch milliseconds to Korean date', () => {
  const found = extractItemLists(html([['2'], ['1']], {
    'Activity:1': activity('1'),
    'Activity:2': activity('2', { recruitCloseAt: Date.parse('2027-01-10T15:00:00Z') }),
    'Activity:3': activity('3'), // ads/other cached records must not create items
  }), pageUrl);
  assert.deepEqual(found.map(x => x.deadline), ['2027-01-11', '2027-01-10']);
  assert.equal(found.length, 2);
});

test('rejects nonfixed dates, mismatched identities, missing records and invalid epochs', () => {
  const state = {
    'Activity:1': activity('1', { recruitType: 'ASAP' }),
    'Activity:2': activity('2', { recruitType: 'ALWAYS' }),
    'Activity:3': activity('4'),
    'Activity:4': activity('4', { recruitCloseAt: null }),
    'Activity:5': activity('5', { recruitCloseAt: 1799593199 }),
    'Activity:6': activity('6', { recruitCloseAt: '1799593199999' }),
    'Activity:7': activity('7', { recruitCloseAt: 1e20 }),
  };
  assert.ok(extractItemLists(html(Array.from({ length: 8 }, (_, i) => [String(i + 1)]), state), pageUrl).every(x => x.deadline === null));
});

test('keeps JSON-LD date precedence and restricts enrichment to Linkareer list and item URLs', () => {
  const content = html([['1', { endDate: '2027-02-03' }], ['2', { url: 'https://example.com/activity/2' }], ['3']], {
    'Activity:1': activity('1'), 'Activity:2': activity('2'), 'Activity:3': activity('3'),
  });
  assert.deepEqual(extractItemLists(content, pageUrl).map(x => x.deadline), ['2027-02-03', null, '2027-01-10']);
  assert.deepEqual(extractItemLists(content, 'https://example.com/list/contest').map(x => x.deadline), ['2027-02-03', null, null]);
});

test('malformed or absent hydration data preserves JSON-LD items without guessing dates', () => {
  const content = html([['1']], {}).replace(/(<script type="application\/json" id="__NEXT_DATA__">)[\s\S]*?<\/script>/, '$1{broken</script>');
  assert.equal(extractItemLists(content, pageUrl)[0].deadline, null);
});
test('JSON-LD timestamps use Korean dates, while date-only values are preserved', () => {
  const content = html([['1', { endDate: '2027-01-10T15:00:00Z' }], ['2', { validThrough: '2027-01-10' }]], {});
  assert.deepEqual(extractItemLists(content, pageUrl).map(x => x.deadline), ['2027-01-11', '2027-01-10']);
});

test('impossible or invalid timestamps cannot override an exact-ID deadline', () => {
  const content = html([['1', { endDate: '2027-02-30T15:00:00Z' }], ['2', { endDate: '2027-01-02T99:99:00Z' }]], {
    'Activity:1': activity('1'),
  });
  assert.deepEqual(extractItemLists(content, pageUrl).map(x => x.deadline), ['2027-01-10', null]);
});
