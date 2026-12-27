import { getJson } from '../http.js';

// Greenhouse 공개 채용 보드 API. board는 boards.greenhouse.io/<board>의 그 이름이다.
export async function collect(source) {
  const data = await getJson(`https://boards-api.greenhouse.io/v1/boards/${source.board}/jobs`);
  return parseBoard(data, source);
}

export function parseBoard(data, source) {
  if (!Array.isArray(data?.jobs)) throw new Error('Greenhouse jobs 목록이 없습니다');
  const jobs = source.program
    ? data.jobs.filter((j) => j.metadata?.some((m) => m.name === 'Program' && Array.isArray(m.value) && m.value.includes(source.program)))
    : data.jobs;
  return jobs.map((j) => ({
    title: j.title,
    url: j.absolute_url,
    organizer: (source.program && source.company) || j.company_name || source.name,
    deadline: null,
    tags: ['채용'],
    summary: j.location?.name ?? '',
    location: j.location?.name ?? null,
  }));
}
