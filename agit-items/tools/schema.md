# 아지트 공구·육아템 — 데이터 규격 (`data/items.json`)

비서가 실제 공구·육아템을 채워 넣을 때 따르는 규격입니다.
기계 검증용 스키마: [`data/items.schema.json`](../data/items.schema.json) · 검증 스크립트: `python3 tools/validate_items.py`

> **원칙: 가짜 공구 날짜·가짜 링크·확인되지 않은 판매량/리뷰 수 금지.**
> 실제로 확인한 값만 입력하고, 모르는 값은 `null`로 둡니다. (`null`은 화면에 표시되지 않음)

---

## 1. 파일 형식

```json
{
  "version": 1,
  "updatedAt": "2026-12-22",
  "items": [ /* 항목 */ ]
}
```

| 루트 필드 | 필수 | 타입 | 설명 |
|---|---|---|---|
| `version` | ✔ | 정수 | `1` 고정 |
| `updatedAt` | 권장 | `YYYY-MM-DD` | 마지막 갱신일 (Asia/Seoul) |
| `items` | ✔ | 배열 | 공구·육아템 항목 배열. 비어 있으면 빈 상태 화면이 표시됨 |

---

## 2. 항목 필드

### 필수

| 필드 | 타입 | 설명 |
|---|---|---|
| `id` | 문자열 | 고유 slug. 영문 소문자·숫자·하이픈 (`fleece-jacket-2026-12`) |
| `type` | `"groupbuy"` \| `"item"` | 공구(기간제) 또는 상시 육아템 |
| `title` | 문자열 | 제품명 |
| `brand` | 문자열 | 브랜드명 |
| `ageTag` | 문자열 | 월령/연령 태그 — `전연령`, `돌 전후`, `1~3세` 등. **특정 개월수 고정 금지** |
| `point` | 문자열 | 한 줄 포인트 문구 |
| `url` | 문자열 | `https://` 링크 (공구 페이지·상세·제휴 링크). 새 탭으로 열림 |

### 필터 — 2단 구조 (계절 · 품목), 둘 다 선택

상단 `[필터 ▾]` 버튼 → 바텀시트에서 **계절**과 **품목**을 각각 하나씩 고릅니다.

#### 계절 (`season` 문자열 또는 `seasons` 배열)

`전체`(필터 UI 전용) · `봄` · `여름` · `가을` · `겨울` · `사계절`

- `season`: 대표 계절 단일 문자열 (선택, `null` 가능)
- `seasons`: 계절 배열 (선택, 예: `["겨울", "사계절"]`)
- 둘 다 있으면 모두 필터에 매칭됩니다. 하나만 있어도 됩니다.
- **`season`이 `null`(또는 생략, 빈 배열)이면 `전체`·`사계절` 필터에서 보입니다.** (특정 계절 칩에서는 제외)
- `사계절` 값이 들어간 항목도 `전체`·`사계절` 필터에서 보입니다.

#### 품목 (`category` 문자열 또는 `categories` 배열)

`전체`(필터 UI 전용) · `외투` · `가디건` · `상의` · `나시` · `하의` · `한벌옷` · `잠옷` · `신발` · `모자` · `악세사리` · `방한` · `외출` · `나들이` · `생활` · `위생` · `유아식` · `간식` — **17종 단독 카테고리**

- `category`: 대표 카테고리 **단일 문자열** (카드 배지·플레이스홀더 아이콘에 사용)
- `categories`: 카테고리 **배열** (예: `["신발", "방한"]`) — 해당하는 모든 품목 칩 필터에 매칭됨
- 둘 다 있으면 `category`가 대표(배지)이고, 필터는 `category` + `categories` 모두에 적용됩니다. `category` 없이 `categories`만 있어도 됩니다(첫 항목이 대표).
- **`category`/`categories`가 없는 항목도 제외되지 않습니다.** 필터 `전체`에서 기본 아이콘(🛍️)과 함께 보이고, 특정 품목 칩에서는 제외됩니다.

**플레이스홀더 아이콘 매핑(`app.js`) — 품목 카테고리(17종):**

| 카테고리 | 아이콘 | 카테고리 | 아이콘 | 카테고리 | 아이콘 |
|---|---|---|---|---|---|
| 외투 | 🧥 | 한벌옷 | 👶 | 방한 | 🧣 |
| 가디건 | 🧶 | 잠옷 | 🌙 | 외출 | 🚶 |
| 상의 | 👕 | 신발 | 👟 | 나들이 | 🧺 |
| 나시 | 🎽 | 모자 | 🧢 | 생활 | 🧹 |
| 하의 | 👖 | 악세사리 | 🎀 | 위생 | 🧴 |
| 유아식 | 🥣 | 간식 | 🍪 | (카테고리 없음) | 🛍️ |

> 계절 칩에는 별도 아이콘 없이 텍스트만 표시합니다. (`겨울`은 품목이 아니라 계절 필터 소속)

### 날짜 (`type`별 규칙) — 자동 마감의 기준

| 필드 | groupbuy | item | 설명 |
|---|---|---|---|
| `startDate` | **필수** `YYYY-MM-DD` | `null` | 공구 시작일 |
| `endDate` | **필수** `YYYY-MM-DD` | `null` | 공구 마감일 |

브라우저의 **Asia/Seoul 기준 오늘 날짜**와 비교해 화면이 자동으로 변합니다.

| 조건 | 화면 표시 |
|---|---|
| `today < startDate` | `D-{n} 오픈 예정` 배지 (노출) |
| `startDate <= today < endDate` | `D-{n} 마감` 배지 (노출) |
| `today === endDate` | `오늘 마감!` 강조 배지 (노출) |
| `today > endDate` | **자동 숨김** (목록에서 제거) |
| `startDate`/`endDate` 누락·형식 오류·`endDate < startDate` | **자동 숨김** (안전 우선, 콘솔 경고) |

> `item`(상시 육아템)은 날짜와 무관하게 항상 노출됩니다.

### 가격·할인

| 필드 | 타입 | 설명 |
|---|---|---|
| `originalPrice` | 정수 \| `null` | 정가(원). 있으면 취소선 표시 |
| `price` | 정수 \| `null` | 공구가/최저가(원). 강조 표시 |
| `discountRate` | 정수 \| `null` | 할인율(%). 생략하면 `originalPrice`와 `price`로 자동 계산 |

### 인기·판매량·리뷰 (모두 선택, `null` 가능 — **확인된 값만**)

| 필드 | 타입 | 설명 |
|---|---|---|
| `rank` | 정수 ≥ 1 \| `null` | 인기 순위. `1`이 가장 높음. **인기순** 정렬 기준(오름차순, `null`은 뒤로). 값이 있으면 카드에 `인기 N위` 배지 표시 |
| `salesCount` | 정수 ≥ 0 \| `null` | 판매량/구매수. **판매량순** 정렬 기준(내림차순). 값이 있으면 카드에 `판매 1,230+` 표시 |
| `reviewCount` | 정수 ≥ 0 \| `null` | 리뷰 수. **리뷰순** 정렬 기준(내림차순). 값이 있으면 카드에 `리뷰 482` 표시 |
| `popularityNote` | 문자열 | 선정 근거 1줄 (예: `네이버 쇼핑 베스트 2026-12`). `인기 N위` 배지의 툴팁·접근성 라벨로 노출, 검색에도 포함 |

> `salesCount`/`reviewCount`가 `null` 또는 `0`이면 **화면에 표시되지 않습니다.** 추정·반올림한 가짜 숫자를 넣지 마세요.

### 이미지·기타 (선택)

| 필드 | 타입 | 설명 |
|---|---|---|
| `image` | 문자열 \| `null` | 대표 이미지 경로(`assets/items/xxx.jpg`) 또는 `https://` URL. `null`이면 카테고리 아이콘 플레이스홀더 |
| `imageAlt` | 문자열 | 이미지 대체 텍스트 (없으면 `title` 사용) |
| `keywords` | 문자열 배열 | 검색 보조 키워드 |
| `createdAt` / `updatedAt` | `YYYY-MM-DD` | 등록일·수정일 (선택) |
| `affiliate` | 객체 \| `null` | 제휴 링크 안내. 있으면 카드 하단에 공정위 문구 자동 표시 |

`affiliate` 객체:

```json
"affiliate": {
  "network": "coupang",
  "disclosure": "이 포스팅은 쿠팡 파트너스 활동의 일환으로, 이에 따른 일정액의 수수료를 제공받습니다."
}
```

- `network`: `coupang` | `brandconnect` | `naver` | `other`
- `disclosure`: 생략하면 network별 기본 공정위 문구 사용

---

## 3. 화면 정렬 규칙

정렬 드롭다운은 컨트롤 바 오른쪽에 있으며 탭별로 따로 기억합니다(세션 내).

| 탭 | 선택 가능한 정렬 | 기본값 |
|---|---|---|
| `전체` | 추천순 · 인기순 · 판매량순 · 리뷰순 | **추천순** = 진행 중 공구(마감임박순) → 상시 육아템(인기순) |
| `🔥 공구` | 마감임박순 · 인기순 · 판매량순 · 리뷰순 | **마감임박순** (`endDate` 오름차순 = `오늘 마감!`이 가장 위) |
| `🍼 육아템` | 인기순 · 판매량순 · 리뷰순 | **인기순** (`rank` 오름차순) |

- `인기순`: `rank` 오름차순(1위 먼저), `null`은 뒤로 → 동률/없음은 원래 순서
- `판매량순`: `salesCount` 내림차순, `null`은 뒤로
- `리뷰순`: `reviewCount` 내림차순, `null`은 뒤로
- `마감임박순`: `endDate` 오름차순(빠른 마감 먼저)
- `전체` 탭에서 인기·판매량·리뷰순을 고르면 공구·육아템을 한 줄로 합쳐 해당 수치 기준으로 정렬합니다(수치가 없는 항목은 뒤로, 뒤쪽은 추천순).
- 계절·품목 필터와 키워드 검색, 정렬은 함께 적용됩니다. (탭 개수 배지 = 현재 계절·품목 + 검색 조건에 맞는 노출 항목 수)

### 필터 UI 사용법 (`[필터 ▾]` 바텀시트)

1. 컨트롤 바의 `필터` 버튼 → 바텀시트에서 **계절**(전체/봄/여름/가을/겨울/사계절)과 **품목**(전체 + 17종)을 각각 하나씩 선택
2. `초기화`는 시트 안의 선택만 비우고, `적용하기`를 눌러야 화면에 반영
3. 적용된 필터는 컨트롤 바 아래 작은 태그(`계절 · 여름 ×`, `품목 · 신발 ×`)로만 표시되며, 태그를 누르면 바로 해제 / 오른쪽 `초기화`는 한 번에 해제

---

## 4. 작성 예시 (형식 예시 — 실제 판매 데이터 아님)

> 아래 날짜·가격·순위·URL은 **형식 설명용 가상 예시**입니다. 실제 `data/items.json`에 그대로 옮기지 말고, 확인된 실제 데이터로 바꿔 입력하세요.

```json
{
  "version": 1,
  "updatedAt": "2026-12-22",
  "items": [
    {
      "id": "example-fleece-jacket",
      "type": "groupbuy",
      "title": "아기 후리스 방한 외투",
      "brand": "예시브랜드",
      "category": "외투",
      "categories": ["외투", "방한"],
      "season": "겨울",
      "seasons": ["겨울"],
      "ageTag": "1~3세",
      "point": "보들보들 기모 안감으로 겨울 외출 걱정 없는 아기 외투",
      "image": "assets/items/example-fleece-jacket.jpg",
      "originalPrice": 59000,
      "price": 39000,
      "discountRate": 34,
      "rank": 1,
      "salesCount": 1230,
      "reviewCount": 482,
      "popularityNote": "예시: 판매처 베스트 기준",
      "startDate": "2026-12-18",
      "endDate": "2026-12-28",
      "url": "https://example.com/groupbuy/example-fleece-jacket",
      "affiliate": { "network": "coupang" }
    },
    {
      "id": "example-baby-sleeveless",
      "type": "item",
      "title": "아기 여름 나시 3종 세트",
      "brand": "예시브랜드",
      "categories": ["나시", "상의"],
      "seasons": ["여름"],
      "ageTag": "돌 전후",
      "point": "시원한 면 소재로 여름철 매일 갈아입히기 좋은 나시",
      "image": null,
      "originalPrice": null,
      "price": 12900,
      "discountRate": null,
      "rank": 2,
      "salesCount": null,
      "reviewCount": 128,
      "popularityNote": "예시: 리뷰 수 기준",
      "startDate": null,
      "endDate": null,
      "url": "https://example.com/item/example-baby-sleeveless",
      "affiliate": null
    },
    {
      "id": "example-no-category",
      "type": "item",
      "title": "카테고리 미지정 아기용품",
      "brand": "예시브랜드",
      "season": null,
      "ageTag": "전연령",
      "point": "품목·계절을 아직 정하지 않아도 '전체'와 '사계절'에서 보이는 예시",
      "price": 9900,
      "startDate": null,
      "endDate": null,
      "url": "https://example.com/item/example-no-category"
    }
  ]
}
```

---

## 5. 데이터 갱신·배포 절차

1. `data/items.json` 수정 (이미지는 `assets/items/`에 넣고 상대 경로 기입)
2. 검증:
   ```bash
   python3 tools/validate_items.py
   ```
   오류가 있으면 커밋하지 말고 수정합니다. (마감 지난 공구는 오류가 아니라 "자동 숨김 예정" 안내로 출력)
3. 커밋 & 푸시 → GitHub Pages(main / root)가 1~2분 안에 자동 반영:
   ```bash
   git add -A && git commit -m "data: 공구·육아템 업데이트" && git push
   ```
4. 앱은 `fetch('data/items.json?v=타임스탬프', {cache:'no-store'})`로 읽기 때문에 방문 시 최신 데이터를 바로 반영합니다.
5. 실제 사이트에서 탭·필터 바텀시트·정렬·마감 배지를 눈으로 확인합니다.
