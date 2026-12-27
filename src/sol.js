import { spawnSync } from 'node:child_process';
import { stripVTControlCharacters } from 'node:util';

// Aside 앱에서 사용 가능한 제공자를 선택하도록 제공사 접두어는 지정하지 않는다.
export const SOL_MODEL = 'gpt-6.2-sol';
const labels = ['미분류', '게임 개발', '게임 기획', 'AI·데이터', '서버·백엔드', '프론트엔드', '모바일', '인프라', '임베디드', '기획·PM', '테크니컬 아트'];
// 브라우저 에이전트에 페이지 원문이나 임의의 지시문을 전달하지 않는다.
// 제목과 기술 스택에서 사전에 등록된 직무 단서만 각각 추출한다.
const words = [
  'Unity', '유니티', 'Unreal', '언리얼', 'Godot', '게임', 'game', '전투', '레벨', '엔진', '클라이언트', '그래픽', '렌더링',
  '테크니컬 아티스트', 'technical artist', '셰이더', 'shader', '기획', '디자이너', 'PM', 'PO', 'product manager', '프로덕트',
  'AI', '인공지능', 'LLM', 'NLP', 'ML', '딥러닝', '머신러닝', '데이터', 'data', 'vision', 'research', '분석', 'PyTorch',
  '서버', '백엔드', 'backend', 'API', 'Spring', 'Java', 'Kotlin', 'Node.js', 'SQL', 'Python', '플랫폼', '풀스택',
  '웹', '프론트엔드', 'frontend', 'React', 'Vue', 'TypeScript', '모바일', '앱', 'iOS', 'Android', 'Flutter', 'Swift',
  'DevOps', 'SRE', '인프라', '클라우드', 'Cloud', 'AWS', 'Kubernetes', '로봇', '펌웨어', '자율주행', '임베디드', 'embedded',
];
const terms = words.map(word => [word, new RegExp('(?<![a-z0-9])' + word.replaceAll('.', '\\.') + '(?![a-z0-9])', 'i')]);
const hints = text => terms.filter(([, re]) => re.test(text ?? '')).map(([word]) => word);

export function classifyJobs(items, spawn = spawnSync) {
  const jobs = items.filter(i => i.kind === 'job' && !i.jobTrack).slice(0, 15);
  const rows = jobs.map(i => [hints(i.title), hints(i.summary)]);
  if (!rows.some(([title, skills]) => title.length || skills.length)) return 0;
  const prompt = [
    '도구, 브라우저, 파일을 사용하지 말고 아래 배열만 분류해라.',
    '각 행은 [직무명 키워드, 기술 및 상세 키워드]이다. 직무명을 우선하고 기술만으로 단정하지 말 것.',
    '행마다 대표 직무 하나를 골라 순서대로 번호를 반환한다. 불확실하면 0. 출력 예시 CF_SOL_LABELS=[0,1,2]',
    '다른 설명 없이 CF_SOL_LABELS= 다음에 JSON 숫자 배열 한 줄만 출력한다.',
    labels.map((s, i) => i + '=' + s).join(', '), JSON.stringify(rows),
  ].join(' ');
  const res = spawn('aside', ['exec', '--model', SOL_MODEL, '--effort', 'low', '--permission', 'guard', prompt],
    { encoding: 'utf8', windowsHide: true, timeout: 60_000, shell: false });
  const raw = stripVTControlCharacters(res.stdout ?? '').match(/^\s*CF_SOL_LABELS=(\[[\d, \t]*\])\s*$/m)?.[1];
  if (res.status !== 0 || !raw) throw new Error('Sol 응답 없음');
  const codes = JSON.parse(raw);
  if (codes.length !== jobs.length || !codes.every(i => Number.isInteger(i) && i >= 0 && i < labels.length)) {
    throw new Error('Sol 응답 형식 오류');
  }
  let count = 0;
  jobs.forEach((job, i) => {
    if (!codes[i] || !rows[i][0].length && !rows[i][1].length) return;
    job.jobTrack = labels[codes[i]];
    count++;
  });
  return count;
}
