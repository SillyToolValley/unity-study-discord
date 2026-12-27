# 대외활동·채용 캘린더 운영

## 수집과 직무 분류

이 PC의 예약 작업은 Aside의 `repl`로 페이지를 읽는다. 필터를 통과한 새 채용 공고가 있으면 `src/sol.js`에서 `aside exec --model gpt-6.2-sol`을 한 번 실행한다. 한 번에 최대 15건을 분류한다. 제목과 요약에서 정해 둔 직무 단어만 뽑아 전달한다. 분류 결과는 디스코드, 웹 목록, 구독 일정에 표시한다.

모델을 사용할 수 없거나 응답이 잘못되면 직무 태그를 생략하고 키워드 필터 결과로 계속한다. 모델은 공고 게시 여부나 날짜를 결정하지 않는다. GitHub Actions의 클라우드 수집은 별도 계정이나 Aside 없이 동작한다.

## 마감일과 중복 처리

- 날짜와 최초 수집일은 한국 시간 기준이다. 최근 3일은 오늘과 직전 이틀을 뜻한다.
- 링커리어는 공개 목록의 정확한 공고 ID로 모집 마감일을 찾는다. 상시 모집의 내부 마감 시각은 쓰지 않는다.
- 같은 출처와 공고 주소에서 확인한 마감 변경은 게시 기록과 구독 일정 ID를 유지한다. 기한이 지나 처음부터 제외된 공고에 새 마감일이 생기면 다시 심사한다.
- 마감일이 없는 공고는 웹 목록에서 볼 수 있다. 구독 파일에는 날짜가 있는 일정만 들어간다.
- `#view=list&kind=activity&period=week`는 7일 내 마감하는 대외활동을 보여 준다. 검색어도 주소에 포함되므로 공유 전에 살펴본다.

## 게시 없이 검증하기

저장소 루트에서 아래 명령을 실행한다. 수집 점검은 상태 파일을 저장하거나 디스코드에 게시하지 않는다. 로컬 점검 시 Sol 호출을 건너뛰려면 `--no-sol`을 추가한다.

```shell
node --test test/career-feed.test.js test/cloud-sources.test.js test/linkareer.test.js
node src/run.js --runner local --dry-run
node src/run.js --runner cloud --dry-run
node src/calendar.js site
```

특정 출처만 점검하려면 `--only linkareer-activity`처럼 출처 ID를 추가한다. 생성한 `site/index.html`은 로컬 확인용이며 실제 구독에는 공개 사이트의 주소를 사용한다.
