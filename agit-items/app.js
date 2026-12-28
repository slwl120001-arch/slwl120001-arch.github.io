/* 아지트 공구·육아템 — data-driven cards with automatic groupbuy expiry (Asia/Seoul) */
(() => {
  'use strict';

  const DATA_URL = 'data/items.json';
  const SEOUL_TZ = 'Asia/Seoul';
  const DAY_MS = 86400000;
  const WISHLIST_KEY = 'agit-items.wishlist.v1';

  // 마감 임박 가로 슬라이드: D-0~D-3 우선, 최소 6건·최대 8건
  const URGENT_WITHIN_DAYS = 3;
  const URGENT_MIN = 6;
  const URGENT_MAX = 8;

  // NEW 배지 기준: addedAt이 오늘(KST)로부터 NEW_WINDOW_DAYS일 이내 (1 = 오늘 추가분만)
  const NEW_WINDOW_DAYS = 1;
  // 페이지네이션: 한 페이지에 최대 10개
  const PAGE_SIZE = 10;

  // 계절 필터 (바텀시트) — data/items.schema.json 의 season enum 과 동기화
  const SEASONS = ['전체', '봄', '여름', '가을', '겨울', '사계절'];
  const DATA_SEASONS = SEASONS.filter((s) => s !== '전체');

  // 품목 카테고리 필터 (바텀시트) — data/items.schema.json 의 category enum 과 동기화
  const CATEGORIES = [
    '전체', '외투', '가디건', '상의', '나시', '하의', '한벌옷', '잠옷', '신발', '모자', '악세사리',
    '방한', '외출', '나들이', '생활', '위생', '유아식', '간식',
  ];
  const DATA_CATEGORIES = CATEGORIES.filter((c) => c !== '전체');
  const CATEGORY_ICON = {
    '외투': '🧥',
    '가디건': '🧶',
    '상의': '👕',
    '나시': '🎽',
    '하의': '👖',
    '한벌옷': '👶',
    '잠옷': '🌙',
    '신발': '👟',
    '모자': '🧢',
    '악세사리': '🎀',
    '방한': '🧣',
    '외출': '🚶',
    '나들이': '🧺',
    '생활': '🧹',
    '위생': '🧴',
    '유아식': '🥣',
    '간식': '🍪',
  };
  const DEFAULT_ICON = '🛍️';

  // 구매처 칩 자동 추론 (source 명시값 우선 → url 도메인 → brand → affiliate)
  const SOURCE_KEY_BY_LABEL = {
    '쿠팡': 'coupang',
    '네이버': 'naver',
    '키디키디': 'kidikidi',
    '오늘의집': 'ohou',
    '베베누보': 'bebenuvo',
    '아이디어스': 'idus',
    '공식몰': 'official',
  };

  // 정렬 옵션 (탭별). 기본값: 전체=추천(NEW 우선 + 제휴 상품 우선 + 공구 마감임박 + 육아템 인기), 공구=마감임박순, 육아템=인기순.
  const SORT_OPTIONS = {
    all: [
      { value: 'default', label: '추천순' },
      { value: 'newest', label: '최신순' },
      { value: 'popular', label: '인기순' },
      { value: 'sales', label: '판매량순' },
      { value: 'reviews', label: '리뷰순' },
    ],
    groupbuy: [
      { value: 'deadline', label: '마감임박순' },
      { value: 'newest', label: '최신순' },
      { value: 'popular', label: '인기순' },
      { value: 'sales', label: '판매량순' },
      { value: 'reviews', label: '리뷰순' },
    ],
    item: [
      { value: 'popular', label: '인기순' },
      { value: 'newest', label: '최신순' },
      { value: 'sales', label: '판매량순' },
      { value: 'reviews', label: '리뷰순' },
    ],
  };
  const DEFAULT_SORT = { all: 'default', groupbuy: 'deadline', item: 'popular' };

  const AFFILIATE_DISCLOSURE = {
    coupang: '이 포스팅은 쿠팡 파트너스 활동의 일환으로, 이에 따른 일정액의 수수료를 제공받습니다.',
    brandconnect: '이 포스팅은 네이버 브랜드 커넥트 활동의 일환으로, 이에 따른 일정액의 수수료를 제공받을 수 있습니다.',
    naver: '이 포스팅은 네이버 제휴 활동의 일환으로, 이에 따른 일정액의 수수료를 제공받을 수 있습니다.',
    other: '이 포스팅은 제휴 활동의 일환으로, 일정액의 수수료를 제공받을 수 있습니다.',
  };

  const CTA_LABEL = { groupbuy: '공구 보러가기', item: '상세 보기' };
  const CTA_ARROW = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M5 12h13"/><path d="m12 5 7 7-7 7"/></svg>';
  const CLEAR_X = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true" focusable="false"><path d="m7 7 10 10M17 7 7 17"/></svg>';
  const ICON_HEART = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M12 20.3s-7.4-4.5-7.4-10.1A4.3 4.3 0 0 1 12 7.7a4.3 4.3 0 0 1 7.4 2.5c0 5.6-7.4 10.1-7.4 10.1Z"/></svg>';
  const ICON_SHARE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><circle cx="18" cy="5.2" r="2.4"/><circle cx="6" cy="12" r="2.4"/><circle cx="18" cy="18.8" r="2.4"/><path d="m8.1 10.8 7.8-4.4M8.1 13.2l7.8 4.4"/></svg>';

  const state = {
    tab: 'all',
    season: '전체',
    category: '전체',
    query: '',
    sort: { ...DEFAULT_SORT },
    today: getSeoulToday(),
    items: [],
    loadState: 'loading', // loading | ready | error
    onlyWish: false,
    wish: new Set(),
    urgent: [],
    page: 1,
    _lastViewSig: '',
  };

  // 바텀시트에서 편집 중인 임시 선택 (적용하기를 눌러야 state에 반영)
  let draft = { season: '전체', category: '전체' };
  let toastTimer = null;

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  /* ---------- Date helpers (always Asia/Seoul YYYY-MM-DD) ---------- */
  function getSeoulToday(now = new Date()) {
    try {
      const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone: SEOUL_TZ, year: 'numeric', month: '2-digit', day: '2-digit',
      }).formatToParts(now);
      const map = {};
      for (const p of parts) map[p.type] = p.value;
      return `${map.year}-${map.month}-${map.day}`;
    } catch (err) {
      const d = new Date(now.getTime() + 9 * 3600000);
      return d.toISOString().slice(0, 10);
    }
  }

  function parseYmd(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
    const [y, m, d] = value.split('-').map(Number);
    const ms = Date.UTC(y, m - 1, d);
    const dt = new Date(ms);
    if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
    return ms;
  }

  function daysBetween(fromMs, toMs) {
    return Math.round((toMs - fromMs) / DAY_MS);
  }

  /* ---------- Item normalization ---------- */
  function str(value) {
    return typeof value === 'string' ? value.trim() : '';
  }

  function hasNumber(value) {
    return typeof value === 'number' && Number.isFinite(value);
  }

  function toSafeHttpUrl(value) {
    if (typeof value !== 'string' || !value.trim()) return null;
    try {
      const u = new URL(value.trim(), window.location.href);
      return (u.protocol === 'http:' || u.protocol === 'https:') ? u.href : null;
    } catch (err) {
      return null;
    }
  }

  function toPrice(value) {
    if (typeof value === 'number' && Number.isFinite(value) && value >= 0) return Math.round(value);
    if (typeof value === 'string' && value.trim() !== '') {
      const n = Number(value.replace(/,/g, '').trim());
      if (Number.isFinite(n) && n >= 0) return Math.round(n);
    }
    return null;
  }

  // Non-negative integer count (salesCount / reviewCount). Anything else -> null (never displayed).
  function toCount(value) {
    if (typeof value === 'number' && Number.isFinite(value) && value >= 0) return Math.round(value);
    if (typeof value === 'string' && /^\d[\d,]*$/.test(value.trim())) {
      const n = Number(value.replace(/,/g, ''));
      if (Number.isFinite(n) && n >= 0) return Math.round(n);
    }
    return null;
  }

  // Popularity rank: 1 is the most popular. Non-positive / non-numeric -> null.
  function toRank(value) {
    const n = toCount(value);
    return n != null && n >= 1 ? n : null;
  }

  function normalizeAffiliate(raw) {
    if (!raw) return null;
    if (raw === true) {
      return { network: 'other', disclosure: AFFILIATE_DISCLOSURE.other };
    }
    if (typeof raw === 'string') {
      const network = Object.prototype.hasOwnProperty.call(AFFILIATE_DISCLOSURE, raw) ? raw : 'other';
      return { network, disclosure: AFFILIATE_DISCLOSURE[network] };
    }
    if (typeof raw === 'object') {
      const network = Object.prototype.hasOwnProperty.call(AFFILIATE_DISCLOSURE, raw.network) ? raw.network : 'other';
      const custom = str(raw.disclosure);
      return { network, disclosure: custom || AFFILIATE_DISCLOSURE[network] };
    }
    return null;
  }

  // 구매처(판매 채널) 추론 — source 명시값 → url 호스트 → brand → affiliate network → 공식몰
  function inferSource(rawSource, urlString, brand, affiliate) {
    const explicit = str(rawSource);
    if (explicit) {
      return { key: SOURCE_KEY_BY_LABEL[explicit] || 'official', label: explicit };
    }
    let host = '';
    try {
      host = new URL(urlString).hostname.toLowerCase();
    } catch (err) {
      host = '';
    }
    const b = brand.toLowerCase();
    if (host.includes('coupang')) return { key: 'coupang', label: '쿠팡' };
    if (host.includes('naver')) return { key: 'naver', label: '네이버' };
    if (host.includes('kidikidi') || host.includes('elandmall')) return { key: 'kidikidi', label: '키디키디' };
    if (host.includes('ohou.se')) return { key: 'ohou', label: '오늘의집' };
    if (host.includes('withnstore')) return { key: 'bebenuvo', label: '베베누보' };
    if (host.includes('idus')) return { key: 'idus', label: '아이디어스' };
    if (b.includes('쿠팡')) return { key: 'coupang', label: '쿠팡' };
    if (b.includes('네이버')) return { key: 'naver', label: '네이버' };
    if (b.includes('키디키디')) return { key: 'kidikidi', label: '키디키디' };
    if (b.includes('오늘의집')) return { key: 'ohou', label: '오늘의집' };
    if (b.includes('베베누보')) return { key: 'bebenuvo', label: '베베누보' };
    if (b.includes('아이디어스')) return { key: 'idus', label: '아이디어스' };
    if (affiliate) {
      if (affiliate.network === 'coupang') return { key: 'coupang', label: '쿠팡' };
      if (affiliate.network === 'brandconnect' || affiliate.network === 'naver') return { key: 'naver', label: '네이버' };
    }
    return { key: 'official', label: '공식몰' };
  }

  function normalizeItem(raw, index) {
    if (!raw || typeof raw !== 'object') return null;
    const type = raw.type === 'groupbuy' || raw.type === 'item' ? raw.type : null;
    const title = str(raw.title);
    const url = toSafeHttpUrl(raw.url);
    if (!type || !title || !url) {
      console.warn(`[agit-items] items[${index}] 필수값(type/title/url)이 올바르지 않아 제외했어요.`);
      return null;
    }

    // category/categories/season/seasons 는 모두 선택.
    // category(단일 문자열) 우선, categories(배열)도 함께 지원. 없으면 null/[] → 필터 '전체'에서 노출.
    const rawCategory = raw.category == null ? '' : str(raw.category);
    const rawCategories = Array.isArray(raw.categories) ? raw.categories.map(str).filter(Boolean) : [];
    const categoryList = [];
    for (const c of [rawCategory, ...rawCategories]) {
      if (!c) continue;
      if (!DATA_CATEGORIES.includes(c)) {
        console.warn(`[agit-items] items[${index}] category "${c}" 가 지원 품목 카테고리 17종에 없어요.`);
        continue;
      }
      if (!categoryList.includes(c)) categoryList.push(c);
    }
    const primaryCategory = categoryList[0] || null;

    const rawSeason = raw.season == null ? '' : str(raw.season);
    const rawSeasons = Array.isArray(raw.seasons) ? raw.seasons.map(str).filter(Boolean) : [];
    const seasonList = [];
    for (const s of [rawSeason, ...rawSeasons]) {
      if (!s) continue;
      if (!DATA_SEASONS.includes(s)) {
        console.warn(`[agit-items] items[${index}] season "${s}" 가 지원 계절 5종(봄·여름·가을·겨울·사계절)에 없어요.`);
        continue;
      }
      if (!seasonList.includes(s)) seasonList.push(s);
    }

    const brand = str(raw.brand);
    const affiliate = normalizeAffiliate(raw.affiliate);

    const item = {
      _order: index,
      id: str(raw.id) || `item-${index}`,
      type,
      soldOut: raw.soldOut === true,
      title,
      url,
      brand,
      source: inferSource(raw.source, url, brand, affiliate),
      category: primaryCategory,
      categories: categoryList,
      seasons: seasonList,
      ageTag: str(raw.ageTag),
      point: str(raw.point),
      keywords: Array.isArray(raw.keywords) ? raw.keywords.map(str).filter(Boolean) : [],
      image: toSafeHttpUrl(raw.image),
      imageAlt: str(raw.imageAlt) || title,
      originalPrice: toPrice(raw.originalPrice),
      price: toPrice(raw.price),
      discountRate: Number.isFinite(raw.discountRate) ? Math.round(raw.discountRate) : null,
      rank: toRank(raw.rank),
      salesCount: toCount(raw.salesCount),
      reviewCount: toCount(raw.reviewCount),
      popularityNote: str(raw.popularityNote),
      startDate: str(raw.startDate) || null,
      endDate: str(raw.endDate) || null,
      addedAt: parseYmd(str(raw.addedAt)) !== null ? str(raw.addedAt) : null,
      affiliate,
      _badDates: false,
    };

    if (type === 'groupbuy') {
      const s = parseYmd(item.startDate);
      const e = parseYmd(item.endDate);
      if (s === null || e === null || e < s) {
        // Fail closed: a groupbuy without a trustworthy end date is never shown.
        item._badDates = true;
        console.warn(`[agit-items] items[${index}] 공구 항목의 startDate/endDate(YYYY-MM-DD)가 없거나 잘못되어 자동 숨김 처리했어요.`);
      }
    }

    return item;
  }

  // NEW 여부: addedAt이 오늘(KST) 기준 NEW_WINDOW_DAYS일 이내인가
  function isNewItem(item, todayStr = state.today) {
    const addedMs = parseYmd(item.addedAt);
    const todayMs = parseYmd(todayStr);
    if (addedMs === null || todayMs === null) return false;
    const days = daysBetween(addedMs, todayMs);
    return days >= 0 && days < NEW_WINDOW_DAYS;
  }

  /* ---------- Status (auto-expire is the core rule) ---------- */
  function computeStatus(item, todayMs) {
    // 품절·판매종료 플래그(soldOut)는 데이터를 지우지 않고 화면에서만 자동 숨김 (마감 공구와 동일하게 데이터 유지)
    if (item.soldOut) return { visible: false, code: 'soldout', days: null, label: '' };
    if (item.type === 'item') {
      return { visible: true, code: 'item', days: null, label: '육아템' };
    }
    // groupbuy
    if (item._badDates) return { visible: false, code: 'invalid', days: null, label: '' };
    const startMs = parseYmd(item.startDate);
    const endMs = parseYmd(item.endDate);
    if (startMs === null || endMs === null || endMs < startMs) return { visible: false, code: 'invalid', days: null, label: '' };

    if (todayMs > endMs) return { visible: false, code: 'ended', days: null, label: '' };
    if (todayMs < startMs) {
      const days = daysBetween(todayMs, startMs);
      return { visible: true, code: 'upcoming', days, label: `D-${days} 오픈 예정` };
    }
    if (todayMs === endMs) {
      return { visible: true, code: 'today', days: 0, label: '오늘 마감!' };
    }
    const days = daysBetween(todayMs, endMs);
    return { visible: true, code: 'ongoing', days, label: `D-${days} 마감` };
  }

  /* ---------- Wishlist (localStorage) ---------- */
  function loadWishlist() {
    try {
      const raw = window.localStorage.getItem(WISHLIST_KEY);
      if (!raw) return new Set();
      const arr = JSON.parse(raw);
      if (!Array.isArray(arr)) return new Set();
      return new Set(arr.filter((v) => typeof v === 'string' && v));
    } catch (err) {
      return new Set();
    }
  }

  function saveWishlist() {
    try {
      window.localStorage.setItem(WISHLIST_KEY, JSON.stringify(Array.from(state.wish)));
    } catch (err) {
      // 저장소를 쓸 수 없는 환경(사생활 보호 모드 등)에서는 이번 세션 동안만 유지
    }
  }

  /* ---------- Filtering & sorting ---------- */
  function matchesSeason(item) {
    if (state.season === '전체') return true;
    // '사계절' 칩은 season이 null(미지정)인 항목도 함께 보여준다.
    if (state.season === '사계절') return item.seasons.length === 0 || item.seasons.includes('사계절');
    return item.seasons.includes(state.season);
  }

  function matchesCategory(item) {
    // category가 없는 항목은 '전체'에서 보이고, 특정 품목 칩에서는 제외된다.
    return state.category === '전체' || item.categories.includes(state.category);
  }

  function matchesQuery(item) {
    const tokens = state.query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    if (tokens.length === 0) return true;
    const haystack = [
      item.title, item.brand, item.source ? item.source.label : '', item.categories.join(' '),
      item.seasons.join(' '), item.ageTag, item.point, item.popularityNote, ...item.keywords,
    ].join(' ').toLowerCase();
    return tokens.every((t) => haystack.includes(t));
  }

  function matchesWish(item) {
    return !state.onlyWish || state.wish.has(item.id);
  }

  // Compare numbers with null/undefined last. Returns 0 when both are missing or equal.
  function compareNumbersNullLast(aVal, bVal, dir) {
    const aOk = hasNumber(aVal);
    const bOk = hasNumber(bVal);
    if (!aOk && !bOk) return 0;
    if (!aOk) return 1;
    if (!bOk) return -1;
    if (aVal === bVal) return 0;
    return dir === 'asc' ? aVal - bVal : bVal - aVal;
  }

  function comparePopularity(a, b) {
    const c = compareNumbersNullLast(a.item.rank, b.item.rank, 'asc');
    if (c !== 0) return c;
    return a.item._order - b.item._order;
  }

  function compareDeadline(a, b) {
    const ea = parseYmd(a.item.endDate);
    const eb = parseYmd(b.item.endDate);
    const c = compareNumbersNullLast(ea, eb, 'asc'); // items (no endDate) go last
    if (c !== 0) return c;
    return comparePopularity(a, b);
  }

  // 기본 골격: 진행 중 공구(마감임박순) → 상시 육아템(인기순)
  function baseOrder(a, b) {
    const ta = a.item.type === 'groupbuy' ? 0 : 1;
    const tb = b.item.type === 'groupbuy' ? 0 : 1;
    if (ta !== tb) return ta - tb;
    if (ta === 0) return compareDeadline(a, b);
    return comparePopularity(a, b);
  }

  // 전체 탭 추천순: NEW(오늘 추가) 최상단 → 제휴(affiliate) 연결 상품 우선 → 진행 중 공구(마감임박순) → 상시 육아템(인기순)
  function defaultOrder(a, b) {
    const na = isNewItem(a.item) ? 0 : 1;
    const nb = isNewItem(b.item) ? 0 : 1;
    if (na !== nb) return na - nb;
    const fa = a.item.affiliate ? 0 : 1;
    const fb = b.item.affiliate ? 0 : 1;
    if (fa !== fb) return fa - fb;
    return baseOrder(a, b);
  }

  // 최신순: addedAt 내림차순(없으면 뒤로), 같은 날짜는 추천순으로 정렬
  function compareNewest(a, b) {
    const am = parseYmd(a.item.addedAt);
    const bm = parseYmd(b.item.addedAt);
    if (am === null && bm !== null) return 1;
    if (am !== null && bm === null) return -1;
    if (am !== null && bm !== null && am !== bm) return bm - am;
    return defaultOrder(a, b);
  }

  function compareByMetric(a, b, key, dir) {
    const av = a.item[key];
    const bv = b.item[key];
    const aOk = hasNumber(av);
    const bOk = hasNumber(bv);
    if (!aOk && !bOk) return baseOrder(a, b);
    if (!aOk) return 1;
    if (!bOk) return -1;
    if (av !== bv) return dir === 'asc' ? av - bv : bv - av;
    return comparePopularity(a, b);
  }

  function sortEntries(entries, sortKey) {
    let cmp;
    switch (sortKey) {
      case 'popular': cmp = (a, b) => compareByMetric(a, b, 'rank', 'asc'); break;
      case 'sales': cmp = (a, b) => compareByMetric(a, b, 'salesCount', 'desc'); break;
      case 'reviews': cmp = (a, b) => compareByMetric(a, b, 'reviewCount', 'desc'); break;
      case 'deadline': cmp = compareDeadline; break;
      case 'newest': cmp = compareNewest; break;
      case 'default':
      default: cmp = defaultOrder; break;
    }
    return entries.slice().sort(cmp);
  }

  function computeView() {
    const todayMs = parseYmd(state.today) ?? parseYmd(getSeoulToday());
    const visible = [];
    for (const item of state.items) {
      const status = computeStatus(item, todayMs);
      if (status.visible) visible.push({ item, status });
    }
    const afterChipQuery = visible.filter(({ item }) =>
      matchesSeason(item) && matchesCategory(item) && matchesQuery(item) && matchesWish(item));
    const counts = {
      all: afterChipQuery.length,
      groupbuy: afterChipQuery.filter(({ item }) => item.type === 'groupbuy').length,
      item: afterChipQuery.filter(({ item }) => item.type === 'item').length,
    };
    const tabFiltered = afterChipQuery.filter(({ item }) => state.tab === 'all' || item.type === state.tab);
    const sortKey = state.sort[state.tab] || DEFAULT_SORT[state.tab];
    return {
      visibleCount: visible.length,
      counts,
      entries: sortEntries(tabFiltered, sortKey),
    };
  }

  // 마감 임박 공구: 진행 중(오늘 포함) 공구 중 D-0~D-3 우선, 부족하면 마감 가까운 순으로 6건까지, 최대 8건
  function computeUrgent(items, todayMs) {
    const pool = [];
    for (const item of items) {
      if (item.type !== 'groupbuy') continue;
      const status = computeStatus(item, todayMs);
      if (!status.visible) continue;
      if (status.code !== 'today' && status.code !== 'ongoing') continue;
      pool.push({ item, status });
    }
    pool.sort((a, b) => {
      const c = compareNumbersNullLast(a.status.days, b.status.days, 'asc');
      return c !== 0 ? c : comparePopularity(a, b);
    });
    const soon = pool.filter(({ status }) => status.days <= URGENT_WITHIN_DAYS).slice(0, URGENT_MAX);
    if (soon.length < URGENT_MIN) {
      for (const entry of pool) {
        if (soon.length >= URGENT_MIN) break;
        if (!soon.includes(entry)) soon.push(entry);
      }
    }
    return soon.slice(0, URGENT_MAX);
  }

  /* ---------- DOM builders ---------- */
  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function formatWon(value) {
    return `${Math.round(value).toLocaleString('ko-KR')}원`;
  }

  function formatCount(value) {
    return Math.round(value).toLocaleString('ko-KR');
  }

  function getDiscountRate(item) {
    if (Number.isFinite(item.discountRate)) return item.discountRate;
    if (item.originalPrice != null && item.price != null && item.originalPrice > item.price) {
      return Math.round((1 - item.price / item.originalPrice) * 100);
    }
    return null;
  }

  function createPlaceholder(item) {
    const ph = el('div', 'card__placeholder');
    ph.setAttribute('role', 'img');
    ph.setAttribute('aria-label', `${item.category || '공구·육아템'} 대표 이미지 준비 중`);
    const icon = el('span', 'card__placeholder-icon', (item.category && CATEGORY_ICON[item.category]) || DEFAULT_ICON);
    icon.setAttribute('aria-hidden', 'true');
    ph.append(icon);
    return ph;
  }

  function createImage(item, className = 'card__img') {
    if (!item.image) return null;
    const img = document.createElement('img');
    img.className = className;
    img.src = item.image;
    img.alt = item.imageAlt || item.title;
    img.loading = 'lazy';
    img.decoding = 'async';
    img.addEventListener('error', () => {
      img.replaceWith(createPlaceholder(item));
    }, { once: true });
    return img;
  }

  // GA4 구매·외부 링크 클릭 추적 — gtag가 없거나 실패해도 페이지 동작에는 영향 없음
  function trackItemClick(item) {
    try {
      if (typeof window.gtag !== 'function') return;
      window.gtag('event', 'item_click', {
        item_id: item.id,
        item_title: item.title,
        store: item.source ? item.source.label : '',
        is_affiliate: item.affiliate ? 'yes' : 'no',
        item_type: item.type === 'groupbuy' ? 'gonggu' : 'item',
      });
    } catch (err) { /* 추적 실패는 무시 */ }
  }

  function makeExternalLink(item, className) {
    const link = document.createElement('a');
    link.className = className;
    link.href = item.url;
    link.target = '_blank';
    link.rel = item.affiliate ? 'sponsored noopener noreferrer' : 'noopener noreferrer';
    link.addEventListener('click', () => trackItemClick(item));
    return link;
  }

  // 브랜드 표시에서 구매처(키디키디 등) 중복 문구는 떼어내고 칩과 겹치지 않게 한다.
  function displayBrand(item) {
    if (!item.brand) return '';
    const label = item.source ? item.source.label : '';
    const parts = item.brand.split(/\s*[·|]\s*/).filter(Boolean);
    return parts.filter((p) => p !== label).join(' · ').trim();
  }

  function createStatusBadge(item, status) {
    const badge = el('span', 'badge');
    if (item.type === 'groupbuy') {
      badge.classList.add(`badge--${status.code}`);
      badge.textContent = status.label;
    } else {
      badge.classList.add('badge--item');
      badge.textContent = '🍼 육아템';
    }
    return badge;
  }

  function createPrice(item) {
    if (item.price == null && item.originalPrice == null) return null;
    const box = el('div', 'card__price');
    const rate = getDiscountRate(item);
    if (rate != null && rate > 0) box.append(el('span', 'price__rate', `${rate}%`));

    if (item.price != null) {
      box.append(el('span', 'price__sale', formatWon(item.price)));
    } else if (item.originalPrice != null) {
      box.append(el('span', 'price__sale', formatWon(item.originalPrice)));
    }

    if (item.originalPrice != null && item.price != null && item.originalPrice > item.price) {
      const orig = el('span', 'price__orig', formatWon(item.originalPrice));
      orig.append(el('span', 'sr-only', ' 정가'));
      box.append(orig);
    }
    return box;
  }

  function createStatsLine(item) {
    // Only real, supplied numbers are shown. null / 0 -> hidden (never invent numbers).
    const parts = [];
    if (hasNumber(item.salesCount) && item.salesCount > 0) {
      parts.push(`판매 ${formatCount(item.salesCount)}+`);
    }
    if (hasNumber(item.reviewCount) && item.reviewCount > 0) {
      parts.push(`리뷰 ${formatCount(item.reviewCount)}`);
    }
    return parts.length ? el('p', 'card__stats', parts.join(' · ')) : null;
  }

  function setWishButton(btn, active) {
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-pressed', String(active));
    btn.setAttribute('aria-label', active ? '찜 해제' : '찜하기');
    btn.title = active ? '찜 해제' : '찜하기';
  }

  function renderCard({ item, status }) {
    const card = el('article', `card card--${item.type}`);
    card.dataset.id = item.id;

    const media = el('div', 'card__media');
    const mediaLink = makeExternalLink(item, 'card__media-link');
    mediaLink.tabIndex = -1;
    mediaLink.setAttribute('aria-hidden', 'true');
    mediaLink.append(createImage(item) || createPlaceholder(item));
    media.append(mediaLink);

    const badges = el('div', 'card__badges');
    badges.append(createStatusBadge(item, status));
    media.append(badges);

    if (item.category) {
      const catBadge = el('span', 'card__cat', item.category);
      catBadge.title = item.categories.join(' · ');
      media.append(catBadge);
    }

    if (isNewItem(item)) {
      const newBadge = el('span', 'card__new', 'NEW');
      newBadge.setAttribute('aria-label', '신규 상품');
      media.append(newBadge);
    }

    const tools = el('div', 'card__tools');
    const wishBtn = el('button', 'card__tool card__wish');
    wishBtn.type = 'button';
    wishBtn.dataset.id = item.id;
    wishBtn.insertAdjacentHTML('beforeend', ICON_HEART);
    setWishButton(wishBtn, state.wish.has(item.id));
    wishBtn.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      toggleWish(item.id);
    });
    const shareBtn = el('button', 'card__tool card__share');
    shareBtn.type = 'button';
    shareBtn.setAttribute('aria-label', '공유 링크 복사');
    shareBtn.title = '공유';
    shareBtn.insertAdjacentHTML('beforeend', ICON_SHARE);
    shareBtn.addEventListener('click', async (event) => {
      event.preventDefault();
      event.stopPropagation();
      const ok = await copyText(`${item.title}\n${item.url}`);
      showToast(ok ? '링크를 복사했어요!' : '링크 복사에 실패했어요');
    });
    tools.append(wishBtn, shareBtn);
    media.append(tools);

    const body = el('div', 'card__body');

    const sourceRow = el('div', 'card__source-row');
    if (item.source) {
      sourceRow.append(el('span', `source-chip source-chip--${item.source.key}`, item.source.label));
    }
    const brandText = displayBrand(item);
    if (brandText) {
      const brand = el('span', 'card__brand', brandText);
      brand.title = item.brand;
      sourceRow.append(brand);
    }
    if (sourceRow.childElementCount) body.append(sourceRow);

    body.append(el('h3', 'card__title', item.title));

    const meta = el('div', 'card__meta');
    if (hasNumber(item.rank) && item.rank >= 1) {
      const rankBadge = el('span', 'tag tag--rank', `인기 ${item.rank}위`);
      const note = item.popularityNote || `인기 순위 ${item.rank}위`;
      rankBadge.title = note;
      rankBadge.setAttribute('aria-label', `인기 ${item.rank}위 · ${note}`);
      meta.append(rankBadge);
    }
    if (item.ageTag) meta.append(el('span', 'tag tag--age', item.ageTag));
    if (meta.childElementCount) body.append(meta);

    if (item.point) body.append(el('p', 'card__point', item.point));

    const price = createPrice(item);
    if (price) body.append(price);

    const stats = createStatsLine(item);
    if (stats) body.append(stats);

    const ctaLabel = CTA_LABEL[item.type];
    const cta = makeExternalLink(item, 'card__cta');
    cta.setAttribute('aria-label', `${item.title} ${ctaLabel} (새 탭)`);
    cta.append(el('span', null, ctaLabel));
    cta.insertAdjacentHTML('beforeend', CTA_ARROW);
    body.append(cta);

    if (item.affiliate) {
      const disclosure = el('p', 'card__disclosure', item.affiliate.disclosure);
      disclosure.setAttribute('aria-label', '제휴 링크 안내');
      body.append(disclosure);
    }

    card.append(media, body);
    return card;
  }

  function renderUrgentCard({ item, status }) {
    const card = makeExternalLink(item, 'urgent-card');
    card.setAttribute('role', 'listitem');
    card.setAttribute('aria-label', `${item.title}, ${status.label}`);

    const thumb = el('div', 'urgent-card__thumb');
    thumb.append(createImage(item, 'urgent-card__img') || createPlaceholder(item));
    const tone = status.code === 'today' ? 'badge--today' : (status.days <= URGENT_WITHIN_DAYS ? 'badge--ongoing' : 'badge--upcoming');
    thumb.append(el('span', `badge urgent-card__dday ${tone}`, status.label));

    const body = el('div', 'urgent-card__body');
    body.append(el('div', 'urgent-card__title', item.title));
    const price = createPrice(item);
    if (price) {
      price.classList.add('urgent-card__price');
      body.append(price);
    }
    if (item.source) body.append(el('span', 'urgent-card__source', item.source.label));

    card.append(thumb, body);
    return card;
  }

  function updateUrgentNav() {
    const track = $('#urgentTrack');
    const nav = $('#urgentNav');
    if (!track || !nav) return;
    const max = track.scrollWidth - track.clientWidth;
    const scrollable = max > 4;
    nav.hidden = !scrollable;
    if (scrollable) {
      $('#urgentPrev').disabled = track.scrollLeft <= 2;
      $('#urgentNext').disabled = track.scrollLeft >= max - 2;
    }
  }

  function renderUrgent() {
    const section = $('#urgentStrip');
    const track = $('#urgentTrack');
    const count = $('#urgentCount');
    const list = state.urgent || [];
    if (!list.length) {
      section.hidden = true;
      track.replaceChildren();
      return;
    }
    section.hidden = false;
    track.replaceChildren(...list.map(renderUrgentCard));
    count.textContent = String(list.length);
    count.hidden = false;
    track.scrollLeft = 0;
    requestAnimationFrame(updateUrgentNav);
  }

  /* ---------- Toast & clipboard ---------- */
  function showToast(message) {
    const toast = $('#toast');
    if (!toast) return;
    toast.textContent = message;
    toast.hidden = false;
    // 다음 프레임에 클래스를 붙여야 페이드 인 전환이 적용된다.
    requestAnimationFrame(() => toast.classList.add('is-visible'));
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast.classList.remove('is-visible');
      setTimeout(() => {
        if (!toast.classList.contains('is-visible')) toast.hidden = true;
      }, 240);
    }, 2200);
  }

  async function copyText(text) {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch (err) {
      // 권한이 없으면 아래 대체 방식으로 재시도
    }
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-1000px';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      ta.setSelectionRange(0, text.length);
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch (err) {
      return false;
    }
  }

  /* ---------- Wishlist rendering ---------- */
  function renderWishToggle() {
    const btn = $('#wishToggle');
    if (!btn) return;
    const n = state.wish.size;
    btn.classList.toggle('is-active', state.onlyWish);
    btn.setAttribute('aria-pressed', String(state.onlyWish));
    btn.setAttribute('aria-label', state.onlyWish ? `찜한 상품만 보기 해제 (${n}개)` : `찜한 상품만 보기 (${n}개)`);
    btn.title = state.onlyWish ? '찜한 상품만 보기 해제' : '찜한 상품만 보기';
    const count = $('#wishCount');
    if (count) count.textContent = String(n);
  }

  function toggleWish(id) {
    if (state.wish.has(id)) state.wish.delete(id);
    else state.wish.add(id);
    saveWishlist();
    $$('.card__wish').forEach((btn) => {
      if (btn.dataset.id === id) setWishButton(btn, state.wish.has(id));
    });
    renderWishToggle();
    if (state.onlyWish) render();
  }

  /* ---------- Render ---------- */
  function renderTabs(counts) {
    $$('.tab').forEach((tab) => {
      const key = tab.dataset.tab;
      const active = state.tab === key;
      tab.classList.toggle('is-active', active);
      tab.setAttribute('aria-selected', String(active));
      tab.tabIndex = active ? 0 : -1;
      const bubble = $('.tab__count', tab);
      const n = counts[key] || 0;
      bubble.textContent = String(n);
      bubble.hidden = n === 0;
    });
    const activeTab = $(`.tab[data-tab="${state.tab}"]`);
    if (activeTab) $('#results').setAttribute('aria-labelledby', activeTab.id);
  }

  function renderSortControl() {
    const select = $('#sortSelect');
    const options = SORT_OPTIONS[state.tab] || SORT_OPTIONS.all;
    if (select.dataset.tab !== state.tab) {
      select.replaceChildren(...options.map(({ value, label }) => {
        const opt = document.createElement('option');
        opt.value = value;
        opt.textContent = label;
        return opt;
      }));
      select.dataset.tab = state.tab;
    }
    const current = state.sort[state.tab] || DEFAULT_SORT[state.tab];
    select.value = options.some((o) => o.value === current) ? current : options[0].value;
  }

  function makeFilterTag(kind, value, label) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'filter-tag';
    btn.dataset.kind = kind;
    btn.dataset.value = value;
    btn.setAttribute('aria-label', `${label} 필터 해제`);
    btn.append(el('span', null, label));
    btn.insertAdjacentHTML('beforeend', CLEAR_X);
    return btn;
  }

  function renderActiveFilters() {
    const wrap = $('#activeFilters');
    const host = $('#activeFilterTags');
    const nodes = [];
    if (state.onlyWish) nodes.push(makeFilterTag('wish', '', `찜한 상품 ${state.wish.size}`));
    if (state.season !== '전체') nodes.push(makeFilterTag('season', state.season, `계절 · ${state.season}`));
    if (state.category !== '전체') nodes.push(makeFilterTag('category', state.category, `품목 · ${state.category}`));
    host.replaceChildren(...nodes);
    wrap.hidden = nodes.length === 0;

    const btn = $('#filterBtn');
    const filterCount = (state.season !== '전체' ? 1 : 0) + (state.category !== '전체' ? 1 : 0);
    btn.classList.toggle('is-active', filterCount > 0);
    const bubble = $('#filterCount');
    bubble.textContent = String(filterCount);
    bubble.hidden = filterCount === 0;
  }

  function renderEmptyFilteredCopy() {
    const title = $('#emptyFiltered .empty__title');
    const desc = $('#emptyFiltered .empty__desc');
    if (!title || !desc) return;
    if (state.onlyWish && state.wish.size === 0) {
      title.textContent = '아직 찜한 상품이 없어요';
      desc.textContent = '카드의 하트를 눌러 마음에 드는 상품을 담아보세요.';
    } else if (state.onlyWish) {
      title.textContent = '찜한 상품 중 조건에 맞는 게 없어요';
      desc.textContent = '찜한 상품만 보기를 끄거나 필터를 바꿔보세요.';
    } else {
      title.textContent = '조건에 맞는 공구·육아템이 없어요';
      desc.textContent = '선택한 계절·품목이나 검색어를 바꿔보세요.';
    }
  }

  // 페이지 번호 목록: 현재 페이지 중심 최대 5개 + 필요 시 첫/끝 페이지와 말줄임표
  function buildPageItems(current, totalPages) {
    const windowSize = 5;
    let start = Math.max(1, current - Math.floor(windowSize / 2));
    let end = Math.min(totalPages, start + windowSize - 1);
    start = Math.max(1, end - windowSize + 1);
    const items = [];
    if (start > 1) {
      items.push({ type: 'page', page: 1 });
      if (start > 2) items.push({ type: 'ellipsis' });
    }
    for (let p = start; p <= end; p += 1) items.push({ type: 'page', page: p });
    if (end < totalPages) {
      if (end < totalPages - 1) items.push({ type: 'ellipsis' });
      items.push({ type: 'page', page: totalPages });
    }
    return items;
  }

  function renderPagination(total) {
    const nav = $('#pagination');
    if (!nav) return;
    const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
    const show = state.loadState === 'ready' && total > PAGE_SIZE;
    nav.hidden = !show;
    if (!show) {
      $('#pageNumbers').replaceChildren();
      return;
    }

    const page = state.page;
    $('#pageNumbers').replaceChildren(...buildPageItems(page, totalPages).map((entry) => {
      if (entry.type === 'ellipsis') {
        const dots = el('span', 'pagination__ellipsis', '…');
        dots.setAttribute('aria-hidden', 'true');
        return dots;
      }
      const btn = el('button', 'pagination__num', String(entry.page));
      btn.type = 'button';
      btn.dataset.page = String(entry.page);
      btn.setAttribute('aria-label', `${entry.page} 페이지`);
      if (entry.page === page) {
        btn.classList.add('is-active');
        btn.setAttribute('aria-current', 'page');
      }
      return btn;
    }));

    $('#pagePrev').disabled = page <= 1;
    $('#pageNext').disabled = page >= totalPages;
    $('#pageInfo').textContent = `${page} / ${totalPages} 페이지 (총 ${total}개)`;
  }

  function goToPage(page) {
    const total = computeView().entries.length;
    const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
    const next = Math.min(Math.max(1, page), totalPages);
    if (next === state.page) return;
    state.page = next;
    render();
    const grid = $('#itemGrid');
    if (grid) {
      requestAnimationFrame(() => grid.scrollIntoView({ behavior: 'smooth', block: 'start' }));
    }
  }

  function render() {
    // 탭·검색·필터·정렬·찜 보기·날짜가 바뀌면 1페이지로 자동 복귀
    const viewSig = [
      state.tab, state.season, state.category, state.query, state.onlyWish ? '1' : '0',
      state.sort[state.tab] || DEFAULT_SORT[state.tab], state.today,
    ].join('|');
    if (viewSig !== state._lastViewSig) {
      state.page = 1;
      state._lastViewSig = viewSig;
    }

    const view = computeView();
    const grid = $('#itemGrid');
    const resultBar = $('#resultBar');
    const loadingNote = $('#loadingNote');

    renderTabs(view.counts);
    renderSortControl();
    renderActiveFilters();
    renderWishToggle();

    const query = state.query.trim();
    $('#searchClear').hidden = query.length === 0;
    const searchBox = $('#searchInput').closest('.search');
    if (searchBox) searchBox.classList.toggle('has-value', query.length > 0);

    const total = view.entries.length;
    const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
    if (state.page > totalPages) state.page = totalPages;
    if (state.page < 1) state.page = 1;
    const pageStart = (state.page - 1) * PAGE_SIZE;
    grid.replaceChildren(...view.entries.slice(pageStart, pageStart + PAGE_SIZE).map(renderCard));

    loadingNote.hidden = state.loadState !== 'loading';

    const ready = state.loadState === 'ready';
    const error = state.loadState === 'error';
    const hasEntries = total > 0;
    const isEmptyAll = ready && view.visibleCount === 0;
    const isEmptyFiltered = ready && view.visibleCount > 0 && !hasEntries;

    $('#emptyAll').hidden = !isEmptyAll;
    renderEmptyFilteredCopy();
    $('#emptyFiltered').hidden = !isEmptyFiltered;
    $('#loadError').hidden = !error;

    resultBar.hidden = !(ready && hasEntries);
    if (ready && hasEntries) {
      const count = $('#resultCount');
      count.replaceChildren(
        document.createTextNode('총 '),
        el('strong', null, String(total)),
        document.createTextNode('개')
      );
      const [, mm, dd] = (state.today || '').split('-');
      $('#resultDate').textContent = (mm && dd) ? `오늘 ${Number(mm)}.${Number(dd)} 기준` : '';
    }
    renderPagination(total);
  }

  /* ---------- Bottom-sheet filter ---------- */
  function buildOptionGroup(host, values) {
    host.replaceChildren(...values.map((value) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'option';
      btn.dataset.value = value;
      btn.textContent = value;
      btn.setAttribute('aria-pressed', 'false');
      return btn;
    }));
  }

  function syncSheetOptions() {
    $$('.option', $('#sheetSeasons')).forEach((btn) => {
      const active = btn.dataset.value === draft.season;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
    $$('.option', $('#sheetCategories')).forEach((btn) => {
      const active = btn.dataset.value === draft.category;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
  }

  function openSheet() {
    draft = { season: state.season, category: state.category };
    syncSheetOptions();
    const sheet = $('#filterSheet');
    if (typeof sheet.showModal === 'function') {
      if (!sheet.open) sheet.showModal();
    } else {
      sheet.setAttribute('open', '');
    }
    document.documentElement.classList.add('sheet-open');
    $('#filterBtn').setAttribute('aria-expanded', 'true');
  }

  function closeSheet() {
    const sheet = $('#filterSheet');
    if (sheet.open) {
      if (typeof sheet.close === 'function') sheet.close();
      else sheet.removeAttribute('open');
    }
    document.documentElement.classList.remove('sheet-open');
    $('#filterBtn').setAttribute('aria-expanded', 'false');
  }

  function applySheet() {
    state.season = draft.season;
    state.category = draft.category;
    closeSheet();
    render();
  }

  /* ---------- Data loading ---------- */
  function refreshUrgent() {
    state.today = getSeoulToday();
    state.urgent = computeUrgent(state.items, parseYmd(state.today));
    renderUrgent();
  }

  async function loadItems() {
    state.loadState = 'loading';
    state.today = getSeoulToday();
    render();
    try {
      const res = await fetch(`${DATA_URL}?v=${Date.now()}`, { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      const list = Array.isArray(data) ? data : (Array.isArray(data && data.items) ? data.items : null);
      if (!list) throw new Error('items.json 형식이 올바르지 않아요.');
      state.items = list.map(normalizeItem).filter(Boolean);
      state.loadState = 'ready';
    } catch (err) {
      console.warn('[agit-items] 데이터를 불러오지 못했어요:', err);
      state.items = [];
      state.loadState = 'error';
    }
    refreshUrgent();
    render();
  }

  /* ---------- Events ---------- */
  function bindEvents() {
    // Tabs (click + roving arrow keys)
    const tabs = $$('.tab');
    const selectTab = (tab) => {
      state.tab = tab.dataset.tab;
      render();
    };
    tabs.forEach((tab) => tab.addEventListener('click', () => selectTab(tab)));
    $('.tabs').addEventListener('keydown', (event) => {
      const keys = ['ArrowLeft', 'ArrowRight', 'Home', 'End'];
      if (!keys.includes(event.key)) return;
      const index = tabs.indexOf(document.activeElement);
      if (index < 0) return;
      event.preventDefault();
      let next = index;
      if (event.key === 'ArrowLeft') next = (index - 1 + tabs.length) % tabs.length;
      if (event.key === 'ArrowRight') next = (index + 1) % tabs.length;
      if (event.key === 'Home') next = 0;
      if (event.key === 'End') next = tabs.length - 1;
      selectTab(tabs[next]);
      tabs[next].focus();
    });

    // Wishlist filter toggle
    $('#wishToggle').addEventListener('click', () => {
      state.onlyWish = !state.onlyWish;
      render();
    });

    // Urgent horizontal strip arrows + scroll state
    $('#urgentPrev').addEventListener('click', () => {
      const track = $('#urgentTrack');
      track.scrollBy({ left: -Math.max(180, Math.floor(track.clientWidth * 0.7)), behavior: 'smooth' });
    });
    $('#urgentNext').addEventListener('click', () => {
      const track = $('#urgentTrack');
      track.scrollBy({ left: Math.max(180, Math.floor(track.clientWidth * 0.7)), behavior: 'smooth' });
    });
    $('#urgentTrack').addEventListener('scroll', updateUrgentNav, { passive: true });
    window.addEventListener('resize', updateUrgentNav);

    // Sort select (per-tab memory)
    $('#sortSelect').addEventListener('change', (event) => {
      state.sort[state.tab] = event.target.value;
      render();
    });

    // Pagination
    $('#pagePrev').addEventListener('click', () => goToPage(state.page - 1));
    $('#pageNext').addEventListener('click', () => goToPage(state.page + 1));
    $('#pageNumbers').addEventListener('click', (event) => {
      const btn = event.target.closest('.pagination__num');
      if (!btn) return;
      goToPage(Number(btn.dataset.page));
    });

    // Filter bottom sheet
    const sheet = $('#filterSheet');
    $('#filterBtn').addEventListener('click', openSheet);
    $('#filterClose').addEventListener('click', closeSheet);
    sheet.addEventListener('cancel', (event) => {
      event.preventDefault();
      closeSheet();
    });
    sheet.addEventListener('click', (event) => {
      if (event.target === sheet) closeSheet();
    });
    sheet.addEventListener('close', () => {
      document.documentElement.classList.remove('sheet-open');
      $('#filterBtn').setAttribute('aria-expanded', 'false');
    });
    $('#sheetSeasons').addEventListener('click', (event) => {
      const btn = event.target.closest('.option');
      if (!btn) return;
      draft.season = btn.dataset.value;
      syncSheetOptions();
    });
    $('#sheetCategories').addEventListener('click', (event) => {
      const btn = event.target.closest('.option');
      if (!btn) return;
      draft.category = btn.dataset.value;
      syncSheetOptions();
    });
    $('#sheetReset').addEventListener('click', () => {
      draft = { season: '전체', category: '전체' };
      syncSheetOptions();
    });
    $('#sheetApply').addEventListener('click', applySheet);

    // Active filter tags (click tag to remove / reset all)
    $('#activeFilterTags').addEventListener('click', (event) => {
      const tag = event.target.closest('.filter-tag');
      if (!tag) return;
      if (tag.dataset.kind === 'wish') state.onlyWish = false;
      if (tag.dataset.kind === 'season') state.season = '전체';
      if (tag.dataset.kind === 'category') state.category = '전체';
      render();
    });
    $('#clearFilters').addEventListener('click', () => {
      state.season = '전체';
      state.category = '전체';
      state.onlyWish = false;
      render();
    });

    // Search
    const input = $('#searchInput');
    input.addEventListener('input', () => {
      state.query = input.value;
      render();
    });
    input.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && input.value) {
        event.preventDefault();
        input.value = '';
        state.query = '';
        render();
      }
    });
    $('#searchClear').addEventListener('click', () => {
      input.value = '';
      state.query = '';
      render();
      input.focus();
    });

    // Reset / retry
    $('#resetFilters').addEventListener('click', () => {
      state.tab = 'all';
      state.season = '전체';
      state.category = '전체';
      state.onlyWish = false;
      state.query = '';
      input.value = '';
      render();
    });
    $('#retryLoad').addEventListener('click', loadItems);

    // Refresh "today" when the tab returns after midnight (Seoul)
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        const today = getSeoulToday();
        if (today !== state.today) {
          refreshUrgent();
          render();
        }
      }
    });
  }

  /* ---------- Init ---------- */
  state.wish = loadWishlist();
  buildOptionGroup($('#sheetSeasons'), SEASONS);
  buildOptionGroup($('#sheetCategories'), CATEGORIES);
  bindEvents();
  loadItems();
})();
