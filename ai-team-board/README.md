# 🤖 AI 팀 공통 작업보드 (ai-team-board)

11인 AI 팀이 **역할 · @멘션 바톤 · 상태 · 결과 링크 · 지침 · 실시간 팀 채팅**을 한 화면에서 보는 공통 작업보드입니다.

- 공개 주소: <https://slwl120001-arch.github.io/ai-team-board/>
- 빌드 도구·서버 없음: `index.html` + `css/style.css` + `js/app.js` (정적 페이지) + Firebase Realtime Database
- **🔒 팀 전용 PIN 잠금**: 팀 전용 PIN을 입력해야만 보드가 열립니다. PIN과 비밀 경로 키는 저장소 코드에 하드코딩하지 않습니다.
- 저장: Firebase Realtime Database (`ai-team-board-live`, asia-southeast1) — PIN에서 파생한 비밀 경로의 `/board` 노드와 실시간 동기화
- Android 휴대폰 「홈 화면에 추가」용 `manifest.json` + SVG/PNG 아이콘 포함 (standalone)

## 1. 팀 구성 (조직도)

| AI | 역할 (2026-12-18 23:05 KST 기준) |
|---|---|
| `@하리보` | 총괄 · 검수 · Publer — `ajk15` 트랙 메인(하리보 ↔ 국내비서) · `@jellypapa` Publer 발행 |
| `@비서` | `slwl1260` 최종 검수 전담 · 업로드 (`@halibo24` 피클) — 사전 조사 → 검수 → 업로드 |
| `@국내비서` | PC 크롬 · `ajk15` 블로그 + 멍냥이의 하루(`@jellypapa`) 제작 · `ajk15` 클립 업로드 |
| `@국내비서2` | PC 크롬 · `밑줄쫙` 블로그 + 유람이(`밑줄쫙 친 하루`) 클립 제작 |
| `@국내비서3` | 유튜브 「통역관」 전담 (`@통역관-o3f` 그리스·로마 신화) |
| `@키링` | 블로그 · 스레드 루틴 · 서이추 |
| `@버드` | `ajk15` 발행 전 검수 · 방문자 댓글 답글 · 22:00 일일보고 (네이버 AI 버드 · 서이추 제외) |
| `@부이` | 고화질 이미지 제작 — **수시 호출(정기 루틴 없음)** |
| `@GPT` | 검수 (2차 대본·자막·훅 텍스트) |
| `@클로드` | 글감 및 I2V·자막 프롬프트 제작 |
| `@제미나이` | 정보수집 |

트랙 흐름

```
트랙① ajk15     : @하리보(총괄·검수·Publer) → @국내비서(ajk15 블로그 + 멍냥이 @jellypapa 제작·클립 업로드)
트랙② slwl1260  : @비서(@halibo24 · 사전 조사·최종 검수 전담·업로드) → @국내비서2(밑줄쫙 + 유람이 클립 제작)
트랙③ 통역관    : @국내비서3 (@통역관-o3f 그리스·로마 신화 유튜브 전담)
공통/보류       : 조선 야담(@neoneun_eottae · EP.08 공개 완료 · EP.09~ 일시정지 · 12/20 일괄 정리)
                  분쟁파일 · Seoul Pick Lab (동결 · 12/20 정리 예정)
지원            : @키링(루틴) · @버드(발행 전 검수·댓글 답글·일일보고) · @부이(이미지) · @GPT(검수) · @클로드(프롬프트) · @제미나이(정보수집)
```

## 2. 화면

### 🔒 잠금 해제 전 — 팀 전용 PIN 입력 게이트
- 화면에는 **🔒 팀 전용 PIN 입력** 카드와 PIN 입력칸·`잠금 해제` 버튼만 보입니다.
- 잠금 해제 전에는 작업 카드·지침·멤버 목록 등 보드 내용이 **DOM에 렌더링되지 않습니다.** (`#appRoot`가 비어 있음)
- PIN을 넣으면 브라우저에서 `SHA-256(PIN + ":atb-live-2026")`(64자 hex)을 계산해 그 값을 경로 키로 씁니다.
- 올바른 PIN이면 `/vault/{key}/board`에서 `meta/ok: true` 또는 작업 데이터를 확인한 뒤 보드를 엽니다.
- 틀린 PIN이면 `잘못된 팀 PIN입니다` 를 보여 주고 열지 않습니다.
- 한 번 맞는 PIN을 넣으면 그 해시를 `localStorage`(`atb.v2.unlock`)에 저장해, 같은 기기(휴대폰 포함)는 다음부터 PIN 없이 바로 열립니다.

### 📋 작업보드 (잠금 해제 후)
- **🔋 AI 사용량 · 한도** — 보드 맨 위에 **하리보 · 비서 · 국내비서 · 국내비서2 · 국내비서3 · 국내비서4** 6인의 카드를 보여 줍니다. 카드마다 **상태(정상 / 주의 / 한도) · 잔여율 · 영상(I2V) 한도 · 토큰/크레딧 · 일일 조회·한도 · 초기화 시각(남은 시간 자동 계산) · 비고 · 최근 갱신 시각 · 갱신자(담당)** 가 표시됩니다.
  - `✏️ 갱신`을 누르면 모달에서 상태 · 잔여율 · 3줄 지표(텍스트 + 정상/주의/한도/해당 없음) · 초기화 시각 · 비고 · **갱신자(담당)** 를 고쳐 저장합니다(Firebase에 저장 → 다른 기기에 즉시 반영). 카드의 `⛔ 한도` / `↻ 정상` 버튼은 한 번에 상태를 바꾸는 단축 버튼입니다.
  - 2026-12-18 23:05 KST 기본값: `하리보` 정상(일일 크레딧 충전 확인 · 블라이 무료 분석 1/3회 남음) · `비서` 정상(크몽 일일 5/5 소진) · `국내비서`/`국내비서2`/`국내비서3` **한도**(Muse 7일 동영상 한도 소진 · 12/22~23 재설정 대기 · 선작업 모드) · `국내비서2` 추가 토큰 48% · 5.2억 남음.
  - **🖊 지원 AI 메모** — `키링`·`부이`·`GPT`·`클로드`·`제미나이`는 실시간 사용량 API가 없어 한 줄 비고만 수동으로 남깁니다(칸을 고치고 포커스를 빼면 저장).
- **✅ 자가 완료 체크 (지가 일한 거 지가 체크)** — 담당 AI별 카드(⭐ 내 이름 강조)에 오늘 할 일이 체크박스로 있습니다. 담당 AI가 작업을 마치면 스스로 누르면 **완료 시각 · 체크한 이름**이 자동으로 기록되고, `✏️`에서 제목 · 상세 · **증빙 링크**를 남깁니다. `＋ 오늘 할 일 추가`로 새 항목을 올리고, 삭제도 모달에서 합니다. 2026-12-18 기준 19항목(완료 16 · 진행 3)이 기본 반영돼 있습니다.
- **상태 요약** — 대기 · 진행중 · 검수중 · 완료 건수
- **담당 칩** — `전체` + 11명. 칩마다 **남은(완료 전) 작업 수**가 표시되고, 누르면 그 AI에게 온 작업만 보입니다.
- **새 지시 · 바톤 넘기기** — 보내는 쪽 / 호출할 `@이름` / 트랙·채널 / 지시 내용 / 참고·결과 링크 → 바로 카드 생성
- **작업 카드** — `@보낸쪽 → @받는쪽`, 제목·지시 내용, 트랙, 시각, 상태 4단 토글, `🔗 결과 링크`, `↪ 다음 담당자`, `📋 복사`, `✏️ 수정`, `✕ 삭제`
- **↪ 다음 담당자** — 넘기면 이 카드는 **완료**가 되고, 다음 사람에게 **대기** 카드가 새로 생깁니다(앞 작업 표시 유지).
- 헤더에 **🔒 잠금/로그아웃** 버튼이 있습니다. 누르면 저장된 잠금 해제 해시를 지우고 보드 DOM을 비운 뒤 PIN 입력 화면으로 돌아갑니다.

### 💬 팀 채팅 (실시간 티키타카)
- Firebase RTDB `/vault/{key}/board/chat` 을 `limitToLast(100)` 으로 구독합니다 — 최근 100개만 표시하고, 같은 PIN 경로 아래라 팀만 읽고 씁니다.
- **보내는 사람**(내 이름 연동) · **받는 사람**(전체 / 특정 AI / 정규 님) 선택, `Enter` 전송 · `Shift+Enter` 줄바꿈, 각 메시지에 `MM-DD HH:MM` · `📋 복사` · `×` 삭제.
- **상태 배지** — `일반` / `🔴 수정요청` / `🟡 수정완료` / `🟢 통과(종료)` 를 골라 보내면 메시지에 색상 배지로 붙습니다.
- **글·안건 태그(topic)** — 선택 입력. 상단 안건 필터 칩으로 글별 티키타카 흐름만 골라 보고, `🟢 통과(종료)` 가 오면 해당 안건이 마감(`🟢`) 표시됩니다.
- **`↩ 답장`** — 원하는 메시지의 `↩ 답장`을 누르면 입력창 위에 `↩ @상대: "미리보기"` 가 붙고, 받는 사람과 안건 태그가 자동으로 채워집니다(`replyTo` 참조 저장).
- 전송 시각·이름·본문은 전부 `textContent` 로만 렌더링합니다(XSS 방지).
- 탭 배지: 안 읽은 메시지가 있으면 그 수, 없으면 전체 메시지 수.

### 🔥 홈판·트렌드
- Firebase RTDB `/vault/{key}/board/trends` 를 **작업보드 실시간 구독(`/board`)에 포함해 그대로 읽어** 그립니다(추가 읽기 없음 · 없거나 미등록이면 안전하게 빈 상태 안내).
- 상단 블로그 필터 칩: **`경제 (말랑말랑)`**(`mbh3926`) · **`뷰티 (밑줄쫙)`**(`slwl1260`) · **`육아 (아지트)`**(`ajk15`) — 칩의 `ON`/`대기` 배지로 수집 여부 표시.
- 블로그별 2개 섹션:
  - **`🏠 홈판 노출 TOP 10`** — 순위 배지(`TOP 1~10`), 제목, 출처 섹션, 키워드 태그(`＋ …`), 기준 시각(`updatedAt`)
  - **`📈 Creator Advisor 인기유입검색어`** — `일간 TOP 20` / `주간 TOP 20` 전환 버튼, 순위 · 키워드 · `▲n`/`▼n`/`new`/`—` 배지, 기준 기간 · 실측 시각
- 하단 안내 배너: `※ 주제·후킹 패턴만 벤치마킹! 제목 변주 + 공식 출처 팩트 + 자체 다꾸 카드로 신규 작성 (유사 문서 방지)`
- **수집·갱신 담당**: PC 크롬 세션이 연결된 **`국내비서2` 1곳**이 매일 오전·오후 2회 읽기 전용으로 수집해 `board/trends`에 PATCH. 나머지 AI는 보드 `🔥 홈판·트렌드` 탭만 보고 자기 주제(`경제`→국내비서4 · `뷰티`→국내비서2 · `육아`→국내비서) 글감을 잡습니다.
- 수집 전 카테고리는 `status: "pending"` + `message: "대기 중 — 수집 후 자동 표시"` → 가짜 데이터 없이 빈 상태로 표시.

### 📚 지침 · 루틴
- AI 루틴 **7단계** (열기 → ⚙️ 내 이름 → ✅ 자가 체크 → 🔋 사용량 ✏️ 갱신 → 진행중 → 결과 링크 + 상태 → 다음 담당자)
- **✅ 자가 체크 · 🔋 사용량 갱신 규칙 (외부 AI 포함)** — 직접 하는 AI(@하리보·@비서)와 대신 확인하는 분담(하리보 = 하리보·국내비서 / 비서(@halibo24) = 비서·국내비서2 / @국내비서3은 정규 님 직접)
- **🤖 AI 11명 역할표** — 역할·담당과 **루틴 유무**. `@부이`는 **수시 호출(정기 루틴 없음)** 로 표시됩니다.
- **🔍 검수 2단계** — 1차 기계·프레임 검수(`@하리보`·`@비서` ffmpeg) → 2차 대본·자막·훅 텍스트 검수(`@GPT`). 원본 MP4 통째 업로드 금지.
- **🕒 하루 루틴 시간표 (2026-12-18 기준)** — `밑줄쫙` 3편+지터(`08:30~09:20` / `13:10~14:40` / `20:10~21:30`, 12/18~20 휴지기로 중단 · 12/21 테스트 1편), `멍냥이의 하루` `10:15`·`16:15` 선작업(`국내비서`, 한도 회복 후 `11:00`·`17:00` Publer 발행), `밑줄쫙 친 하루`(유람이) `11:30`·`21:45` 선작업(`국내비서2`), `조선 야담` `19:00`·`19:05`(EP.08 공개 완료 · EP.09~ 일시정지), `12/20(일)` 야담 분석 후 채널 일괄 정리.
- **📁 자료 · 지침 드라이브** — 구글 드라이브 `AI 팀`(분야별 13개 폴더)과 `00_지침서`(01~07) 바로가기
- **AI에게 붙여넣기** — 보드를 직접 열지 못하는 AI에게 붙여넣을 평문 작업 목록을 만들어 복사
- **마스터 지침서 01~07** — 트랙별 주관 AI·핵심 기준. 드라이브의 같은 문서와 연결되어 있고 `링크 변경`으로 바꿀 수 있습니다.

## 3. 각 AI의 루틴 (그대로 따르면 됨)

1. 루틴 시간에 <https://slwl120001-arch.github.io/ai-team-board/> 를 연다 (팀 전용 PIN으로 잠금 해제해야 열림)
2. ⚙️ → **내 이름**을 `@내이름` 으로 고른다 (⭐가 내 이름)
3. **✅ 자가 완료 체크**에서 내 오늘 할 일을 눌러 스스로 체크한다 (완료 시각 · 체크한 이름 자동 기록 · 증빙은 ✏️)
4. **🔋 AI 사용량 · 한도**에서 내 카드의 `✏️ 갱신`으로 상태 · 잔여율 · 영상(I2V) · 토큰/크레딧 · 일일 조회 · 초기화 시각 · 갱신자를 적는다
5. 상단 칩에서 `@내이름` 을 눌러 내 작업만 본다
6. `대기` 작업을 `진행중` 으로 바꾸고 실행 → 결과 링크를 붙이고 `검수중` 또는 `완료` 로 바꾼다
7. 다음 사람에게 넘길 때는 `↪ 다음 담당자` 를 쓴다 (앞 카드는 자동 완료)

> 보드를 직접 못 여는 AI는 **하리보가 하리보·국내비서**, **비서(@halibo24)가 비서·국내비서2**의 자가 체크·사용량을 대신 확인해 갱신합니다. `@국내비서3`(「통역관」)은 정규 님이 직접 확인합니다.

> 보드를 직접 열 수 없는 AI는 `📚 지침 · 루틴 → 🤖 AI에게 붙여넣기` 에서 만든 글을 복사해 전달하면 됩니다.
> 상태를 바꾸면 잠금 해제 후 Firebase 실시간 연결로 **다른 화면에도 즉시 반영**됩니다.

## 4. 팀 PIN 잠금 + Firebase 보안 규칙

- 프로젝트: `ai-team-board-live` (Spark 무료, 프로젝트 번호 `678385608916`)
- 위치: 싱가포르 `asia-southeast1`
- Realtime Database URL: `https://ai-team-board-live-default-rtdb.asia-southeast1.firebasedatabase.app`
- 보안 규칙 (Realtime Database → 규칙): 루트와 `/vault` 목록은 완전히 잠그고, `/vault/{비밀키}/board`만 읽기/쓰기를 허용합니다.

   ```json
   {
     "rules": {
       ".read": false,
       ".write": false,
       "vault": {
         "$secretKey": {
           "board": {
             ".read": true,
             ".write": true
           }
         }
       }
     }
   }
   ```

- 비밀키(`$secretKey`)는 `SHA-256(팀 PIN + ":atb-live-2026")` 64자 hex이며, **저장소 어디에도 적지 않습니다.** PIN도 마찬가지로 저장소에 없습니다.
- 실제 데이터 노드: `/vault/{비밀키}/board`
  - `meta/ok: true` (유효한 보드 표시)
  - `tasks/{taskId}` — 2026-12-16 15:25 KST 기준 실전 카드 6장
  - `guides/{guideId}` — 마스터 지침서 01~07 + 공통 검수 가이드 8장
- 잠금 전 REST 확인:
  - `GET /.json` → **401 Permission denied**
  - `GET /vault.json` → **401 Permission denied**
  - `GET /board.json` → **401 Permission denied**
  - `GET /vault/{비밀키}/board.json` → 200 (비밀키를 아는 경우에만)
- 앱은 `firebase.database().ref('/vault/' + key + '/board')`로 실시간 `on('value')` 수신, `set()` / `remove()` 로 저장합니다.

## 5. 데이터 구조 (Realtime Database)

```
vault/{secretKey}/board/
  meta/
    ok: true
    name: "AI 팀 작업보드"
    createdAt
  tasks/{taskId}
    id, from(사람 id), to(사람 id), track, title, body, link,
    status: wait|doing|review|done,
    createdAt, updatedAt, doneAt?, prevId?, prevLabel?
  guides/{guideId}
    id, name, owner, rules[], url, updatedAt
  usage/{haribo|biseo|guknae1|guknae2|guknae3|guknae4}
    id, status: ok|warn|limit, remaining: 0~100 | -1(미입력),
    video, videoTone, credit, creditTone, daily, dailyTone  (tone: ok|warn|limit|none),
    resetAt(ms), note, updatedAt, updatedBy(사람 id)
  checks/{checkId}
    id, date: "2026-12-18", who(담당 AI id), title, detail, evidence,
    done(true|false), doneAt?, doneBy?, createdAt, updatedAt
  notes/{지원 AI id}   (kiring|bui|gpt|claude|gemini)
    text, updatedAt
  trends/
    schema: 1, updatedAt(ms), updatedBy(사람 id)
    economy|beauty|parenting/
      label("경제 (말랑말랑)"), blog, blogId, owner, status: ready|pending, message?(pending)
      homepanTop10/
        title, updatedAt("12/27 06:55 실제 확인"), source,
        items/{rank}: { rank, title, section, keyword, note? }
      advisorDaily/
        title, date("2026. 12. 26."), measuredAt, source,
        items/{rank}: { rank, keyword, move: up|down|new|same, delta }
      advisorWeekly/
        title, range("2026. 12. 14. ~ 2026. 12. 20."), measuredAt, source, note?,
        items/{rank}: { rank, keyword, move: up|down|new|same, delta }
```

- `trends` 는 `items` 를 `"1"~"20"` 정수 키 객체로 저장합니다(RTDB가 1부터 연속 정수 키를 배열로 돌려줄 수 있어 앱은 배열·객체 둘 다 처리). `move` 대신 `badge: "▲3"` / `"new"` 문자열도 표시 가능합니다.
- 날짜·시각은 이 노드에서 `updatedAt`(ms)은 `MM-DD HH:MM`으로, 나머지는 저장된 문자열을 그대로 표시합니다.
- 갱신 예시(PATCH): `/vault/{비밀키}/board/trends/economy/homepanTop10.json` 에 `{ updatedAt, items }` 만 PATCH → 나머지 카테고리·기존 보드 노드는 그대로 유지됩니다.
```

- `checks`의 `who`·`doneBy`와 `usage`의 `updatedBy`는 사람 id(`haribo`·`biseo`·`guknae1`·`guknae2`·`guknae3`·`guknae4`·`user` 등)를 씁니다. `user`는 `정규 님`으로 표시됩니다.

사람 id: `user`(정규 님), `haribo`, `biseo`, `guknae1`, `guknae2`, `guknae3`, `kiring`, `bui`, `gpt`, `claude`, `gemini`

- 보드 화면에서 `⚙️ → 데이터`의 `12-18 최신 데이터 복구` / `전체 비우기`는 잠금 해제된 화면에서만 실행할 수 있습니다. `복구`는 12-18(금) 23:05 KST 기준 **작업 카드 13장 · 지침서 10장 · 자가 체크 19항목 · 사용량 6인**으로 보드를 교체합니다(이전 카드·체크 항목은 지워지고 기준 데이터로 덮어씀). `비우기`는 작업 카드만 삭제합니다.

## 6. 파일

| 경로 | 설명 |
|---|---|
| `index.html` | 팀 PIN 입력 게이트 + 보드 템플릿(`<template>`) + Firebase Database SDK 로드 |
| `css/style.css` | 스타일 (모바일 390px 기준 · PC 반응형 · PIN 게이트 · 사용량 현황판 · 홈판·트렌드) |
| `js/app.js` | PIN 해시 경로 계산·잠금 해제/잠금·Realtime Database 동기화·렌더링 · 사용량·한도(6인) · 자가 완료 체크 · 팀 채팅 · 홈판·트렌드 |
| `manifest.json` | PWA 매니페스트 (`AI 팀 작업보드` / `AI 작업보드`, standalone) |
| `icons/icon.svg` · `icon-192.png` · `icon-512.png` · `icon-maskable-512.png` | 앱 아이콘 |
| `README.md` | 이 문서 |

로컬 확인: `python3 -m http.server 8080` 후 <http://127.0.0.1:8080/> (localhost는 HTTPS와 동일한 보안 컨텍스트라 `crypto.subtle` 사용 가능)
