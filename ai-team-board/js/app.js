/* ═══════════════════════════════════════════════════════════
   AI 팀 공통 작업보드 — app.js
   로컬 모드(localStorage) ↔ Firebase Realtime Database 실시간 동기화
   ═══════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  /* ─────────────── 기본 정의 ─────────────── */

  var BOARD_URL = 'https://slwl120001-arch.github.io/ai-team-board/';
  var DB_ROOT = 'board';

  // 기본 Realtime Database — 이 주소가 있으면 방문자는 아무것도 넣지 않아도 자동으로 실시간 연결됩니다.
  // (설정에서 '연결 해제'를 누르면 이 브라우저는 로컬 모드로 남습니다.)
  var DEFAULT_FB = 'https://ai-team-board-live-default-rtdb.asia-southeast1.firebasedatabase.app';

  var LS = {
    tasks: 'atb.v1.tasks',
    guides: 'atb.v1.guides',
    fb: 'atb.v1.fbUrl',
    fbOff: 'atb.v1.fbOff',
    me: 'atb.v1.me',
    seeded: 'atb.v1.seeded'
  };

  var USER = { id: 'user', name: '정규 님', role: '대표', detail: '직접 지시 · 최종 결정', color: '#15171c' };

  var MEMBERS = [
    { id: 'haribo',  name: '하리보',   role: '총괄',                 detail: '전체 방향 · 지시 · 최종 확인', color: '#E8590C' },
    { id: 'biseo',   name: '비서',     role: '일 분배 · 보조 총괄',  detail: '하리보 지시 분배 · 보고 취합',  color: '#7048E8' },
    { id: 'guknae1', name: '국내비서', role: '블로그 ajk15 · 클립 · 인스타 · 유튜브', detail: '제작 · 발행', color: '#1C7ED6' },
    { id: 'guknae2', name: '국내비서2', role: '블로그 slwl1260 · 클립 · 인스타 · 유튜브', detail: '제작 · 발행', color: '#0C8599' },
    { id: 'guknae3', name: '국내비서3', role: '유튜브 (통역관 등)', detail: '영상 제작 · 게시', color: '#1098AD' },
    { id: 'kiring',  name: '키링',     role: '블로그 · 스레드 루틴 · 서이추', detail: '루틴 수행', color: '#C2255C' },
    { id: 'bui',     name: '부이',     role: '고화질 이미지 제작 (필요 시)', detail: '이미지 전담', color: '#F08C00' },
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
    '인스타 @jellypapa (치즈의 하루)',
    '유튜브 조선 야담',
    '유튜브 통역관',
    '틱톡 @dispute_file',
    '네이버 클립',
    '스레드',
    '운영 · 공통'
  ];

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
    filterMember: 'all',
    filterStatus: 'all',
    me: 'haribo',
    fb: null,
    sync: 'local',    // local | connecting | live | error
    lastSync: null,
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

  /* ─────────────── 샘플 데이터 ─────────────── */

  function seedTasks() {
    var now = Date.now();
    var M = 60000;
    return [
      {
        id: 'seed-claude-guknae3', from: 'claude', to: 'guknae3',
        track: '트랙② 클로드 → 국내비서3 (영상 제작·게시)',
        title: '「통역관」 EP.07 메두사 4컷 · I2V 프롬프트',
        body: '「통역관」 EP.07(메두사) 4컷 I2V 프롬프트와 자막 대본 넘깁니다.\n· 컷마다 첫 정지 화면은 전부 트림 — 3초 안에 움직임이 들어오게\n· 자막은 컷당 2줄 이내, 마지막 컷은 로고 2초 고정\n· 인물 얼굴은 컷마다 같은 얼굴로 고정 (뒤로 갈수록 늙지 않게)',
        link: '', status: 'doing',
        createdAt: now - 95 * M, updatedAt: now - 22 * M
      },
      {
        id: 'seed-haribo-guknae1', from: 'haribo', to: 'guknae1',
        track: '인스타 @jellypapa (치즈의 하루)',
        title: '「치즈의 하루」 EP.05 · 11:00 발행',
        body: 'EP.05는 101호 현관 장면으로 갑니다.\n· 치즈 외형·3마리 크기 비율 고정, 행동자막은 해요체 1줄\n· I2V 첫 정지컷 삭제 후 11:00 인스타 릴스 + ajk15 클립 동시 게시\n· 발행 끝나면 라이브 URL 회신해 주세요',
        link: 'https://www.instagram.com/jellypapa/',
        status: 'wait',
        createdAt: now - 40 * M, updatedAt: now - 40 * M
      },
      {
        id: 'seed-haribo-biseo', from: 'haribo', to: 'biseo',
        track: '트랙④ 하리보 → 비서 → 국내비서2 (slwl1260)',
        title: '「밑줄쫙」 3편 체제 전환 지시',
        body: '오늘부터 「밑줄쫙」은 아침·점심·저녁 3편 체제입니다.\n· 국내비서2에 발행 시간표(09:30 · 13:00 · 19:30)와 1등 고정 3대 제목 공식 다시 내려보내기\n· 오늘 첫 회차 발행 확인까지 챙겨서 보고\n· 3편 다 쇼핑커넥트 링크 정상 동작 확인',
        link: 'https://blog.naver.com/slwl1260',
        status: 'wait',
        createdAt: now - 150 * M, updatedAt: now - 130 * M
      },
      {
        id: 'seed-gemini-haribo', from: 'gemini', to: 'haribo',
        track: '공통 · 정보수집',
        title: '주간 트렌드 정보수집 리포트 (12-16)',
        body: '이번 주 숏폼·블로그 상위 트렌드 12건 정리했습니다.\n· 사극 경쟁 채널 3곳 신규 진입 (유튜브·틱톡)\n· 「밑줄쫙」 축에서 겨울 각질 케어 키워드 급상승\n· 원문 링크는 리포트 본문에 모두 첨부',
        link: '', status: 'done',
        createdAt: now - 320 * M, updatedAt: now - 70 * M, doneAt: now - 70 * M
      },
      {
        id: 'seed-guknae2-gpt', from: 'guknae2', to: 'gpt',
        track: '공통 · 검수',
        title: '「밑줄쫙」 3편 검수 요청',
        body: '오늘 3편(아침·점심·저녁) 초안 검수 요청합니다.\n· 오타 · 미기입 · 미링크 전수 확인\n· 쇼핑커넥트 링크 2건 정상 동작 여부\n· 이미지 출처 표기 누락 없는지\n결함 있으면 카드에 한 줄씩 달아 주세요.',
        link: 'https://blog.naver.com/slwl1260',
        status: 'review',
        createdAt: now - 60 * M, updatedAt: now - 12 * M
      },
      {
        id: 'seed-kiring-biseo', from: 'kiring', to: 'biseo',
        track: '트랙① 키링 루틴 (블로그 · 스레드 · 서이추)',
        title: '스레드 루틴 · 서이추 결과 보고',
        body: '오늘 스레드 3건 발행, 서이추 12건 상호 완료했습니다. 답글은 15~30자 1줄 규칙 유지.\n내일은 블로그 루틴 2편으로 넘어갑니다.',
        link: '', status: 'done',
        createdAt: now - 260 * M, updatedAt: now - 180 * M, doneAt: now - 180 * M
      }
    ];
  }

  function seedGuides() {
    return [
      {
        id: 'g-yadam', name: '「조선 야담」 유튜브 · 틱톡', owner: '@국내비서2 · @비서',
        url: '',
        rules: [
          '내레이션 + 배역 대사 시네마틱, 회차 45~55초',
          'I2V 첫 정지 화면·정지 구간 무조건 트림',
          '12:00 · 19:00 유튜브·틱톡 동시 업로드, 예약 URL 회신'
        ]
      },
      {
        id: 'g-cheese', name: '「치즈의 하루」 인스타 @jellypapa', owner: '@국내비서',
        url: 'https://www.instagram.com/jellypapa/',
        rules: [
          '치즈 외형 고정 · 해요체 행동자막 1줄',
          '101 · 201 · 301호 세계관, 전 품목 소품 연동',
          '11:00 · 17:00 2편, 같은 영상 ajk15 클립 동시 게시'
        ]
      },
      {
        id: 'g-under', name: '「밑줄쫙」 블로그 slwl1260', owner: '@국내비서2',
        url: 'https://blog.naver.com/slwl1260',
        rules: [
          '뷰티 · 패션 · 신상템 단일 축 유지',
          '1등 고정 3대 제목 공식 · 탈양산형 4대 규칙',
          '하루 발행 시간표 준수, 쇼핑커넥트 링크 동작 확인'
        ]
      },
      {
        id: 'g-ajk15', name: '「먹고 노는 데이터연구소」 블로그 ajk15', owner: '@국내비서',
        url: 'https://blog.naver.com/ajk15',
        rules: [
          '구어체 · 짧은 줄바꿈 · 손글씨체 · 가운데 정렬',
          'AI 생성 이미지·외국인 인물 사진 금지, 출처 표기',
          '팩트 위주, 100점 서식 기준으로 발행 전 전수 검증'
        ]
      },
      {
        id: 'g-kiring', name: '클립 · 스레드 루틴 · 서이추', owner: '@키링',
        url: '',
        rules: [
          '클립은 블로그 글과 같은 날 동시 게시',
          '스레드 글은 짧게, 답글은 15~30자 1줄',
          '서이추는 하루 정해진 건수 상호 진행 후 보고'
        ]
      },
      {
        id: 'g-review', name: '검수 공통 기준', owner: '@GPT',
        url: '',
        rules: [
          '오타 · 미기입 · 미링크 전수 확인 (게시 전)',
          '좌우 대칭 · 겹침 금지 · 텍스트 정중앙 정렬',
          '지적은 카드에 한 줄씩, 결함은 묶음 단위로 재검증'
        ]
      }
    ];
  }

  /* ─────────────── 저장 / 동기화 ─────────────── */

  function loadLocal() {
    try {
      var t = JSON.parse(localStorage.getItem(LS.tasks) || 'null');
      var g = JSON.parse(localStorage.getItem(LS.guides) || 'null');
      if (t && typeof t === 'object') state.tasks = t;
      if (g && typeof g === 'object') state.guides = g;
    } catch (e) { /* 무시 */ }
  }

  function saveLocal() {
    try {
      localStorage.setItem(LS.tasks, JSON.stringify(state.tasks));
      localStorage.setItem(LS.guides, JSON.stringify(state.guides));
    } catch (e) { /* 용량 초과 등 무시 */ }
  }

  function mirrorLocal() { saveLocal(); }

  var fbResyncTimer = null;

  function fbUrl(path) {
    return state.fb + '/' + DB_ROOT + (path ? '/' + path : '') + '.json';
  }

  function fbWrite(path, method, body) {
    if (!state.fb) return Promise.resolve(false);
    var opt = { method: method, cache: 'no-store' };
    if (body !== undefined) {
      opt.headers = { 'Content-Type': 'application/json' };
      opt.body = JSON.stringify(body);
    }
    return fetch(fbUrl(path), opt).then(function (res) {
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return true;
    }).catch(function () {
      toast('저장 실패 — Firebase 연결을 확인해 주세요');
      return false;
    });
  }

  // 원격 스냅샷 적용 — 원격이 비었는데 이 화면에 작업이 있으면 '지우지 않고' 올린다.
  function handleRemote(root) {
    var remoteTasks = (root && root.tasks && typeof root.tasks === 'object') ? root.tasks : {};
    var remoteGuides = (root && root.guides && typeof root.guides === 'object') ? root.guides : {};
    var remoteEmpty = Object.keys(remoteTasks).length === 0;
    var localTasks = Object.keys(state.tasks).length;

    if (remoteEmpty && localTasks > 0) {
      if (state.pushedOnce) {
        // 이미 한 번 올렸는데도 비어 있다 = 다른 쪽에서 일부러 비운 것 → 그대로 따른다
        state.tasks = {};
        state.guides = remoteGuides;
        state.lastSync = Date.now();
        mirrorLocal();
        render();
        return;
      }
      state.pushedOnce = true;
      state.lastSync = Date.now();
      fbWrite('', 'PUT', { tasks: state.tasks, guides: state.guides });
      render();
      return;
    }

    var localGuides = state.guides;
    var guidesMissing = Object.keys(remoteGuides).length === 0 && Object.keys(localGuides).length > 0;
    state.tasks = remoteTasks;
    state.guides = guidesMissing ? localGuides : remoteGuides;
    if (guidesMissing) {
      Object.keys(localGuides).forEach(function (gid) { fbWrite('guides/' + gid, 'PUT', localGuides[gid]); });
    }
    state.lastSync = Date.now();
    mirrorLocal();
    render();
  }

  function resync() {
    if (!state.fb) return;
    clearTimeout(fbResyncTimer);
    fbResyncTimer = setTimeout(function () {
      fetch(fbUrl(''), { cache: 'no-store' }).then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      }).then(function (data) {
        handleRemote(data);
        if (state.sync !== 'live') setSync('live');
      }).catch(function () {
        setSync('error');
      });
    }, 250);
  }

  var es = null;

  function openStream() {
    if (!state.fb) return;
    if (es) { try { es.close(); } catch (e) {} es = null; }
    try {
      es = new EventSource(fbUrl(''));
    } catch (e) {
      setSync('error');
      return;
    }
    es.addEventListener('put', function (ev) {
      var payload = null;
      try { payload = JSON.parse(ev.data); } catch (e) { return; }
      if (payload && payload.path === '/') {
        handleRemote(payload.data);
        setSync('live');
      } else {
        resync();
      }
    });
    es.addEventListener('patch', function () { resync(); });
    es.addEventListener('keep-alive', function () {
      state.lastSync = Date.now();
      if (state.sync === 'live') renderSyncMeta();
    });
    es.addEventListener('cancel', function () { setSync('error'); });
    es.addEventListener('auth_revoked', function () { setSync('error'); });
    es.onerror = function () {
      // EventSource는 자동 재연결합니다. 상태만 알리고 유지.
      if (state.sync !== 'error') setSync('error');
    };
    es.onopen = function () { setSync('live'); };
  }

  function setSync(kind) {
    state.sync = kind;
    var badge = $('syncBadge');
    var text = $('syncText');
    badge.classList.remove('is-local', 'is-connecting', 'is-live', 'is-error');
    if (kind === 'live') {
      badge.classList.add('is-live');
      text.textContent = 'Firebase 실시간 연결됨';
      badge.title = '실시간 동기화 중 · 눌러서 설정';
    } else if (kind === 'connecting') {
      badge.classList.add('is-connecting');
      text.textContent = 'Firebase 연결 중…';
    } else if (kind === 'error') {
      badge.classList.add('is-error');
      text.textContent = 'Firebase 연결 끊김';
      badge.title = '연결을 확인하세요 · 눌러서 설정';
    } else {
      badge.classList.add('is-local');
      text.textContent = '미리보기 모드(로컬)';
      badge.title = '이 브라우저에만 저장됩니다 · 눌러서 Firebase 연결';
    }
    renderSyncMeta();
  }

  function renderSyncMeta() {
    var hint = $('saveHint');
    if (!hint) return;
    if (state.sync === 'live') {
      hint.innerHTML = '실시간 연결됨 · 마지막 수신 <b>' + fmtTime(state.lastSync || Date.now()) + '</b><br>모든 AI가 같은 보드를 봅니다.';
    } else if (state.sync === 'connecting') {
      hint.textContent = '연결 확인 중…';
    } else if (state.sync === 'error') {
      hint.textContent = '연결이 끊겼습니다. 주소와 보안 규칙을 확인해 주세요.';
    } else {
      hint.textContent = '미리보기 모드 — 지금 올린 작업은 이 브라우저에만 저장됩니다. Firebase 주소를 넣으면 모든 AI가 같이 봅니다.';
    }
  }

  function testAndConnect(raw) {
    var url = String(raw || '').trim().replace(/\/+$/, '');
    var st = $('fbStatus');
    var okRe = /^https:\/\/[a-z0-9][a-z0-9-]*(\.[a-z0-9-]+)*\.(firebaseio\.com|firebasedatabase\.app)$/i;
    if (!url) {
      st.className = 'fb-status err';
      st.textContent = '주소를 입력해 주세요.';
      return;
    }
    if (!okRe.test(url)) {
      st.className = 'fb-status err';
      st.textContent = '주소 형식이 아닙니다. https://…firebaseio.com 또는 …firebasedatabase.app 형태여야 합니다.';
      return;
    }
    st.className = 'fb-status';
    st.textContent = '연결 확인 중…';
    setSync('connecting');
    state.fb = url;

    fetch(fbUrl(''), { cache: 'no-store' }).then(function (res) {
      if (res.status === 401 || res.status === 403) {
        throw new Error('권한 오류(' + res.status + ') — 보안 규칙에서 읽기/쓰기를 허용해 주세요.');
      }
      if (!res.ok) throw new Error('응답 오류(' + res.status + ')');
      return res.json();
    }).then(function (data) {
      try { localStorage.setItem(LS.fb, url); localStorage.removeItem(LS.fbOff); } catch (e) {}
      state.pushedOnce = false;
      handleRemote(data);
      st.className = 'fb-status ok';
      st.textContent = '연결됨 · 실시간 동기화를 시작합니다.';
      openStream();
      resync();
    }).catch(function (err) {
      state.fb = null;
      setSync('local');
      st.className = 'fb-status err';
      st.textContent = '연결 실패 — ' + (err && err.message ? err.message : '주소를 확인해 주세요.');
    });
  }

  function disconnect() {
    if (es) { try { es.close(); } catch (e) {} es = null; }
    state.fb = null;
    try { localStorage.removeItem(LS.fb); localStorage.setItem(LS.fbOff, '1'); } catch (e) {}
    $('fbUrl').value = '';
    $('fbStatus').className = 'fb-status';
    $('fbStatus').textContent = '연결을 해제했습니다. 지금부터는 이 브라우저에만 저장됩니다.';
    setSync('local');
  }

  /* ─────────────── 변경 처리 ─────────────── */

  function upsertTask(task) {
    task.updatedAt = Date.now();
    state.tasks[task.id] = task;
    mirrorLocal();
    fbWrite('tasks/' + task.id, 'PUT', task);
    render();
  }

  function removeTask(id) {
    delete state.tasks[id];
    if (state.openHandoff === id) state.openHandoff = null;
    mirrorLocal();
    fbWrite('tasks/' + id, 'DELETE');
    render();
  }

  function setStatus(id, status) {
    var t = state.tasks[id];
    if (!t) return;
    t.status = status;
    t.updatedAt = Date.now();
    if (status === 'done') t.doneAt = Date.now();
    else delete t.doneAt;
    mirrorLocal();
    fbWrite('tasks/' + id, 'PUT', t);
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
    mirrorLocal();
    fbWrite('tasks/' + t.id, 'PUT', t);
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
    mirrorLocal();
    fbWrite('tasks/' + id, 'PUT', t);
    fbWrite('tasks/' + nt.id, 'PUT', nt);
    render();
    toast('@' + person(t.to).name + ' 작업 완료 → @' + person(toId).name + '에게 넘겼습니다');
  }

  function saveGuide(g) {
    g.updatedAt = Date.now();
    state.guides[g.id] = g;
    mirrorLocal();
    fbWrite('guides/' + g.id, 'PUT', g);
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

  function render() {
    renderStats();
    renderChips();
    renderTasks();
    renderGuides();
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

    // 설정 모달
    var openSettings = function () {
      $('fbUrl').value = state.fb || '';
      $('fbMe').value = state.me;
      $('fbStatus').className = 'fb-status';
      $('fbStatus').textContent = '';
      renderSyncMeta();
      $('settingsModal').hidden = false;
    };
    $('syncBadge').addEventListener('click', openSettings);
    $('btnSettings').addEventListener('click', openSettings);
    $('btnSettingsClose').addEventListener('click', function () { $('settingsModal').hidden = true; });
    $('btnFbConnect').addEventListener('click', function () { testAndConnect($('fbUrl').value); });
    $('btnFbDisconnect').addEventListener('click', disconnect);
    $('fbMe').addEventListener('change', function () {
      state.me = $('fbMe').value;
      try { localStorage.setItem(LS.me, state.me); } catch (e) {}
      render();
      toast('내 이름을 ' + person(state.me).name + '(으)로 바꿨습니다');
    });
    $('btnReseed').addEventListener('click', function () {
      askConfirm('샘플 되살리기', '샘플 작업 6개를 다시 올립니다. 같은 샘플은 최신 내용으로 덮어씁니다.').then(function (ok) {
        if (!ok) return;
        seedTasks().forEach(function (t) {
          var exist = state.tasks[t.id];
          state.tasks[t.id] = exist ? Object.assign({}, t, { status: exist.status, updatedAt: exist.updatedAt }) : t;
          fbWrite('tasks/' + t.id, 'PUT', state.tasks[t.id]);
        });
        if (Object.keys(state.guides).length === 0) {
          seedGuides().forEach(function (g) {
            state.guides[g.id] = g;
            fbWrite('guides/' + g.id, 'PUT', g);
          });
        }
        mirrorLocal();
        render();
        toast('샘플을 되살렸습니다');
      });
    });
    $('btnWipe').addEventListener('click', function () {
      askConfirm('전체 비우기', '모든 작업 카드를 지웁니다. 지침서는 그대로 둡니다. 되돌릴 수 없습니다.').then(function (ok) {
        if (!ok) return;
        var ids = Object.keys(state.tasks);
        state.tasks = {};
        mirrorLocal();
        if (state.fb) {
          ids.forEach(function (id) { fbWrite('tasks/' + id, 'DELETE'); });
        }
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

    // 모달 바깥 클릭 + ESC
    ['settingsModal', 'editModal'].forEach(function (id) {
      $(id).addEventListener('click', function (e) {
        if (e.target === $(id)) $(id).hidden = true;
      });
    });
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      if (!$('confirmModal').hidden) { closeConfirm(false); return; }
      if (!$('settingsModal').hidden) { $('settingsModal').hidden = true; return; }
      if (!$('editModal').hidden) { $('editModal').hidden = true; }
    });

    // 다른 탭에서의 로컬 변경 반영
    window.addEventListener('storage', function (e) {
      if (!e.key || (e.key !== LS.tasks && e.key !== LS.guides)) return;
      if (state.sync === 'live') return;
      loadLocal();
      render();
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

  function boot() {
    loadLocal();

    var me = null, fb = null;
    me = lsGet(LS.me);
    fb = lsGet(LS.fb) || (lsGet(LS.fbOff) ? null : DEFAULT_FB);

    if (me && (PEOPLE[me] || me === 'user')) state.me = me;
    fillSelects();

    // 샘플 시드 (처음 한 번)
    if (Object.keys(state.tasks).length === 0 && !lsGet(LS.seeded)) {
      seedTasks().forEach(function (t) { state.tasks[t.id] = t; });
      seedGuides().forEach(function (g) { state.guides[g.id] = g; });
      lsSet(LS.seeded, '1');
      saveLocal();
    }
    if (Object.keys(state.guides).length === 0) {
      seedGuides().forEach(function (g) { state.guides[g.id] = g; });
      saveLocal();
    }

    $('boardUrlText').textContent = BOARD_URL;
    $('myNameLabel').textContent = '@' + person(state.me).name;

    bind();
    render();

    // 모바일은 작성 폼을 접어 두고 시작
    if (window.matchMedia('(max-width: 640px)').matches) $('composer').open = false;

    if (fb) {
      state.fb = fb;
      $('fbUrl').value = fb;
      setSync('connecting');
      openStream();
      resync();
    } else {
      setSync('local');
    }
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
    state: state
  };
})();
