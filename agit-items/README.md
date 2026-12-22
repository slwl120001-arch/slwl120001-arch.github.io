# 아지트 공구 · 육아템 (`agit-items`)

네이버 블로그 `ajk15` **「아지트」**(아이랑 지내는 트렌드)와 연동하는 정적 웹앱입니다.
진행 중인 공구(공동구매)와 상시 육아템을 모아 보여주고, **마감일이 지난 공구는 자동으로 숨깁니다.**

- 라이브: https://slwl120001-arch.github.io/agit-items/
- GitHub 배포 위치: https://github.com/slwl120001-arch/slwl120001-arch.github.io/tree/main/agit-items
  - 연결된 GitHub App 토큰에 신규 레포 생성 권한이 없어(`403 Resource not accessible by integration`), 같은 GitHub Pages 사이트의 `slwl120001-arch.github.io` 레포 **`agit-items/` 하위 폴더**로 배포했습니다. (라이브 URL은 동일)
  - 전용 레포 `slwl120001-arch/agit-items`가 열리면 이 폴더의 파일을 그대로 옮겨 `main` / root Pages로 올리면 됩니다.
- 로컬 작업 사본: `/workspace/repo_agit_items/`
- 블로그: https://blog.naver.com/ajk15
- 유지비 0원: GitHub Pages (`main` 브랜치 / root) · 순수 HTML/CSS/JS · 빌드 도구 없음
- **`meal-lab` 레포와는 완전히 별도**로 동작합니다.

---

## 폴더 구조

```
agit-items/
├── index.html            # 화면 뼈대 (헤더·탭·컨트롤바·리스트·빈 상태·필터 바텀시트·푸터)
├── style.css             # 모바일 퍼스트 스타일 (아지트 브랜드 컬러)
├── app.js                # 데이터 로딩·자동 마감·필터·정렬·카드 렌더
├── data/
│   ├── items.json        # 실제 노출 데이터 (초기: 빈 목록)
│   └── items.schema.json # JSON Schema (draft 2020-12) — 데이터 규격
├── tools/
│   ├── schema.md         # 비서용 데이터 규격 문서 · 작성 예시 · 절차
│   └── validate_items.py # data/items.json 검증 스크립트 (표준 라이브러리)
├── assets/favicon.svg
├── .nojekyll             # GitHub Pages Jekyll 처리 방지
└── README.md
```

---

## 화면 · 기능

### 브랜드 톤
- 배경 `#FBF9F2` (따뜻한 크림) · 메인 `#476B43` (세이지 그린) · 서브 텍스트 `#564332` (웜 브라운)
- 카드 `#FFFFFF`, 은은한 테두리 `#E5E7DF`
- 한글 폰트: **Pretendard**(CDN) + **Noto Sans KR**(Google Fonts CDN) 폴백

### 헤더
- `아지트` 로고(집 모양 마크) + `공구 · 육아템 모아보기` 서브타이틀
- `블로그 바로가기` → https://blog.naver.com/ajk15 (새 탭, `rel="noopener noreferrer"`)

### 탭 3개
| 탭 | 내용 | 기본 정렬 |
|---|---|---|
| `전체` | 공구 + 육아템 | **추천순** = 진행 중 공구(마감임박순) → 상시 육아템(인기순) |
| `🔥 공구` | `type: "groupbuy"` | **마감임박순** |
| `🍼 육아템` | `type: "item"` | **인기순** |

### 한 줄 컨트롤 바 (무신사/오늘의집 스타일)
평소 상단은 간결하게 한 줄로만 유지합니다.

```
[ 🔍 제품·브랜드 검색 ]  [ ⚙ 필터 ▾ ]  [ 인기순 ▾ ]
```

- 검색창: 실시간 키워드 검색(제품명·브랜드·품목·계절·월령 태그·포인트·선정 근거·보조 키워드), 공백으로 여러 단어 AND 검색, `Esc`/× 버튼으로 지우기
- `필터` 버튼: 활성 필터가 있으면 개수 배지(`1`·`2`)와 세이지 강조 표시
- 정렬 셀렉트: 현재 탭에서 고를 수 있는 정렬 옵션이 바뀜 (탭별 선택 기억)
- **선택된 필터가 있을 때만** 컨트롤 바 아래에 작은 태그(`계절 · 여름 ×`, `품목 · 신발 ×`)가 1~2개 + `초기화`가 나타남. 태그를 누르면 해당 필터만 해제, `초기화`는 한 번에 해제.

### 필터 바텀시트 (`[필터 ▾]`)
버튼을 누르면 어두운 배경 위로 **바텀시트(네이티브 `<dialog>`, 최대 너비 560px·최대 높이 88dvh)** 가 올라옵니다. 시트 안은 세로 스크롤, 배경 페이지는 스크롤 잠금.

- **계절** (1개 선택, 3열 그리드): `전체` · `봄` · `여름` · `가을` · `겨울` · `사계절`
- **품목** (1개 선택, wrap 칩): `전체` 외 17종
  `외투` · `가디건` · `상의` · `나시` · `하의` · `한벌옷` · `잠옷` · `신발` · `모자` · `악세사리` · `방한` · `외출` · `나들이` · `생활` · `위생` · `유아식` · `간식`
- 하단 `초기화`(시트 안 선택 비움) / `적용하기`(닫고 반영)
- 닫기: X 버튼 · 배경(백드롭) 클릭 · `Esc`

**필터 동작 규칙**
- `season`이 `null`(또는 생략)이면 → `전체`·`사계절` 필터에서 노출
- `season`이 `"사계절"`이면 → `전체`·`사계절` 필터에서 노출
- `season`이 `"봄"` 등이면 → `전체`·해당 계절 필터에서 노출
- `category`/`categories`가 없는 항목도 제외하지 않고 → `전체` 필터에서 기본 아이콘(🛍️)으로 노출
- 품목·계절·검색·탭 조건은 모두 AND로 함께 적용됩니다.

**플레이스홀더 아이콘 (`app.js` `CATEGORY_ICON`)**

| 품목 | 아이콘 | 품목 | 아이콘 | 품목 | 아이콘 |
|---|---|---|---|---|---|
| 외투 | 🧥 | 한벌옷 | 👶 | 방한 | 🧣 |
| 가디건 | 🧶 | 잠옷 | 🌙 | 외출 | 🚶 |
| 상의 | 👕 | 신발 | 👟 | 나들이 | 🧺 |
| 나시 | 🎽 | 모자 | 🧢 | 생활 | 🧹 |
| 하의 | 👖 | 악세사리 | 🎀 | 위생 | 🧴 |
| 유아식 | 🥣 | 간식 | 🍪 | (품목 없음) | 🛍️ |

### 카드 UI
- 대표 이미지 4:3 (없거나 로드 실패 시 **카테고리 아이콘 플레이스홀더**)
- 상태 배지: `D-n 오픈 예정` / `D-n 마감` / `오늘 마감!`(강조) / `🍼 육아템`
- 품목 배지(우상단, `categories`가 여러 개면 `대표 +N`), 브랜드명, 제품명, 월령 태그
- `rank`가 있으면 **`인기 N위`** 배지 (선정 근거 `popularityNote`는 툴팁·접근성 라벨)
- 한 줄 포인트
- `salesCount`/`reviewCount`가 **있을 때만** `판매 1,230+ · 리뷰 482` 형태로 작게 노출 (`null`·0이면 숨김 — 가짜 숫자 금지)
- 가격: 할인율 + 공구가/최저가(강조) + 정가(취소선)
- CTA: 공구 `공구 보러가기` / 육아템 `상세 보기` (새 탭, `rel="noopener noreferrer"`)
- `affiliate`가 있는 카드만 하단에 **공정위 문구** 자동 표시 (쿠팡 파트너스 / 브랜드 커넥트 기본 문구 내장)

### 자동 마감 처리 (핵심)
브라우저의 **Asia/Seoul 기준 오늘 날짜(YYYY-MM-DD)** 와 `startDate`/`endDate`를 비교합니다.

| 조건 (`type: "groupbuy"`) | 표시 |
|---|---|
| `today < startDate` | `D-{n} 오픈 예정` |
| `startDate <= today < endDate` | `D-{n} 마감` |
| `today === endDate` | `오늘 마감!` (강조 배지) |
| `today > endDate` | **자동 숨김** |
| 날짜 누락·형식 오류·`endDate < startDate` | **자동 숨김** (안전 우선, 콘솔 경고) |

- `type: "item"`(상시 육아템)은 날짜와 무관하게 항상 노출됩니다.
- 탭을 다시 열거나 서울 자정을 넘기면 오늘 날짜를 다시 계산해 자동 갱신합니다.
- 데이터는 `fetch('data/items.json?v=...', { cache: 'no-store' })`로 읽어 수정 즉시 반영됩니다.

### 정렬 (탭별로 기억)
| 탭 | 옵션 | 기본값 |
|---|---|---|
| `전체` | 추천순 · 인기순 · 판매량순 · 리뷰순 | 추천순 |
| `🔥 공구` | 마감임박순 · 인기순 · 판매량순 · 리뷰순 | 마감임박순 |
| `🍼 육아템` | 인기순 · 판매량순 · 리뷰순 | 인기순 |

- `인기순`: `rank` 오름차순 (1위 먼저, `null`은 뒤로)
- `판매량순`: `salesCount` 내림차순 (`null`은 뒤로)
- `리뷰순`: `reviewCount` 내림차순 (`null`은 뒤로)
- `마감임박순`: `endDate` 오름차순
- `전체` 탭에서 인기·판매량·리뷰순을 고르면 공구·육아템을 합쳐 해당 수치 기준으로 정렬하고, 수치가 없는 항목은 뒤로(추천순) 보냅니다.

### 빈 상태
- 노출할 항목이 하나도 없을 때: **"실제 진행 중인 공구·육아템을 준비 중이에요!"** + `ajk15 블로그 보러가기` 버튼
- 필터·검색 결과가 없을 때: "조건에 맞는 공구·육아템이 없어요" + `필터 초기화`
- 데이터 로드 실패: "아이템을 불러오지 못했어요" + `다시 불러오기`

> 초기 배포 상태는 **빈 `items` 배열**입니다. 가짜 공구 날짜·가짜 링크·임시 데이터는 저장소에 넣지 않았습니다.

---

## 데이터 스키마 요약 (`data/items.json`)

```json
{
  "version": 1,
  "updatedAt": "2026-12-22",
  "items": [
    {
      "id": "fleece-jacket-2026-12",
      "type": "groupbuy",
      "title": "아기 후리스 방한 외투",
      "brand": "브랜드명",
      "category": "외투",
      "categories": ["외투", "방한"],
      "season": "겨울",
      "seasons": ["겨울"],
      "ageTag": "1~3세",
      "point": "한 줄 포인트",
      "image": "assets/items/fleece-jacket.jpg",
      "imageAlt": "제품 설명",
      "originalPrice": 59000,
      "price": 39000,
      "discountRate": 34,
      "rank": 1,
      "salesCount": 1230,
      "reviewCount": 482,
      "popularityNote": "네이버 쇼핑 베스트 2026-12",
      "startDate": "2026-12-18",
      "endDate": "2026-12-28",
      "url": "https://...",
      "affiliate": { "network": "coupang", "disclosure": "공정위 문구(생략 가능)" },
      "keywords": ["보조", "검색어"],
      "createdAt": "2026-12-22",
      "updatedAt": "2026-12-22"
    }
  ]
}
```

| 필드 | 필수 | 타입 | 비고 |
|---|---|---|---|
| `id` | ✔ | slug | 소문자·숫자·하이픈 |
| `type` | ✔ | `"groupbuy"` \| `"item"` | 공구 / 상시 육아템 |
| `title` · `brand` | ✔ | 문자열 | 제품명 · 브랜드명 |
| `ageTag` | ✔ | 문자열 | `전연령`, `돌 전후`, `1~3세` 등 (특정 개월수 고정 금지) |
| `point` | ✔ | 문자열 | 한 줄 포인트 |
| `url` | ✔ | https URL | CTA 링크 (새 탭) |
| `category` | 선택 | 문자열 | 대표 품목 카테고리 (17종 중 1) |
| `categories` | 선택 | 문자열 배열 | 다중 품목 — 모든 품목 필터에 매칭. 없으면 `전체`에서만 노출 |
| `season` | 선택 | `null` \| 문자열 | `봄`/`여름`/`가을`/`겨울`/`사계절`. `null`이면 `전체`·`사계절`에서 노출 |
| `seasons` | 선택 | 문자열 배열 | 다중 계절 |
| `startDate` · `endDate` | groupbuy만 | `YYYY-MM-DD` \| `null` | item은 `null`. 자동 마감 기준 |
| `image` · `imageAlt` | 선택 | 문자열 \| `null` | 없으면 카테고리 아이콘 표시 |
| `originalPrice` · `price` · `discountRate` | 선택 | 정수(원) | 할인율 생략 시 자동 계산 |
| `rank` | 선택 | 정수 ≥ 1 \| `null` | 인기 순위(1이 최고) — 인기순 정렬·`인기 N위` 배지 |
| `salesCount` | 선택 | 정수 ≥ 0 \| `null` | 확인된 판매량만 — 판매량순 정렬·`판매 1,230+` |
| `reviewCount` | 선택 | 정수 ≥ 0 \| `null` | 확인된 리뷰 수만 — 리뷰순 정렬·`리뷰 482` |
| `popularityNote` | 권장 | 문자열 | 선정 근거 1줄 (배지 툴팁·검색 포함) |
| `affiliate` | 선택 | 객체 \| `null` | `{ network, disclosure? }` → 공정위 문구 자동 표시 |
| `keywords` | 선택 | 문자열 배열 | 검색 보조 키워드 |

**필터 규칙 요약**
- 계절: `season`/`seasons`에 선택한 계절이 포함되면 매칭. `전체`는 모두, `사계절`은 `사계절` 또는 `season` 미지정(`null`) 항목까지 포함.
- 품목: `category` + `categories` 중 선택한 품목이 포함되면 매칭. `전체`는 품목이 없는 항목까지 모두 포함.

전체 규격·카테고리 아이콘 매핑·작성 예시·절차는 **[`tools/schema.md`](tools/schema.md)**, 기계 검증은 **[`data/items.schema.json`](data/items.schema.json)** 참고.

### 데이터 수정 후 배포
```bash
python3 tools/validate_items.py      # 검증 (오류 시 exit 1)
git add -A && git commit -m "data: 공구·육아템 업데이트" && git push
```
GitHub Pages가 1~2분 내 자동 반영합니다.

### 로컬 미리보기
```bash
python3 -m http.server 8000
# http://127.0.0.1:8000/
```

---

## 설계 메모
- 외부 라이브러리 없음(프레임워크·번들러 0) → 빠른 로딩, 유지비 0원.
- 데이터 문자열은 `textContent`/DOM API로만 렌더해 HTML 주입을 막고, 링크·이미지는 `http(s)` URL만 허용합니다.
- 공구 날짜가 불완전한 항목은 **닫힌 상태로 실패**(자동 숨김)시켜 마감된 공구가 실수로 노출되는 일을 막습니다.
- 필터는 네이티브 `<dialog>` 바텀시트(`showModal`)로 접근성(포커스 트랩·`Esc` 닫기)을 확보하고, `prefers-reduced-motion`, 키보드 탭 이동(←/→/Home/End), `aria-selected`·`aria-pressed`·`aria-expanded`·`aria-live`를 지원합니다.
