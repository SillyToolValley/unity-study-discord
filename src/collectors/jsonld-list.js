import { getText } from '../http.js';
import { kstDate, parseDeadline, validDate } from '../dates.js';

// 목록 페이지에 심어진 JSON-LD ItemList(검색엔진용 구조화 데이터)에서 제목과 링크를 읽는다.
// source.url에 {page}가 있으면 1..pages쪽을 차례로 읽는다.
// endDate, 링커리어 목록의 공개 SSR 마감 시각, 제목의 "(~11/28)" 표기 순으로 읽는다.
const unescape = (s) =>
  String(s).replace(/&apos;|&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim();

// 사이트 메뉴(SiteNavigationElement)는 공고가 아니라서 뺀다.
const NOT_ITEM = /SiteNavigationElement|BreadcrumbList/i;

// 링커리어 목록의 공개 SSR 데이터에 있는 모집 마감 시각을 같은 공고 ID에만 연결한다.
// 상시/채용시 마감(ASAP, ALWAYS)의 내부 시각은 확정 마감일로 쓰지 않는다.
function linkareerDeadlines(html, pageUrl) {
  const deadlines = new Map();
  let page;
  try { page = new URL(pageUrl); } catch { return deadlines; }
  if (page.hostname !== 'linkareer.com' || !/^\/list\/(contest|activity)\/?$/.test(page.pathname)) return deadlines;
  for (const m of html.matchAll(/<script\b(?=[^>]*\bid=["']__NEXT_DATA__["'])[^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const state = JSON.parse(m[1]).props?.pageProps?.__APOLLO_STATE__;
      if (!state || typeof state !== 'object') continue;
      for (const [key, value] of Object.entries(state)) {
        const id = key.match(/^Activity:(\d+)$/)?.[1];
        if (!id || value?.__typename !== 'Activity' || String(value.id) !== id || value.recruitType !== 'NORMAL') continue;
        const time = value.recruitCloseAt;
        // 이 필드는 epoch 밀리초다. null, 초 단위, 비정상 시각은 추측하지 않는다.
        if (!Number.isSafeInteger(time) || time < Date.UTC(2000, 0, 1) || time >= Date.UTC(2100, 0, 1)) continue;
        const day = kstDate(time);
        if (validDate(day)) deadlines.set(id, day);
      }
    } catch { /* 손상되거나 형식이 바뀐 SSR 데이터는 건너뜀 */ }
  }
  return deadlines;
}

export function extractItemLists(html, pageUrl) {
  const out = [];
  const deadlines = linkareerDeadlines(html, pageUrl);
  const walk = (node) => {
    if (Array.isArray(node)) return node.forEach(walk);
    if (!node || typeof node !== 'object') return;
    if (node['@type'] === 'ItemList' && Array.isArray(node.itemListElement)) {
      for (const el of node.itemListElement) {
        const it = el.item && typeof el.item === 'object' ? el.item : el;
        if (NOT_ITEM.test(String(el['@type'] ?? '')) || NOT_ITEM.test(String(it['@type'] ?? ''))) continue;
        const url = it.url ?? (typeof el.item === 'string' ? el.item : null) ?? el.url;
        const name = it.name ?? el.name;
        if (!name || !url) continue;
        let abs;
        try { abs = new URL(url, pageUrl).href; } catch { continue; }
        const value = String(it.endDate ?? it.validThrough ?? '');
        let end = value.slice(0, 10);
        if (validDate(end) && /T.*(Z|[+-]\d{2}:?\d{2})$/i.test(value)) {
          const time = Date.parse(value);
          end = Number.isFinite(time) ? kstDate(time) : null;
        }
        const itemUrl = new URL(abs);
        if (!['https:', 'http:'].includes(itemUrl.protocol)) continue;
        const id = itemUrl.hostname === 'linkareer.com' ? itemUrl.pathname.match(/^\/activity\/(\d+)\/?$/)?.[1] : null;
        out.push({ title: unescape(name), url: abs, deadline: validDate(end) ? end : deadlines.get(id) ?? null });
      }
    }
    Object.values(node).forEach(walk);
  };
  for (const m of html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try { walk(JSON.parse(m[1])); } catch { /* 깨진 블록은 건너뜀 */ }
  }
  return out;
}

export async function collect(source) {
  const pages = source.url.includes('{page}') ? (source.pages ?? 1) : 1;
  const items = [];
  for (let p = 1; p <= pages; p++) {
    const url = source.url.replace('{page}', p);
    const found = extractItemLists(await getText(url), url);
    if (found.length === 0) break;
    items.push(...found);
  }
  return items.map((i) => ({ ...i, organizer: null, deadline: i.deadline ?? parseDeadline(i.title), tags: [], summary: '' }));
}
