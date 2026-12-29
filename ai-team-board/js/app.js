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
  var LS = { me: 'atb.v1.me', unlock: 'atb.v2.unlock', chatRead: 'atb.v1.chatRead' };

  var USER = { id: 'user', name: '정규 님', role: '대표', detail: '직접 지시 · 최종 결정', color: '#15171c' };

  var MEMBERS = [
    { id: 'haribo',  name: '하리보',   role: '총괄 · 검수 · Publer',              detail: 'ajk15 트랙 메인(하리보 ↔ 국내비서) · @jellypapa Publer 발행', color: '#E8590C' },
    { id: 'biseo',   name: '비서',     role: 'slwl1260 최종 검수 전담 · 업로드',  detail: '@halibo24 피클 · 사전 조사 → 검수 → 업로드', color: '#7048E8' },
    { id: 'guknae1', name: '국내비서', role: 'PC 크롬 · ajk15 블로그 + 멍냥이 제작·클립', detail: 'ajk15 트랙 — @jellypapa 릴스 제작 · ajk15 클립 업로드', color: '#1C7ED6' },
    { id: 'guknae2', name: '국내비서2', role: 'PC 크롬 · 밑줄쫙 블로그 + 유람이 클립', detail: 'slwl1260 트랙 — 밑줄쫙 · 유람이 제작', color: '#0C8599' },
    { id: 'guknae3', name: '국내비서3', role: '유튜브 「통역관」 전담',           detail: '@통역관-o3f 그리스·로마 신화 · 정규 님 직접 지시', color: '#1098AD' },
    { id: 'kiring',  name: '키링',     role: '블로그 · 스레드 루틴 · 서이추', detail: '루틴 수행', color: '#C2255C' },
    { id: 'bird',    name: '버드',     role: 'ajk15 발행 전 검수 · 댓글 답글 · 일일보고', detail: '네이버 AI 버드 — 서이추 제외 · 검수 10:30·15:30·20:00 · 일일보고 22:00', color: '#5C940D' },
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

  // 2026-12-18 23:05 KST 기준 — 3트랙(ajk15 · slwl1260 · 통역관) + 공통/보류
  var TRACKS = [
    '트랙① ajk15 — 하리보(총괄·검수·Publer) ↔ 국내비서(ajk15 블로그 + 멍냥이 @jellypapa)',
    '트랙② slwl1260 — 비서(@halibo24)(사전 조사·최종 검수·업로드) ↔ 국내비서2(밑줄쫙 + 유람이 클립)',
    '트랙③ 통역관 — 국내비서3(@통역관-o3f 그리스·로마 신화 유튜브)',
    '공통 · 보류 (조선 야담 · 분쟁파일 · Seoul Pick Lab)',
    'ajk15 블로그',
    'slwl1260 블로그 (밑줄쫙)',
    '인스타 @jellypapa (멍냥이의 하루)',
    '밑줄쫙 친 하루 (유람이 클립)',
    '유튜브 통역관',
    '유튜브 조선 야담',
    '웹앱 식단연구소 (meal-lab)',
    '수익 · 디자인허브 · 크몽',
    '운영 · 공통',
    '드라이브 · 자료실'
  ];

  // 2026-12-18 기준 루틴 — Muse 7일 동영상 한도 소진(12/22~23 회복)으로 영상 트랙은 '선작업 모드'
  var ROUTINES = [
    { time: '09:30', who: 'biseo', work: '「밑줄쫙」 휴지기 블라이 추적 — 12/18~20 3일 휴지기(발행·예약·수정 0건)' },
    { time: '10:15 · 16:15', who: 'guknae1', work: '「멍냥이의 하루」 선작업 비축 — 한도 회복 후 11:00·17:00 Publer 발행' },
    { time: '11:30 · 21:45', who: 'guknae2', work: '유람이 「밑줄쫙 친 하루」 선작업 — 비서 4항목 사전 조사 → 국내비서2 대본·3D 스틸·나레이션 비축' },
    { time: '13:30', who: 'haribo', work: '「식단연구소」 신규 레시피 2~3종 추가·배포 (12-18 v5.18.0 · 154종)' },
    { time: '16:30', who: 'biseo', work: '매일 수익·심사 리포트 — 쿠팡·OGQ·크티·디자인허브·애드포스트 (Rakuten 제외)' },
    { time: '19:00 · 19:05', who: 'haribo', work: '「조선 야담」 — EP.08 공개 완료(12-18) · EP.09~ 일시정지 · 12/20(일) 분석 후 일괄 정리' },
    { time: '09:00 · 13:00 · 19:00', who: 'guknae3', work: '「통역관」 — 정규 님 직접 · Muse 한도 대기 (12/22~23 회복 후 재개)' },
    { time: '08:30~09:20 · 13:10~14:40 · 20:10~21:30', who: 'guknae2', work: '「밑줄쫙」 발행 3편 — 12/18~20 휴지기로 중단 · 12/21 테스트 1편 예정' },
    { time: '12/20 (일)', who: 'haribo', work: '「조선 야담」 성과 분석 후 채널 일괄 정리 + 분쟁파일·Seoul Pick Lab 동결 정리' }
  ];

  // 역할표의 '루틴' 칸 — 정기 루틴이 없는 AI는 수시 호출로 명시
  var ROLE_ROUTINE = {
    haribo:  { text: '상시 — 총괄·1차 검수·Publer 발행 · 12/20(일) 야담 분석 후 채널 정리', no: false },
    biseo:   { text: '상시 — slwl1260 최종 검수 전담·업로드 · 유람이 사전 조사 · 16:30 수익·심사 리포트', no: false },
    guknae1: { text: 'ajk15 블로그 + 멍냥이(@jellypapa) 제작·클립 업로드 (PC 크롬) — 한도 회복 후', no: false },
    guknae2: { text: '밑줄쫙(휴지기 12/18~20) · 유람이 11:30·21:45 선작업 (PC 크롬) — 한도 회복 후 I2V', no: false },
    guknae3: { text: '수시 — 정규 님이 직접 지시 (「통역관」 유튜브 전담 · 한도 대기)', no: false },
    kiring:  { text: '수시 — 블로그 · 스레드 · 서이추', no: false },
    bird:    { text: '매일 10:30 · 15:30 · 20:00 발행 전 검수 · 22:00 일일보고 · 방문자 댓글 답글(수시) · 서이추 제외', no: false },
    bui:     { text: '수시 호출 — 정기 루틴 없음', no: true },
    gpt:     { text: '수시 — 2차 대본·자막·훅 텍스트 검수', no: false },
    claude:  { text: '수시 — 글감 · I2V · 자막 프롬프트', no: false },
    gemini:  { text: '수시 — 트렌드 · 자료 수집', no: false }
  };

  /* ─────────── 🔋 AI 사용량 · 한도 현황판 기본값 (2026-12-18 23:05 KST) ───────────
     · 대상 6인 — 하리보 · 비서 · 국내비서 · 국내비서2 · 국내비서3 · 국내비서4
     · 각 AI마다 영상(I2V) 한도 / 토큰·크레딧 / 일일 조회·한도 3줄 + 상태 · 잔여율 · 초기화 시각 · 담당자
     · 실시간 사용량 API가 없으므로 값은 보드에서 담당자(또는 분담한 하리보·비서)가 갱신해 Firebase에 저장한다.
     · 2026-12-18: Muse 3계정(국내비서·국내비서2·국내비서3) 7일 동영상 한도 소진 → 재설정 12/22~23. */

  function nextResetAt(hour, minute) {
    var d = new Date();
    var t = new Date(d.getFullYear(), d.getMonth(), d.getDate(), hour, minute || 0, 0, 0);
    if (t.getTime() <= Date.now()) t.setDate(t.getDate() + 1);
    return t.getTime();
  }

  // Muse 7일 동영상 한도 재설정 예정 시각 (2026-12-22 09:00 KST = 00:00 UTC)
  var MUSE_RESET_AT = Date.UTC(2026, 11, 22, 0, 0, 0);
  // 2026-12-18 h:m KST 타임스탬프
  function kstTs(y, mo, d, h, mi) { return Date.UTC(y, mo - 1, d, h - 9, mi || 0, 0); }

  // 2026-12-27 22:38 KST 실측 기준 — 국내비서 1~4 카드가 메인(I2V 잔여 컷 게이지).
  // · remaining = I2V 잔여율(%), i2vRemain/i2vMax = I2V 남은 컷/맥스 컷 (게이지·큰 숫자 기준)
  // · weeklyRemain = 주간 무료 잔여율(%), tokenShort = 추가 토큰 한 줄 표기, resetShort = 리셋 M/D 표기
  // · 주간 무료 %는 절대 I2V 게이지(remaining/i2vRemain)를 덮어쓰지 않는다.
  var USAGE_ACCOUNTS = [
    {
      id: 'guknae1', name: '국내비서', role: 'PC 크롬 · ajk15 블로그 + 멍냥이 제작·클립',
      status: 'warn', remaining: 14, i2vRemain: 2, i2vMax: 14, weeklyRemain: 49, tokenShort: '16억', resetShort: '1/1',
      resetAt: 1798788300000,
      video: '제작 12컷 / 맥스 14컷 (남은 2컷) · 막힘 12/18(12/19) → 풀림 12/26', videoTone: 'warn',
      credit: '추가 토큰 20% 사용 · 16억 개 남음', creditTone: 'ok',
      daily: '무료 주간 51% 사용 (49% 남음) · 리셋 1월 1일', dailyTone: 'warn',
      labels: { video: '영상(I2V) 한도', credit: '토큰·크레딧', daily: '주간 무료 한도' },
      note: '2026-12-27 22:38 실측 · 제작 12컷 / 맥스 14컷 (남은 2컷) · 막힘 12/18(12/19) → 풀림 12/26 11:26 · EP.09~EP.12 각 3컷 성공(실패 0) · 무료 주간 51% 사용(49% 남음) · 추가 토큰 20%(16억 개 남음) · 리셋 1월 1일',
      updatedBy: 'haribo'
    },
    {
      id: 'guknae2', name: '국내비서2', role: 'PC 크롬 · 밑줄쫙 블로그 + 유람이 클립',
      status: 'ok', remaining: 100, i2vRemain: 14, i2vMax: 14, weeklyRemain: 37, tokenShort: '14억', resetShort: '12/29',
      resetAt: 1798586940000,
      video: '제작 0컷 / 맥스 14컷 (남은 14컷) · 막힘 12/23 → 풀림 12/24', videoTone: 'ok',
      credit: '추가 토큰 27% 사용 · 14억 개 남음', creditTone: 'ok',
      daily: '무료 주간 63% 사용 (37% 남음) · 리셋 12/29 (12/30 08:29)', dailyTone: 'warn',
      labels: { video: '영상(I2V) 한도', credit: '토큰·크레딧', daily: '주간 무료 한도' },
      note: '2026-12-27 22:38 실측 · 제작 0컷 / 맥스 14컷 (남은 14컷, 기록상 신규 생성 없음 · EP.08 조립분 외) · 막힘 12/23 → 풀림 12/24 · 무료 주간 63% 사용(37% 남음) · 추가 토큰 27%(14억 개 남음) · 리셋 12/29 (KST 12/30 08:29)',
      updatedBy: 'haribo'
    },
    {
      id: 'guknae3', name: '국내비서3', role: '유튜브 「통역관」 전담 (@통역관-o3f)',
      status: 'limit', remaining: 0, i2vRemain: 0, i2vMax: 14, weeklyRemain: 96, tokenShort: '6.7억', resetShort: '1/2',
      resetAt: 1798815600000,
      video: '제작 14컷 / 맥스 14컷 (남은 0컷) · 막힘 12/18~ → 풀림 12/24 (EP.15 9컷 + EP.16 5컷)', videoTone: 'limit',
      credit: '추가 토큰 33% 사용 · 6.7억 개 남음', creditTone: 'ok',
      daily: '무료 주간 4% 사용 (96% 남음) · 리셋 1월 2일', dailyTone: 'ok',
      labels: { video: '영상(I2V) 한도', credit: '토큰·크레딧', daily: '주간 무료 한도' },
      note: '2026-12-27 22:38 실측 · 제작 14컷 / 맥스 14컷 (남은 0컷) · 막힘 12/18~ → 풀림 12/24 12:01 · EP.15 9컷 + EP.16 5컷 완료 · 무료 주간 4% 사용(96% 남음) · 추가 토큰 33%(6.7억 개 남음) · 리셋 1월 2일',
      updatedBy: 'haribo'
    },
    {
      id: 'guknae4', name: '국내비서4', role: '@mbh3926 말랑말랑경제 · 임시저장 전용',
      status: 'ok', remaining: 100, i2vRemain: 14, i2vMax: 14, weeklyRemain: 70, tokenShort: '10억', resetShort: '1/2',
      resetAt: 1798815600000,
      video: '제작 0컷 / 맥스 14컷 (남은 14컷) · I2V 미사용', videoTone: 'ok',
      credit: '추가 토큰 0% 사용 · 10억 개 남음', creditTone: 'ok',
      daily: '무료 주간 30% 사용 (70% 남음) · 리셋 1월 2일', dailyTone: 'ok',
      labels: { video: '영상(I2V) 한도', credit: '토큰·크레딧', daily: '주간 무료 한도' },
      note: '2026-12-27 22:38 실측 · 말랑말랑경제(mbh3926) · 제작 0컷 / 맥스 14컷 (남은 14컷) · I2V 미사용(제작 이력 0건 · 동영상 라이브러리 없음) · 무료 주간 30% 사용(70% 남음) · 추가 토큰 0%(10억 개 남음, 만료일 없음) · 리셋 1월 2일',
      updatedBy: 'haribo'
    },
    {
      id: 'haribo', name: '하리보', role: '총괄 · 검수 · Publer · ajk15 트랙',
      status: 'ok', remaining: -1, resetAt: 0,
      video: '직접 생성 없음 (검수·Publer 발행 담당)', videoTone: 'none',
      credit: '충전 완료 · 정상 (16:08 확인)', creditTone: 'ok',
      daily: '블라이 무료 분석 1/3회 남음', dailyTone: 'warn',
      labels: { video: '영상(I2V) 한도', credit: '일일 크레딧', daily: '블라이 일일 조회' },
      note: '하리보·국내비서 자가 체크·사용량 갱신 담당',
      updatedBy: 'haribo'
    },
    {
      id: 'biseo', name: '비서', role: '@halibo24 · slwl1260 최종 검수 전담 · 업로드',
      status: 'ok', remaining: -1, resetAt: 0,
      video: '자체 I2V 유료(초당 과금) 미사용 · 무료 선작업만', videoTone: 'warn',
      credit: '정상 (유료 I2V 미진행)', creditTone: 'ok',
      daily: '크몽 일일 심사 제출 5/5 소진 · 누적 15/100종 대기', dailyTone: 'warn',
      labels: { video: '영상(I2V) 한도', credit: '크레딧', daily: '일일 한도' },
      note: '비서·국내비서2 자가 체크·사용량 갱신 담당 (@halibo24)',
      updatedBy: 'biseo'
    }
  ];

  var USAGE_STATUS = {
    ok:    { label: '정상', mark: '●' },
    warn:  { label: '주의', mark: '⚠️' },
    limit: { label: '한도', mark: '⛔' }
  };
  var TONE_LABEL = { ok: '정상', warn: '주의', limit: '한도', none: '해당 없음' };

  // 실시간 사용량 API가 없는 지원 AI — 비고(메모)만 수동으로 남긴다
  var USAGE_MEMO_IDS = ['kiring', 'bui', 'gpt', 'claude', 'gemini'];

  var PEOPLE = {};
  [USER].concat(MEMBERS).forEach(function (p) { PEOPLE[p.id] = p; });

  // 12-23 이전에 한글 이름('버드')으로 저장된 카드 호환 — 이름으로 들어와도 정식 멤버 id로 찾는다
  var MEMBER_ALIAS = { '버드': 'bird' };
  function mkey(v) {
    var k = String(v == null ? '' : v);
    if (PEOPLE[k]) return k;
    if (MEMBER_ALIAS[k]) return MEMBER_ALIAS[k];
    for (var i = 0; i < MEMBERS.length; i++) if (MEMBERS[i].name === k) return MEMBERS[i].id;
    return k;
  }
  function person(id) {
    var k = mkey(id);
    return PEOPLE[k] || { id: id, name: id || '', role: '', color: '#6d7482' };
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
    usage: {},        // id -> AI별 사용량·한도 (6인: haribo·biseo·guknae1·guknae2·guknae3·guknae4)
    checks: {},       // id -> 자가 완료 체크 항목
    notes: {},        // id -> 지원 AI 비고 메모
    meta: {},         // 보드 기준 시각 등
    filterMember: 'all',
    filterStatus: 'all',
    hideDone: true,      // 완료(done) 카드 기본 숨김 — 데이터는 그대로, 화면 표시만
    showUsage: false,    // 상단 사용량·한도 패널 기본 접힘
    showChecks: false,   // 자가 완료 체크 패널 기본 접힘
    me: 'haribo',
    sync: 'connecting',    // connecting | live | error
    lastSync: null,
    remoteLoaded: false,
    openHandoff: null,
    openBody: {},
    editingGuide: null,
    chat: [],          // 최근 100개 팀 채팅 메시지 (createdAt 오름차순)
    chatLoaded: false,
    chatRoom: null,    // 방(채널) 필터 — null = 첫 로드 때 최근 활성 방으로 자동 선택 · 'all' = 전체
    chatFilter: 'all', // 안건(topic) 필터
    chatKind: 'general',
    chatReply: null,   // { id, from, preview }
    chatShowClosed: false, // 완료(🟢 통과) 안건 펼쳐 보기
    trends: null,      // 🔥 홈판·트렌드 — board/trends (없으면 null)
    trendsCat: 'economy', // 선택한 블로그: economy | beauty | parenting
    trendsPeriod: { economy: 'daily', beauty: 'daily', parenting: 'daily' }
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

  /* ─────────────── 기준 데이터 (2026-12-18 23:05 KST 최신 현황) ───────────────
     3트랙(ajk15 · slwl1260 · 통역관) + 공통/보류 + 자가 체크 19항목 + 사용량 6인.
     '샘플'이 아니라 실제 운영 카드입니다. 복구 버튼을 누르면 이 기준 데이터로 교체됩니다. */

  function seedTasks() {
    return [
      {
        id: 'live-1218-ajk15-flu', from: 'haribo', to: 'guknae1',
        track: 'ajk15 블로그',
        title: '「어린이 독감 예방접종, 12월 지금 맞아도 늦지 않을까」 발행·노출 실측',
        body: '18:19 1회 공개 발행 (224521936611) → 검색 노출 실측 완료.\n· 블로그탭 3위 · 통합검색 블로그뷰 4번째\n· 블라이 155,956위(상위 8%) · 준최5급 · 노출 키워드 8개\n· 최근 30건 정상 3건 회복 (독감 글 · 국밥 후기 · 대구박물관) · 붉은 누락 27건은 12-15 이전 글 유지',
        link: 'https://blog.naver.com/ajk15/224521936611', status: 'done',
        createdAt: kstTs(2026, 12, 18, 15, 30), updatedAt: kstTs(2026, 12, 18, 19, 46), doneAt: kstTs(2026, 12, 18, 19, 46)
      },
      {
        id: 'live-1218-img5', from: 'haribo', to: 'guknae1',
        track: 'ajk15 블로그',
        title: 'ajk15 정보성 글 — 이미지 최소 5장 이상 기준 고정',
        body: '02_블로그_데이터연구소_ajk15.md ②-4 갱신.\n· 공식 1차 자료 실사 + 자체 제작 요약 카드·비교표 + 네이버 지도 캡처를 합쳐 최소 5장 이상 (검색 결과 가로 5칸 멀티 썸네일 기준)\n· 억지 잡이미지 금지 · 카드 하단 출처 여백 확보 · 임시저장 검수 때 원본 100% 풀샷 첨부',
        link: 'https://drive.google.com/file/d/1Wrhx3ErLhaybx8dLvz5l47GDiJfZ_3gy/view', status: 'done',
        createdAt: kstTs(2026, 12, 18, 20, 40), updatedAt: kstTs(2026, 12, 18, 21, 46), doneAt: kstTs(2026, 12, 18, 21, 46)
      },
      {
        id: 'live-1218-ep08-handover', from: 'biseo', to: 'guknae1',
        track: '인스타 @jellypapa (멍냥이의 하루)',
        title: '멍냥이 EP.08 「치즈의 크리스마스 양말」 기제작분 인계 수령',
        body: '국내비서2가 오늘 오전 만들어 둔 기제작분을 국내비서 방에 인계 — 보관 완료(중복 제작 금지).\n· 구성: 3D 스틸 cut1~3 + Aria 나레이션 line1~3 + CUT_TABLE.md · subs.ass · assemble.sh (I2V 미생성)\n· 링크: https://gofile.io/d/zmAKmObq (meongnyangi-ep08-20261218-partial.zip, 4.6MB)\n· 12/22~23 한도 회복 후 국내비서가 I2V·조립 → 완성 영상 먼저 정규 님 보고 후 발행',
        link: 'https://gofile.io/d/zmAKmObq', status: 'done',
        createdAt: kstTs(2026, 12, 18, 21, 30), updatedAt: kstTs(2026, 12, 18, 22, 23), doneAt: kstTs(2026, 12, 18, 22, 23)
      },
      {
        id: 'live-1218-slwl-rest', from: 'biseo', to: 'guknae2',
        track: 'slwl1260 블로그 (밑줄쫙)',
        title: '「밑줄쫙」 휴지기 1일 차 — 발행 0건 · 블라이 30/30 정상',
        body: '12/18~20 3일 휴지기 1일 차 (발행·수정·예약 0건).\n· 제목 검색 노출 30/30 정상 · 누락 0건 (비공개 2건 제외)\n· 블라이 33,896위(상위 2%) · 준최2급 · 노출 키워드 23개 · 균형 점수 72점\n· 2일 차 09:30 점검 예정 · 12/20 21:00 분석 후 12/21 테스트 1편',
        link: 'https://blog.naver.com/slwl1260', status: 'done',
        createdAt: kstTs(2026, 12, 18, 9, 20), updatedAt: kstTs(2026, 12, 18, 9, 36), doneAt: kstTs(2026, 12, 18, 9, 36)
      },
      {
        id: 'live-1218-yuram-guide', from: 'biseo', to: 'guknae2',
        track: '밑줄쫙 친 하루 (유람이 클립)',
        title: '유람이 03 정본 대대적 고정 — 6컷 유동 · 4항목 사전 조사 · 실제 크기 고지',
        body: '03_클립_밑줄쫙친하루_slwl1260.md 정본 고정.\n· 6컷 유동 · 4항목 사전 조사(비서) → 제작(국내비서2) · 전체 제품(화장품 외 생활용품·가전·잡화 포함)\n· 실제 크기 고지 문구 · 3D 화풍 고정 · 화장대 맞은편 침대 구조 · EP.01 v5 나레이션/자막 절대 불변\n· 한도 회복 후 I2V 조립 → 완성 영상 먼저 정규 님 보고 후 업로드',
        link: 'https://drive.google.com/file/d/1NvGVyPZeXlxY6rtWeAmLdWsEv_yxEPdb/view', status: 'done',
        createdAt: kstTs(2026, 12, 18, 22, 40), updatedAt: kstTs(2026, 12, 18, 23, 0), doneAt: kstTs(2026, 12, 18, 23, 0)
      },
      {
        id: 'live-1218-yuram-camou', from: 'biseo', to: 'guknae2',
        track: '밑줄쫙 친 하루 (유람이 클립)',
        title: '유람이 11:30 탬버린즈 카모 6컷 v3 최종 통과 · 비축 확정',
        body: 'cut2·3 어두운 돔형 버튼 · 가운데 토출구 · 2단 계단형 뚜껑 · 흰색 크림 · 유람이 얼굴/핑크 핀 일관성 최종 통과.\n· v3 13개 파일 비축 확정 → 12/22~23 한도 회복 후 I2V 조립',
        link: '', status: 'done',
        createdAt: kstTs(2026, 12, 18, 13, 50), updatedAt: kstTs(2026, 12, 18, 14, 12), doneAt: kstTs(2026, 12, 18, 14, 12)
      },
      {
        id: 'live-1218-yuram-dokdo', from: 'biseo', to: 'guknae2',
        track: '밑줄쫙 친 하루 (유람이 클립)',
        title: '유람이 21:45 라운드랩 1025 독도 토너 200ml — v4 수정 진행 중',
        body: 'v4 수정 중 — 화풍 고정 · 화장대 맞은편 침대 구조 · 눈매/시선 지시 반영.\n· 6컷 · 하단 실제 크기 고지 문구\n· EP.01 v5 나레이션/자막 절대 불변\n· 12/22~23 한도 회복 후 I2V 조립 → 완성 영상 먼저 정규 님 보고 후 업로드',
        link: '', status: 'doing',
        createdAt: kstTs(2026, 12, 18, 22, 30), updatedAt: kstTs(2026, 12, 18, 23, 1)
      },
      {
        id: 'live-1218-designhub', from: 'biseo', to: 'haribo',
        track: '수익 · 디자인허브 · 크몽',
        title: '디자인허브 12칸 단일 3D 투명 PNG 제출 — 심사 대기 20/20',
        body: '오전 거부 12건(세트형 · 객체 미분리)으로 빈 슬롯 12칸에 1파일 1요소 단일 3D 투명 PNG 12종 제출.\n· 신년·설날 6 + 졸업·발렌타인 6\n· 심사 대기 20/20 · 제출 후 최대 10일',
        link: 'https://designhub.miricanvas.com', status: 'done',
        createdAt: kstTs(2026, 12, 18, 22, 40), updatedAt: kstTs(2026, 12, 18, 23, 1), doneAt: kstTs(2026, 12, 18, 23, 1)
      },
      {
        id: 'live-1218-meallab', from: 'biseo', to: 'haribo',
        track: '웹앱 식단연구소 (meal-lab)',
        title: '식단연구소 154종(v5.18.0) 배포 · 서치콘솔 확인',
        body: '신규 3종(바지락 콩나물국 · 아욱 수제비 · 전자레인지 어묵탕) 반영 → v5.18.0 · 154종 라이브 배포.\n· validate 0실패 · 사이트맵 재제출 · 레시피 URL 유효성 확인\n· https://slwl120001-arch.github.io/meal-lab/',
        link: 'https://slwl120001-arch.github.io/meal-lab/', status: 'done',
        createdAt: kstTs(2026, 12, 18, 13, 30), updatedAt: kstTs(2026, 12, 18, 19, 8), doneAt: kstTs(2026, 12, 18, 19, 8)
      },
      {
        id: 'live-1218-yadam-ep08', from: 'user', to: 'haribo',
        track: '유튜브 조선 야담',
        title: '「조선 야담」 @neoneun_eottae 채널명 변경 · EP.08 「장독대 밑의 열쇠」 공개 + 첫 댓글 고정',
        body: '오전 채널명 변경 완료 → 19:00 유튜브·틱톡 동시 공개 · 19:05 첫 댓글 고정.\n· 유튜브 youtube.com/shorts/P_DUqSO1Rns · 틱톡 /video/7719535177554251028\n· EP.09~ 신규 제작 일시정지 · 12/20(일) 성과 분석 후 채널 일괄 정리',
        link: 'https://youtube.com/shorts/P_DUqSO1Rns', status: 'done',
        createdAt: kstTs(2026, 12, 18, 9, 0), updatedAt: kstTs(2026, 12, 18, 19, 12), doneAt: kstTs(2026, 12, 18, 19, 12)
      },
      {
        id: 'live-1218-muse-limit', from: 'user', to: 'haribo',
        track: '운영 · 공통',
        title: 'Muse 3계정 7일 동영상 한도 소진 — 12/22~23 회복까지 선작업 모드',
        body: '국내비서 · 국내비서2 · 국내비서3 모두 `Your video limit for the last 7 days has been reached.`\n· 무료 주간 한도 100% 소진 · 재설정 12/22~23 · 국내비서2 추가 토큰 48%(5.2억) 남음\n· 유료 I2V 미진행 — 대본 · 3D 스틸 · 나레이션만 무료 비축\n· 한도 회복 후 완성 영상은 정규 님 먼저 보고 후 업로드',
        link: '', status: 'doing',
        createdAt: kstTs(2026, 12, 18, 1, 40), updatedAt: kstTs(2026, 12, 18, 22, 50)
      },
      {
        id: 'live-1218-tongyeok-4', from: 'user', to: 'guknae3',
        track: '유튜브 통역관',
        title: '「통역관」 티탄전쟁 4편 「하늘이 뒤집힌 날, 티탄들이 무너졌다」 제작',
        body: '08_유튜브_통역관 폴더 + 추가사항*.md 전부 열람 완료 · MEMORY.md 반영.\n· @통역관-o3f 그리스·로마 신화 전담\n· Muse 7일 동영상 한도로 대기 → 12/22~23 회복 후 재개',
        link: '', status: 'doing',
        createdAt: kstTs(2026, 12, 18, 8, 0), updatedAt: kstTs(2026, 12, 18, 22, 45)
      },
      {
        id: 'live-1218-channels-cleanup', from: 'user', to: 'haribo',
        track: '공통 · 보류 (조선 야담 · 분쟁파일 · Seoul Pick Lab)',
        title: '유튜브 채널 정리 — 조선 야담·통역관만 유지 · 12/20(일) 일괄 정리',
        body: '살아 있는 유튜브는 2개: 「통역관」(@통역관-o3f) · 「조선 야담」(@neoneun_eottae).\n· 분쟁파일(@dispute_file) · Seoul Pick Lab → 동결 (12/20 정리 예정)\n· 완전 삭제보다 동결 유지(채널 연식 보존 · 전화번호 인증 한도 보호)\n· 12/20(일) 조선 야담 성과 분석 후 최종 방향 결정',
        link: '', status: 'doing',
        createdAt: kstTs(2026, 12, 18, 14, 45), updatedAt: kstTs(2026, 12, 18, 14, 55)
      }
    ];
  }

  function seedGuides() {
    var now = kstTs(2026, 12, 18, 23, 5);
    return [
      {
        id: 'g-00-review', name: '공통 검수 — 2단계', owner: '@하리보 · @비서 → @GPT',
        url: 'https://drive.google.com/drive/folders/1pWdQTBzjX6GdAqOGPLg-MqYw7wNJJuzG',
        rules: [
          '1차 기계·프레임 검수(@하리보·@비서): ffmpeg로 길이·해상도·fps·오디오 실측, 첫 정지컷·관통·문 방향·외형 고정 프레임 확인',
          '2차 대본·자막·훅 텍스트 검수(@GPT): 원본 MP4 통째 업로드 금지, 텍스트만 전달',
          '기준 미달이면 발행 금지 · 결함은 카드에 한 줄씩 · 한도 회복 후 완성 영상은 정규 님 먼저 보고 후 업로드'
        ], updatedAt: now
      },
      {
        id: 'g-01-slwl', name: '「밑줄쫙」 블로그 slwl1260', owner: '@비서 → @국내비서2',
        url: 'https://drive.google.com/file/d/1KBCkCAuciXOdTA96KkKPb3F3FTsq2uvw/view',
        rules: [
          '12/18~20 3일 휴지기 — 발행·예약·수정·삭제 0건 (예약 6건 OFF)',
          '12/20 21:00 분석 후 12/21 테스트 1편 → 재개 기준: 소제목 인용구 19pt+Bold · 팩트 고딕 / 내 생각 손글씨체 · 1~2문장마다 빈 줄',
          '최종 검수까지 비서 전담 — 하리보는 보고만 받고 판단'
        ], updatedAt: now
      },
      {
        id: 'g-02-ajk15', name: '「먹고 노는 데이터연구소」 블로그 ajk15', owner: '@하리보 ↔ @국내비서',
        url: 'https://drive.google.com/file/d/1Wrhx3ErLhaybx8dLvz5l47GDiJfZ_3gy/view',
        rules: [
          '12-18 독감 글(224521936611) 발행·정상 3건 회복 — 블라이 155,956위(상위 8%) · 블로그탭 3위',
          '정보성 글 이미지 최소 5장 이상 — 공식 실사 + 요약 카드·비교표 + 지도 캡처 · 카드 하단 출처 여백 · 원본 풀샷 검수',
          '구어체 · 짧은 줄바꿈 · 손글씨체 · 가운데 정렬 · AI 생성 이미지·외국인 인물 사진 금지'
        ], updatedAt: now
      },
      {
        id: 'g-03-yuram', name: '「밑줄쫙 친 하루」 유람이 클립 slwl1260', owner: '@비서 → @국내비서2',
        url: 'https://drive.google.com/file/d/1NvGVyPZeXlxY6rtWeAmLdWsEv_yxEPdb/view',
        rules: [
          '실제 제품 모티브 — 4항목 사전 조사(비서) → 제작(국내비서2) · 화장품뿐 아니라 전체 제품 적용',
          '6컷 유동 · 실제 크기 고지 문구 · 3D 화풍 고정 · 화장대 맞은편 침대 구조 · EP.01 v5 나레이션/자막 절대 불변',
          '한도 회복 후 I2V 조립 → 완성 영상 먼저 정규 님 보고 → 업로드 (임의 업로드 금지)'
        ], updatedAt: now
      },
      {
        id: 'g-08-meongnyang', name: '「멍냥이의 하루」 인스타 @jellypapa + ajk15 클립', owner: '@하리보 ↔ @국내비서',
        url: 'https://drive.google.com/file/d/19WVFKa5W8rTSV8wTTo2a2smVKN7Cx8hm/view',
        rules: [
          '국내비서 제작·클립 업로드(PC 크롬) · 하리보 검수·Publer 인스타 발행',
          '외형 고정 · 해요체 행동자막 · 문·소품 물리 일관성 · 첫 정지컷 트림',
          '쇼핑커넥트 주 2회 · 하루 1~2편 유동 축소 · 한도 회복까지 대본·3D 스틸·나레이션 선작업 비축'
        ], updatedAt: now
      },
      {
        id: 'g-05-meallab', name: '「식단연구소」 웹앱 (meal-lab)', owner: '@하리보 · @비서',
        url: 'https://drive.google.com/file/d/1q4ygq9WUHgTDIHe5UeYYBHZ8RUAi9zRH/view',
        rules: [
          '12-18 v5.18.0 · 154종 라이브 배포 — 신규 3종(바지락 콩나물국·아욱 수제비·전자레인지 어묵탕)',
          '매일 13:30 건강식·다이어트식 2~3종 추가 → validate 0실패 → 라이브 배포',
          '서치콘솔 사이트맵 재제출·레시피 유효성 확인'
        ], updatedAt: now
      },
      {
        id: 'g-04-yadam', name: '「조선 야담」 유튜브 @neoneun_eottae · 틱톡 @dispute_file', owner: '@하리보',
        url: 'https://drive.google.com/file/d/1h-3tx9NZ1PbPTnKqw5anhfM20wVfEAS6/view',
        rules: [
          '채널명 변경 완료 · EP.08 「장독대 밑의 열쇠」 공개 완료(12-18) · EP.09~ 신규 제작 일시정지',
          '12/20(일) 성과 분석 후 채널 일괄 정리 (분쟁파일·Seoul Pick Lab 동결 포함)',
          '내레이션 컷 자막 O / 배역 대사 컷 자막 X · 19:05 첫 댓글·고정'
        ], updatedAt: now
      },
      {
        id: 'g-07-tongyeok', name: '「통역관」 유튜브 @통역관-o3f (그리스·로마 신화)', owner: '@국내비서3 (+정규 님 직접)',
        url: 'https://drive.google.com/file/d/1ltoIOFVINAlkjovg5X3RsgomQBhGIFHs/view',
        rules: [
          '기획·제작·업로드는 정규 님이 국내비서3으로 직접 — 국내비서3 트랙 전담',
          '08_유튜브_통역관 폴더 + 추가사항*.md 전부 열람(캐릭터 계속 추가)',
          '티탄전쟁 4편 제작 중 — Muse 7일 동영상 한도로 대기 (12/22~23 회복 후 재개)'
        ], updatedAt: now
      },
      {
        id: 'g-06-money', name: '수익화 — 디자인허브 · 크몽 · OGQ · 체험단', owner: '@비서',
        url: 'https://drive.google.com/file/d/1lP033SXd85RCqPiQkjt4FJvIL_gCzIo9/view',
        rules: [
          '디자인허브 — 12-18 단일 3D 투명 PNG 12종 재제출 · 심사 대기 20/20',
          '크몽 — 12-18 신규 5종 제출(누적 15/100종 심사 대기) · 일일 한도 5/5 소진',
          '매일 16:30 수익·심사 리포트 · Rakuten Advertising(Olive Young US) 제외'
        ], updatedAt: now
      },
      {
        id: 'g-09-dispute', name: '「분쟁파일」 틱톡 @dispute_file — 동결', owner: '@하리보',
        url: '',
        rules: [
          '동결 — 12/20(일) 정리 예정',
          '채널 삭제 대신 동결 유지(연식 보존 · 전화번호 인증 한도 아낌)',
          'Seoul Pick Lab(해외 K-뷰티)도 같이 동결 · 12/20 정리'
        ], updatedAt: now
      }
    ];
  }

  /* ─────────────── ✅ 자가 완료 체크 기본값 (2026-12-18) ─────────────── */

  function seedChecks() {
    var base = kstTs(2026, 12, 18, 0, 0);
    var seq = 0;
    function item(id, who, title, detail, done, atKst, by, evidence) {
      var c = {
        id: id, date: '2026-12-18', who: who, title: title, detail: detail || '',
        evidence: evidence || '', done: !!done, createdAt: base + (seq++),
        updatedAt: done ? atKst : base
      };
      if (done) { c.doneAt = atKst; c.doneBy = by || who; }
      return c;
    }
    return [
      // ── @하리보 — ajk15 트랙 메인 (총괄·검수·Publer)
      item('chk-1218-haribo-flu', 'haribo', 'ajk15 독감 예방접종 글(224521936611) 발행·노출 실측',
        '블로그탭 3위 · 통합검색 블로그뷰 4번째 · 블라이 155,956위(상위 8%) · 정상 3건 회복',
        true, kstTs(2026, 12, 18, 19, 46), 'haribo', 'https://blog.naver.com/ajk15/224521936611'),
      item('chk-1218-haribo-img5', 'haribo', '이미지 최소 5장 이상 기준 고정',
        '공식 실사 + 요약 카드·비교표 + 지도 캡처 · 카드 하단 출처 여백 · 원본 풀샷 검수 유지',
        true, kstTs(2026, 12, 18, 21, 46), 'haribo', 'https://drive.google.com/file/d/1Wrhx3ErLhaybx8dLvz5l47GDiJfZ_3gy/view'),
      item('chk-1218-haribo-ep08', 'haribo', '멍냥이 EP.08 「치즈의 크리스마스 양말」 기제작분 인계 수령',
        '스틸 3 + Aria 나레이션 3 (I2V 미생성) · 국내비서 보관 · 한도 회복 후 이어서 I2V',
        true, kstTs(2026, 12, 18, 22, 23), 'haribo', 'https://gofile.io/d/zmAKmObq'),
      item('chk-1218-haribo-yadam', 'haribo', '「조선 야담」 채널명 변경 · EP.08 「장독대 밑의 열쇠」 공개 + 첫 댓글 고정',
        '19:00 유튜브·틱톡 동시 공개 · 19:05 첫 댓글 고정 · EP.09~ 일시정지',
        true, kstTs(2026, 12, 18, 19, 12), 'haribo', 'https://youtube.com/shorts/P_DUqSO1Rns'),
      item('chk-1218-haribo-channels', 'haribo', '유튜브 채널 정리 기준 확정',
        '조선 야담·통역관만 유지 / 분쟁파일·Seoul Pick Lab 동결 → 12/20(일) 분석 후 일괄 정리',
        true, kstTs(2026, 12, 18, 22, 45), 'haribo', ''),
      // ── @비서 — slwl1260 최종 검수 전담 · 업로드
      item('chk-1218-biseo-blai', 'biseo', '밑줄쫙 휴지기 1일 차 블라이 실측',
        '30/30 정상 · 누락 0건(비공개 2건 제외) · 33,896위(상위 2%) · 준최2급 · 노출 키워드 23개 · 무단 발행 0건',
        true, kstTs(2026, 12, 18, 9, 36), 'biseo', 'https://blog.naver.com/slwl1260'),
      item('chk-1218-biseo-yuram03', 'biseo', '유람이 03 정본 대대적 고정',
        '6컷 유동 · 4항목 사전 조사 · 전체 제품 · 실제 크기 고지 · 3D 화풍 고정 · 화장대 맞은편 침대 구조 · EP.01 v5 나레이션/자막 절대 불변',
        true, kstTs(2026, 12, 18, 23, 0), 'biseo', 'https://drive.google.com/file/d/1NvGVyPZeXlxY6rtWeAmLdWsEv_yxEPdb/view'),
      item('chk-1218-biseo-designhub', 'biseo', '디자인허브 12칸 단일 3D 투명 PNG 제출',
        '1파일 1요소 단일 3D 투명 PNG 12종(신년·설날 6 + 졸업·발렌타인 6) → 심사 대기 20/20',
        true, kstTs(2026, 12, 18, 23, 1), 'biseo', 'https://designhub.miricanvas.com'),
      item('chk-1218-biseo-meallab', 'biseo', '식단연구소 154종(v5.18.0) 배포 · 서치콘솔 확인',
        '신규 3종(바지락 콩나물국·아욱 수제비·전자레인지 어묵탕) 반영 · 사이트맵 재제출 · 레시피 유효성 확인',
        true, kstTs(2026, 12, 18, 19, 8), 'biseo', 'https://slwl120001-arch.github.io/meal-lab/'),
      item('chk-1218-biseo-dokdo', 'biseo', '유람이 21:45 독도 토너 v4 수정 검수 대기',
        '라운드랩 1025 독도 토너 200ml · 국내비서2 v4 수정 중 → 회신 시 검수',
        false, 0, '', ''),
      // ── @국내비서 — PC 크롬 · ajk15 블로그 + 멍냥이 제작·클립
      item('chk-1218-g1-flu', 'guknae1', '「어린이 독감 예방접종, 12월 지금 맞아도 늦지 않을까」 발행 (18:19 공개)',
        'blog.naver.com/ajk15/224521936611 · 검색 노출 실측 완료',
        true, kstTs(2026, 12, 18, 18, 24), 'guknae1', 'https://blog.naver.com/ajk15/224521936611'),
      item('chk-1218-g1-img5', 'guknae1', '이미지 최소 5장 이상 기준 적용',
        '정보성 글 공식 실사 + 요약 카드·비교표 + 지도 캡처 · 카드 하단 출처 여백 · 임시저장 검수 때 원본 풀샷',
        true, kstTs(2026, 12, 18, 21, 50), 'guknae1', ''),
      item('chk-1218-g1-ep08', 'guknae1', '멍냥이 EP.08 기제작분 인계 수령·보관',
        'meongnyangi-ep08-20261218-partial.zip (4.6MB) · MEMORY.md 반영 · 중복 제작 금지',
        true, kstTs(2026, 12, 18, 22, 35), 'guknae1', 'https://gofile.io/d/zmAKmObq'),
      // ── @국내비서2 — PC 크롬 · 밑줄쫙 블로그 + 유람이 클립
      item('chk-1218-g2-yuram03', 'guknae2', '유람이 03 정본 기준 반영',
        '6컷 유동 · 4항목 사전 조사 · 전체 제품 · 크기 고지 · 3D 화풍 고정 · 화장대 맞은편 침대 구조 · EP.01 v5 나레이션/자막 절대 불변',
        true, kstTs(2026, 12, 18, 23, 0), 'guknae2', 'https://drive.google.com/file/d/1NvGVyPZeXlxY6rtWeAmLdWsEv_yxEPdb/view'),
      item('chk-1218-g2-camou', 'guknae2', '유람이 11:30 탬버린즈 카모 6컷 v3 비축 확정',
        '돔형 버튼·가운데 토출구·2단 계단형 뚜껑·흰색 크림·얼굴/핑크 핀 일관성 최종 통과',
        true, kstTs(2026, 12, 18, 14, 12), 'haribo', ''),
      item('chk-1218-g2-ep08', 'guknae2', '멍냥이 EP.08 「치즈의 크리스마스 양말」 기제작분 제작·인계',
        '3D 스틸 cut1~3 + Aria 나레이션 line1~3 + CUT_TABLE·subs.ass·assemble.sh (I2V 미생성)',
        true, kstTs(2026, 12, 18, 22, 20), 'biseo', 'https://gofile.io/d/zmAKmObq'),
      item('chk-1218-g2-dokdo', 'guknae2', '유람이 21:45 독도 토너 v4 수정 진행 중',
        '라운드랩 1025 독도 토너 200ml · 6컷 · 한도 회복 후 I2V 조립 → 완성 영상 먼저 보고 후 업로드',
        false, 0, '', ''),
      // ── @국내비서3 — 통역관 유튜브 전담
      item('chk-1218-g3-read', 'guknae3', '「통역관」 08_유튜브_통역관 폴더 + 추가사항*.md 전부 열람',
        '추가사항은 번호별이 아니라 추가사항 전부 열람 · MEMORY.md 반영',
        true, kstTs(2026, 12, 18, 22, 45), 'user', ''),
      item('chk-1218-g3-titan', 'guknae3', '「통역관」 티탄전쟁 4편 「하늘이 뒤집힌 날, 티탄들이 무너졌다」 제작',
        'Muse 7일 동영상 한도로 대기 → 12/22~23 회복 후 재개',
        false, 0, '', '')
    ];
  }

  function seedUsage() {
    var out = {};
    var stamp = kstTs(2026, 12, 18, 23, 5);
    USAGE_ACCOUNTS.forEach(function (d) {
      out[d.id] = {
        id: d.id, status: d.status,
        remaining: (d.remaining === null || d.remaining === undefined) ? -1 : d.remaining,
        video: d.video || '', videoTone: d.videoTone || 'none',
        credit: d.credit || '', creditTone: d.creditTone || 'none',
        daily: d.daily || '', dailyTone: d.dailyTone || 'none',
        resetAt: d.resetAt || 0, note: d.note || '',
        updatedAt: stamp, updatedBy: d.updatedBy || 'user'
      };
      ['i2vRemain', 'i2vMax', 'weeklyRemain', 'tokenShort', 'resetShort'].forEach(function (k) {
        if (d[k] !== undefined) out[d.id][k] = d[k];
      });
    });
    return out;
  }

  // 12-18 기준 데이터로 보드 전체(작업 카드 · 지침서 · 자가 체크 · 사용량)를 교체한다
  function reseedAll() {
    var now = Date.now();

    var seedT = seedTasks();
    var keepT = {};
    seedT.forEach(function (t) { keepT[t.id] = true; });
    Object.keys(state.tasks).forEach(function (id) { if (!keepT[id]) { delete state.tasks[id]; dbRemove('tasks/' + id); } });
    seedT.forEach(function (t) { state.tasks[t.id] = t; dbSet('tasks/' + t.id, t); });

    var seedG = seedGuides();
    var keepG = {};
    seedG.forEach(function (g) { keepG[g.id] = true; });
    Object.keys(state.guides).forEach(function (id) { if (!keepG[id]) { delete state.guides[id]; dbRemove('guides/' + id); } });
    seedG.forEach(function (g) { state.guides[g.id] = g; dbSet('guides/' + g.id, g); });

    var seedC = seedChecks();
    var keepC = {};
    seedC.forEach(function (c) { keepC[c.id] = true; });
    Object.keys(state.checks).forEach(function (id) { if (!keepC[id]) { delete state.checks[id]; dbRemove('checks/' + id); } });
    seedC.forEach(function (c) { state.checks[c.id] = c; dbSet('checks/' + c.id, c); });

    var seedU = seedUsage();
    Object.keys(seedU).forEach(function (id) { state.usage[id] = seedU[id]; dbSet('usage/' + id, seedU[id]); });

    var meta = {
      ok: true, name: 'AI 팀 작업보드',
      basis: '2026-12-18 23:05 KST 최신 현황',
      createdAt: (state.meta && state.meta.createdAt) || now,
      updatedAt: now
    };
    state.meta = meta;
    dbSet('meta', meta);

    render();
  }

  /* ─────────────── 팀 PIN 잠금 · Firebase 동기화 ─────────────── */

  var fbApp = null, fbDb = null;
  var boardRef = null;
  var chatRef = null;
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

    var comp = document.getElementById('composer');
    if (comp) comp.open = false;   // 새 지시 작성 폼은 접힌 상태로 시작 (누르면 펼침)
    render();
    startUsageClock();
  }

  function teardownBoard() {
    if (boardRef) { try { boardRef.off(); } catch (e) {} boardRef = null; }
    if (chatRef) { try { chatRef.off(); } catch (e) {} chatRef = null; }
    if (usageTimer) { clearInterval(usageTimer); usageTimer = null; }
    state.tasks = {};
    state.guides = {};
    state.usage = {};
    state.checks = {};
    state.notes = {};
    state.meta = {};
    state.chat = [];
    state.chatLoaded = false;
    state.chatRoom = null;
    state.chatFilter = 'all';
    state.chatKind = 'general';
    state.chatReply = null;
    state.chatShowClosed = false;
    state.trends = null;
    state.trendsCat = 'economy';
    state.trendsPeriod = { economy: 'daily', beauty: 'daily', parenting: 'daily' };
    state.remoteLoaded = false;
    state.lastSync = null;
    state.openHandoff = null;
    state.openBody = {};
    state.editingGuide = null;
    state.sync = 'connecting';
    state.hideDone = true;
    state.showUsage = false;
    state.showChecks = false;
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

    // 💬 팀 채팅 — 같은 보안 경로 아래 /chat, 최근 100개만 구독
    chatRef = fbDb.ref(currentDbRoot + '/chat').limitToLast(CHAT_LIMIT);
    chatRef.on('value', function (snap) {
      handleChat(snap.val());
    }, function () {
      state.chatLoaded = true;
      renderChat();
      renderChatBadge();
    });
  }

  function detachDb() {
    if (boardRef) { try { boardRef.off(); } catch (e) {} boardRef = null; }
    if (chatRef) { try { chatRef.off(); } catch (e) {} chatRef = null; }
  }

  function handleRemote(root) {
    var remoteTasks = (root.tasks && typeof root.tasks === 'object') ? root.tasks : {};
    var remoteGuides = (root.guides && typeof root.guides === 'object') ? root.guides : {};
    var remoteUsage = (root.usage && typeof root.usage === 'object') ? root.usage : {};
    var remoteChecks = (root.checks && typeof root.checks === 'object') ? root.checks : {};
    var remoteNotes = (root.notes && typeof root.notes === 'object') ? root.notes : {};
    state.tasks = remoteTasks;
    state.guides = remoteGuides;
    state.usage = remoteUsage;
    state.checks = remoteChecks;
    state.notes = remoteNotes;
    state.meta = (root.meta && typeof root.meta === 'object') ? root.meta : {};
    state.trends = (root.trends && typeof root.trends === 'object') ? root.trends : null;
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

  function pendingFor(memberKey) {
    return taskListArray().filter(function (t) {
      return mkey(t.to) === memberKey && t.status !== 'done';
    }).length;
  }

  // 완료 카드 목록 · 24시간 이상 지난 완료 카드(일괄 정리 대상)
  function doneTasks() {
    return taskListArray().filter(function (t) { return t.status === 'done'; });
  }
  function doneCleanTargets() {
    var done = doneTasks();
    var cutoff = Date.now() - 24 * 3600 * 1000;
    var old = done.filter(function (t) {
      var ts = Number(t.doneAt || t.updatedAt || t.createdAt || 0);
      return ts > 0 && ts < cutoff;
    });
    return { done: done, old: old };
  }

  // 상단 1줄 요약 바 — I2V 잔여 컷(국내비서 1~4 합계) · 진행 · 대기 · 완료
  function i2vRemainTotal() {
    var total = 0, has = false;
    usageList().forEach(function (u) {
      var iv = i2vInfo(u);
      if (iv.has) { total += iv.remain; has = true; }
    });
    return has ? total : null;
  }

  function renderSummaryBar() {
    var el = $('summaryText');
    if (!el) return;
    var c = counts();
    var active = c.doing + c.review;
    var i2v = i2vRemainTotal();
    var parts = [];
    if (i2v !== null) parts.push('🔋 I2V 잔여 ' + i2v + '컷');
    parts.push('진행 ' + active);
    parts.push('대기 ' + c.wait);
    parts.push('완료 ' + c.done);
    el.textContent = state.remoteLoaded ? parts.join(' · ') : '불러오는 중…';
    el.title = state.remoteLoaded
      ? 'I2V 잔여 ' + (i2v === null ? '-' : i2v + '컷') + ' · 진행 ' + active + ' (진행중 ' + c.doing + ' · 검수중 ' + c.review + ') · 대기 ' + c.wait + ' · 완료 ' + c.done
      : '보드 데이터를 불러오는 중';
    var tg = $('usageToggle');
    if (tg) {
      tg.textContent = state.showUsage ? '접기 ▴' : '자세히 펼치기 ▾';
      tg.setAttribute('aria-expanded', state.showUsage ? 'true' : 'false');
    }
    var body = $('usageBody');
    if (body) body.hidden = !state.showUsage;
    var panel = $('usagePanel');
    if (panel) panel.classList.toggle('is-collapsed', !state.showUsage);
  }

  function renderCheckToggle() {
    var tg = $('checkToggle');
    if (!tg) return;
    tg.textContent = state.showChecks ? '접기 ▴' : '펼치기 ▾';
    tg.setAttribute('aria-expanded', state.showChecks ? 'true' : 'false');
    var body = $('checkBody');
    if (body) body.hidden = !state.showChecks;
    var panel = $('checkPanel');
    if (panel) panel.classList.toggle('is-collapsed', !state.showChecks);
  }

  function renderDoneTools() {
    var tg = $('doneToggle');
    var cl = $('doneClean');
    if (!tg) return;
    var info = doneCleanTargets();
    var n = info.done.length;
    tg.hidden = (n === 0);
    tg.textContent = state.hideDone ? '완료 ' + n + '건 보기' : '완료 숨기기';
    tg.classList.toggle('is-on', !state.hideDone);
    tg.setAttribute('aria-pressed', state.hideDone ? 'false' : 'true');
    if (cl) {
      cl.hidden = (n === 0);
      cl.textContent = '🧹 완료 카드 정리' + (info.old.length ? ' (' + info.old.length + ')' : '');
      cl.title = info.old.length
        ? '24시간 이상 지난 완료 카드 ' + info.old.length + '건을 정리합니다'
        : '24시간 지난 완료 카드가 없어 완료 카드 ' + n + '건을 정리합니다';
    }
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
    var mine = (mkey(t.to) === state.me);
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
      var def = (m.id === (mkey(t.to) === 'gpt' ? 'haribo' : 'gpt')) ? ' selected' : '';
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
        '<h3 class="card-title" title="' + esc(title) + '">' + esc(title) + '</h3>' +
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
      if (state.filterMember !== 'all' && mkey(t.to) !== state.filterMember) {
        // 내가 보낸 것도 보이게: 필터는 '받는 쪽' 기준이 원칙
        if (mkey(t.from) !== state.filterMember) return false;
      }
      if (state.filterStatus !== 'all') {
        if (t.status !== state.filterStatus) return false;
      } else if (state.hideDone && t.status === 'done') {
        // 기본 숨김 — 완료 카드는 지우지 않고 표시만 숨긴다
        return false;
      }
      return true;
    });

    var order = { wait: 0, doing: 1, review: 2, done: 3 };
    list.sort(function (a, b) {
      var d = (order[a.status] || 0) - (order[b.status] || 0);
      if (d) return d;
      return (b.updatedAt || 0) - (a.updatedAt || 0);
    });

    var hiddenDone = (state.filterStatus === 'all' && state.hideDone) ? doneTasks().length : 0;
    var title = state.filterMember === 'all' ? '전체 작업' : '@' + person(state.filterMember).name + ' 작업';
    if (state.filterStatus !== 'all') title += ' · ' + statusLabel(state.filterStatus);
    $('listTitle').textContent = title;
    $('listCount').textContent = list.length + '건';

    if (!list.length) {
      var onlyHidden = (hiddenDone && state.filterMember === 'all');
      $('taskList').innerHTML = '<div class="empty"><b>' + (onlyHidden ? '지금 할 일이 없습니다 — 완료 카드 ' + hiddenDone + '건만 있어요' : '조건에 맞는 작업이 없습니다') + '</b>' +
        (onlyHidden ? '<b>완료 ' + hiddenDone + '건 보기</b>를 누르면 완료 카드를 볼 수 있어요.' :
          (state.filterMember !== 'all' ? '@' + esc(person(state.filterMember).name) + '에게 온 작업이 아직 없어요. ' : '') +
          '위 <b>새 지시</b>에서 바로 하나 올려 보세요.') + '</div>';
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
      if (target !== 'all' && mkey(t.to) !== target) return false;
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
    var whoId = target === 'all' ? null : target;
    var cl = checksArray().filter(function (c) { return !whoId || mkey(c.who) === whoId; })
      .sort(function (a, b) { return (a.who || '').localeCompare(b.who || '') || (a.createdAt || 0) - (b.createdAt || 0); });
    if (cl.length) {
      lines.push('■ 오늘 자가 체크 항목 (' + todayYmd() + ') — 마치면 보드에서 내 항목을 직접 체크');
      cl.forEach(function (c) {
        lines.push('  [' + (c.done ? '완료' : '미완료') + '] @' + person(c.who).name + ' · ' + (c.title || '') + (c.done && c.doneAt ? ' (' + fmtTime(c.doneAt) + ')' : ''));
        if (isUrl(c.evidence)) lines.push('       증빙: ' + c.evidence);
      });
      lines.push('');
    }
    var ul = usageList().filter(function (u) { return !whoId || u.id === whoId; });
    if (ul.length) {
      lines.push('■ 사용량 · 한도 현황 (보드 카드 [✏️ 갱신]에서 직접 수정)');
      ul.forEach(function (u) {
        var lb = u.labels || {};
        lines.push('  - ' + u.name + ' [' + USAGE_STATUS[usageStatusKey(u)].label + '] ' + (lb.video || '영상(I2V)') + ': ' + (u.video || '-') +
          ' / ' + (lb.credit || '토큰·크레딧') + ': ' + (u.credit || '-') + ' / ' + (lb.daily || '일일 조회') + ': ' + (u.daily || '-'));
        if (u.note) lines.push('       비고: ' + u.note);
      });
      lines.push('');
    }
    lines.push('※ 처리 후 보드에서 ① 상태를 [진행중] → [검수중] 또는 [완료]로 바꾸고 결과 링크를 카드에 남기고,');
    lines.push('   ② ✅ 자가 완료 체크에서 내 항목을 누르고(완료 시각·체크한 이름 자동 기록), ③ 🔋 사용량·한도 카드의 [✏️ 갱신]으로 남은 한도·토큰을 적어 주세요.');
    lines.push('※ 다음 사람에게 넘길 때는 카드의 [↪ 다음 담당자]를 써 주세요. (보드를 못 여는 AI는 하리보·비서가 대신 체크합니다)');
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

  /* ─────────────── 🔋 AI 사용량 · 한도 — 렌더 · 갱신 (6인 · 3줄 지표) ─────────────── */

  var usageEditing = null;   // { id, status }
  var usageTimer = null;

  function toneKey(t) { return (t === 'ok' || t === 'warn' || t === 'limit' || t === 'none') ? t : 'none'; }

  // 기본값 위에 Firebase 저장값을 덮어쓴다(저장 안 한 계정은 기본값 그대로)
  function usageList() {
    return USAGE_ACCOUNTS.map(function (def) {
      var remote = state.usage[def.id] || {};
      var u = {};
      Object.keys(def).forEach(function (k) { u[k] = def[k]; });
      Object.keys(remote).forEach(function (k) {
        if (k === 'id' || k === 'name' || k === 'role' || k === 'labels') return;
        if (remote[k] !== undefined && remote[k] !== null) u[k] = remote[k];
      });
      u.id = def.id;
      u.name = def.name;
      u.role = def.role;
      u.labels = def.labels || { video: '영상(I2V) 한도', credit: '토큰·크레딧', daily: '일일 조회·한도' };
      return u;
    });
  }

  function hasPct(u) {
    if (u.remaining === null || u.remaining === undefined || u.remaining === '') return false;
    var n = Number(u.remaining);
    return isFinite(n) && n >= 0;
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

  function usageMetricHTML(label, text, tone) {
    var tk = toneKey(tone);
    var t = String(text || '').trim();
    if (!t) return '';
    return '<li class="um is-' + tk + '">' +
      '<span class="um-k">' + esc(label) + '</span>' +
      '<span class="um-v">' + esc(t) + '</span></li>';
  }

  function displayUpdater(id) {
    if (!id) return '';
    return id === 'user' ? '정규 님' : '@' + person(id).name;
  }

  // 리셋 짧은 표시 (M/D) — KST 기준
  function shortResetLabel(ts) {
    if (!ts) return '';
    var d = new Date(Number(ts) + 9 * 3600 * 1000);
    if (isNaN(d.getTime())) return '';
    return (d.getUTCMonth() + 1) + '/' + d.getUTCDate();
  }

  // I2V(영상) 잔여 컷 기준 게이지 정보 — i2vRemain/i2vMax가 없으면 I2V 기준 remaining(%)에서 환산
  function i2vInfo(u) {
    var maxN = Number(u.i2vMax);
    if (u.i2vMax === undefined || u.i2vMax === null || u.i2vMax === '' || !isFinite(maxN) || maxN <= 0) return { has: false };
    var m = Math.round(maxN);
    var remN = Number(u.i2vRemain);
    if (u.i2vRemain === undefined || u.i2vRemain === null || u.i2vRemain === '' || !isFinite(remN)) {
      var p0 = hasPct(u) ? Math.max(0, Math.min(100, Number(u.remaining))) : 0;
      remN = Math.round(p0 / 100 * m);
    }
    var r = Math.max(0, Math.min(m, Math.round(remN)));
    return { has: true, remain: r, max: m, pct: Math.round(r / m * 100) };
  }

  // 메인 게이지 바 아래 한 줄 요약 — 주간 무료 · 토큰 · 리셋 (I2V 게이지와 별도)
  function usageBriefLine(u) {
    var parts = [];
    if (u.weeklyRemain !== undefined && u.weeklyRemain !== null && u.weeklyRemain !== '' && isFinite(Number(u.weeklyRemain))) {
      parts.push('주간 ' + Math.round(Number(u.weeklyRemain)) + '% 남음');
    }
    if (u.tokenShort) parts.push('토큰 ' + String(u.tokenShort).trim());
    var rs = String(u.resetShort || '').trim() || shortResetLabel(u.resetAt);
    if (rs) parts.push('리셋 ' + rs);
    return parts.join(' · ');
  }

  function usageCardHTML(u) {
    var key = usageStatusKey(u);
    var st = USAGE_STATUS[key];
    var ri = resetInfo(u.resetAt);
    var lb = u.labels || {};
    var toggle = key === 'limit'
      ? '<button class="btn ghost sm" data-act="usage-ok" type="button">↻ 정상</button>'
      : '<button class="btn ghost sm" data-act="usage-limit" type="button">⛔ 한도</button>';
    var note = u.note
      ? '<p class="usage-note">' + esc(u.note) + '</p>'
      : '<p class="usage-note is-empty">비고 없음</p>';
    var metrics = usageMetricHTML(lb.video || '영상(I2V) 한도', u.video, u.videoTone) +
      usageMetricHTML(lb.credit || '토큰·크레딧', u.credit, u.creditTone) +
      usageMetricHTML(lb.daily || '일일 조회·한도', u.daily, u.dailyTone);

    var top = '<div class="usage-top">' +
        '<div class="usage-who"><b>' + esc(u.name) + '</b><span>' + esc(u.role || '') + '</span></div>' +
        '<span class="usage-badge is-' + key + '">' + st.mark + ' ' + esc(st.label) + '</span>' +
      '</div>';
    var moreBody = '<ul class="usage-metrics">' + (metrics || '<li class="um is-none"><span class="um-v">표시할 한도 정보 없음</span></li>') + '</ul>' +
        '<div class="usage-rows"><span class="usage-reset' + (ri.past ? ' is-past' : '') + '">' + esc(ri.text) + '</span></div>' +
        note +
        '<div class="usage-foot">' +
          '<span class="usage-time">' + (u.updatedAt ? fmtTime(u.updatedAt) + ' 갱신' + (u.updatedBy ? ' · ' + displayUpdater(u.updatedBy) : '') : '기본값') + '</span>' +
          toggle +
          '<button class="btn ghost sm" data-act="usage-edit" type="button">✏️ 갱신</button>' +
        '</div>';

    var iv = i2vInfo(u);
    if (iv.has) {
      var brief = usageBriefLine(u);
      return '' +
        '<article class="usage-card usage-card--i2v is-' + key + '" data-uid="' + esc(u.id) + '">' +
          top +
          '<div class="i2v-block">' +
            '<div class="i2v-head">' +
              '<span class="i2v-count"><b>남은 ' + iv.remain + '컷</b><span> / ' + iv.max + '컷</span></span>' +
              '<span class="i2v-pct">' + iv.pct + '%</span>' +
            '</div>' +
            '<div class="i2v-bar" role="img" aria-label="I2V 잔여 ' + iv.remain + '컷 / ' + iv.max + '컷 (' + iv.pct + '%)"><i style="width:' + iv.pct + '%"></i></div>' +
          '</div>' +
          (brief ? '<p class="usage-brief">' + esc(brief) + '</p>' : '') +
          '<details class="usage-more">' +
            '<summary>세부 보기</summary>' +
            '<div class="usage-more-body">' + moreBody + '</div>' +
          '</details>' +
        '</article>';
    }

    // 하리보·비서 — I2V 컷 수 없음: 핵심 1줄만 노출, 나머지 긴 정보는 세부 보기
    var keyLine = String(u.daily || '').trim();
    return '' +
      '<article class="usage-card usage-card--simple is-' + key + '" data-uid="' + esc(u.id) + '">' +
        top +
        (keyLine ? '<p class="usage-keyline" title="' + esc(keyLine) + '">' + esc(keyLine) + '</p>' : '') +
        '<details class="usage-more">' +
          '<summary>세부 보기</summary>' +
          '<div class="usage-more-body">' + moreBody + '</div>' +
        '</details>' +
      '</article>';
  }

  function renderUsage() {
    var grid = document.getElementById('usageGrid');
    if (!grid) return;
    var list = usageList();
    // 30초 시계·갱신으로 다시 그려도 펼쳐 둔 '세부 보기'는 그대로 유지
    var openMap = {};
    grid.querySelectorAll('.usage-card').forEach(function (card) {
      var det = card.querySelector('details.usage-more');
      if (det && det.open) openMap[card.getAttribute('data-uid')] = true;
    });
    grid.innerHTML = list.map(usageCardHTML).join('');
    grid.querySelectorAll('.usage-card').forEach(function (card) {
      var det = card.querySelector('details.usage-more');
      if (det && openMap[card.getAttribute('data-uid')]) det.open = true;
    });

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

  function fillToneSelect(sel, tone) {
    if (!sel) return;
    sel.innerHTML = ['ok', 'warn', 'limit', 'none'].map(function (k) {
      return '<option value="' + k + '">' + esc(TONE_LABEL[k]) + '</option>';
    }).join('');
    sel.value = toneKey(tone);
  }

  function openUsage(id) {
    var u = usageList().filter(function (x) { return x.id === id; })[0];
    if (!u) return;
    usageEditing = { id: id, status: usageStatusKey(u) };
    var lb = u.labels || {};
    var iv = i2vInfo(u);
    $('uId').value = id;
    $('uWho').textContent = u.name + ' · ' + (u.role || '') + ' — 고치고 저장하면 모든 기기에 바로 반영됩니다.';
    if ($('uRemainLabel')) {
      $('uRemainLabel').innerHTML = iv.has
        ? 'I2V 잔여율 <span class="opt">(0~100% · 게이지 바 기준)</span>'
        : '잔여율 <span class="opt">(비우면 ‘미입력’으로 표시)</span>';
    }
    $('uRemaining').value = iv.has ? String(iv.pct) : (hasPct(u) ? String(Math.round(Number(u.remaining))) : '');
    if ($('uWeeklyField')) $('uWeeklyField').hidden = !iv.has;
    if ($('uBriefField')) $('uBriefField').hidden = !iv.has;
    if (iv.has) {
      $('uWeeklyRemain').value = (u.weeklyRemain === undefined || u.weeklyRemain === null || u.weeklyRemain === '') ? '' : String(Math.round(Number(u.weeklyRemain)));
      $('uTokenShort').value = u.tokenShort || '';
      $('uResetShort').value = u.resetShort || shortResetLabel(u.resetAt);
    }
    $('uVideoLabel').textContent = lb.video || '영상(I2V) 한도';
    $('uCreditLabel').textContent = lb.credit || '토큰·크레딧';
    $('uDailyLabel').textContent = lb.daily || '일일 조회·한도';
    $('uVideo').value = u.video || '';
    $('uCredit').value = u.credit || '';
    $('uDaily').value = u.daily || '';
    fillToneSelect($('uVideoTone'), u.videoTone);
    fillToneSelect($('uCreditTone'), u.creditTone);
    fillToneSelect($('uDailyTone'), u.dailyTone);
    $('uReset').value = toLocalInput(u.resetAt);
    $('uNote').value = u.note || '';
    $('uBy').value = (u.updatedBy && PEOPLE[u.updatedBy]) ? u.updatedBy : state.me;
    $('uHint').textContent = u.updatedAt
      ? '마지막 갱신 ' + fmtFull(u.updatedAt) + (u.updatedBy && PEOPLE[u.updatedBy] ? ' · 갱신자 ' + displayUpdater(u.updatedBy) : '')
      : '아직 보드에서 저장한 적이 없는 기본값입니다.';
    paintUsageStatusPick();
    paintPctChips();
    $('usageModal').hidden = false;
  }

  function saveUsage() {
    if (!usageEditing) return;
    var id = usageEditing.id;
    var def = null, cur = null;
    USAGE_ACCOUNTS.forEach(function (d) { if (d.id === id) def = d; });
    usageList().forEach(function (x) { if (x.id === id) cur = x; });
    if (!def || !cur) return;
    var iv = i2vInfo(cur);

    var raw = String($('uRemaining').value).trim();
    var pct = null;
    if (raw !== '') {
      var n = Number(raw);
      if (!isFinite(n) || n < 0 || n > 100) { toast(iv.has ? 'I2V 잔여율은 0~100 사이 숫자로 넣어 주세요' : '잔여율은 0~100 사이 숫자로 넣어 주세요'); return; }
      pct = Math.round(n);
    }
    if (usageEditing.status === 'limit' && pct === null) pct = 0;

    var resetRaw = $('uReset').value;
    var resetAt = resetRaw ? new Date(resetRaw).getTime() : 0;
    if (resetRaw && isNaN(resetAt)) { toast('초기화 시각을 다시 확인해 주세요'); return; }

    var by = $('uBy').value || state.me;
    var obj = {
      id: id,
      status: usageEditing.status,
      remaining: pct === null ? -1 : pct,
      video: String($('uVideo').value).trim(),
      videoTone: toneKey($('uVideoTone').value),
      credit: String($('uCredit').value).trim(),
      creditTone: toneKey($('uCreditTone').value),
      daily: String($('uDaily').value).trim(),
      dailyTone: toneKey($('uDailyTone').value),
      resetAt: resetAt || 0,
      note: String($('uNote').value).trim(),
      updatedAt: Date.now(),
      updatedBy: by
    };

    if (iv.has) {
      // I2V 게이지 기준: remaining(%) = I2V 잔여율, i2vRemain = 환산한 남은 컷. 주간 무료 %는 weeklyRemain에 따로 저장
      obj.i2vMax = iv.max;
      obj.remaining = pct === null ? -1 : pct;
      obj.i2vRemain = pct === null ? 0 : Math.round(pct * iv.max / 100);
      var wrRaw = $('uWeeklyRemain') ? String($('uWeeklyRemain').value).trim() : '';
      if (wrRaw !== '') {
        var wr = Number(wrRaw);
        if (!isFinite(wr) || wr < 0 || wr > 100) { toast('주간 무료 잔여율은 0~100 사이 숫자로 넣어 주세요'); return; }
        obj.weeklyRemain = Math.round(wr);
      }
      obj.tokenShort = $('uTokenShort') ? String($('uTokenShort').value).trim() : (cur.tokenShort || '');
      var rsInput = $('uResetShort') ? String($('uResetShort').value).trim() : '';
      obj.resetShort = rsInput || shortResetLabel(resetAt);
    } else {
      ['i2vRemain', 'i2vMax', 'weeklyRemain', 'tokenShort', 'resetShort'].forEach(function (k) {
        if (cur[k] !== undefined) obj[k] = cur[k];
      });
    }

    state.usage[id] = obj;
    dbSet('usage/' + id, obj);
    $('usageModal').hidden = true;
    usageEditing = null;
    renderUsage();
    toast(def.name + ' 사용량을 저장했습니다 (' + displayUpdater(by) + ')');
  }

  // 카드의 한 번 탭 — 한도 표시 / 정상 복구
  function quickUsageStatus(id, status) {
    var u = usageList().filter(function (x) { return x.id === id; })[0];
    if (!u) return;
    var iv = i2vInfo(u);
    var obj = {};
    Object.keys(u).forEach(function (k) { obj[k] = u[k]; });
    var pct = hasPct(u) ? Math.round(Number(u.remaining)) : -1;
    if (status === 'limit') {
      pct = 0;
      if (iv.has) obj.i2vRemain = 0;
    } else if (pct === 0 && !iv.has) {
      pct = -1;
    }
    obj.id = id;
    obj.status = status;
    obj.remaining = pct;
    obj.videoTone = status === 'limit' ? 'limit' : (u.videoTone === 'limit' ? 'ok' : toneKey(u.videoTone));
    obj.updatedAt = Date.now();
    obj.updatedBy = state.me;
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

  /* ─────────────── ✅ 자가 완료 체크 — 렌더 · 토글 · 편집 ───────────────
     담당 AI가 자기 일을 마치면 스스로 체크한다 → 완료 시각 · 체크한 이름 자동 기록.
     증빙 링크 · 제목 · 상세는 ✏️ 모달에서 고친다. */

  var checkEditingId = null;
  var checkModalNew = false;

  function todayYmd(ts) {
    var d = new Date(ts || Date.now());
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }

  function checksArray() {
    return Object.keys(state.checks).map(function (k) { return state.checks[k]; })
      .filter(function (c) { return c && c.id; });
  }

  function checksFor(whoId) {
    return checksArray().filter(function (c) { return mkey(c.who) === whoId; })
      .sort(function (a, b) { return (a.createdAt || 0) - (b.createdAt || 0); });
  }

  function checkItemHTML(c) {
    var p = person(c.who);
    var evi = isUrl(c.evidence)
      ? '<a class="cm-evi" href="' + esc(c.evidence) + '" target="_blank" rel="noopener noreferrer">🔗 증빙</a>'
      : (c.evidence ? '<span class="cm-evi">🔗 ' + esc(c.evidence) + '</span>' : '');
    var meta = '<span class="cm-by">@' + esc(p.name) + '</span>' +
      (c.done
        ? '<span class="cm-done">✓ ' + fmtTime(c.doneAt) + ' 완료</span>' +
          (c.doneBy && PEOPLE[c.doneBy] ? '<span>체크 ' + displayUpdater(c.doneBy) + '</span>' : '')
        : '<span>미완료</span>') +
      evi;
    return '<li class="check-item' + (c.done ? ' is-done' : '') + '" data-cid="' + esc(c.id) + '">' +
      '<button class="check-box" data-act="check-toggle" type="button" role="checkbox" aria-checked="' + (c.done ? 'true' : 'false') + '" aria-label="' + esc(c.title || '할 일') + ' 완료 체크">' + (c.done ? '✓' : '') + '</button>' +
      '<div class="check-main">' +
        '<p class="check-title">' + esc(c.title || '') + '</p>' +
        (c.detail ? '<p class="check-detail">' + esc(c.detail) + '</p>' : '') +
        '<div class="check-meta">' + meta + '</div>' +
      '</div>' +
      '<button class="check-edit" data-act="check-edit" type="button" aria-label="항목 수정">✏️</button>' +
    '</li>';
  }

  function renderChecks() {
    var grid = document.getElementById('checkGrid');
    if (!grid) return;
    var all = checksArray();
    var sum = document.getElementById('checkSum');
    var upd = document.getElementById('checkUpdated');
    var dEl = document.getElementById('checkDate');
    if (dEl) dEl.textContent = todayYmd();
    if (!state.remoteLoaded) {
      grid.innerHTML = '<div class="empty"><b>자가 체크 항목을 불러오는 중…</b></div>';
      return;
    }
    var doneN = all.filter(function (c) { return c.done; }).length;
    if (sum) {
      sum.textContent = '완료 ' + doneN + ' / ' + all.length;
      sum.className = 'check-sum' + (all.length && doneN === all.length ? ' is-all' : '');
    }
    if (upd) {
      var last = 0;
      all.forEach(function (c) { if (c.updatedAt && c.updatedAt > last) last = c.updatedAt; });
      upd.textContent = last ? '최근 체크 ' + fmtTime(last) : '기본값 · 체크 전';
    }
    var core = ['haribo', 'biseo', 'guknae1', 'guknae2', 'guknae3'];
    var whoIds = core.slice();
    all.forEach(function (c) { var w = mkey(c.who); if (whoIds.indexOf(w) === -1) whoIds.push(w); });

    var html = whoIds.map(function (id) {
      var list = checksFor(id);
      if (!list.length && core.indexOf(id) === -1) return '';
      var p = person(id);
      var dn = list.filter(function (c) { return c.done; }).length;
      var mine = (state.me === id);
      return '<article class="check-card' + (list.length && dn === list.length ? ' is-all-done' : '') + (mine ? ' is-mine' : '') + '" data-who="' + esc(id) + '">' +
        '<div class="check-card-head"><b>@' + esc(p.name) + (mine ? ' ⭐' : '') + '</b><span class="cc-role">' + esc(p.role || '') + '</span>' +
        '<span class="cc-count">' + dn + '/' + list.length + ' 완료</span></div>' +
        (list.length
          ? '<ul class="check-list">' + list.map(checkItemHTML).join('') + '</ul>'
          : '<p class="check-empty">오늘 등록된 항목이 없습니다 — ＋ 오늘 할 일 추가로 올려 주세요.</p>') +
        '</article>';
    }).join('');
    grid.innerHTML = html || '<div class="empty"><b>오늘 등록된 자가 체크 항목이 없습니다</b>＋ 오늘 할 일 추가로 올려 주세요.</div>';
  }

  function toggleCheck(id) {
    var c = state.checks[id];
    if (!c) return;
    c.done = !c.done;
    if (c.done) { c.doneAt = Date.now(); c.doneBy = state.me; }
    else { delete c.doneAt; delete c.doneBy; }
    c.updatedAt = Date.now();
    dbSet('checks/' + id, c);
    renderChecks();
    toast(c.done
      ? '@' + person(c.who).name + ' 완료 체크 — ' + displayUpdater(state.me) + ' · ' + fmtTime(c.doneAt)
      : '@' + person(c.who).name + ' 완료 체크를 해제했습니다');
  }

  function openCheck(c) {
    checkModalNew = !c;
    checkEditingId = c ? c.id : null;
    $('cId').value = c ? c.id : '';
    $('cWho').value = c ? mkey(c.who) : (state.me === 'user' ? 'haribo' : state.me);
    $('cTitle').value = c ? (c.title || '') : '';
    $('cDetail').value = c ? (c.detail || '') : '';
    $('cEvidence').value = c ? (c.evidence || '') : '';
    $('cDone').checked = c ? !!c.done : false;
    $('checkModalTitle').textContent = c ? '✏️ 자가 체크 항목 수정' : '✅ 오늘 할 일 추가';
    $('btnCheckDelete').hidden = !c;
    $('cHint').textContent = c
      ? ((c.done ? '완료 ' + fmtTime(c.doneAt) + (c.doneBy && PEOPLE[c.doneBy] ? ' · 체크 ' + displayUpdater(c.doneBy) : '') : '미완료') + (c.updatedAt ? ' · 갱신 ' + fmtFull(c.updatedAt) : ''))
      : '담당 AI를 고르고 오늘 할 일을 적으면 보드에 바로 올라갑니다.';
    $('checkModal').hidden = false;
  }

  function saveCheck() {
    var who = mkey($('cWho').value);
    var title = $('cTitle').value.trim();
    var detail = $('cDetail').value.trim();
    var evidence = $('cEvidence').value.trim();
    var done = $('cDone').checked;
    if (!who) { toast('담당 AI를 골라 주세요'); $('cWho').focus(); return; }
    if (!title) { toast('오늘 할 일을 적어 주세요'); $('cTitle').focus(); return; }
    if (evidence && !isUrl(evidence)) { toast('증빙 링크는 https:// 로 시작해야 합니다'); $('cEvidence').focus(); return; }

    var c = checkEditingId ? state.checks[checkEditingId] : null;
    var now = Date.now();
    if (!c) {
      c = { id: 'chk' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), date: todayYmd(now), createdAt: now };
    }
    var wasDone = !!c.done;
    c.who = who;
    c.title = title;
    c.detail = detail;
    c.evidence = evidence;
    c.done = done;
    if (done) {
      if (!wasDone || !c.doneAt) { c.doneAt = now; c.doneBy = state.me; }
    } else {
      delete c.doneAt; delete c.doneBy;
    }
    c.updatedAt = now;
    state.checks[c.id] = c;
    dbSet('checks/' + c.id, c);
    $('checkModal').hidden = true;
    checkEditingId = null;
    renderChecks();
    toast(checkModalNew ? '오늘 할 일을 추가했습니다' : '자가 체크 항목을 저장했습니다');
  }

  function deleteCheck() {
    if (!checkEditingId) return;
    var c = state.checks[checkEditingId];
    if (!c) { $('checkModal').hidden = true; return; }
    var delId = checkEditingId;
    askConfirm('자가 체크 항목 삭제', '「' + (c.title || '이 항목') + '」을(를) 삭제합니다. 되돌릴 수 없습니다.').then(function (ok) {
      if (!ok) return;
      delete state.checks[delId];
      dbRemove('checks/' + delId);
      $('checkModal').hidden = true;
      checkEditingId = null;
      renderChecks();
      toast('삭제했습니다');
    });
  }

  function closeCheckModal() {
    $('checkModal').hidden = true;
    checkEditingId = null;
  }

  /* ─────────────── 💬 팀 채팅 — 실시간 티키타카 ───────────────
     Firebase RTDB /vault/{key}/board/chat · 최근 100개(limitToLast)만 구독.
     메시지·이름·미리보기는 전부 textContent로만 그린다(innerHTML 금지). */

  var CHAT_LIMIT = 100;
  var CHAT_MAX_LEN = 5000;
  var CHAT_KINDS = [
    { id: 'general', label: '일반', mark: '', cls: 'k-general' },
    { id: 'fix',     label: '수정요청', mark: '🔴', cls: 'k-fix' },
    { id: 'fixed',   label: '수정완료', mark: '🟡', cls: 'k-fixed' },
    { id: 'pass',    label: '통과(종료)', mark: '🟢', cls: 'k-pass' }
  ];

  // 💬 방(채널) — 메시지의 room 필드, 없으면 topic·내용으로 분류한다
  var CHAT_ROOMS = [
    { id: 'threads',  label: '스레드운영', color: '#6d3ee8', bg: '#f1ecff', bd: '#d5c8fa' },
    { id: 'blog',     label: '블로그',     color: '#1c6fd6', bg: '#e8f2ff', bd: '#bcd6fb' },
    { id: 'tongyeok', label: '통역관',     color: '#0b7f93', bg: '#e3f6f9', bd: '#b5e3ea' },
    { id: 'notice',   label: '공지',       color: '#8a5a00', bg: '#fff6e2', bd: '#f0dcae' },
    { id: 'test',     label: '테스트',     color: '#5c6675', bg: '#f1f3f7', bd: '#dfe3ec' },
    { id: 'general',  label: '일반',       color: '#6d7482', bg: '#f1f3f7', bd: '#dfe3ec' }
  ];
  var CHAT_ROOM_BY_ID = {};
  CHAT_ROOMS.forEach(function (r) { CHAT_ROOM_BY_ID[r.id] = r; });

  function chatRoomDef(id) {
    return CHAT_ROOM_BY_ID[id] || CHAT_ROOM_BY_ID.general;
  }

  function normalizeRoomId(v) {
    var s = String(v || '').trim();
    if (!s) return '';
    for (var i = 0; i < CHAT_ROOMS.length; i++) {
      if (CHAT_ROOMS[i].id === s || CHAT_ROOMS[i].label === s) return CHAT_ROOMS[i].id;
    }
    return '';
  }

  function roomIdFromTopic(tp) {
    tp = String(tp || '').trim();
    if (!tp) return '';
    if (tp.indexOf('스레드') !== -1 || tp.indexOf('스하리') !== -1 || tp.indexOf('홍보') !== -1) return 'threads';
    if (tp.indexOf('통역관') !== -1 || tp.indexOf('유튜브') !== -1) return 'tongyeok';
    if (tp.indexOf('공지') !== -1 || tp.indexOf('일정') !== -1) return 'notice';
    if (tp.indexOf('테스트') !== -1) return 'test';
    return 'blog'; // 블로그 검수·안건 기본
  }

  function chatKind(id) {
    for (var i = 0; i < CHAT_KINDS.length; i++) if (CHAT_KINDS[i].id === id) return CHAT_KINDS[i];
    return CHAT_KINDS[0];
  }

  function chatMsgTs(m) { return Number((m.createdAt || m.ts || 0)) || 0; }
  function chatKstDate(ts) { return new Date(Number(ts) + 9 * 3600 * 1000); }
  function chatDateKey(ts) {
    var d = chatKstDate(ts);
    return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate());
  }
  function chatDateLabel(ts) {
    var d = chatKstDate(ts);
    var wd = ['일', '월', '화', '수', '목', '금', '토'][d.getUTCDay()];
    return chatDateKey(ts) + ' ' + wd + '요일';
  }
  function chatClock(ts) {
    var d = chatKstDate(ts);
    return pad(d.getUTCHours()) + ':' + pad(d.getUTCMinutes());
  }
  function chatInRoom(m) { return state.chatRoom === 'all' || !state.chatRoom || m.room === state.chatRoom; }

  function handleChat(raw) {
    var obj = (raw && typeof raw === 'object') ? raw : {};
    var arr = Object.keys(obj).map(function (k) {
      var m = obj[k];
      if (!m || typeof m !== 'object') return null;
      if (!m.id) m.id = k;
      return m;
    }).filter(function (m) { return m && m.id && typeof m.text === 'string'; });
    // createdAt이 없는 메시지(ts만 있는 메시지)도 시간순으로 정렬되도록 통일
    arr.forEach(function (m) { m.createdAt = chatMsgTs(m); });
    arr.sort(function (a, b) {
      return a.createdAt - b.createdAt || String(a.id).localeCompare(String(b.id));
    });

    // 방(채널) 분류 — room 필드 → topic → (topic 없는 후속 메시지는 직전 메시지 방 상속, 3시간 이내)
    var prev = null;
    arr.forEach(function (m) {
      var r = normalizeRoomId(m.room);
      if (!r) r = roomIdFromTopic(m.topic);
      if (!r) {
        if (prev && (m.createdAt - prev.createdAt) <= 3 * 3600 * 1000) r = prev.room;
        else r = 'general';
      }
      m.room = r;
      prev = m;
    });

    state.chat = arr.slice(-CHAT_LIMIT);
    state.chatLoaded = true;

    // 기본 방 = 최근 활성 방 (전체보다 최근 대화방을 먼저 보여준다)
    var latestRoom = state.chat.length ? state.chat[state.chat.length - 1].room : 'general';
    if (state.chatRoom === null) {
      state.chatRoom = latestRoom;
    } else if (state.chatRoom !== 'all') {
      var still = false;
      state.chat.forEach(function (m) { if (m.room === state.chatRoom) still = true; });
      if (!still) state.chatRoom = latestRoom;
    }

    renderChat();
    renderChatBadge();
    if (isChatTabOpen()) markChatRead();
  }

  function isChatTabOpen() {
    var panel = $('tab-chat');
    return !!(panel && !panel.hidden);
  }

  function chatRoomsPresent() {
    var counts = {};
    state.chat.forEach(function (m) { var r = m.room || 'general'; counts[r] = (counts[r] || 0) + 1; });
    var out = [];
    CHAT_ROOMS.forEach(function (def) { if (counts[def.id]) out.push({ def: def, count: counts[def.id] }); });
    return out;
  }

  function chatTopics() {
    var seen = {}, out = [];
    for (var i = state.chat.length - 1; i >= 0; i--) {
      var tp = String(state.chat[i].topic || '').trim();
      if (!tp || seen[tp]) continue;
      seen[tp] = true;
      out.push(tp);
    }
    return out; // 최근 사용 순 (전체 방)
  }

  function chatTopicsInRoom() {
    var seen = {}, out = [];
    for (var i = state.chat.length - 1; i >= 0; i--) {
      if (!chatInRoom(state.chat[i])) continue;
      var tp = String(state.chat[i].topic || '').trim();
      if (!tp || seen[tp]) continue;
      seen[tp] = true;
      out.push(tp);
    }
    return out; // 현재 방의 안건 — 최근 사용 순
  }

  // 같은 안건의 마지막 상태 메시지(일반 제외)가 통과(종료)면 마감된 안건
  function chatTopicClosed(topic) {
    var last = null;
    state.chat.forEach(function (m) {
      if (String(m.topic || '').trim() !== topic) return;
      var k = m.kind || 'general';
      if (k !== 'general') last = k;
    });
    return last === 'pass';
  }

  // 마감(🟢 통과(종료))된 안건 목록 — 현재 방 기준 · 최근 순
  function chatClosedTopics() {
    var seen = {}, out = [];
    for (var i = state.chat.length - 1; i >= 0; i--) {
      if (!chatInRoom(state.chat[i])) continue;
      var tp = String(state.chat[i].topic || '').trim();
      if (!tp || seen[tp]) continue;
      seen[tp] = true;
      if (chatTopicClosed(tp)) out.push(tp);
    }
    return out;
  }

  function chatClosedInfo() {
    var topics = chatClosedTopics();
    var msgs = 0;
    state.chat.forEach(function (m) {
      if (!chatInRoom(m)) return;
      var tp = String(m.topic || '').trim();
      if (tp && topics.indexOf(tp) !== -1) msgs++;
    });
    return { topics: topics, count: topics.length, msgs: msgs };
  }

  function renderChatBadge() {
    var badge = $('chatBadge');
    if (!badge) return;
    var total = state.chat.length;
    var lastRead = parseInt(lsGet(LS.chatRead) || '0', 10) || 0;
    var unread = 0;
    state.chat.forEach(function (m) {
      if (m.createdAt > lastRead && mkey(m.from) !== state.me) unread++;
    });
    badge.textContent = String(unread > 0 ? unread : total);
    badge.classList.toggle('is-unread', unread > 0);
    badge.title = unread > 0
      ? ('안 읽은 메시지 ' + unread + '개 · 전체 ' + total + '개')
      : ('전체 메시지 ' + total + '개');
    var sum = $('chatSum');
    if (sum) {
      if (!state.chatLoaded) sum.textContent = '불러오는 중…';
      else sum.textContent = '메시지 ' + total + '개 · 방 ' + chatRoomsPresent().length + '개 · 안건 ' + chatTopics().length + '개';
    }
  }

  function markChatRead() {
    if (!state.chat.length) { renderChatBadge(); return; }
    var newest = 0;
    state.chat.forEach(function (m) { if (m.createdAt > newest) newest = m.createdAt; });
    var cur = parseInt(lsGet(LS.chatRead) || '0', 10) || 0;
    if (newest > cur) lsSet(LS.chatRead, String(newest));
    renderChatBadge();
  }

  function chatRoomChip(id, def, count) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'chat-room-chip room-' + id + (state.chatRoom === id ? ' is-on' : '');
    b.setAttribute('data-room', id);
    b.setAttribute('aria-pressed', state.chatRoom === id ? 'true' : 'false');
    var dot = document.createElement('span');
    dot.className = 'dot'; dot.setAttribute('aria-hidden', 'true');
    b.appendChild(dot);
    var lbl = document.createElement('span');
    lbl.className = 'lbl';
    lbl.textContent = def ? def.label : '전체';
    b.appendChild(lbl);
    var n = document.createElement('span');
    n.className = 'num';
    n.textContent = String(count);
    b.appendChild(n);
    return b;
  }

  function renderChatRooms() {
    var box = $('chatRooms');
    if (!box) return;
    box.textContent = '';
    if (state.chatRoom === null) state.chatRoom = 'all';
    box.appendChild(chatRoomChip('all', null, state.chat.length));
    chatRoomsPresent().forEach(function (p) {
      box.appendChild(chatRoomChip(p.def.id, p.def, p.count));
    });
  }

  function renderChatTopics() {
    var box = $('chatTopics');
    if (!box) return;
    box.textContent = '';
    var topics = chatTopicsInRoom();
    if (state.chatFilter !== 'all' && topics.indexOf(state.chatFilter) === -1) state.chatFilter = 'all';

    var roomMsgs = state.chat.filter(chatInRoom).length;
    var allBtn = document.createElement('button');
    allBtn.type = 'button';
    allBtn.className = 'chip chat-topic-chip' + (state.chatFilter === 'all' ? ' is-on' : '');
    allBtn.setAttribute('data-topic', 'all');
    allBtn.setAttribute('aria-pressed', state.chatFilter === 'all' ? 'true' : 'false');
    allBtn.textContent = '안건 전체 ';
    var allNum = document.createElement('span');
    allNum.className = 'num';
    allNum.textContent = String(roomMsgs);
    allBtn.appendChild(allNum);
    box.appendChild(allBtn);

    topics.forEach(function (tp) {
      var closed = chatTopicClosed(tp);
      var count = 0;
      state.chat.forEach(function (m) { if (chatInRoom(m) && String(m.topic || '').trim() === tp) count++; });
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip chat-topic-chip' + (state.chatFilter === tp ? ' is-on' : '') + (closed ? ' is-closed' : '');
      b.setAttribute('data-topic', tp);
      b.setAttribute('aria-pressed', state.chatFilter === tp ? 'true' : 'false');
      b.textContent = (closed ? '🟢 ' : '#') + tp + ' ';
      var n = document.createElement('span');
      n.className = 'num';
      n.textContent = String(count);
      b.appendChild(n);
      box.appendChild(b);
    });

    var note = $('chatClosedBanner');
    if (note) {
      if (state.chatFilter !== 'all' && chatTopicClosed(state.chatFilter)) {
        note.hidden = false;
        note.textContent = '🟢 「' + state.chatFilter + '」 안건은 통과(종료)로 마감됐어요.';
      } else {
        note.hidden = true;
        note.textContent = '';
      }
    }

    var cinfo = chatClosedInfo();
    var bar = $('chatCleanBar');
    var tgl = $('chatClosedToggle');
    var clr = $('chatClosedClear');
    if (bar) bar.hidden = cinfo.count === 0;
    if (tgl) {
      tgl.textContent = state.chatShowClosed ? '완료 숨김 ON' : ('완료 ' + cinfo.count + '개 보기');
      tgl.classList.toggle('is-on', state.chatShowClosed);
      tgl.setAttribute('aria-pressed', state.chatShowClosed ? 'true' : 'false');
      tgl.title = state.chatShowClosed ? '완료된 안건 숨기기' : '완료된 안건 펼쳐 보기';
    }
    if (clr) clr.title = '완료된 안건 ' + cinfo.count + '개(메시지 ' + cinfo.msgs + '건) 삭제';

    var dl = $('chatTopicList');
    if (dl) {
      dl.textContent = '';
      chatTopics().forEach(function (tp) {
        var o = document.createElement('option');
        o.value = tp;
        dl.appendChild(o);
      });
    }
  }

  function chatMsgEl(m) {
    var kind = chatKind(m.kind);
    var from = person(m.from);
    var toKey = m.to || 'all';
    var isMine = mkey(m.from) === state.me;
    var room = chatRoomDef(m.room || 'general');
    var wrap = document.createElement('div');
    wrap.className = 'chat-msg ' + kind.cls + ' room-' + room.id + (isMine ? ' is-mine' : '');
    wrap.setAttribute('data-cid', m.id);
    wrap.setAttribute('data-room', room.id);

    // 헤더 — 발신자 컬러 아바타 + 방 컬러 태그 + 안건/상태 배지 + 시각 + 액션
    var head = document.createElement('div');
    head.className = 'chat-msg-head';
    var av = document.createElement('span');
    av.className = 'chat-avatar';
    av.setAttribute('aria-hidden', 'true');
    av.style.background = from.color || '#6d7482';
    av.textContent = String(from.name || '?').slice(0, 1);
    head.appendChild(av);

    var main = document.createElement('div');
    main.className = 'chat-msg-main';
    var who = document.createElement('div');
    who.className = 'chat-who';
    var sender = document.createElement('span');
    sender.className = 'chat-sender';
    sender.style.color = from.color || '#3d4350';
    sender.textContent = '@' + from.name;
    who.appendChild(sender);
    var arrow = document.createElement('span');
    arrow.className = 'chat-arrow';
    arrow.textContent = '→';
    who.appendChild(arrow);
    var recv = document.createElement('span');
    recv.className = 'chat-receiver';
    recv.textContent = (toKey === 'all') ? '전체' : '@' + person(toKey).name;
    who.appendChild(recv);
    var t = document.createElement('span');
    t.className = 'chat-time';
    t.textContent = chatClock(m.createdAt);
    who.appendChild(t);
    main.appendChild(who);

    var tags = document.createElement('div');
    tags.className = 'chat-tags';
    var rtag = document.createElement('span');
    rtag.className = 'chat-room-tag room-' + room.id;
    rtag.textContent = '[' + room.label + ']';
    tags.appendChild(rtag);
    var tp = String(m.topic || '').trim();
    if (tp && tp !== room.label) {
      var tc = document.createElement('span');
      tc.className = 'chat-topic-badge';
      tc.textContent = '#' + tp;
      tags.appendChild(tc);
    }
    if (kind.id !== 'general') {
      var kb = document.createElement('span');
      kb.className = 'chat-kind ' + kind.cls;
      kb.textContent = kind.mark + ' ' + kind.label;
      tags.appendChild(kb);
    }
    main.appendChild(tags);
    head.appendChild(main);

    var acts = document.createElement('span');
    acts.className = 'chat-acts';
    var rb = document.createElement('button');
    rb.type = 'button'; rb.className = 'chat-act'; rb.setAttribute('data-chat-act', 'reply');
    rb.textContent = '↩ 답장';
    acts.appendChild(rb);
    var cp = document.createElement('button');
    cp.type = 'button'; cp.className = 'chat-act'; cp.setAttribute('data-chat-act', 'copy');
    cp.textContent = '📋 복사';
    acts.appendChild(cp);
    var del = document.createElement('button');
    del.type = 'button'; del.className = 'chat-act chat-del'; del.setAttribute('data-chat-act', 'delete');
    del.setAttribute('aria-label', '메시지 삭제'); del.textContent = '×';
    acts.appendChild(del);
    head.appendChild(acts);
    wrap.appendChild(head);

    if (m.replyTo) {
      var rq = document.createElement('div');
      rq.className = 'chat-quote';
      var who2 = m.replyFrom ? '@' + person(m.replyFrom).name : '앞 메시지';
      rq.textContent = '↩ ' + who2 + ': "' + String(m.replyPreview || '').slice(0, 60) + '"';
      wrap.appendChild(rq);
    }

    var bubble = document.createElement('div');
    bubble.className = 'chat-bubble';
    bubble.textContent = String(m.text);
    wrap.appendChild(bubble);
    return wrap;
  }

  function renderChat(forceScroll) {
    var log = $('chatLog');
    if (!log) return;
    renderChatRooms();
    renderChatTopics();
    var atBottom = (log.scrollHeight - log.scrollTop - log.clientHeight) < 70;
    log.textContent = '';

    if (!state.chatLoaded) {
      var loading = document.createElement('div');
      loading.className = 'chat-empty';
      loading.textContent = '메시지를 불러오는 중…';
      log.appendChild(loading);
      renderChatBadge();
      return;
    }

    var closedTopics = chatClosedTopics();
    var list = state.chat.filter(function (m) {
      if (!chatInRoom(m)) return false;
      if (state.chatFilter === 'all') {
        if (!state.chatShowClosed) {
          var tp0 = String(m.topic || '').trim();
          if (tp0 && closedTopics.indexOf(tp0) !== -1) return false;
        }
        return true;
      }
      return String(m.topic || '').trim() === state.chatFilter;
    });

    if (!list.length) {
      var empty = document.createElement('div');
      empty.className = 'chat-empty';
      if (state.chatFilter === 'all' && !state.chatShowClosed && closedTopics.length) {
        var cmsgs = chatClosedInfo().msgs;
        empty.textContent = '진행 중인 메시지가 없어요. 완료된 안건 ' + closedTopics.length + '개(메시지 ' + cmsgs + '건)는 「완료 ' + closedTopics.length + '개 보기」로 펼쳐 볼 수 있어요.';
      } else if (state.chatFilter !== 'all') {
        empty.textContent = '「' + state.chatFilter + '」 안건의 메시지가 없어요.';
      } else if (state.chatRoom && state.chatRoom !== 'all') {
        empty.textContent = '「' + chatRoomDef(state.chatRoom).label + '」 방에 메시지가 없어요.';
      } else {
        empty.textContent = '아직 메시지가 없어요. 첫 메시지를 남겨 보세요.';
      }
      log.appendChild(empty);
    } else {
      var frag = document.createDocumentFragment();
      var lastDay = '';
      list.forEach(function (m) {
        var dk = chatDateKey(m.createdAt);
        if (dk !== lastDay) {
          lastDay = dk;
          var sep = document.createElement('div');
          sep.className = 'chat-date-sep';
          var sp = document.createElement('span');
          sp.textContent = chatDateLabel(m.createdAt);
          sep.appendChild(sp);
          frag.appendChild(sep);
        }
        frag.appendChild(chatMsgEl(m));
      });
      log.appendChild(frag);
    }

    if (forceScroll || atBottom) log.scrollTop = log.scrollHeight;
    syncChatReplyBar();
    renderChatBadge();
  }

  function paintChatKinds() {
    var box = $('chatKinds');
    if (!box) return;
    box.querySelectorAll('.kchip').forEach(function (b) {
      var on = b.getAttribute('data-kind') === state.chatKind;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }

  function syncChatReplyBar() {
    var bar = $('chatReplyBar');
    var txt = $('chatReplyText');
    var inp = $('chatText');
    if (!bar || !txt) return;
    if (!state.chatReply) {
      bar.hidden = true;
      txt.textContent = '';
      if (inp) inp.setAttribute('placeholder', '짧은 메시지를 입력하세요 (Enter 전송 · Shift+Enter 줄바꿈)');
      return;
    }
    bar.hidden = false;
    txt.textContent = '↩ @' + person(state.chatReply.from).name + ': "' + state.chatReply.preview + '"';
    if (inp) inp.setAttribute('placeholder', '답장을 입력하세요 (Enter 전송 · Shift+Enter 줄바꿈)');
  }

  function updateChatCount() {
    var inp = $('chatText');
    var el = $('chatCount');
    if (!inp || !el) return;
    el.textContent = inp.value.length + '/' + CHAT_MAX_LEN;
    el.classList.toggle('is-near', inp.value.length >= CHAT_MAX_LEN - 40);
  }

  function startChatReply(cid) {
    var m = null;
    for (var i = 0; i < state.chat.length; i++) if (state.chat[i].id === cid) { m = state.chat[i]; break; }
    if (!m) return;
    var preview = String(m.text || '').replace(/\s+/g, ' ').trim();
    if (preview.length > 40) preview = preview.slice(0, 40) + '…';
    state.chatReply = { id: m.id, from: m.from, preview: preview };

    // 받는 사람: 상대가 나면 원래 받는 사람에게, 아니면 보낸 사람에게
    var fromKey = mkey(m.from);
    var target = (fromKey === state.me)
      ? ((m.to && m.to !== 'all') ? mkey(m.to) : 'all')
      : fromKey;
    if ($('chatTo')) $('chatTo').value = target;

    // 같은 안건으로 묶이도록 topic 자동 채움 + 필터 이동
    var tp = String(m.topic || '').trim();
    if (tp) {
      if ($('chatTopic')) $('chatTopic').value = tp;
      state.chatFilter = tp;
    }
    renderChat();
    syncChatReplyBar();
    var inp = $('chatText');
    if (inp) inp.focus();
  }

  function sendChat() {
    if (!fbDb || !currentDbRoot) { toast('연결을 확인해 주세요'); return; }
    var inp = $('chatText');
    var text = inp ? inp.value.trim() : '';
    if (!text) { toast('메시지를 입력해 주세요'); if (inp) inp.focus(); return; }
    if (text.length > CHAT_MAX_LEN) text = text.slice(0, CHAT_MAX_LEN);

    var from = $('chatFrom') ? mkey($('chatFrom').value) : state.me;
    if (!from || from === 'all') from = state.me;
    var to = $('chatTo') ? ($('chatTo').value || 'all') : 'all';
    var topic = $('chatTopic') ? $('chatTopic').value.trim().replace(/^#+/, '').slice(0, 30) : '';
    var kind = chatKind(state.chatKind).id;

    var room = topic ? roomIdFromTopic(topic) : '';
    if (!room) room = (state.chatRoom && state.chatRoom !== 'all') ? state.chatRoom : 'general';

    var chatBase = fbDb.ref(currentDbRoot + '/chat');
    var key = chatBase.push().key;
    var msg = {
      id: key, from: from, to: to, text: text,
      kind: kind, topic: topic, room: room, createdAt: Date.now()
    };
    if (state.chatReply) {
      msg.replyTo = state.chatReply.id;
      msg.replyFrom = state.chatReply.from;
      msg.replyPreview = state.chatReply.preview;
    }
    chatBase.child(key).set(msg).then(function () {
      toast('메시지를 보냈습니다');
    }).catch(function (err) {
      toast('전송 실패 — ' + (((err && err.code) === 'PERMISSION_DENIED') ? '권한이 없습니다' : '연결을 확인해 주세요'));
    });

    if (inp) inp.value = '';
    state.chatReply = null;
    state.chatKind = 'general';
    paintChatKinds();
    syncChatReplyBar();
    updateChatCount();
    state.chatFilter = topic || 'all';
    renderChat(true);
  }

  /* 🧹 완료 안건 삭제 — 🟢 통과(종료)된 topic 메시지들만 RTDB /chat/{id}에서 삭제 */
  function clearClosedChat() {
    if (!fbDb || !currentDbRoot) { toast('연결을 확인해 주세요'); return; }
    var info = chatClosedInfo();
    if (!info.count) { toast('완료된 안건이 없습니다'); return; }
    askConfirm('완료 안건 삭제', '완료된 안건 ' + info.count + '개(메시지 ' + info.msgs + '건)를 삭제할까요? 되돌릴 수 없어요.').then(function (ok) {
      if (!ok) return;
      var updates = {};
      info.topics.forEach(function (tp) {
        state.chat.forEach(function (m) {
          if (String(m.topic || '').trim() === tp) updates[m.id] = null;
        });
      });
      var ids = Object.keys(updates);
      if (!ids.length) { toast('삭제할 메시지가 없습니다'); return; }
      fbDb.ref(currentDbRoot + '/chat').update(updates).then(function () {
        toast('완료된 안건 ' + info.count + '개(메시지 ' + ids.length + '건)를 삭제했습니다');
        if (state.chatFilter !== 'all' && info.topics.indexOf(state.chatFilter) !== -1) {
          state.chatFilter = 'all';
          if ($('chatTopic')) $('chatTopic').value = '';
        }
        if (!chatClosedTopics().length) state.chatShowClosed = false;
        renderChat();
      }).catch(function (err) {
        toast('삭제 실패 — ' + (((err && err.code) === 'PERMISSION_DENIED') ? '권한이 없습니다' : '연결을 확인해 주세요'));
      });
    });
  }

  function deleteChat(cid) {
    askConfirm('메시지 삭제', '이 메시지를 지웁니다. 되돌릴 수 없습니다.').then(function (ok) {
      if (!ok) return;
      dbRemove('chat/' + cid);
      toast('메시지를 삭제했습니다');
    });
  }

  /* ─────────────── 🔥 홈판·트렌드 — 3개 블로그 글감 대시보드 ───────────────
     Firebase RTDB /vault/{key}/board/trends 를 board/value 구독으로 그대로 받아 그린다(추가 읽기 없음).
     구조: trends/{economy|beauty|parenting}/{homepanTop10, advisorDaily, advisorWeekly}
       · items: { "1": { rank, title|keyword, section?, keyword?, move?, delta?, note? } }
       · RTDB가 1부터 연속 정수 키를 배열로 돌려줄 수 있어 배열·객체 둘 다 받는다.
       · 수집 전 카테고리는 status: "pending" (+ message) → 빈 상태 안내(가짜 데이터 금지).
       · 모든 문자열은 esc()로만 그린다. */

  var TREND_CATS = [
    { id: 'economy',   chip: '경제 (말랑말랑)', blog: '말랑말랑경제', blogId: 'mbh3926',  collector: '국내비서2' },
    { id: 'beauty',    chip: '뷰티 (밑줄쫙)',   blog: '밑줄쫙',      blogId: 'slwl1260', collector: '국내비서2' },
    { id: 'parenting', chip: '육아 (아지트)',   blog: '아지트',      blogId: 'ajk15',    collector: '국내비서2' }
  ];

  function isTrendsTabOpen() {
    var panel = $('tab-trends');
    return !!(panel && !panel.hidden);
  }

  function trendCatDef(id) {
    for (var i = 0; i < TREND_CATS.length; i++) if (TREND_CATS[i].id === id) return TREND_CATS[i];
    return TREND_CATS[0];
  }

  function trendItems(container) {
    if (!container || typeof container !== 'object') return [];
    var raw = (container.items && typeof container.items === 'object') ? container.items : container;
    var arr = [];
    if (Array.isArray(raw)) {
      raw.forEach(function (it) { if (it && typeof it === 'object') arr.push(it); });
    } else {
      Object.keys(raw).forEach(function (k) {
        var it = raw[k];
        if (it && typeof it === 'object' && (it.title || it.keyword)) arr.push(it);
      });
    }
    arr = arr.filter(function (it) { return !!(it.title || it.keyword); });
    arr.sort(function (a, b) {
      return (Number(a.rank) || 999) - (Number(b.rank) || 999);
    });
    arr.forEach(function (it, i) { if (!it.rank) it.rank = i + 1; });
    return arr;
  }

  function trendMove(it) {
    var raw = String(it.move == null ? '' : it.move).trim();
    if (it.badge != null && String(it.badge).trim()) raw = String(it.badge).trim();
    var low = raw.toLowerCase();
    var d = Math.abs(Number(it.delta != null ? it.delta : it.change)) || 0;
    if (!raw) return null;
    if (low.indexOf('new') === 0) return { kind: 'new', label: 'new' };
    if (low === 'same' || low === 'none' || raw === '-' || raw === '–' || raw === '—') return { kind: 'same', label: '—' };
    var m = raw.match(/^([▲▼△▽+\-])\s*(\d+)/);
    if (m) {
      var n = Number(m[2]) || d || 1;
      var upK = (m[1] === '▲' || m[1] === '△' || m[1] === '+');
      return { kind: upK ? 'up' : 'down', label: (upK ? '▲' : '▼') + n };
    }
    if (low === 'up' || low === 'rise') return { kind: 'up', label: '▲' + (d || 1) };
    if (low === 'down' || low === 'fall') return { kind: 'down', label: '▼' + (d || 1) };
    var num = Number(raw);
    if (!isNaN(num) && num !== 0) return { kind: num > 0 ? 'up' : 'down', label: (num > 0 ? '▲' : '▼') + Math.abs(num) };
    return null;
  }

  function trendMoveHTML(it) {
    var mv = trendMove(it);
    if (!mv) return '';
    return '<span class="tmove is-' + mv.kind + '">' + esc(mv.label) + '</span>';
  }

  function trendCatReady(d) {
    if (!d || typeof d !== 'object' || d.status === 'pending') return false;
    return !!(trendItems(d.homepanTop10).length || trendItems(d.advisorDaily).length || trendItems(d.advisorWeekly).length);
  }

  function trendsReadyCount(tr) {
    if (!tr) return 0;
    var n = 0;
    TREND_CATS.forEach(function (c) { if (trendCatReady(tr[c.id])) n++; });
    return n;
  }

  function renderTrendsCats() {
    var box = $('trendCats');
    if (!box) return;
    var tr = state.trends || {};
    box.innerHTML = TREND_CATS.map(function (c) {
      var ready = trendCatReady(tr[c.id]);
      var on = state.trendsCat === c.id;
      return '<button type="button" class="chip trends-cat' + (on ? ' is-on' : '') + '" data-cat="' + c.id + '" aria-pressed="' + (on ? 'true' : 'false') + '">' +
        esc(c.chip) +
        '<span class="num' + (ready ? ' is-ready' : '') + '">' + (ready ? 'ON' : '대기') + '</span></button>';
    }).join('');
  }

  function trendHomepanHTML(hp) {
    var items = trendItems(hp);
    if (!items.length) return '<p class="trend-sec-empty">⏳ 대기 중 — 수집 후 자동 표시</p>';
    var rows = items.map(function (it) {
      var rank = Number(it.rank) || 1;
      var meta = [];
      if (it.section) meta.push('<span class="hometop-section">' + esc(it.section) + '</span>');
      if (it.keyword) meta.push('<span class="hometop-kw">＋ ' + esc(it.keyword) + '</span>');
      if (it.note) meta.push('<span class="hometop-note">※ ' + esc(it.note) + '</span>');
      return '<li class="hometop-item r' + rank + '">' +
        '<span class="hometop-rank">TOP ' + esc(rank) + '</span>' +
        '<div class="hometop-body">' +
          '<p class="hometop-title">' + esc(it.title || '') + '</p>' +
          (meta.length ? '<div class="hometop-meta">' + meta.join('') + '</div>' : '') +
        '</div></li>';
    }).join('');
    return '<ol class="hometop">' + rows + '</ol>';
  }

  function trendAdvisorHTML(adv) {
    var items = trendItems(adv);
    if (!items.length) return '<p class="trend-sec-empty">⏳ 대기 중 — 수집 후 자동 표시</p>';
    return '<ol class="advisor-list">' + items.map(function (it) {
      return '<li class="advisor-item">' +
        '<span class="advisor-rank">' + esc(Number(it.rank) || '') + '</span>' +
        '<span class="advisor-kw">' + esc(it.keyword || it.title || '') + '</span>' +
        trendMoveHTML(it) + '</li>';
    }).join('') + '</ol>';
  }

  function renderTrends() {
    if (!$('trendsPanel')) return;
    renderTrendsCats();
    var def = trendCatDef(state.trendsCat);
    var tr = state.trends;
    var cat = (tr && tr[def.id] && typeof tr[def.id] === 'object') ? tr[def.id] : null;
    var sum = $('trendsSum'), upd = $('trendsUpdated');
    var readyN = trendsReadyCount(tr);
    if (sum) sum.textContent = tr ? ('3개 블로그 중 ' + readyN + '개 수집') : (state.remoteLoaded ? '등록된 트렌드 없음' : '불러오는 중…');
    if (upd) upd.textContent = (tr && tr.updatedAt) ? ('전체 갱신 ' + fmtTime(tr.updatedAt)) : '';

    var body = $('trendBody');
    if (!body) return;
    var blog = (cat && cat.blog) || def.blog;
    var blogId = (cat && cat.blogId) || def.blogId;
    var hp = cat ? cat.homepanTop10 : null;
    var advD = cat ? cat.advisorDaily : null;
    var advW = cat ? cat.advisorWeekly : null;
    var hasAny = trendCatReady(cat) || !!(cat && cat.status !== 'pending' && (trendItems(hp).length || trendItems(advD).length || trendItems(advW).length));

    if (!hasAny) {
      var msg = (cat && (cat.message || cat.note)) ? String(cat.message || cat.note) : '대기 중 — 수집 후 자동 표시';
      body.innerHTML =
        '<div class="trend-card">' +
          '<header class="trend-blog-head">' +
            '<h3 class="trend-blog-name">' + esc(blog) + '<span class="trend-blog-id">' + esc(blogId) + '</span></h3>' +
            '<span class="trend-status is-pending">⏳ 대기 중</span>' +
          '</header>' +
          '<div class="trend-empty">' +
            '<div class="trend-empty-ico" aria-hidden="true">⏳</div>' +
            '<p class="trend-empty-title">' + esc(msg) + '</p>' +
            '<p class="trend-empty-desc">' + esc(blog) + '(' + esc(blogId) + ')의 <b>홈판 노출 TOP 10</b> · <b>Creator Advisor 인기유입검색어</b>는 아직 수집 전입니다.<br>수집 담당(' + esc((cat && cat.owner) || def.collector) + ')이 매일 오전·오후 갱신하면 이 화면에 자동으로 표시됩니다.</p>' +
          '</div>' +
        '</div>';
      return;
    }

    var period = state.trendsPeriod[def.id] === 'weekly' ? 'weekly' : 'daily';
    var adv = period === 'weekly' ? advW : advD;
    var advMeta = '';
    if (adv) {
      if (period === 'weekly') { if (adv.range) advMeta += esc(adv.range); }
      else if (adv.date) advMeta += esc(adv.date);
      if (adv.measuredAt) advMeta += (advMeta ? ' · ' : '') + esc(adv.measuredAt);
    }
    var hpMeta = hp && hp.updatedAt ? esc(hp.updatedAt) : '';
    var statusMeta = (adv && adv.measuredAt) ? adv.measuredAt : (hp && hp.updatedAt ? hp.updatedAt : '');

    body.innerHTML =
      '<div class="trend-card">' +
        '<header class="trend-blog-head">' +
          '<h3 class="trend-blog-name">' + esc(blog) + '<span class="trend-blog-id">' + esc(blogId) + '</span></h3>' +
          '<span class="trend-status is-ready">● 수집됨' + (statusMeta ? ' · ' + esc(statusMeta) : '') + '</span>' +
        '</header>' +

        '<section class="trend-sec" aria-label="홈판 노출 TOP 10">' +
          '<div class="trend-sec-head">' +
            '<h4 class="trend-sec-title">🏠 홈판 노출 TOP 10</h4>' +
            (hpMeta ? '<span class="trend-sec-meta">' + hpMeta + '</span>' : '') +
          '</div>' +
          trendHomepanHTML(hp) +
        '</section>' +

        '<section class="trend-sec" aria-label="Creator Advisor 인기유입검색어">' +
          '<div class="trend-sec-head">' +
            '<h4 class="trend-sec-title">📈 Creator Advisor 인기유입검색어</h4>' +
            '<div class="trend-period" role="group" aria-label="일간·주간 전환">' +
              '<button type="button" class="tperiod' + (period === 'daily' ? ' is-on' : '') + '" data-period="daily" aria-pressed="' + (period === 'daily' ? 'true' : 'false') + '">일간 TOP 20</button>' +
              '<button type="button" class="tperiod' + (period === 'weekly' ? ' is-on' : '') + '" data-period="weekly" aria-pressed="' + (period === 'weekly' ? 'true' : 'false') + '">주간 TOP 20</button>' +
            '</div>' +
          '</div>' +
          (advMeta ? '<p class="trend-sec-note">' + advMeta + '</p>' : '') +
          trendAdvisorHTML(adv) +
          (adv && adv.note ? '<p class="trend-sec-note">※ ' + esc(adv.note) + '</p>' : '') +
        '</section>' +
      '</div>';
  }

  function render() {
    renderUsage();
    renderUsageMemos();
    renderChecks();
    renderStats();
    renderSummaryBar();
    renderCheckToggle();
    renderChips();
    renderTasks();
    renderDoneTools();
    renderGuides();
    renderGuideTables();
    renderPaste();
    $('myNameLabel').textContent = '@' + person(state.me).name;
    var cf = $('chatFrom');
    if (cf && cf.value !== state.me) cf.value = state.me;
    renderChatBadge();
    if (isChatTabOpen()) renderChat();
    if (isTrendsTabOpen()) renderTrends();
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
    lines.push('그리고 ✅ 자가 완료 체크에서 내 항목을 눌러 완료를 체크하고, 🔋 AI 사용량·한도 카드의 [✏️ 갱신]으로 남은 한도·토큰을 적어 주세요.');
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

    $('cWho').innerHTML = toOpts;
    $('uBy').innerHTML = [USER].concat(MEMBERS).map(function (p) {
      return '<option value="' + p.id + '">' + esc(p.name) + (p.id === 'user' ? ' (본인)' : ' · ' + esc(p.role)) + '</option>';
    }).join('');

    // 💬 팀 채팅 — 보내는 사람(내 이름 연동) · 받는 사람(전체/특정 AI/정규 님)
    $('chatFrom').innerHTML = [USER].concat(MEMBERS).map(function (p) {
      return '<option value="' + p.id + '">@' + esc(p.name) + (p.id === 'user' ? ' (본인)' : ' · ' + esc(p.role)) + '</option>';
    }).join('');
    $('chatFrom').value = state.me;
    $('chatTo').innerHTML = '<option value="all">전체 (모든 팀원)</option>' + MEMBERS.map(function (m) {
      return '<option value="' + m.id + '">@' + esc(m.name) + ' · ' + esc(m.role) + '</option>';
    }).join('') + '<option value="user">@정규 님 · 대표</option>';
    $('chatTo').value = 'all';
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
        $('tab-chat').hidden = tab !== 'chat';
        $('tab-trends').hidden = tab !== 'trends';
        if (tab === 'guide') updatePasteBox();
        if (tab === 'chat') { renderChat(true); markChatRead(); }
        if (tab === 'trends') renderTrends();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    });

    // 🔥 홈판·트렌드 — 블로그 필터 칩 · 일간/주간 전환 (이벤트 위임)
    $('trendCats').addEventListener('click', function (e) {
      var chip = e.target.closest('.trends-cat');
      if (!chip) return;
      state.trendsCat = chip.getAttribute('data-cat') || 'economy';
      renderTrends();
    });
    $('trendBody').addEventListener('click', function (e) {
      var btn = e.target.closest('.tperiod');
      if (!btn) return;
      var per = btn.getAttribute('data-period') === 'weekly' ? 'weekly' : 'daily';
      state.trendsPeriod[state.trendsCat] = per;
      renderTrends();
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
      if (state.filterStatus === 'done' && state.hideDone) state.hideDone = false;
      renderChips();
      renderTasks();
      renderDoneTools();
    });

    // ⚡ 1안 — 상단 요약 바 펼치기 · 자가 체크 펼치기 · 완료 N건 보기/숨기기 · 완료 카드 정리
    $('usageToggle').addEventListener('click', function () {
      state.showUsage = !state.showUsage;
      // 펼치면 기존 사용량 카드와 지원 AI 메모 목록을 함께 보여 준다
      if (state.showUsage) {
        var memo = $('usageMemoBox');
        if (memo) memo.open = true;
      }
      renderSummaryBar();
    });
    $('checkToggle').addEventListener('click', function () {
      state.showChecks = !state.showChecks;
      renderCheckToggle();
    });
    $('doneToggle').addEventListener('click', function () {
      state.hideDone = !state.hideDone;
      if (state.hideDone && state.filterStatus === 'done') state.filterStatus = 'all';
      renderChips();
      renderTasks();
      renderDoneTools();
    });
    $('doneClean').addEventListener('click', function () {
      var info = doneCleanTargets();
      if (!info.done.length) { toast('정리할 완료 카드가 없습니다'); return; }
      var targets = info.old.length ? info.old : info.done;
      var msg = info.old.length
        ? '완료 카드 ' + info.done.length + '건 중 24시간 이상 지난 완료 카드 ' + info.old.length + '건을 Firebase에서 지웁니다. 되돌릴 수 없습니다.'
        : '24시간 이상 지난 완료 카드는 없습니다. 완료 카드 ' + info.done.length + '건을 Firebase에서 지웁니다. 되돌릴 수 없습니다.';
      askConfirm('완료 카드 정리', msg).then(function (ok) {
        if (!ok) return;
        targets.forEach(function (t) { removeTask(t.id); });
        toast('완료 카드 ' + targets.length + '건을 정리했습니다');
      });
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

      // 설명 글줄임 — 본문을 누르면 펼침/접힘 (기존 '더 보기' 버튼과 같은 동작)
      if (e.target.closest('.card-body')) {
        state.openBody[id] = !state.openBody[id];
        renderTasks();
        return;
      }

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

    // 💬 팀 채팅 — 전송·답장·안건 필터·상태 배지
    $('chatForm').addEventListener('submit', function (e) { e.preventDefault(); sendChat(); });
    $('chatText').addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' || e.shiftKey) return;
      if (e.isComposing || e.keyCode === 229) return; // 한글 입력 조합 중 Enter는 글자 확정만
      e.preventDefault();
      sendChat();
    });
    $('chatText').addEventListener('input', updateChatCount);
    $('chatClosedToggle').addEventListener('click', function () {
      state.chatShowClosed = !state.chatShowClosed;
      renderChat();
    });
    $('chatClosedClear').addEventListener('click', clearClosedChat);
    $('chatFrom').addEventListener('change', function () {
      state.me = mkey($('chatFrom').value) || state.me;
      lsSet(LS.me, state.me);
      render();
      renderChat();
      toast('내 이름을 ' + person(state.me).name + '(으)로 바꿨습니다');
    });
    $('chatKinds').addEventListener('click', function (e) {
      var b = e.target.closest('.kchip');
      if (!b) return;
      state.chatKind = chatKind(b.getAttribute('data-kind')).id;
      paintChatKinds();
    });
    $('chatRooms').addEventListener('click', function (e) {
      var b = e.target.closest('[data-room]');
      if (!b) return;
      state.chatRoom = b.getAttribute('data-room');
      state.chatFilter = 'all';
      if ($('chatTopic')) $('chatTopic').value = '';
      renderChat(true);
    });
    $('chatTopics').addEventListener('click', function (e) {
      var b = e.target.closest('[data-topic]');
      if (!b) return;
      var tp = b.getAttribute('data-topic');
      state.chatFilter = tp;
      if ($('chatTopic')) $('chatTopic').value = (tp === 'all') ? '' : tp;
      renderChat(true);
    });
    $('chatLog').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-chat-act]');
      var msgEl = e.target.closest('.chat-msg');
      if (!btn || !msgEl) return;
      var cid = msgEl.getAttribute('data-cid');
      var act = btn.getAttribute('data-chat-act');
      if (act === 'reply') startChatReply(cid);
      else if (act === 'delete') deleteChat(cid);
      else if (act === 'copy') {
        var m = null;
        for (var i = 0; i < state.chat.length; i++) if (state.chat[i].id === cid) { m = state.chat[i]; break; }
        if (m) copyText(String(m.text || ''), '메시지를 복사했습니다');
      }
    });
    $('chatReplyCancel').addEventListener('click', function () {
      state.chatReply = null;
      syncChatReplyBar();
      var inp = $('chatText');
      if (inp) inp.focus();
    });
    paintChatKinds();
    updateChatCount();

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
    // ✅ 자가 완료 체크
    $('checkGrid').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-act]');
      var item = e.target.closest('.check-item');
      if (!btn || !item) return;
      var cid = item.getAttribute('data-cid');
      var act = btn.getAttribute('data-act');
      if (act === 'check-toggle') toggleCheck(cid);
      else if (act === 'check-edit') { var cc = state.checks[cid]; if (cc) openCheck(cc); }
    });
    $('btnAddCheck').addEventListener('click', function () { openCheck(null); });
    $('btnCheckClose').addEventListener('click', closeCheckModal);
    $('btnCheckCancel').addEventListener('click', closeCheckModal);
    $('btnCheckSave').addEventListener('click', saveCheck);
    $('btnCheckDelete').addEventListener('click', deleteCheck);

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
    $('uReset').addEventListener('change', function () {
      if (!usageEditing || !$('uResetShort')) return;
      var u = usageList().filter(function (x) { return x.id === usageEditing.id; })[0];
      if (!u || !i2vInfo(u).has) return;
      var oldShort = u.resetShort || shortResetLabel(u.resetAt);
      var curVal = $('uResetShort').value.trim();
      if (!curVal || curVal === oldShort) {
        var raw = $('uReset').value;
        $('uResetShort').value = raw ? shortResetLabel(new Date(raw).getTime()) : '';
      }
    });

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
      if ($('chatFrom')) $('chatFrom').value = state.me;
      render();
      renderChat();
      toast('내 이름을 ' + person(state.me).name + '(으)로 바꿨습니다');
    });
    $('btnReseed').addEventListener('click', function () {
      askConfirm('12-18 최신 데이터로 복구', '12-18(금) 23:05 KST 기준 작업 카드 13장 · 지침서 10장 · 자가 체크 19항목 · 사용량 6인으로 보드를 교체합니다. 이전 작업 카드·자가 체크 항목은 지워지고 12-18 기준 데이터로 덮어씁니다.').then(function (ok) {
        if (!ok) return;
        reseedAll();
        toast('12-18 최신 데이터로 복구했습니다');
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
    ['settingsModal', 'editModal', 'usageModal', 'checkModal'].forEach(function (id) {
      $(id).addEventListener('click', function (e) {
        if (e.target !== $(id)) return;
        $(id).hidden = true;
        if (id === 'usageModal') usageEditing = null;
        if (id === 'checkModal') checkEditingId = null;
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
      var chm = document.getElementById('checkModal');
      if (cm && !cm.hidden) { closeConfirm(false); return; }
      if (sm && !sm.hidden) { sm.hidden = true; return; }
      if (em && !em.hidden) { em.hidden = true; return; }
      if (um && !um.hidden) { um.hidden = true; usageEditing = null; return; }
      if (chm && !chm.hidden) { chm.hidden = true; checkEditingId = null; }
    });
  }

  var editingId = null;

  function openEdit(t) {
    editingId = t.id;
    $('eId').value = t.id;
    $('eTitle').value = t.title || '';
    $('eFrom').value = mkey(t.from);
    $('eTo').value = mkey(t.to);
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
    checks: checksArray,
    trends: function () { return state.trends; },
    seeds: function () { return { tasks: seedTasks(), guides: seedGuides(), checks: seedChecks(), usage: seedUsage() }; },
    state: state
  };
})();
