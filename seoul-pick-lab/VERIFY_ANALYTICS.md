# GA4 계측 · 수익 링크 배관 (2026-12-06)

대상: https://slwl120001-arch.github.io/seoul-pick-lab/

## 1. GA4
- 계정 `먹고 노는 식단연구소`(417699930) / 속성 `먹고 노는 식단연구소`(566233220)에 **웹 스트림 `Seoul Pick Lab`** 추가 (stream id `16490326507`)
- **측정 ID `G-QFG7D10EYK`** — `tools/analytics_pipeline.py` 의 `GA_ID` 가 유일한 원본
- 모든 페이지(index + product 17 + 신규 페이지) `<head>` 안 `<!-- ga4:start -->` 블록에 gtag.js 직접 설치
- 같은 속성 안의 두 번째 스트림이라 리포팅은 **페이지 경로 `/seoul-pick-lab/` 필터 또는 스트림명**으로 분리해서 본다(식단연구소 트래픽과 합산됨).

## 2. 아웃바운드 이벤트 (`assets/js/spl-track.js`)
구매 버튼 클릭 한 번에 두 이벤트가 나간다.

| 이벤트 | 파라미터 |
|---|---|
| `select_item` | `item_list_id=spl_<page_type>`, `item_list_name=<page_type>`, `items[0].item_id/item_name/item_brand/price/currency(USD)/item_category(=retailer)` |
| `outbound_click` | `retailer`(Amazon US / Olive Young US), `item_id`, `item_name`, `item_brand`, `price`, `currency`, `page_type`(record·routine·grid·sheet), `link_url`, `link_domain` |

`page_type` 로 어디서 눌렸는지 갈린다: `record`(상품 상세), `routine`(루틴 카드), `grid`(전체 그리드), `sheet`(모달 하단 바).
태그는 링크에 정적으로 붙는다(`data-buy`, `data-item`, `data-item-name`, `data-brand`, `data-price`, `data-page-type`).

## 3. Olive Young 링크
- `global.oliveyoung.com` 일반 검색 링크 **전부 제거**(0건).
- 실제 판매 상품 14종은 **`us.oliveyoung.com/products/UA…` 딥링크**로 교체.
- OY US 미판매 3종(Beauty of Joseon, COSRX Pimple Patch, Pyunkang Yul)은 `us.oliveyoung.com/search?q=…` + 라벨 `Search Olive Young US`.
- 상품 ID·가격·확인일은 `tools/oy-us-links.json` (2026-12-06 OY US 검색 API 실측).
- 주의: medicube는 US에 **70패드 리필 세트($32.90)** 만 있고, biodance는 **16매 박스($62)** 만 있다. ILLIYOON은 품절(`in_stock=false`).
- 무료배송 기준: 사이트가 쓰던 `$60`(Global 기준)은 US몰과 달라 **`$35`**(OY US Shipping 정책, 2026-08-18 갱신)로 수정. `$6.95` 미만 배송비 있음.

## 4. 어필리에이트 태그
- **Amazon US Associates 태그: 미설정** (태그 없음 → 링크는 비제휴, 사이트 문구도 "unaffiliated" 유지)
- 올리브영: OY US 제휴는 **Rakuten Advertising** 경유가 공식 경로(`us.oliveyoung.com/affiliate` 확인, 2026-12-06). 승인 후 받은 링크/파라미터를 넣어야 수익 발생.

## 5. 재생성 방법
```bash
python3 tools/analytics_pipeline.py          # 새 페이지에 GA4·트래커·OY 링크 반영 (idempotent)
python3 tools/analytics_pipeline.py --check  # 누락 점검 (drift 있으면 exit 1)
```
