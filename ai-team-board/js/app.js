/* ═══════════════════════════════════════════════════════════
   AI 팀 공통 작업보드 — app.js
   팀 전용 PIN 잠금(SHA-256 비밀 경로) + Firebase Realtime Database 실시간 동기화
   ═══════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  /* ─────────────── 기본 정의 ─────────────── */

  var BOARD_URL = 'https://slwl120001-arch.github.io/ai-team-board/';
  var VAULT_ROOT = 'vault';
  var BOARD_NODE = 'board';
  var PIN_SALT = ':atb-live-2026';

  // Firebase 프로젝트 설정 (프로젝트 ai-team-board-live · Realtime DB asia-southeast1)
  var FIREBASE_CONFIG = {
    apiKey: 'AIzaSyB-xRkqkpkQTWUex71BNolLW8glOgs_h6c',
    authDomain: 'ai-team-board-live.firebaseapp.com',
    databaseURL: 'https://ai-team-board-live-default-rtdb.asia-southeast1.firebasedatabase.app',
    projectId: 'ai-team-board-live',
    storageBucket: 'ai-team-board-live.firebasestorage.app',
    messagingSenderId: '678385608916',
    appId: '1:678385608916:web:ad00c6f069141b4a683341'
  };

  // PIN도 비밀 경로 키도 코드에 넣지 않는다. PIN 입력값의 SHA-256 해시만 경로 키로 쓴다.
  var LS = { me: 'atb.v1.me', unlock: 'atb.v2.unlock' };

  var USER = { id: 'user', name: '정규 님', role: '대표', detail: '직접 지시 · 최종 결정', color: '#15171c' };

  var MEMBERS = [
    { id: 'haribo',  name: '하리보',   role: '총괄',                 detail: '전체 방향 · 지시 · 최종 확인', color: '#E8590C' },
    { id: 'biseo',   name: '비서',     role: '일 분배 · 보조 총괄',  detail: '하리보 지시 분배 · 보고 취합',  color: '#7048E8' },
    { id: 'guknae1', name: '국내비서', role: '블로그 ajk15 · 클립 · 인스타 · 유튜브', detail: '제작 · 발행', color: '#1C7ED6' },
    { id: 'guknae2', name: '국내비서2', role: '블로그 slwl1260 · 클립 · 인스타 · 유튜브', detail: '제작 · 발행', color: '#0C8599' },
    { id: 'guknae3', name: '국내비서3', role: '유튜브 (통역관 등)', detail: '영상 제작 · 게시', color: '#1098AD' },
    { id: 'kiring',  name: '키링',     role: '블로그 · 스레드 루틴 · 서이추', detail: '루틴 수행', color: '#C2255C' },
    { id: 'bui',     name: '부이',     role: '고화질 이미지 제작 (수시 호출)', detail: '정기 루틴 없음 · 필요할 때만 호출', color: '#F08C00' },
    { id: 'gpt',     name: 'GPT',      role: '검수',                 detail: '오타 · 링크 · 기준 검수', color: '#2F9E44' },
    { id: 'claude',  name: '클로드',   role: '글감 · I2V · 자막 프롬프트', detail: '프롬프트 제작', color: '#D9480F' },
    { id: 'gemini',  name: '제미나이', role: '정보수집',             detail: '트렌드 · 자료 수집', color: '#4263EB' }
  ];

  var STATUSES = [
    { id: 'wait',   label: '대기' },
    { id: 'doing',  label: '진행중' },
    { id: 'review', label: '검수중' },
    { id: 'done',   label: '완료' }
  ];

  var TRACKS = [
    '트랙① 키링 루틴 (블로그 · 스레드 · 서이추)',
    '트랙② 클로드 → 국내비서3 (영상 제작·게시)',
    '트랙③ 하리보 → 국내비서 (ajk15 · 클립 · 인스타 · 유튜브)',
    '트랙④ 하리보 → 비서 → 국내비서2 (slwl1260 · 클립 · 인스타 · 유튜브)',
    '공통 · 정보수집',
    '공통 · 이미지 제작',
    '공통 · 검수',
    'ajk15 블로그',
    'slwl1260 블로그 (밑줄쫙)',
    '인스타 @jellypapa (멍냥이의 하루)',
    '유튜브 조선 야담',
    '유튜브 통역관',
    '틱톡 @dispute_file',
    '네이버 클립',
    '웹앱 식단연구소 (meal-lab)',
    '스레드',
    '드라이브 · 자료실',
    '운영 · 공통'
  ];

  // 2026-12-16 기준 실제 루틴 — 시간은 랜덤 지터 구간, '*' 는 12-17부터 적용
  var ROUTINES = [
    { time: '08:30~09:20', who: 'guknae2', work: '「밑줄쫙」 아침 — 비교·트렌드 수다형 1,200~1,500자' },
    { time: '10:15 *', who: 'guknae2', work: '「멍냥이의 하루」 1편 — 인스타 @jellypapa + ajk15 클립' },
    { time: '11:00', who: 'guknae1', work: '「멍냥이의 하루」 1편 (12-16까지 · 내일부터 10:15)' },
    { time: '11:30 *', who: 'guknae2', work: '「밑줄쫙 친 하루」 클립 1편' },
    { time: '13:10~14:40', who: 'guknae2', work: '「밑줄쫙」 낮 — 단일 제품 1등 정밀 공략형 1,600~2,000자' },
    { time: '16:15 *', who: 'guknae2', work: '「멍냥이의 하루」 1편 — 인스타 + 클립' },
    { time: '17:00', who: 'guknae1', work: '「멍냥이의 하루」 1편 (12-16까지 · 내일부터 16:15)' },
    { time: '19:00 · 19:05', who: 'haribo', work: '「조선 야담」 공개 + 첫 댓글 (EP.06~08 · EP.09부터 일시정지)' },
    { time: '20:10~21:30', who: 'guknae2', work: '「밑줄쫙」 밤 — 루틴·조합 꿀팁형 1,400~1,800자' },
    { time: '21:45 *', who: 'guknae2', work: '「밑줄쫙 친 하루」 클립 1편' }
  ];

  // 역할표의 '루틴' 칸 — 정기 루틴이 없는 AI는 수시 호출로 명시
  var ROLE_ROUTINE = {
    haribo:  { text: '상시 — 19:00 야담 공개 · 19:05 첫 댓글, 1차 검수', no: false },
    biseo:   { text: '상시 — 일 분배 · slwl1260 발행 지휘 · 1차 검수', no: false },
    guknae1: { text: '11:00 · 17:00 (12-16까지) · 요청 시', no: false },
    guknae2: { text: '08:30~09:20 · 13:10~14:40 · 20:10~21:30 / 12-17부터 10:15 · 16:15 · 11:30 · 21:45 추가', no: false },
    guknae3: { text: '수시 — 정규 님이 직접 지시 (「통역관」)', no: false },
    kiring:  { text: '수시 — 블로그 · 스레드 · 서이추', no: false },
    bui:     { text: '수시 호출 — 정기 루틴 없음', no: true },
    gpt:     { text: '수시 — 2차 대본·자막·훅 텍스트 검수', no: false },
    claude:  { text: '수시 — 글감 · I2V · 자막 프롬프트', no: false },
    gemini:  { text: '수시 — 트렌드 · 자료 수집', no: false }
  };

  /* ─────────── 🔋 AI 사용량 현황판 기본값 (2026-12-16 21:5x KST) ───────────
     · 우선 적용 대상은 Meta Muse 3계정 — 일일 한도 · 잔여 · 429 여부 · 초기화 시각
     · 실시간 사용량 API가 없으므로 값은 보드에서 담당자가 갱신하고 Firebase에 저장한다.
     · 초기화 시각은 실측 기준(00:00 UTC = 09:00 KST)을 기본값으로 넣는다. */

  function nextResetAt(hour, minute) {
    var d = new Date();
    var t = new Date(d.getFullYear(), d.getMonth(), d.getDate(), hour, minute || 0, 0, 0);
    if (t.getTime() <= Date.now()) t.setDate(t.getDate() + 1);
    return t.getTime();
  }

  var USAGE_ACCOUNTS = [
    {
      id: 'guknae1', name: '국내비서', role: '영상 제작 · ajk15·클립·인스타',
      status: 'ok', remaining: null, quota: 'I2V 4컷/일 (실측)',
      resetAt: nextResetAt(9, 0),
      note: '오늘 「멍냥이의 하루」 EP.04·05 제작 완료 · 정상 가동'
    },
    {
      id: 'guknae2', name: '국내비서2', role: '밑줄쫙 · 클립·인스타 · PC 크롬',
      status: 'limit', remaining: 0, quota: '일일 한도 소진 (429)',
      resetAt: nextResetAt(9, 0),
      note: '20:45 1차 확인 미회복 · 21:55 재확인 · 내일 10:15 재개'
    },
    {
      id: 'guknae3', name: '국내비서3', role: '「통역관」 유튜브 (정규 님 직접)',
      status: 'ok', remaining: null, quota: 'Muse 일일 한도',
      resetAt: nextResetAt(9, 0),
      note: '「통역관」 09:00 / 13:00 / 19:00 루틴 정상 가동'
    }
  ];

  var USAGE_STATUS = {
    ok:    { label: '정상 가동', mark: '●' },
    warn:  { label: '주의', mark: '⚠️' },
    limit: { label: '429 한도', mark: '⛔' }
  };

  // 실시간 사용량 API가 없는 외부 앱 — 비고(메모)만 수동으로 남긴다
  var USAGE_MEMO_IDS = ['claude', 'gpt', 'gemini', 'kiring', 'bui', 'haribo', 'biseo'];

  var PEOPLE = {};
  [USER].concat(MEMBERS).forEach(function (p) { PEOPLE[p.id] = p; });

  function person(id) {
    return PEOPLE[id] || { id: id, name: id, role: '', color: '#6d7482' };
  }
  function statusLabel(id) {
    for (var i = 0; i < STATUSES.length; i++) if (STATUSES[i].id === id) return STATUSES[i].label;
    return '대기';
  }
  function roJosa(word) {
    var last = word.charCodeAt(word.length - 1);
    var isHangul = last >= 0xAC00 && last <= 0xD7A3;
    if (!isHangul) return '로';
    var jong = (last - 0xAC00) % 28;
    return jong === 0 ? '로' : '으로';
  }
  function uid() {
    return 't' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  }

  /* ─────────────── 상태 ─────────────── */

  var state = {
    tasks: {},        // id -> task
    guides: {},       // id -> guide
    usage: {},        // id -> Muse 계정 사용량 (없으면 기본값 표시)
    notes: {},        // id -> 외부 AI 비고 메모
    filterMember: 'all',
    filterStatus: 'all',
    me: 'haribo',
    sync: 'connecting',    // connecting | live | error
    lastSync: null,
    remoteLoaded: false,
    openHandoff: null,
    openBody: {},
    editingGuide: null
  };

  var $ = function (id) { return document.getElementById(id); };
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function lsDel(k) { try { localStorage.removeItem(k); } catch (e) {} }
  var esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function fmtTime(ts) {
    if (!ts) return '-';
    var d = new Date(ts);
    return pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  }
  function fmtFull(ts) {
    var d = new Date(ts || Date.now());
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' +
      pad(d.getHours()) + ':' + pad(d.getMinutes());
  }
  function isUrl(u) { return /^https?:\/\//i.test(String(u || '').trim()); }

  /* ─────────────── 기준 데이터 (2026-12-16 15:25 KST 실전 카드) ───────────────
     '샘플'이 아니라 실제 운영 카드입니다. 복구 버튼을 눌러도 이 6장이 돌아옵니다. */

  function seedTasks() {
    var now = Date.now();
    var M = 60000;
    return [
      {
        id: 'live-1216-slwl-biseo', from: 'haribo', to: 'biseo',
        track: 'slwl1260 블로그 (밑줄쫙)',
        title: '「밑줄쫙」 밀린 비플레인 글 + 밤 회차(20:10~21:30) 발행',
        body: '16:00 전까지 PC 크롬 slwl1260 세션 재연결 확인 → 밀려 있는 비플레인 글 먼저 발행하고, 이어 밤 회차 1편(20:10~21:30 지터) 발행.\n· 서식: 소제목 인용구 19pt+Bold · 내 생각·후기 구간은 손글씨체(나눔우리딸손글씨)\n· 발행 15분 뒤 네이버 색인 실측(제목 1위·누락 0) 결과를 카드에 남기기\n· 세션이 풀렸으면 발행 중단하고 즉시 보고',
        link: 'https://blog.naver.com/slwl1260', status: 'wait',
        createdAt: now - 28 * M, updatedAt: now - 24 * M
      },
      {
        id: 'live-1216-meongnyang-guknae1', from: 'haribo', to: 'guknae1',
        track: '인스타 @jellypapa (멍냥이의 하루)',
        title: '「멍냥이의 하루」 EP.05 제작·검수·17:00 발행 + 인수인계',
        body: '17:00 인스타 @jellypapa 릴스 + ajk15 네이버 클립 동시 발행. 국내비서 제작 → 검수 → Publer 공개.\n· 외형 100% 고정(부분 컷 수정 때도 정본 마스터 이미지 동시 투입) · 문·소품 물리 일관성 · 첫 정지컷 트림 · 해요체 행동자막\n· 발행 후 라이브 URL 회신\n· EP.04·05 스토리·소품 내역을 @비서에게 넘겨 내일 10:15부터 국내비서2가 EP.06을 이어가게 한다',
        link: 'https://www.instagram.com/jellypapa/', status: 'wait',
        createdAt: now - 22 * M, updatedAt: now - 18 * M
      },
      {
        id: 'live-1216-yadam-haribo', from: 'user', to: 'haribo',
        track: '유튜브 조선 야담',
        title: '「조선 야담」 EP.06 19:00 공개 + 19:05 첫 댓글',
        body: 'EP.06 「빈 가마의 신부」 19:00 유튜브·틱톡 동시 공개 확인 → 19:05 첫 댓글·고정.\n· 유튜브 youtube.com/shorts/jBgDeW7pdrA · 틱톡 /video/7719140343861562644\n· AI 라벨 ON · 설명란 고지 3줄 확인\n· EP.07(12-17 19:00)·EP.08 예약 유지 / EP.09부터 신규 제작 일시정지',
        link: 'https://youtube.com/shorts/jBgDeW7pdrA', status: 'wait',
        createdAt: now - 16 * M, updatedAt: now - 14 * M
      },
      {
        id: 'live-1216-challenge-biseo', from: 'biseo', to: 'haribo',
        track: '운영 · 공통',
        title: '72시간 무개입 수익 챌린지 (12/16 01:55 ~ 12/19 01:55)',
        body: '@비서가 혼자 굴리는 72시간 수익 챌린지. 정규 님 손이 가는 루트는 전부 제외.\n· 완료: 크몽 5건 심사 제출(일일 한도 소진) · 고려사이버대 인터뷰 신청\n· 확정: 크몽 #926770 9,000원 유지 / 설문 5건·동국대 AI 실험·패널나우·오베이 제외\n· 현재 확정 수익 0원 — 새 수익이 나면 금액·경로·정산일을 카드에 기록',
        link: '', status: 'doing',
        createdAt: now - 810 * M, updatedAt: now - 135 * M
      },
      {
        id: 'live-1216-drive-done', from: 'user', to: 'haribo',
        track: '드라이브 · 자료실',
        title: "구글 드라이브 'AI 팀' 13개 폴더 + 마스터 지침서 01~07 구축",
        body: 'slwl120001@gmail.com 드라이브에 분야별 13개 폴더와 00_지침서 01~07(43종 I2V 촬영기법 포함) 업로드 완료.\n· AI 팀: drive.google.com/drive/folders/1nub3r5h4UZEHxQa04RhWkRSD8kmFfP0U\n· 지침서: drive.google.com/drive/folders/1f7VaoEGPP1TeNsJWtybSUUS1TuZEp_lg\n· 파일 주고받기·백업은 이 드라이브로, 임시 파일은 99_임시_정리대기',
        link: 'https://drive.google.com/drive/folders/1nub3r5h4UZEHxQa04RhWkRSD8kmFfP0U', status: 'done',
        createdAt: now - 150 * M, updatedAt: now - 8 * M, doneAt: now - 8 * M
      },
      {
        id: 'live-1216-meallab-done', from: 'user', to: 'haribo',
        track: '웹앱 식단연구소 (meal-lab)',
        title: '「식단연구소」 v5.16.0(148종) 배포 + 검색 재제출·모바일 1탭 바',
        body: '12-16 신규 3종 반영 v5.16.0 / 148종 라이브 배포(validate 42,744항목 0실패).\n· 네이버 재수집 7건 · 구글 사이트맵 재제출 + 색인 10건 요청 · 모바일 1탭 바 적용\n· https://slwl120001-arch.github.io/meal-lab/',
        link: 'https://slwl120001-arch.github.io/meal-lab/', status: 'done',
        createdAt: now - 200 * M, updatedAt: now - 95 * M, doneAt: now - 95 * M
      }
    ];
  }

  function seedGuides() {
    var now = Date.now();
    return [
      {
        id: 'g-00-review', name: '공통 검수 — 2단계', owner: '@하리보 · @비서 → @GPT',
        url: 'https://drive.google.com/drive/folders/1pWdQTBzjX6GdAqOGPLg-MqYw7wNJJuzG',
        rules: [
          '1차 기계·프레임 검수(@하리보·@비서): ffmpeg로 길이·해상도·fps·오디오 실측, 첫 정지컷·관통·문 방향·외형 고정 프레임 확인',
          '2차 대본·자막·훅 텍스트 검수(@GPT): 원본 MP4 통째 업로드 금지, 텍스트만 전달',
          '기준 미달이면 발행 금지 · 결함은 카드에 한 줄씩'  
        ], updatedAt: now
      },
      {
        id: 'g-01-slwl', name: '「밑줄쫙」 블로그 slwl1260', owner: '@국내비서2',
        url: 'https://drive.google.com/file/d/1KBCkCAuciXOdTA96KkKPb3F3FTsq2uvw/view',
        rules: [
          '하루 3편 + 지터: 08:30~09:20 / 13:10~14:40 / 20:10~21:30',
          '소제목 인용구 19pt+Bold · 팩트=고딕 / 내 생각=손글씨체 · 1~2문장마다 빈 줄',
          '단일 제품명 1등 고정 + 대표 카테고리 1페이지 · 발행 15분 뒤 색인 실측'
        ], updatedAt: now
      },
      {
        id: 'g-02-ajk15', name: '「먹고 노는 데이터연구소」 블로그 ajk15', owner: '@국내비서',
        url: 'https://drive.google.com/file/d/1Wrhx3ErLhaybx8dLvz5l47GDiJfZ_3gy/view',
        rules: [
          'ajk15 휴지기 중 — 12-17 색인 회복 테스트 후 재개 판단',
          '구어체 · 짧은 줄바꿈 · 손글씨체 · 가운데 정렬',
          'AI 생성 이미지·외국인 인물 사진 금지 · 출처 표기, 팩트 위주'
        ], updatedAt: now
      },
      {
        id: 'g-03-clip', name: '네이버 클립 — 멍냥이의 하루 · 밑줄쫙 친 하루', owner: '@국내비서 · @국내비서2',
        url: 'https://drive.google.com/file/d/1rVo1RjYl34iTyhB7LxYbCq7no3AobRWe/view',
        rules: [
          '인스타와 같은 영상을 ajk15 클립에 동시 게시 · AI 활용·광고 배지 ON',
          '쇼핑커넥트 상품 태그 + 크리에이터 PICK 고정 댓글',
          '9:16 · 첫 정지컷 삭제 · 상품 모양 변경 금지'
        ], updatedAt: now
      },
      {
        id: 'g-04-yadam', name: '「조선 야담」 유튜브 @neoneun_eottae · 틱톡 @dispute_file', owner: '@하리보 · @비서',
        url: 'https://drive.google.com/file/d/1h-3tx9NZ1PbPTnKqw5anhfM20wVfEAS6/view',
        rules: [
          'EP.06~08만 19:00 유튜브·틱톡 동시 공개 — EP.09부터 신규 제작 일시정지',
          '내레이션 컷 자막 O / 배역 대사 컷 자막 X · 첫 1~2초 반전 훅, 19:05 첫 댓글·고정',
          'I2V 촬영기법 43종(한 컷 무빙 1개) · 첫 정지컷 트림 · 파일 24MB 이하'
        ], updatedAt: now
      },
      {
        id: 'g-05-meongnyang', name: '「멍냥이의 하루」 인스타 @jellypapa + 식단연구소 웹앱', owner: '@국내비서 → @국내비서2',
        url: 'https://drive.google.com/file/d/1a8jritS7Lav4DomfSerwGBwTqtnq_L60/view',
        rules: [
          '매일 2편: 11:00·17:00(12-16까지) → 10:15·16:15(12-17부터 국내비서2)',
          '외형 고정(부분 컷 수정 때도 정본 마스터 동시 투입) · 해요체 행동자막 · 문·소품 물리 일관성',
          '일상 3~4편 : 상품 1편 · 소품은 펫용품에 걸지지 않고 생활용품·가전·특가 과자까지'
        ], updatedAt: now
      },
      {
        id: 'g-06-money', name: '수익화 — 체험단 · 디자인허브 · OGQ · 크몽', owner: '@비서',
        url: 'https://drive.google.com/file/d/1lP033SXd85RCqPiQkjt4FJvIL_gCzIo9/view',
        rules: [
          '72시간 무개입 챌린지(12/16~12/19) — 정규 님 손이 가는 루트는 제외',
          '크몽·디자인허브·OGQ·체험단 진행은 매일 16:30 수익·심사 리포트로 확인',
          '응꾸(응원봉 꾸미기) 트렌드 반영 — 특정 아이돌 로고·이름은 쓰지 않는다'
        ], updatedAt: now
      },
      {
        id: 'g-07-tongyeok', name: '「통역관」 유튜브 (그리스·로마 신화)', owner: '@국내비서3 (+정규 님 직접)',
        url: 'https://drive.google.com/file/d/1ltoIOFVINAlkjovg5X3RsgomQBhGIFHs/view',
        rules: [
          '기획·제작·업로드는 정규 님이 국내비서3으로 직접 — 우리는 검수·피드백만',
          '제목·자막·성과 피드백은 하리보가 카드로 건넸다',
          '영문판 전환은 보류'
        ], updatedAt: now
      }
    ];
  }

  /* ─────────────── 팀 PIN 잠금 · Firebase 동기화 ─────────────── */

  var fbApp = null, fbDb = null;
  var boardRef = null;
  var currentVaultKey = null;   // SHA-256(pin + PIN_SALT) — 화면·DOM·window에 노출하지 않음
  var currentDbRoot = null;     // vault/<key>/board
  var boardMounted = false;
  var globalBound = false;
  var gateBusy = false;
  var gateError = '';
  var unlockSeq = 0;

  function bytesToHex(buf) {
    var a = new Uint8Array(buf), out = '';
    for (var i = 0; i < a.length; i++) out += ('0' + a[i].toString(16)).slice(-2);
    return out;
  }

  // 팀 PIN → SHA-256(PIN + ":atb-live-2026") = 64자 hex 비밀 경로 키
  function deriveVaultKey(pin) {
    if (!window.crypto || !window.crypto.subtle || !window.TextEncoder) {
      return Promise.reject(new Error('crypto-unavailable'));
    }
    var bytes = new TextEncoder().encode(String(pin) + PIN_SALT);
    return window.crypto.subtle.digest('SHA-256', bytes).then(bytesToHex);
  }

  function renderGate() {
    var gate = document.getElementById('authGate');
    if (!gate) return;
    if (boardMounted) { gate.hidden = true; return; }
    gate.hidden = false;
    var err = document.getElementById('pinError');
    if (gateError) { err.textContent = gateError; err.hidden = false; }
    else { err.textContent = ''; err.hidden = true; }
    var st = document.getElementById('pinStatus');
    st.textContent = gateBusy ? '확인 중…' : '팀 PIN을 입력해 주세요.';
    var btn = document.getElementById('btnPinUnlock');
    btn.disabled = gateBusy;
    btn.textContent = gateBusy ? '확인 중…' : '잠금 해제';
    var inp = document.getElementById('pinInput');
    if (inp) inp.disabled = gateBusy;
  }

  // 비밀 경로에 meta.ok === true 이거나 작업이 있을 때만 '맞는 PIN'으로 인정한다.
  function hasVaultData(data) {
    if (!data || typeof data !== 'object') return false;
    if (data.meta && data.meta.ok === true) return true;
    return !!(data.tasks && typeof data.tasks === 'object' && Object.keys(data.tasks).length > 0);
  }

  function verifyVaultKey(key) {
    return fbDb.ref(VAULT_ROOT + '/' + key + '/' + BOARD_NODE).once('value').then(function (snap) {
      return hasVaultData(snap.val());
    });
  }

  function tryUnlock(pin) {
    if (gateBusy || !fbDb) return;
    pin = String(pin || '').trim();
    gateError = '';
    if (!pin) {
      gateError = '팀 PIN을 입력해 주세요.';
      renderGate();
      var empty = document.getElementById('pinInput');
      if (empty) empty.focus();
      return;
    }
    gateBusy = true;
    renderGate();
    var seq = ++unlockSeq;
    deriveVaultKey(pin).then(function (key) {
      if (seq !== unlockSeq) return null;
      return verifyVaultKey(key).then(function (ok) {
        if (seq !== unlockSeq) return;
        gateBusy = false;
        if (!ok) {
          gateError = '잘못된 팀 PIN입니다';
          renderGate();
          var inp = document.getElementById('pinInput');
          if (inp) { inp.value = ''; inp.focus(); }
          return;
        }
        gateError = '';
        try { localStorage.setItem(LS.unlock, key); } catch (e) { /* 저장 실패해도 이번 세션은 열림 */ }
        unlockBoard(key);
      });
    }).catch(function (err) {
      if (seq !== unlockSeq) return;
      gateBusy = false;
      if (err && err.message === 'crypto-unavailable') gateError = '보안 연결(HTTPS)에서만 잠금 해제할 수 있습니다.';
      else if (err && (err.code === 'PERMISSION_DENIED' || err.code === 'permission_denied')) gateError = '데이터베이스 권한 오류입니다. 잠시 후 다시 시도해 주세요.';
      else gateError = '연결에 실패했습니다. 네트워크를 확인하고 다시 시도해 주세요.';
      renderGate();
    });
  }

  function tryStoredUnlock(key) {
    if (!/^[a-f0-9]{64}$/.test(String(key || ''))) {
      try { localStorage.removeItem(LS.unlock); } catch (e) {}
      renderGate();
      return;
    }
    gateBusy = true;
    gateError = '';
    renderGate();
    var seq = ++unlockSeq;
    verifyVaultKey(key).then(function (ok) {
      if (seq !== unlockSeq) return;
      gateBusy = false;
      if (ok) unlockBoard(key);
      else {
        try { localStorage.removeItem(LS.unlock); } catch (e) {}
        gateError = '';
        renderGate();
      }
    }).catch(function () {
      if (seq !== unlockSeq) return;
      gateBusy = false;
      gateError = '';
      renderGate();
    });
  }

  function unlockBoard(key) {
    currentVaultKey = key;
    currentDbRoot = VAULT_ROOT + '/' + key + '/' + BOARD_NODE;
    gateBusy = false;
    gateError = '';
    var gate = document.getElementById('authGate');
    if (gate) gate.hidden = true;
    document.title = '🤖 AI 팀 공통 작업보드';
    mountBoard();
    render();
    connectBoard();
  }

  function lockBoard() {
    unlockSeq++;
    gateBusy = false;
    gateError = '';
    currentVaultKey = null;
    currentDbRoot = null;
    try { localStorage.removeItem(LS.unlock); } catch (e) {}
    teardownBoard();
    var inp = document.getElementById('pinInput');
    if (inp) inp.value = '';
    document.title = '🔒 팀 전용 PIN 입력 · AI 팀 작업보드';
    renderGate();
  }

  function mountBoard() {
    if (boardMounted) return;
    var root = document.getElementById('appRoot');
    var tpl = document.getElementById('appTemplate');
    root.innerHTML = '';
    root.appendChild(tpl.content.cloneNode(true));
    root.hidden = false;
    boardMounted = true;

    fillSelects();
    bind();
    bindGlobalOnce();

    var urlText = document.getElementById('boardUrlText');
    if (urlText) urlText.textContent = BOARD_URL;
    var nameLabel = document.getElementById('myNameLabel');
    if (nameLabel) nameLabel.textContent = '@' + person(state.me).name;

    if (window.matchMedia && window.matchMedia('(max-width: 640px)').matches) {
      var comp = document.getElementById('composer');
      if (comp) comp.open = false;
    }
    render();
    startUsageClock();
  }

  function teardownBoard() {
    if (boardRef) { try { boardRef.off(); } catch (e) {} boardRef = null; }
    if (usageTimer) { clearInterval(usageTimer); usageTimer = null; }
    state.tasks = {};
    state.guides = {};
    state.usage = {};
    state.notes = {};
    state.remoteLoaded = false;
    state.lastSync = null;
    state.openHandoff = null;
    state.openBody = {};
    state.editingGuide = null;
    state.sync = 'connecting';
    var root = document.getElementById('appRoot');
    if (root) { root.innerHTML = ''; root.hidden = true; }
    boardMounted = false;
  }

  function connectBoard() {
    if (!fbDb || !currentDbRoot) return;
    detachDb();
    setSync('connecting');
    state.remoteLoaded = false;
    boardRef = fbDb.ref(currentDbRoot);
    boardRef.on('value', function (snap) {
      var root = snap.val();
      handleRemote(root && typeof root === 'object' ? root : {});
      setSync('live');
    }, function () {
      setSync('error');
      render();
    });
  }

  function detachDb() {
    if (boardRef) { try { boardRef.off(); } catch (e) {} boardRef = null; }
  }

  function handleRemote(root) {
    var remoteTasks = (root.tasks && typeof root.tasks === 'object') ? root.tasks : {};
    var remoteGuides = (root.guides && typeof root.guides === 'object') ? root.guides : {};
    var remoteUsage = (root.usage && typeof root.usage === 'object') ? root.usage : {};
    var remoteNotes = (root.notes && typeof root.notes === 'object') ? root.notes : {};
    state.tasks = remoteTasks;
    state.guides = remoteGuides;
    state.usage = remoteUsage;
    state.notes = remoteNotes;
    state.remoteLoaded = true;
    state.lastSync = Date.now();
    render();
  }

  function dbSet(path, value) {
    if (!fbDb || !currentDbRoot) return;
    fbDb.ref(currentDbRoot + '/' + path).set(value).catch(function (err) {
      toast('저장 실패 — ' + (((err && err.code) === 'PERMISSION_DENIED') ? '권한이 없습니다' : '연결을 확인해 주세요'));
    });
  }

  function dbRemove(path) {
    if (!fbDb || !currentDbRoot) return;
    fbDb.ref(currentDbRoot + '/' + path).remove().catch(function (err) {
      toast('삭제 실패 — ' + (((err && err.code) === 'PERMISSION_DENIED') ? '권한이 없습니다' : '연결을 확인해 주세요'));
    });
  }

  function setSync(kind) {
    state.sync = kind;
    var badge = document.getElementById('syncBadge');
    var text = document.getElementById('syncText');
    if (!badge || !text) return;
    // 휴대폰처럼 좁은 화면에서는 배지 글자를 짧게 쓴다(제목·탭 영역을 가리지 않게)
    var narrow = window.matchMedia && window.matchMedia('(max-width: 600px)').matches;
    badge.classList.remove('is-local', 'is-connecting', 'is-live', 'is-error');
    if (kind === 'live') {
      badge.classList.add('is-live');
      text.textContent = narrow ? '실시간 연결' : 'Firebase 실시간 연결됨';
      badge.title = '실시간 동기화 중 · 눌러서 설정';
    } else if (kind === 'connecting') {
      badge.classList.add('is-connecting');
      text.textContent = narrow ? '연결 중…' : 'Firebase 연결 중…';
      badge.title = '보드 데이터를 불러오는 중';
    } else {
      badge.classList.add('is-error');
      text.textContent = narrow ? '연결 오류' : 'Firebase 연결 오류';
      badge.title = '연결을 확인하세요 · 눌러서 설정';
    }
    renderSyncMeta();
  }

  function renderSyncMeta() {
    var hint = document.getElementById('saveHint');
    if (!hint) return;
    if (state.sync === 'live') {
      hint.innerHTML = '실시간 연결됨 · 마지막 수신 <b>' + fmtTime(state.lastSync || Date.now()) + '</b><br>팀 전용 PIN으로 잠금 해제된 기기와 동기화 중입니다.';
    } else if (state.sync === 'connecting') {
      hint.textContent = '보드 데이터를 불러오는 중…';
    } else {
      hint.textContent = '데이터를 불러오지 못했습니다. 네트워크 상태를 확인해 주세요.';
    }
  }

  /* ─────────────── 변경 처리 ─────────────── */

  function upsertTask(task) {
    task.updatedAt = Date.now();
    state.tasks[task.id] = task;
    dbSet('tasks/' + task.id, task);
    render();
  }

  function removeTask(id) {
    delete state.tasks[id];
    if (state.openHandoff === id) state.openHandoff = null;
    dbRemove('tasks/' + id);
    render();
  }

  function setStatus(id, status) {
    var t = state.tasks[id];
    if (!t) return;
    t.status = status;
    t.updatedAt = Date.now();
    if (status === 'done') t.doneAt = Date.now();
    else delete t.doneAt;
    dbSet('tasks/' + id, t);
    render();
    toast('@' + person(t.to).name + ' · ' + statusLabel(status) + roJosa(statusLabel(status)) + ' 바꿨습니다');
  }

  function addTask(data) {
    var t = {
      id: uid(),
      from: data.from,
      to: data.to,
      track: data.track || '',
      title: data.title || '',
      body: data.body,
      link: data.link || '',
      status: 'wait',
      createdAt: Date.now(),
      updatedAt: Date.now()
    };
    state.tasks[t.id] = t;
    dbSet('tasks/' + t.id, t);
    render();
    return t;
  }

  function handoff(id, toId, note) {
    var t = state.tasks[id];
    if (!t) return;
    var prevLabel = '@' + person(t.from).name + ' → @' + person(t.to).name;
    t.status = 'done';
    t.doneAt = Date.now();
    t.updatedAt = Date.now();
    var nt = {
      id: uid(),
      from: t.to,
      to: toId,
      track: t.track || '',
      title: t.title || '',
      body: (note && note.trim()) ? note.trim() : t.body,
      link: t.link || '',
      status: 'wait',
      createdAt: Date.now(),
      updatedAt: Date.now(),
      prevId: t.id,
      prevLabel: prevLabel
    };
    state.tasks[id] = t;
    state.tasks[nt.id] = nt;
    state.openHandoff = null;
    dbSet('tasks/' + id, t);
    dbSet('tasks/' + nt.id, nt);
    render();
    toast('@' + person(t.to).name + ' 작업 완료 → @' + person(toId).name + '에게 넘겼습니다');
  }

  function saveGuide(g) {
    g.updatedAt = Date.now();
    state.guides[g.id] = g;
    dbSet('guides/' + g.id, g);
    render();
  }

  /* ─────────────── 렌더링 ─────────────── */

  function taskListArray() {
    return Object.keys(state.tasks).map(function (k) { return state.tasks[k]; })
      .filter(function (t) { return t && t.id; });
  }

  function counts() {
    var c = { wait: 0, doing: 0, review: 0, done: 0, total: 0 };
    taskListArray().forEach(function (t) {
      c.total++;
      if (c[t.status] !== undefined) c[t.status]++;
    });
    return c;
  }

  function pendingFor(memberId) {
    return taskListArray().filter(function (t) {
      return t.to === memberId && t.status !== 'done';
    }).length;
  }

  function renderStats() {
    var c = counts();
    var rows = [
      { k: 'wait', label: '대기' },
      { k: 'doing', label: '진행중' },
      { k: 'review', label: '검수중' },
      { k: 'done', label: '완료' }
    ];
    $('stats').innerHTML = rows.map(function (r) {
      return '<div class="stat s-' + r.k + '" data-stat="' + r.k + '"><b>' + c[r.k] + '</b><span>' + r.label + '</span></div>';
    }).join('');
    var pending = c.wait + c.doing + c.review;
    $('pendingTotal').textContent = pending;
  }

  function renderChips() {
    var all = taskListArray();
    var html = '<button class="chip' + (state.filterMember === 'all' ? ' is-on' : '') + '" data-member="all" type="button" aria-pressed="' + (state.filterMember === 'all') + '">전체 <span class="num">' + all.length + '</span></button>';
    html += MEMBERS.map(function (m) {
      var on = state.filterMember === m.id;
      var n = pendingFor(m.id);
      var star = state.me === m.id ? ' <span class="star" aria-label="내 이름">⭐</span>' : '';
      return '<button class="chip' + (on ? ' is-on' : '') + '" data-member="' + m.id + '" type="button" aria-pressed="' + on + '" title="' + esc(m.role) + '">@' + esc(m.name) + star + ' <span class="num">' + n + '</span></button>';
    }).join('');
    $('memberChips').innerHTML = html;

    var s = [['all', '상태 전체'], ['wait', '대기'], ['doing', '진행중'], ['review', '검수중'], ['done', '완료']];
    $('statusChips').innerHTML = s.map(function (p) {
      var on = state.filterStatus === p[0];
      return '<button class="chip' + (on ? ' is-on' : '') + '" data-status="' + p[0] + '" type="button" aria-pressed="' + on + '">' + p[1] + '</button>';
    }).join('');
  }

  function cardHTML(t) {
    var from = person(t.from), to = person(t.to);
    var mine = (t.to === state.me);
    var title = t.title || (t.body || '').split('\n')[0].slice(0, 46);
    var body = t.body || '';
    var redundantBody = body.indexOf('\n') === -1 && body.length <= 46;
    var open = !!state.openBody[t.id];
    var chain = t.prevId ? '<span class="chain">↳ 앞 작업: ' + esc(t.prevLabel || '이전 담당자') + '</span>' : '';

    var statusBtns = STATUSES.map(function (s) {
      return '<button class="stbtn' + (t.status === s.id ? ' on' : '') + '" data-status="' + s.id + '" type="button" aria-pressed="' + (t.status === s.id) + '">' + s.label + '</button>';
    }).join('');

    var linkBtn = '';
    if (isUrl(t.link)) {
      linkBtn = '<a class="btn link" href="' + esc(t.link) + '" target="_blank" rel="noopener noreferrer">🔗 결과 링크</a>';
    }

    var handoffOpen = state.openHandoff === t.id;
    var toOpts = MEMBERS.map(function (m) {
      var def = (m.id === (t.to === 'gpt' ? 'haribo' : 'gpt')) ? ' selected' : '';
      return '<option value="' + m.id + '"' + def + '>@' + esc(m.name) + ' · ' + esc(m.role) + '</option>';
    }).join('');

    return '' +
      '<article class="card is-' + esc(t.status) + (t.status === 'done' ? ' s-done-card' : '') + (mine ? ' mine' : '') + '" data-id="' + esc(t.id) + '">' +
        '<div class="card-top">' +
          '<div class="flow">' +
            '<span class="pill" title="보낸 쪽">@' + esc(from.name) + '</span>' +
            '<span class="arrow" aria-hidden="true">→</span>' +
            '<span class="pill to' + (mine ? ' mine' : '') + '" title="받는 쪽' + (mine ? ' · 내 작업' : '') + '">@' + esc(to.name) + (mine ? ' ⭐' : '') + '</span>' +
          '</div>' +
          '<button class="card-x" data-act="delete" type="button" aria-label="이 작업 삭제">✕</button>' +
        '</div>' +
        '<h3 class="card-title">' + esc(title) + '</h3>' +
        (body && !redundantBody ? '<p class="card-body' + (open ? ' open' : '') + '">' + esc(body) + '</p><button class="more-btn" data-act="more" type="button" hidden>' + (open ? '접기' : '더 보기') + '</button>' : '') +
        chain +
        '<div class="card-meta">' +
          (t.track ? '<span class="track" title="' + esc(t.track) + '">' + esc(t.track) + '</span>' : '') +
          '<span class="time">' + fmtTime(t.updatedAt || t.createdAt) + '</span>' +
        '</div>' +
        '<div class="status-row" role="group" aria-label="상태 바꾸기">' + statusBtns + '</div>' +
        '<div class="card-actions">' +
          linkBtn +
          '<button class="btn ghost" data-act="handoff" type="button">↪ 다음 담당자</button>' +
          '<button class="btn ghost" data-act="copy" type="button">📋 복사</button>' +
          '<button class="btn ghost" data-act="edit" type="button">✏️ 수정</button>' +
        '</div>' +
        '<div class="handoff"' + (handoffOpen ? '' : ' hidden') + '>' +
          '<div class="handoff-title">다음 담당자에게 넘기기</div>' +
          '<div class="handoff-row">' +
            '<select class="input" data-role="next-to">' + toOpts + '</select>' +
          '</div>' +
          '<input class="input" data-role="note" placeholder="한 줄 메모 (비우면 지시 내용 그대로 넘어갑니다)">' +
          '<div class="handoff-row">' +
            '<button class="btn primary sm" data-act="handoff-go" type="button">넘기기</button>' +
            '<button class="btn ghost sm" data-act="handoff-cancel" type="button">취소</button>' +
          '</div>' +
          '<p class="handoff-note">넘기면 이 카드는 <b>완료</b>로 바뀌고, 새 카드가 <b>대기</b>로 생깁니다.</p>' +
        '</div>' +
      '</article>';
  }

  function renderTasks() {
    if (!state.remoteLoaded) {
      $('listTitle').textContent = '전체 작업';
      $('listCount').textContent = '';
      $('taskList').innerHTML = '<div class="empty"><b>보드 데이터를 불러오는 중…</b></div>';
      return;
    }
    var list = taskListArray().filter(function (t) {
      if (state.filterMember !== 'all' && t.to !== state.filterMember) {
        // 내가 보낸 것도 보이게: 필터는 '받는 쪽' 기준이 원칙
        if (t.from !== state.filterMember) return false;
      }
      if (state.filterStatus !== 'all' && t.status !== state.filterStatus) return false;
      return true;
    });

    var order = { wait: 0, doing: 1, review: 2, done: 3 };
    list.sort(function (a, b) {
      var d = (order[a.status] || 0) - (order[b.status] || 0);
      if (d) return d;
      return (b.updatedAt || 0) - (a.updatedAt || 0);
    });

    var title = state.filterMember === 'all' ? '전체 작업' : '@' + person(state.filterMember).name + ' 작업';
    if (state.filterStatus !== 'all') title += ' · ' + statusLabel(state.filterStatus);
    $('listTitle').textContent = title;
    $('listCount').textContent = list.length + '건';

    if (!list.length) {
      $('taskList').innerHTML = '<div class="empty"><b>조건에 맞는 작업이 없습니다</b>' +
        (state.filterMember !== 'all' ? '@' + esc(person(state.filterMember).name) + '에게 온 작업이 아직 없어요. ' : '') +
        '위 <b>새 지시</b>에서 바로 하나 올려 보세요.</div>';
      return;
    }
    $('taskList').innerHTML = list.map(cardHTML).join('');

    // 실제로 잘렸을 때만 '더 보기' 노출
    $('taskList').querySelectorAll('.card-body').forEach(function (el) {
      var btn = el.nextElementSibling;
      if (!btn || !btn.classList.contains('more-btn')) return;
      var clipped = el.scrollHeight > el.clientHeight + 2;
      btn.hidden = !(clipped || el.classList.contains('open'));
    });
  }

  function renderGuides() {
    var arr = Object.keys(state.guides).map(function (k) { return state.guides[k]; })
      .filter(function (g) { return g && g.id; });

    $('guideList').innerHTML = arr.map(function (g) {
      var editing = state.editingGuide === g.id;
      var rules = (g.rules || []).map(function (r) { return '<li>' + esc(r) + '</li>'; }).join('');
      var linkArea;
      if (editing) {
        linkArea = '<div class="handoff-row"><input class="input input--sm" data-role="guide-url" value="' + esc(g.url || '') + '" placeholder="https://"><button class="btn primary sm" data-act="guide-save" data-id="' + esc(g.id) + '" type="button">저장</button></div>';
      } else if (isUrl(g.url)) {
        linkArea = '<a class="guide-link" href="' + esc(g.url) + '" target="_blank" rel="noopener noreferrer">🔗 ' + esc(g.url.replace(/^https?:\/\//, '')) + '</a>' +
          '<button class="btn ghost sm" data-act="guide-edit" data-id="' + esc(g.id) + '" type="button">링크 변경</button>';
      } else {
        linkArea = '<button class="btn ghost sm" data-act="guide-edit" data-id="' + esc(g.id) + '" type="button">＋ 링크 추가</button>';
      }
      return '<div class="guide">' +
        '<div class="guide-top"><h3>' + esc(g.name) + '</h3><span class="owner">' + esc(g.owner || '') + '</span></div>' +
        (rules ? '<ul>' + rules + '</ul>' : '') +
        '<div class="guide-foot">' + linkArea + '</div>' +
        '</div>';
    }).join('');
  }

  function renderPaste() {
    var sel = $('pasteTarget');
    var current = sel.value || 'all';
    var opts = '<option value="all">전체 (모든 AI)</option>' + MEMBERS.map(function (m) {
      return '<option value="' + m.id + '">@' + esc(m.name) + '</option>';
    }).join('');
    sel.innerHTML = opts;
    sel.value = (current === 'all' || PEOPLE[current]) ? current : 'all';
    updatePasteBox();
  }

  function updatePasteBox() {
    var target = $('pasteTarget').value || 'all';
    var who = target === 'all' ? '전체' : '@' + person(target).name;
    var list = taskListArray().filter(function (t) {
      if (t.status === 'done') return false;
      if (target !== 'all' && t.to !== target) return false;
      return true;
    });
    var order = { wait: 0, doing: 1, review: 2, done: 3 };
    list.sort(function (a, b) {
      var d = (order[a.status] || 0) - (order[b.status] || 0);
      return d || (b.updatedAt || 0) - (a.updatedAt || 0);
    });

    var lines = [];
    lines.push('[AI 공통 작업보드 · ' + who + ' 작업]');
    lines.push('기준 시각: ' + fmtFull(Date.now()) + ' (KST)');
    lines.push('보드: ' + BOARD_URL);
    lines.push('');
    if (!list.length) {
      lines.push('진행할 작업이 없습니다.');
    } else {
      list.forEach(function (t, i) {
        lines.push((i + 1) + '. [' + statusLabel(t.status) + '] ' + (t.title || ''));
        lines.push('   보낸 쪽 → 받는 쪽: @' + person(t.from).name + ' → @' + person(t.to).name);
        if (t.track) lines.push('   트랙/채널: ' + t.track);
        lines.push('   지시: ' + String(t.body || '').replace(/\n/g, '\n         '));
        if (isUrl(t.link)) lines.push('   링크: ' + t.link);
        lines.push('   올린 시각: ' + fmtTime(t.createdAt));
        lines.push('');
      });
    }
    lines.push('※ 처리 후 보드에서 상태를 [진행중] → [검수중] 또는 [완료]로 바꾸고, 결과 링크를 카드에 남겨 주세요.');
    lines.push('※ 다음 사람에게 넘길 때는 카드의 [↪ 다음 담당자]를 써 주세요.');
    $('pasteBox').value = lines.join('\n');
  }

  function renderGuideTables() {
    var roleBody = document.querySelector('#roleTable tbody');
    if (roleBody) {
      roleBody.innerHTML = MEMBERS.map(function (m) {
        var r = ROLE_ROUTINE[m.id] || { text: '수시', no: false };
        return '<tr' + (r.no ? ' class="is-noroutine"' : '') + '>' +
          '<td class="nm">@' + esc(m.name) + (r.no ? '<span class="badge-quiet">루틴 없음</span>' : '') + '</td>' +
          '<td class="rol">' + esc(m.role) + '</td>' +
          '<td class="rt">' + esc(r.text) + '</td>' +
          '</tr>';
      }).join('');
    }
    var timeBody = document.querySelector('#routineTable tbody');
    if (timeBody) {
      timeBody.innerHTML = ROUTINES.map(function (r) {
        return '<tr><td>' + esc(r.time) + '</td>' +
          '<td class="nm">@' + esc(person(r.who).name) + '</td>' +
          '<td class="rol">' + esc(r.work) + '</td></tr>';
      }).join('');
    }
  }

  /* ─────────────── 🔋 사용량 현황판 — 렌더 · 갱신 ─────────────── */

  var usageEditing = null;   // { id, status }
  var usageTimer = null;

  // 기본값 위에 Firebase 저장값을 덮어쓴다(저장 안 한 계정은 기본값 그대로)
  function usageList() {
    return USAGE_ACCOUNTS.map(function (def) {
      var remote = state.usage[def.id] || {};
      var u = {};
      Object.keys(def).forEach(function (k) { u[k] = def[k]; });
      Object.keys(remote).forEach(function (k) {
        if (k === 'id' || k === 'name' || k === 'role') return;
        if (remote[k] !== undefined) u[k] = remote[k];
      });
      u.id = def.id;
      u.name = def.name;
      u.role = def.role;
      return u;
    });
  }

  function hasPct(u) {
    return u.remaining !== null && u.remaining !== undefined && u.remaining !== '' && isFinite(Number(u.remaining));
  }

  function dayTimeLabel(d) {
    var now = new Date();
    var hh = pad(d.getHours()) + ':' + pad(d.getMinutes());
    if (d.toDateString() === now.toDateString()) return '오늘 ' + hh;
    var tom = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    if (d.toDateString() === tom.toDateString()) return '내일 ' + hh;
    return (d.getMonth() + 1) + '-' + d.getDate() + ' ' + hh;
  }

  function resetInfo(ts) {
    if (!ts) return { text: '초기화 시각 미입력', past: false };
    var d = new Date(Number(ts));
    if (isNaN(d.getTime())) return { text: '초기화 시각 미입력', past: false };
    var diff = d.getTime() - Date.now();
    var at = dayTimeLabel(d);
    if (diff <= 0) return { text: at + ' 초기화 지남 · 갱신 필요', past: true };
    var mins = Math.floor(diff / 60000);
    var h = Math.floor(mins / 60);
    var m = mins % 60;
    var left = h >= 24 ? (Math.floor(h / 24) + '일 ' + (h % 24) + '시간')
                       : (h ? (h + '시간 ' + m + '분') : m + '분');
    return { text: at + ' 초기화 · ' + left + ' 뒤', past: false };
  }

  function usageStatusKey(u) {
    return USAGE_STATUS[u.status] ? u.status : 'ok';
  }

  function usageCardHTML(u) {
    var key = usageStatusKey(u);
    var st = USAGE_STATUS[key];
    var pct = hasPct(u) ? Math.max(0, Math.min(100, Math.round(Number(u.remaining)))) : null;
    var ri = resetInfo(u.resetAt);
    var toggle = key === 'limit'
      ? '<button class="btn ghost sm" data-act="usage-ok" type="button">↻ 정상</button>'
      : '<button class="btn ghost sm" data-act="usage-limit" type="button">⛔ 429</button>';
    var note = u.note
      ? '<p class="usage-note">' + esc(u.note) + '</p>'
      : '<p class="usage-note is-empty">비고 없음</p>';

    return '' +
      '<article class="usage-card is-' + key + '" data-uid="' + esc(u.id) + '">' +
        '<div class="usage-top">' +
          '<div class="usage-who"><b>' + esc(u.name) + '</b><span>' + esc(u.role || '') + '</span></div>' +
          '<span class="usage-badge is-' + key + '">' + st.mark + ' ' + esc(st.label) + '</span>' +
        '</div>' +
        '<div class="usage-gauge' + (pct === null ? ' is-empty' : '') + '">' +
          '<div class="usage-bar"><i style="width:' + (pct === null ? 0 : pct) + '%"></i></div>' +
          '<span class="usage-pct">' + (pct === null ? '잔여 미입력' : pct + '%') + '</span>' +
        '</div>' +
        '<div class="usage-rows">' +
          (u.quota ? '<span class="usage-quota">' + esc(u.quota) + '</span>' : '') +
          '<span class="usage-reset' + (ri.past ? ' is-past' : '') + '">' + esc(ri.text) + '</span>' +
        '</div>' +
        note +
        '<div class="usage-foot">' +
          '<span class="usage-time">' + (u.updatedAt ? fmtTime(u.updatedAt) + ' 갱신' : '기본값') + '</span>' +
          toggle +
          '<button class="btn ghost sm" data-act="usage-edit" type="button">✏️ 갱신</button>' +
        '</div>' +
      '</article>';
  }

  function renderUsage() {
    var grid = document.getElementById('usageGrid');
    if (!grid) return;
    var list = usageList();
    grid.innerHTML = list.map(usageCardHTML).join('');

    var cnt = { ok: 0, warn: 0, limit: 0 };
    list.forEach(function (u) {
      var k = usageStatusKey(u);
      if (cnt[k] !== undefined) cnt[k]++;
    });
    var sum = document.getElementById('usageSum');
    if (sum) {
      sum.textContent = '정상 ' + cnt.ok + ' · 주의 ' + cnt.warn + ' · 한도 ' + cnt.limit;
      sum.className = 'usage-sum' + (cnt.limit ? ' has-limit' : '');
    }

    var last = 0;
    list.forEach(function (u) { if (u.updatedAt && u.updatedAt > last) last = u.updatedAt; });
    var upd = document.getElementById('usageUpdated');
    if (upd) upd.textContent = last ? '최근 갱신 ' + fmtTime(last) : '기본값 · 갱신 전';
  }

  function renderUsageMemos() {
    var box = document.getElementById('usageMemoList');
    if (!box) return;
    // 메모를 입력하는 중이면 다시 그리지 않는다(다른 기기 갱신이 입력을 지우지 않게)
    var active = document.activeElement;
    if (active && active.getAttribute && active.getAttribute('data-memo')) return;
    box.innerHTML = USAGE_MEMO_IDS.map(function (id) {
      var n = state.notes[id] || {};
      return '<label class="usage-memo-row">' +
        '<span class="usage-memo-name">@' + esc(person(id).name) + '</span>' +
        '<input class="input input--sm" data-memo="' + esc(id) + '" maxlength="120" value="' + esc(n.text || '') + '" placeholder="메모 없음 · 눌러서 입력">' +
        '</label>';
    }).join('');
  }

  function saveMemo(id, text) {
    text = String(text || '').trim();
    if (text) {
      var obj = { text: text, updatedAt: Date.now() };
      state.notes[id] = obj;
      dbSet('notes/' + id, obj);
      toast('@' + person(id).name + ' 메모를 저장했습니다');
    } else {
      delete state.notes[id];
      dbRemove('notes/' + id);
      toast('@' + person(id).name + ' 메모를 지웠습니다');
    }
  }

  function paintUsageStatusPick() {
    var box = document.getElementById('uStatus');
    if (!box || !usageEditing) return;
    box.querySelectorAll('.stpick').forEach(function (b) {
      b.classList.toggle('on', b.getAttribute('data-status') === usageEditing.status);
    });
  }

  function paintPctChips() {
    var inp = document.getElementById('uRemaining');
    if (!inp) return;
    var v = String(inp.value).trim();
    document.querySelectorAll('#uPctChips .pct-chip').forEach(function (c) {
      c.classList.toggle('on', c.getAttribute('data-pct') === v);
    });
  }

  function toLocalInput(ts) {
    if (!ts) return '';
    var d = new Date(Number(ts));
    if (isNaN(d.getTime())) return '';
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) +
      'T' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  }

  function openUsage(id) {
    var u = usageList().filter(function (x) { return x.id === id; })[0];
    if (!u) return;
    usageEditing = { id: id, status: usageStatusKey(u) };
    $('uId').value = id;
    $('uWho').textContent = u.name + ' · ' + (u.role || '') + ' — 고치고 저장하면 모든 기기에 바로 반영됩니다.';
    $('uRemaining').value = hasPct(u) ? String(Math.round(Number(u.remaining))) : '';
    $('uQuota').value = u.quota || '';
    $('uReset').value = toLocalInput(u.resetAt);
    $('uNote').value = u.note || '';
    $('uHint').textContent = u.updatedAt
      ? '마지막 갱신 ' + fmtFull(u.updatedAt)
      : '아직 보드에서 저장한 적이 없는 기본값입니다.';
    paintUsageStatusPick();
    paintPctChips();
    $('usageModal').hidden = false;
  }

  function saveUsage() {
    if (!usageEditing) return;
    var id = usageEditing.id;
    var def = null;
    USAGE_ACCOUNTS.forEach(function (d) { if (d.id === id) def = d; });
    if (!def) return;

    var raw = String($('uRemaining').value).trim();
    var pct = null;
    if (raw !== '') {
      var n = Number(raw);
      if (!isFinite(n) || n < 0 || n > 100) { toast('잔여율은 0~100 사이 숫자로 넣어 주세요'); return; }
      pct = Math.round(n);
    }
    if (usageEditing.status === 'limit' && pct === null) pct = 0;

    var resetRaw = $('uReset').value;
    var resetAt = resetRaw ? new Date(resetRaw).getTime() : null;
    if (resetRaw && isNaN(resetAt)) { toast('초기화 시각을 다시 확인해 주세요'); return; }

    var obj = {
      id: id,
      status: usageEditing.status,
      remaining: pct,
      quota: String($('uQuota').value).trim(),
      resetAt: resetAt,
      note: String($('uNote').value).trim(),
      updatedAt: Date.now()
    };
    state.usage[id] = obj;
    dbSet('usage/' + id, obj);
    $('usageModal').hidden = true;
    usageEditing = null;
    renderUsage();
    toast(def.name + ' 사용량을 저장했습니다');
  }

  // 카드의 한 번 탭 — 429 표시 / 정상 복구
  function quickUsageStatus(id, status) {
    var u = usageList().filter(function (x) { return x.id === id; })[0];
    if (!u) return;
    var pct = hasPct(u) ? Math.round(Number(u.remaining)) : null;
    if (status === 'limit') pct = 0;
    else if (pct === 0) pct = null;
    var obj = {
      id: id,
      status: status,
      remaining: pct,
      quota: u.quota || '',
      resetAt: u.resetAt || nextResetAt(9, 0),
      note: u.note || '',
      updatedAt: Date.now()
    };
    state.usage[id] = obj;
    dbSet('usage/' + id, obj);
    renderUsage();
    toast(u.name + ' · ' + USAGE_STATUS[status].label + '로 표시했습니다');
  }

  // 초기화까지 남은 시간은 30초마다 다시 계산(모달이 열려 있으면 건너뜀)
  function startUsageClock() {
    if (usageTimer) clearInterval(usageTimer);
    usageTimer = setInterval(function () {
      if (!boardMounted) return;
      var m = document.getElementById('usageModal');
      if (m && !m.hidden) return;
      renderUsage();
    }, 30000);
  }

  function render() {
    renderUsage();
    renderUsageMemos();
    renderStats();
    renderChips();
    renderTasks();
    renderGuides();
    renderGuideTables();
    renderPaste();
    $('myNameLabel').textContent = '@' + person(state.me).name;
  }

  /* ─────────────── 토스트 / 확인 ─────────────── */

  var toastTimer = null;
  function toast(msg) {
    var el = $('toast');
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.hidden = true; }, 2400);
  }

  var confirmResolve = null;
  function askConfirm(title, msg) {
    $('confirmTitle').textContent = title;
    $('confirmMsg').textContent = msg;
    $('confirmModal').hidden = false;
    return new Promise(function (resolve) {
      confirmResolve = resolve;
    });
  }
  function closeConfirm(val) {
    $('confirmModal').hidden = true;
    if (confirmResolve) { confirmResolve(val); confirmResolve = null; }
  }

  function copyText(text, okMsg) {
    var done = function () { toast(okMsg || '복사했습니다'); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () { fallbackCopy(text, done); });
    } else {
      fallbackCopy(text, done);
    }
  }
  function fallbackCopy(text, done) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); done(); } catch (e) { toast('복사에 실패했습니다'); }
    document.body.removeChild(ta);
  }

  function taskPrompt(t) {
    var to = person(t.to), from = person(t.from);
    var lines = [
      '[공통 작업보드 작업]',
      '· 받는 쪽: @' + to.name + ' (' + to.role + ')',
      '· 보낸 쪽: @' + from.name,
      '· 트랙/채널: ' + (t.track || '-'),
      '· 상태: ' + statusLabel(t.status),
      '',
      '■ 지시',
      t.body || '',
      ''
    ];
    if (isUrl(t.link)) lines.push('■ 참고/결과 링크\n' + t.link, '');
    lines.push('■ 마치면');
    lines.push('보드(' + BOARD_URL + ')에서 이 카드를 결과 링크와 함께 [검수중] 또는 [완료]로 바꾸고,');
    lines.push('다음 담당자에게 넘겨 주세요.');
    return lines.join('\n');
  }

  /* ─────────────── 이벤트 ─────────────── */

  function fillSelects() {
    var fromOpts = [USER].concat(MEMBERS).map(function (p) {
      return '<option value="' + p.id + '">' + esc(p.name) + (p.id === 'user' ? '' : ' · ' + esc(p.role)) + '</option>';
    }).join('');
    $('fFrom').innerHTML = fromOpts;
    $('fFrom').value = 'user';

    var toOpts = MEMBERS.map(function (m) {
      return '<option value="' + m.id + '">@' + esc(m.name) + ' · ' + esc(m.role) + '</option>';
    }).join('');
    $('fTo').innerHTML = '<option value="">— 호출할 @이름 —</option>' + toOpts;

    $('trackList').innerHTML = TRACKS.map(function (t) { return '<option value="' + esc(t) + '">'; }).join('');

    var meOpts = [USER].concat(MEMBERS).map(function (p) {
      return '<option value="' + p.id + '">' + esc(p.name) + (p.id === 'user' ? '' : ' · ' + esc(p.role)) + '</option>';
    }).join('');
    $('fbMe').innerHTML = meOpts;
    $('fbMe').value = state.me;

    $('eFrom').innerHTML = fromOpts;
    $('eTo').innerHTML = toOpts;
  }

  function bind() {
    // 탭
    document.querySelectorAll('.tab').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var tab = btn.getAttribute('data-tab');
        document.querySelectorAll('.tab').forEach(function (b) {
          var on = b === btn;
          b.classList.toggle('is-active', on);
          b.setAttribute('aria-selected', on ? 'true' : 'false');
        });
        $('tab-board').hidden = tab !== 'board';
        $('tab-guide').hidden = tab !== 'guide';
        if (tab === 'guide') updatePasteBox();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    });

    // 칩 (이벤트 위임)
    $('memberChips').addEventListener('click', function (e) {
      var chip = e.target.closest('.chip');
      if (!chip) return;
      state.filterMember = chip.getAttribute('data-member');
      renderChips();
      renderTasks();
    });
    $('statusChips').addEventListener('click', function (e) {
      var chip = e.target.closest('.chip');
      if (!chip) return;
      state.filterStatus = chip.getAttribute('data-status');
      renderChips();
      renderTasks();
    });

    // 새 지시
    $('taskForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var to = $('fTo').value;
      var body = $('fBody').value.trim();
      if (!to) { toast('호출할 @이름을 골라 주세요'); $('fTo').focus(); return; }
      if (!body) { toast('지시 내용을 적어 주세요'); $('fBody').focus(); return; }
      var link = $('fLink').value.trim();
      if (link && !isUrl(link)) { toast('링크는 https:// 로 시작해야 합니다'); $('fLink').focus(); return; }
      var track = $('fTrack').value.trim();
      var firstLine = body.split('\n')[0].replace(/\s+/g, ' ').trim();
      addTask({
        from: $('fFrom').value,
        to: to,
        track: track,
        title: firstLine.length > 46 ? firstLine.slice(0, 46) + '…' : firstLine,
        body: body,
        link: link
      });
      state.filterMember = 'all';
      state.filterStatus = 'all';
      $('fBody').value = '';
      $('fLink').value = '';
      render();
      toast('@' + person(to).name + '에게 지시를 올렸습니다');
      var first = $('taskList').querySelector('.card');
      if (first && first.scrollIntoView) first.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });

    // 카드 액션
    $('taskList').addEventListener('click', function (e) {
      var card = e.target.closest('.card');
      if (!card) return;
      var id = card.getAttribute('data-id');
      var t = state.tasks[id];
      if (!t) return;

      // 상태 버튼
      var stBtn = e.target.closest('.stbtn');
      if (stBtn) {
        var s2 = stBtn.getAttribute('data-status');
        if (s2 && s2 !== t.status) setStatus(id, s2);
        return;
      }

      var btn = e.target.closest('[data-act]');
      if (!btn) return;
      var act = btn.getAttribute('data-act');

      if (act === 'delete') {
        askConfirm('작업 삭제', '「' + (t.title || '이 작업') + '」 카드를 지웁니다. 되돌릴 수 없습니다.').then(function (ok) {
          if (ok) { removeTask(id); toast('삭제했습니다'); }
        });
      } else if (act === 'more') {
        state.openBody[id] = !state.openBody[id];
        renderTasks();
      } else if (act === 'handoff') {
        state.openHandoff = (state.openHandoff === id) ? null : id;
        renderTasks();
      } else if (act === 'handoff-cancel') {
        state.openHandoff = null;
        renderTasks();
      } else if (act === 'handoff-go') {
        var sel = card.querySelector('[data-role="next-to"]');
        var note = card.querySelector('[data-role="note"]');
        handoff(id, sel.value, note ? note.value : '');
      } else if (act === 'copy') {
        copyText(taskPrompt(t), '@' + person(t.to).name + '에게 보낼 지시문을 복사했습니다');
      } else if (act === 'edit') {
        openEdit(t);
      }
    });

    // 지침 링크 편집
    $('guideList').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-act]');
      if (!btn) return;
      var act = btn.getAttribute('data-act');
      var id = btn.getAttribute('data-id');
      if (act === 'guide-edit') {
        state.editingGuide = id;
        renderGuides();
      } else if (act === 'guide-save') {
        var row = btn.closest('.guide-foot') || btn.parentNode;
        var input = row.querySelector('[data-role="guide-url"]');
        var g = state.guides[id];
        if (!g) return;
        var v = input ? input.value.trim() : '';
        if (v && !isUrl(v)) { toast('링크는 https:// 로 시작해야 합니다'); return; }
        g.url = v;
        state.editingGuide = null;
        saveGuide(g);
        toast('링크를 저장했습니다');
      }
    });

    // 붙여넣기 도구
    $('pasteTarget').addEventListener('change', updatePasteBox);
    $('btnRefreshPaste').addEventListener('click', function () { updatePasteBox(); toast('새로 고쳤습니다'); });
    $('btnCopyAll').addEventListener('click', function () { copyText($('pasteBox').value, 'AI에게 붙여넣을 글을 복사했습니다'); });

    // 🔋 사용량 현황판
    $('usageGrid').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-act]');
      var card = e.target.closest('.usage-card');
      if (!btn || !card) return;
      var id = card.getAttribute('data-uid');
      var act = btn.getAttribute('data-act');
      if (act === 'usage-edit') openUsage(id);
      else if (act === 'usage-ok') quickUsageStatus(id, 'ok');
      else if (act === 'usage-limit') quickUsageStatus(id, 'limit');
    });
    $('usageMemoList').addEventListener('change', function (e) {
      var inp = e.target.closest('[data-memo]');
      if (!inp) return;
      saveMemo(inp.getAttribute('data-memo'), inp.value);
    });

    // 사용량 갱신 모달
    $('btnUsageClose').addEventListener('click', function () { $('usageModal').hidden = true; usageEditing = null; });
    $('btnUsageCancel').addEventListener('click', function () { $('usageModal').hidden = true; usageEditing = null; });
    $('btnUsageSave').addEventListener('click', saveUsage);
    $('uStatus').addEventListener('click', function (e) {
      var b = e.target.closest('.stpick');
      if (!b || !usageEditing) return;
      usageEditing.status = b.getAttribute('data-status');
      paintUsageStatusPick();
    });
    $('uPctChips').addEventListener('click', function (e) {
      var c = e.target.closest('.pct-chip');
      if (!c) return;
      $('uRemaining').value = c.getAttribute('data-pct');
      paintPctChips();
    });
    $('uRemaining').addEventListener('input', paintPctChips);

    // 계정 · 설정 모달
    var openSettings = function () {
      $('fbMe').value = state.me;
      renderSyncMeta();
      $('settingsModal').hidden = false;
    };
    $('syncBadge').addEventListener('click', openSettings);
    $('btnSettings').addEventListener('click', openSettings);
    $('btnSettingsClose').addEventListener('click', function () { $('settingsModal').hidden = true; });
    $('btnLogout').addEventListener('click', lockBoard);
    $('btnLogout2').addEventListener('click', lockBoard);
    $('fbMe').addEventListener('change', function () {
      state.me = $('fbMe').value;
      try { localStorage.setItem(LS.me, state.me); } catch (e) {}
      render();
      toast('내 이름을 ' + person(state.me).name + '(으)로 바꿨습니다');
    });
    $('btnReseed').addEventListener('click', function () {
      askConfirm('12-16 카드 복구', '12-16(수) 15:25 기준 실전 카드 6장을 다시 올립니다. 같은 카드는 지금 상태·시각을 유지한 채 내용만 최신으로 덮어씁니다.').then(function (ok) {
        if (!ok) return;
        seedTasks().forEach(function (t) {
          var exist = state.tasks[t.id];
          state.tasks[t.id] = exist ? Object.assign({}, t, { status: exist.status, updatedAt: exist.updatedAt }) : t;
          dbSet('tasks/' + t.id, state.tasks[t.id]);
        });
        if (Object.keys(state.guides).length === 0) {
          seedGuides().forEach(function (g) {
            state.guides[g.id] = g;
            dbSet('guides/' + g.id, g);
          });
        }
        render();
        toast('12-16 카드를 복구했습니다');
      });
    });
    $('btnWipe').addEventListener('click', function () {
      askConfirm('전체 비우기', '모든 작업 카드를 지웁니다. 지침서는 그대로 둡니다. 되돌릴 수 없습니다.').then(function (ok) {
        if (!ok) return;
        var ids = Object.keys(state.tasks);
        state.tasks = {};
        ids.forEach(function (id) { dbRemove('tasks/' + id); });
        render();
        toast('전체 비웠습니다');
      });
    });

    // 수정 모달
    $('btnEditClose').addEventListener('click', function () { $('editModal').hidden = true; });
    $('btnEditCancel').addEventListener('click', function () { $('editModal').hidden = true; });
    $('btnEditSave').addEventListener('click', saveEdit);

    // 확인 모달
    $('btnConfirmOk').addEventListener('click', function () { closeConfirm(true); });
    $('btnConfirmCancel').addEventListener('click', function () { closeConfirm(false); });

    // 모달 바깥 클릭
    ['settingsModal', 'editModal', 'usageModal'].forEach(function (id) {
      $(id).addEventListener('click', function (e) {
        if (e.target === $(id)) { $(id).hidden = true; if (id === 'usageModal') usageEditing = null; }
      });
    });
  }

  // 보드가 다시 마운트돼도 한 번만 붙이는 전역 키 처리
  function bindGlobalOnce() {
    if (globalBound) return;
    globalBound = true;
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      var cm = document.getElementById('confirmModal');
      var sm = document.getElementById('settingsModal');
      var em = document.getElementById('editModal');
      var um = document.getElementById('usageModal');
      if (cm && !cm.hidden) { closeConfirm(false); return; }
      if (sm && !sm.hidden) { sm.hidden = true; return; }
      if (em && !em.hidden) { em.hidden = true; return; }
      if (um && !um.hidden) { um.hidden = true; usageEditing = null; }
    });
  }

  var editingId = null;

  function openEdit(t) {
    editingId = t.id;
    $('eId').value = t.id;
    $('eTitle').value = t.title || '';
    $('eFrom').value = t.from;
    $('eTo').value = t.to;
    $('eTrack').value = t.track || '';
    $('eBody').value = t.body || '';
    $('eLink').value = t.link || '';
    $('editModal').hidden = false;
  }

  function saveEdit() {
    var t = state.tasks[editingId];
    if (!t) { $('editModal').hidden = true; return; }
    var body = $('eBody').value.trim();
    var link = $('eLink').value.trim();
    if (!body) { toast('지시 내용을 적어 주세요'); return; }
    if (link && !isUrl(link)) { toast('링크는 https:// 로 시작해야 합니다'); return; }
    t.title = $('eTitle').value.trim() || body.split('\n')[0].slice(0, 46);
    t.from = $('eFrom').value;
    t.to = $('eTo').value;
    t.track = $('eTrack').value.trim();
    t.body = body;
    t.link = link;
    $('editModal').hidden = true;
    upsertTask(t);
    toast('수정했습니다');
  }

  /* ─────────────── 시작 ─────────────── */

  function initFirebase() {
    if (!window.firebase || !firebase.initializeApp) {
      gateError = 'Firebase SDK를 불러오지 못했습니다. 네트워크를 확인한 뒤 새로고침해 주세요.';
      renderGate();
      return false;
    }
    try {
      fbApp = firebase.initializeApp(FIREBASE_CONFIG);
      fbDb = firebase.database();
      return true;
    } catch (e) {
      gateError = 'Firebase 초기화에 실패했습니다. 새로고침해 주세요.';
      renderGate();
      return false;
    }
  }

  function boot() {
    var me = lsGet(LS.me);
    if (me && (PEOPLE[me] || me === 'user')) state.me = me;

    renderGate();

    var form = document.getElementById('pinForm');
    if (form) form.addEventListener('submit', function (e) {
      e.preventDefault();
      var inp = document.getElementById('pinInput');
      tryUnlock(inp ? inp.value : '');
    });

    if (!initFirebase()) return;

    // 한 번 잠금 해제한 기기(PIN 해시가 저장됨)는 PIN 입력 없이 바로 연다.
    var stored = lsGet(LS.unlock);
    if (stored) tryStoredUnlock(stored);
    else renderGate();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }

  // 디버그/검증용 (읽기 전용 노출)
  window.__board = {
    counts: counts,
    tasks: function () { return taskListArray(); },
    usage: usageList,
    state: state
  };
})();
