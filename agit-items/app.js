/* 아지트 공구·육아템 — data-driven cards with automatic groupbuy expiry (Asia/Seoul) */
(() => {
  'use strict';

  const DATA_URL = 'data/items.json';
  const SEOUL_TZ = 'Asia/Seoul';
  const DAY_MS = 86400000;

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

  // 정렬 옵션 (탭별). 기본값: 전체=추천(공구 마감임박+육아템 인기), 공구=마감임박순, 육아템=인기순.
  const SORT_OPTIONS = {
    all: [
      { value: 'default', label: '추천순' },
      { value: 'popular', label: '인기순' },
      { value: 'sales', label: '판매량순' },
      { value: 'reviews', label: '리뷰순' },
    ],
    groupbuy: [
      { value: 'deadline', label: '마감임박순' },
      { value: 'popular', label: '인기순' },
      { value: 'sales', label: '판매량순' },
      { value: 'reviews', label: '리뷰순' },
    ],
    item: [
      { value: 'popular', label: '인기순' },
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

  const state = {
    tab: 'all',
    season: '전체',
    category: '전체',
    query: '',
    sort: { ...DEFAULT_SORT },
    today: getSeoulToday(),
    items: [],
    loadState: 'loading', // loading | ready | error
  };

  // 바텀시트에서 편집 중인 임시 선택 (적용하기를 눌러야 state에 반영)
  let draft = { season: '전체', category: '전체' };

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

    const item = {
      _order: index,
      id: str(raw.id) || `item-${index}`,
      type,
      title,
      url,
      brand: str(raw.brand),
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
      affiliate: normalizeAffiliate(raw.affiliate),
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

  /* ---------- Status (auto-expire is the core rule) ---------- */
  function computeStatus(item, todayMs) {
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
      item.title, item.brand, item.categories.join(' '), item.seasons.join(' '),
      item.ageTag, item.point, item.popularityNote, ...item.keywords,
    ].join(' ').toLowerCase();
    return tokens.every((t) => haystack.includes(t));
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

  // 전체 탭 추천순: 진행 중 공구(마감임박순) → 상시 육아템(인기순)
  function defaultOrder(a, b) {
    const ta = a.item.type === 'groupbuy' ? 0 : 1;
    const tb = b.item.type === 'groupbuy' ? 0 : 1;
    if (ta !== tb) return ta - tb;
    if (ta === 0) return compareDeadline(a, b);
    return comparePopularity(a, b);
  }

  function compareByMetric(a, b, key, dir) {
    const av = a.item[key];
    const bv = b.item[key];
    const aOk = hasNumber(av);
    const bOk = hasNumber(bv);
    if (!aOk && !bOk) return defaultOrder(a, b);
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
    const afterChipQuery = visible.filter(({ item }) => matchesSeason(item) && matchesCategory(item) && matchesQuery(item));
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

  function createImage(item) {
    if (!item.image) return null;
    const img = document.createElement('img');
    img.className = 'card__img';
    img.src = item.image;
    img.alt = item.imageAlt || item.title;
    img.loading = 'lazy';
    img.decoding = 'async';
    img.addEventListener('error', () => {
      img.replaceWith(createPlaceholder(item));
    }, { once: true });
    return img;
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

  function renderCard({ item, status }) {
    const card = el('article', `card card--${item.type}`);
    card.dataset.id = item.id;

    const media = el('div', 'card__media');
    const img = createImage(item);
    media.append(img || createPlaceholder(item));

    const badges = el('div', 'card__badges');
    badges.append(createStatusBadge(item, status));
    media.append(badges);

    if (item.category) {
      const catBadge = el('span', 'card__cat');
      const extras = item.categories.slice(1);
      catBadge.textContent = extras.length ? `${item.category} +${extras.length}` : item.category;
      catBadge.title = item.categories.join(' · ');
      media.append(catBadge);
    }

    const body = el('div', 'card__body');
    if (item.brand) body.append(el('p', 'card__brand', item.brand));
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

    const stats = createStatsLine(item);
    if (stats) body.append(stats);

    const price = createPrice(item);
    if (price) body.append(price);

    const ctaLabel = CTA_LABEL[item.type];
    const cta = document.createElement('a');
    cta.className = 'card__cta';
    cta.href = item.url;
    cta.target = '_blank';
    cta.rel = 'noopener noreferrer';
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
    btn.setAttribute('aria-label', `${label} 필터 해제`);
    btn.append(el('span', null, label));
    btn.insertAdjacentHTML('beforeend', CLEAR_X);
    return btn;
  }

  function renderActiveFilters() {
    const wrap = $('#activeFilters');
    const host = $('#activeFilterTags');
    const nodes = [];
    if (state.season !== '전체') nodes.push(makeFilterTag('season', state.season, `계절 · ${state.season}`));
    if (state.category !== '전체') nodes.push(makeFilterTag('category', state.category, `품목 · ${state.category}`));
    host.replaceChildren(...nodes);
    wrap.hidden = nodes.length === 0;

    const btn = $('#filterBtn');
    btn.classList.toggle('is-active', nodes.length > 0);
    const bubble = $('#filterCount');
    bubble.textContent = String(nodes.length);
    bubble.hidden = nodes.length === 0;
  }

  function render() {
    const view = computeView();
    const grid = $('#itemGrid');
    const resultBar = $('#resultBar');
    const loadingNote = $('#loadingNote');

    renderTabs(view.counts);
    renderSortControl();
    renderActiveFilters();

    const query = state.query.trim();
    $('#searchClear').hidden = query.length === 0;
    const searchBox = $('#searchInput').closest('.search');
    if (searchBox) searchBox.classList.toggle('has-value', query.length > 0);

    grid.replaceChildren(...view.entries.map(renderCard));

    loadingNote.hidden = state.loadState !== 'loading';

    const ready = state.loadState === 'ready';
    const error = state.loadState === 'error';
    const hasEntries = view.entries.length > 0;
    const isEmptyAll = ready && view.visibleCount === 0;
    const isEmptyFiltered = ready && view.visibleCount > 0 && !hasEntries;

    $('#emptyAll').hidden = !isEmptyAll;
    $('#emptyFiltered').hidden = !isEmptyFiltered;
    $('#loadError').hidden = !error;

    resultBar.hidden = !(ready && hasEntries);
    if (ready && hasEntries) {
      const count = $('#resultCount');
      count.replaceChildren(
        document.createTextNode('총 '),
        el('strong', null, String(view.entries.length)),
        document.createTextNode('개')
      );
      const [, mm, dd] = (state.today || '').split('-');
      $('#resultDate').textContent = (mm && dd) ? `오늘 ${Number(mm)}.${Number(dd)} 기준` : '';
    }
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
    state.today = getSeoulToday();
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

    // Sort select (per-tab memory)
    $('#sortSelect').addEventListener('change', (event) => {
      state.sort[state.tab] = event.target.value;
      render();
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
      if (tag.dataset.kind === 'season') state.season = '전체';
      if (tag.dataset.kind === 'category') state.category = '전체';
      render();
    });
    $('#clearFilters').addEventListener('click', () => {
      state.season = '전체';
      state.category = '전체';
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
          state.today = today;
          render();
        }
      }
    });
  }

  /* ---------- Init ---------- */
  buildOptionGroup($('#sheetSeasons'), SEASONS);
  buildOptionGroup($('#sheetCategories'), CATEGORIES);
  bindEvents();
  loadItems();
})();
