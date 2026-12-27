import { getText } from '../http.js';

const text = (html) => html.replace(/<[^>]+>/g, '').replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'")
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').trim();

export function parseCareers(html, pageUrl) {
  const items = [];
  for (const link of html.matchAll(/<a\b[^>]*\shref="(\/careers\/[\w%-]+)"[^>]*>([\s\S]*?)<\/a>/gi)) {
    const title = text(link[2].match(/<p\b[^>]*>([\s\S]*?)<\/p>/i)?.[1] ?? '');
    if (!title) throw new Error('Cursor 공고 제목을 확인할 수 없습니다');
    // 제목 다음의 메타데이터 행은 부서 · 고용 형태 · 근무지 순서다.
    const row = link[2].match(/<div\b[^>]*>\s*((?:<span\b[^>]*>[^<>]*<\/span>\s*){3,})<\/div>/i)?.[1] ?? '';
    const details = [...row.matchAll(/<span\b[^>]*>([^<>]*)<\/span>/gi)]
      .map((span) => text(span[1])).filter((part) => part && part !== '·');
    const [department, employmentType, location] = details;
    items.push({
      title, url: new URL(link[1], pageUrl).href, organizer: 'Cursor', deadline: null,
      tags: ['채용', department, employmentType].filter(Boolean), summary: location ?? '', location: location ?? null,
    });
  }
  if (!items.length && !html.includes('aria-label="no open positions"')) {
    throw new Error('Cursor 공고 목록을 확인할 수 없습니다');
  }
  return items;
}

export async function collect(source) {
  return parseCareers(await getText(source.url), source.url);
}
