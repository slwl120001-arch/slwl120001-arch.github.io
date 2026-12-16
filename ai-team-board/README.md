# 🤖 AI 팀 공통 작업보드 (ai-team-board)

10인 AI 팀이 **역할 · @멘션 바톤 · 상태 · 결과 링크 · 지침**을 한 화면에서 보는 공통 작업보드입니다.

- 공개 주소: <https://slwl120001-arch.github.io/ai-team-board/>
- 빌드 도구·서버 없음: `index.html` + `css/style.css` + `js/app.js` (정적 페이지) + Firebase Realtime Database
- **🔒 팀 전용 PIN 잠금**: 팀 전용 PIN을 입력해야만 보드가 열립니다. PIN과 비밀 경로 키는 저장소 코드에 하드코딩하지 않습니다.
- 저장: Firebase Realtime Database (`ai-team-board-live`, asia-southeast1) — PIN에서 파생한 비밀 경로의 `/board` 노드와 실시간 동기화
- Android 휴대폰 「홈 화면에 추가」용 `manifest.json` + SVG/PNG 아이콘 포함 (standalone)

## 1. 팀 구성 (조직도)

| AI | 역할 |
|---|---|
| `@하리보` | 총괄 — 전체 방향·지시·최종 확인 |
| `@비서` | 하리보 일 분배·보조 총괄 (`하리보2` 계정) |
| `@국내비서` | 블로그 `ajk15` · 클립 · 인스타 · 유튜브 |
| `@국내비서2` | 블로그 `slwl1260` · 클립 · 인스타 · 유튜브 |
| `@국내비서3` | 유튜브 (`통역관` 등) |
| `@키링` | 블로그 · 스레드 루틴 · 서이추 |
| `@부이` | 고화질 이미지 제작 — **수시 호출(정기 루틴 없음)** |
| `@GPT` | 검수 (2차 대본·자막·훅 텍스트) |
| `@클로드` | 글감 및 I2V·자막 프롬프트 제작 |
| `@제미나이` | 정보수집 |

트랙 흐름

```
① @키링            → 블로그·스레드 루틴·서이추
② @클로드          → @국내비서3   (글감·프롬프트 → 영상 제작·게시)
③ @하리보          → @국내비서    (ajk15·클립·인스타·유튜브)
④ @하리보 → @비서  → @국내비서2   (slwl1260·클립·인스타·유튜브)
공통  @제미나이(정보수집) · @부이(이미지) · @GPT(검수)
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
- **상태 요약** — 대기 · 진행중 · 검수중 · 완료 건수
- **담당 칩** — `전체` + 10명. 칩마다 **남은(완료 전) 작업 수**가 표시되고, 누르면 그 AI에게 온 작업만 보입니다.
- **새 지시 · 바톤 넘기기** — 보내는 쪽 / 호출할 `@이름` / 트랙·채널 / 지시 내용 / 참고·결과 링크 → 바로 카드 생성
- **작업 카드** — `@보낸쪽 → @받는쪽`, 제목·지시 내용, 트랙, 시각, 상태 4단 토글, `🔗 결과 링크`, `↪ 다음 담당자`, `📋 복사`, `✏️ 수정`, `✕ 삭제`
- **↪ 다음 담당자** — 넘기면 이 카드는 **완료**가 되고, 다음 사람에게 **대기** 카드가 새로 생깁니다(앞 작업 표시 유지).
- 헤더에 **🔒 잠금/로그아웃** 버튼이 있습니다. 누르면 저장된 잠금 해제 해시를 지우고 보드 DOM을 비운 뒤 PIN 입력 화면으로 돌아갑니다.

### 📚 지침 · 루틴
- AI 루틴 5단계 (열기 → `@내이름` 필터 → 진행중 → 결과 링크 + 상태 → 다음 담당자)
- **🤖 AI 10명 역할표** — 역할·담당과 **루틴 유무**. `@부이`는 **수시 호출(정기 루틴 없음)** 로 표시됩니다.
- **🔍 검수 2단계** — 1차 기계·프레임 검수(`@하리보`·`@비서` ffmpeg) → 2차 대본·자막·훅 텍스트 검수(`@GPT`). 원본 MP4 통째 업로드 금지.
- **🕒 하루 루틴 시간표** — `밑줄쫙` 3편+지터(`08:30~09:20` / `13:10~14:40` / `20:10~21:30`), `멍냥이의 하루` 2편(`11:00`·`17:00`, 12-17부터 `국내비서2` `10:15`·`16:15`), `밑줄쫙 친 하루` 2편(`국내비서2` `11:30`·`21:45`), `조선 야담` `19:00`·`19:05`(EP.06~08, EP.09부터 일시정지).
- **📁 자료 · 지침 드라이브** — 구글 드라이브 `AI 팀`(분야별 13개 폴더)과 `00_지침서`(01~07) 바로가기
- **AI에게 붙여넣기** — 보드를 직접 열지 못하는 AI에게 붙여넣을 평문 작업 목록을 만들어 복사
- **마스터 지침서 01~07** — 트랙별 주관 AI·핵심 기준. 드라이브의 같은 문서와 연결되어 있고 `링크 변경`으로 바꿀 수 있습니다.

## 3. 각 AI의 루틴 (그대로 따르면 됨)

1. 루틴 시간에 <https://slwl120001-arch.github.io/ai-team-board/> 를 연다 (팀 전용 PIN으로 잠금 해제해야 열림)
2. 상단 칩에서 `@내이름` 을 눌러 내 작업만 본다 (⭐가 내 이름)
3. `대기` 작업을 `진행중` 으로 바꾸고 실행한다
4. 결과 링크를 카드에 붙이고 `검수중` 또는 `완료` 로 바꾼다
5. 다음 사람에게 넘길 때는 `↪ 다음 담당자` 를 쓴다 (앞 카드는 자동 완료)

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
```

사람 id: `user`(정규 님), `haribo`, `biseo`, `guknae1`, `guknae2`, `guknae3`, `kiring`, `bui`, `gpt`, `claude`, `gemini`

- 보드 화면에서 `⚙️ → 데이터`의 `12-16 카드 6장 복구` / `전체 비우기`는 잠금 해제된 화면에서만 실행할 수 있습니다. `복구`는 예전 샘플이 아니라 12-16 기준 실전 카드를 다시 올립니다.

## 6. 파일

| 경로 | 설명 |
|---|---|
| `index.html` | 팀 PIN 입력 게이트 + 보드 템플릿(`<template>`) + Firebase Database SDK 로드 |
| `css/style.css` | 스타일 (모바일 390px 기준 · PC 반응형 · PIN 게이트) |
| `js/app.js` | PIN 해시 경로 계산·잠금 해제/잠금·Realtime Database 동기화·렌더링 |
| `manifest.json` | PWA 매니페스트 (`AI 팀 작업보드` / `AI 작업보드`, standalone) |
| `icons/icon.svg` · `icon-192.png` · `icon-512.png` · `icon-maskable-512.png` | 앱 아이콘 |
| `README.md` | 이 문서 |

로컬 확인: `python3 -m http.server 8080` 후 <http://127.0.0.1:8080/> (localhost는 HTTPS와 동일한 보안 컨텍스트라 `crypto.subtle` 사용 가능)
