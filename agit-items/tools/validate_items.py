#!/usr/bin/env python3
"""data/items.json 검증 스크립트 (표준 라이브러리만 사용).

사용:
  python3 tools/validate_items.py [데이터 파일 경로]
기본 경로는 이 스크립트 기준 ../data/items.json.
종료 코드: 0 = 통과, 1 = 오류.
"""
from __future__ import annotations

import datetime as dt
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_DATA = ROOT / "data" / "items.json"

DATA_CATEGORIES = [
    "외투", "가디건", "상의", "나시", "하의", "한벌옷", "잠옷", "신발", "모자", "악세사리",
    "방한", "외출", "나들이", "생활", "위생", "유아식", "간식",
]
DATA_SEASONS = ["봄", "여름", "가을", "겨울", "사계절"]
TYPES = ("groupbuy", "item")
NETWORKS = ("coupang", "brandconnect", "naver", "other")
YMD_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
SLUG_RE = re.compile(r"^[a-z0-9][a-z0-9-]*$")
URL_RE = re.compile(r"^https?://")

ALLOWED_ITEM_KEYS = {
    "id", "type", "title", "brand", "category", "categories", "season", "seasons", "ageTag", "point", "keywords",
    "image", "imageAlt", "originalPrice", "price", "discountRate",
    "rank", "salesCount", "reviewCount", "popularityNote",
    "startDate", "endDate", "soldOut", "url", "affiliate", "createdAt", "updatedAt", "addedAt",
}


def is_int(v) -> bool:
    return isinstance(v, int) and not isinstance(v, bool)


def parse_ymd(v: str):
    try:
        return dt.date.fromisoformat(v)
    except (ValueError, TypeError):
        return None


def seoul_today() -> dt.date:
    return dt.datetime.now(dt.timezone(dt.timedelta(hours=9))).date()


def validate(data_path: Path) -> tuple[list[str], list[str], dict]:
    errors: list[str] = []
    warns: list[str] = []
    summary = {"items": 0, "groupbuy": 0, "item": 0, "hidden": 0}

    try:
        data = json.loads(data_path.read_text(encoding="utf-8"))
    except FileNotFoundError:
        return [f"파일이 없어요: {data_path}"], warns, summary
    except json.JSONDecodeError as exc:
        return [f"JSON 파싱 오류: {exc}"], warns, summary

    if not isinstance(data, dict):
        return ["최상위는 객체여야 합니다: { version, updatedAt, items }"], warns, summary

    if data.get("version") != 1:
        errors.append("version은 정수 1이어야 합니다.")
    if "updatedAt" in data and data["updatedAt"] is not None:
        if not (isinstance(data["updatedAt"], str) and YMD_RE.match(data["updatedAt"]) and parse_ymd(data["updatedAt"])):
            errors.append("updatedAt은 YYYY-MM-DD 형식이어야 합니다.")
    items = data.get("items")
    if not isinstance(items, list):
        errors.append("items는 배열이어야 합니다.")
        return errors, warns, summary

    today = seoul_today()
    sun_cat = {c for c in data.get("categories", []) if c not in DATA_CATEGORIES} if isinstance(data.get("categories"), list) else set()
    if sun_cat:
        errors.append(f"루트 categories에 알 수 없는 값이 있어요: {sorted(sun_cat)}")

    seen_ids: set[str] = set()
    for i, it in enumerate(items):
        p = f"items[{i}]"
        summary["items"] += 1
        if not isinstance(it, dict):
            errors.append(f"{p}: 객체가 아닙니다.")
            continue
        if isinstance(it.get("id"), str):
            p = f"items[{i}]({it['id']})"

        unknown = set(it.keys()) - ALLOWED_ITEM_KEYS
        if unknown:
            errors.append(f"{p}: 알 수 없는 필드 {sorted(unknown)}")

        # id
        iid = it.get("id")
        if not isinstance(iid, str) or not SLUG_RE.match(iid):
            errors.append(f"{p}: id는 소문자·숫자·하이픈 slug여야 합니다.")
        elif iid in seen_ids:
            errors.append(f"{p}: id 중복 '{iid}'")
        else:
            seen_ids.add(iid)

        # type
        typ = it.get("type")
        if typ not in TYPES:
            errors.append(f"{p}: type은 'groupbuy' 또는 'item'이어야 합니다.")
            continue
        summary[typ] += 1

        # text fields
        for key in ("title", "brand", "ageTag", "point"):
            if key in ("title", "brand", "ageTag", "point"):
                v = it.get(key)
                if key in ("title", "brand") and (not isinstance(v, str) or not v.strip()):
                    errors.append(f"{p}: {key}는 비어 있지 않은 문자열이어야 합니다.")
                elif key in ("ageTag", "point") and (not isinstance(v, str) or not v.strip()):
                    errors.append(f"{p}: {key}는 필수입니다. (월령 태그 / 한 줄 포인트)")
        if "ageTag" in it and isinstance(it["ageTag"], str):
            if re.search(r"\d+\s*개월", it["ageTag"]):
                warns.append(f"{p}: ageTag에 특정 개월수 고정 표기('{it['ageTag']}') — '돌 전후', '1~3세' 등 범위 태그 권장.")

        if isinstance(it.get("keywords"), list):
            if any(not isinstance(k, str) for k in it["keywords"]):
                errors.append(f"{p}: keywords는 문자열 배열이어야 합니다.")
        elif "keywords" in it:
            errors.append(f"{p}: keywords는 문자열 배열이어야 합니다.")

        # categories (선택 — 없으면 필터 '전체'에서만 노출)
        cat = it.get("category")
        cats = it.get("categories")
        cat_set: list[str] = []
        if cat is not None:
            if not isinstance(cat, str) or cat not in DATA_CATEGORIES:
                errors.append(f"{p}: category '{cat}'는 허용 품목 카테고리 17종 중 하나여야 합니다.")
            else:
                cat_set.append(cat)
        if cats is not None:
            if not isinstance(cats, list) or any(not isinstance(c, str) for c in cats):
                errors.append(f"{p}: categories는 문자열 배열이어야 합니다.")
            else:
                for c in cats:
                    if c not in DATA_CATEGORIES:
                        errors.append(f"{p}: categories에 허용되지 않은 카테고리 '{c}'")
                    elif c not in cat_set:
                        cat_set.append(c)
        if cat is None and isinstance(cats, list) and cats and cats[0] in DATA_CATEGORIES:
            warns.append(f"{p}: category(대표 카테고리)가 없어 categories[0]='{cats[0]}'을 대표로 사용합니다.")

        # seasons (선택 — null/없음이면 '전체'·'사계절' 필터에서만 노출)
        season = it.get("season")
        seasons = it.get("seasons")
        season_set: list[str] = []
        if season is not None:
            if not isinstance(season, str) or season not in DATA_SEASONS:
                errors.append(f"{p}: season '{season}'은(는) 봄·여름·가을·겨울·사계절 중 하나여야 합니다.")
            else:
                season_set.append(season)
        if seasons is not None:
            if not isinstance(seasons, list) or any(not isinstance(s, str) for s in seasons):
                errors.append(f"{p}: seasons는 문자열 배열이어야 합니다.")
            else:
                for s in seasons:
                    if s not in DATA_SEASONS:
                        errors.append(f"{p}: seasons에 허용되지 않은 계절 '{s}'")
                    elif s not in season_set:
                        season_set.append(s)

        # url
        url = it.get("url")
        if not isinstance(url, str) or not URL_RE.match(url):
            errors.append(f"{p}: url은 https://(또는 http://) 링크여야 합니다.")

        # image
        img = it.get("image")
        if img is not None and (not isinstance(img, str) or not img.strip()):
            errors.append(f"{p}: image는 경로/URL 문자열 또는 null이어야 합니다.")
        if isinstance(img, str) and not URL_RE.match(img) and not (ROOT / img).exists():
            warns.append(f"{p}: 로컬 image 파일이 아직 없어요: {img}")
        if "imageAlt" in it and not isinstance(it["imageAlt"], str):
            errors.append(f"{p}: imageAlt는 문자열이어야 합니다.")

        # prices
        for key in ("originalPrice", "price"):
            if key in it and it[key] is not None:
                if not is_int(it[key]) or it[key] < 0:
                    errors.append(f"{p}: {key}는 0 이상의 정수(원) 또는 null이어야 합니다.")
        if it.get("discountRate") is not None:
            dr = it["discountRate"]
            if not is_int(dr) or not (0 <= dr <= 100):
                errors.append(f"{p}: discountRate는 0~100 정수 또는 null이어야 합니다.")
        if is_int(it.get("originalPrice")) and is_int(it.get("price")) and it["price"] > it["originalPrice"]:
            warns.append(f"{p}: price({it['price']})가 originalPrice({it['originalPrice']})보다 큽니다.")

        # popularity metrics
        rank = it.get("rank")
        if rank is not None and (not is_int(rank) or rank < 1):
            errors.append(f"{p}: rank는 1 이상의 정수 또는 null이어야 합니다.")
        for key in ("salesCount", "reviewCount"):
            v = it.get(key)
            if v is not None and (not is_int(v) or v < 0):
                errors.append(f"{p}: {key}는 0 이상의 정수 또는 null이어야 합니다. (확인된 값만 입력)")
        if "popularityNote" in it and it["popularityNote"] is not None and not isinstance(it["popularityNote"], str):
            errors.append(f"{p}: popularityNote는 문자열이어야 합니다.")
        if rank is not None and not (isinstance(it.get("popularityNote"), str) and it["popularityNote"].strip()):
            warns.append(f"{p}: rank가 있는데 popularityNote(선정 근거)가 비어 있어요.")
        if (it.get("salesCount") is not None or it.get("reviewCount") is not None) and not (
            isinstance(it.get("popularityNote"), str) and it["popularityNote"].strip()
        ):
            warns.append(f"{p}: salesCount/reviewCount가 있는데 popularityNote(선정 근거)가 비어 있어요.")

        # dates by type
        sd, ed = it.get("startDate"), it.get("endDate")
        if typ == "groupbuy":
            sd_d, ed_d = (parse_ymd(sd) if isinstance(sd, str) and YMD_RE.match(sd) else None,
                          parse_ymd(ed) if isinstance(ed, str) and YMD_RE.match(ed) else None)
            if sd_d is None:
                errors.append(f"{p}: 공구는 startDate(YYYY-MM-DD)가 필수입니다.")
            if ed_d is None:
                errors.append(f"{p}: 공구는 endDate(YYYY-MM-DD)가 필수입니다.")
            if sd_d and ed_d:
                if ed_d < sd_d:
                    errors.append(f"{p}: endDate({ed})가 startDate({sd})보다 빠릅니다.")
                elif today > ed_d:
                    summary["hidden"] += 1
                    warns.append(f"{p}: endDate({ed})가 오늘({today}) 이전이라 화면에서 자동 숨김 처리됩니다.")
        else:  # item
            if sd is not None or ed is not None:
                errors.append(f"{p}: type='item'은 startDate/endDate가 null이어야 합니다.")

        # soldOut (선택 — 품절·판매종료로 화면에서만 자동 숨김, 데이터는 유지)
        if "soldOut" in it:
            if not isinstance(it["soldOut"], bool):
                errors.append(f"{p}: soldOut은 true/false여야 합니다.")
            elif it["soldOut"]:
                warns.append(f"{p}: soldOut=true라 화면에서 자동 숨김 처리됩니다.")

        # affiliate
        aff = it.get("affiliate")
        if aff is not None:
            if not isinstance(aff, dict):
                errors.append(f"{p}: affiliate는 객체 또는 null이어야 합니다.")
            else:
                if aff.get("network") not in NETWORKS:
                    errors.append(f"{p}: affiliate.network는 {NETWORKS} 중 하나여야 합니다.")
                if "disclosure" in aff and not isinstance(aff["disclosure"], str):
                    errors.append(f"{p}: affiliate.disclosure는 문자열이어야 합니다.")
                extra = set(aff.keys()) - {"network", "disclosure"}
                if extra:
                    errors.append(f"{p}: affiliate에 알 수 없는 필드 {sorted(extra)}")

        # createdAt/updatedAt/addedAt
        for key in ("createdAt", "updatedAt", "addedAt"):
            if key in it and it[key] is not None:
                if not (isinstance(it[key], str) and YMD_RE.match(it[key]) and parse_ymd(it[key])):
                    errors.append(f"{p}: {key}는 YYYY-MM-DD 형식이어야 합니다.")

    return errors, warns, summary


def main() -> int:
    data_path = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else DEFAULT_DATA
    errors, warns, summary = validate(data_path)
    print(f"검증 파일: {data_path}")
    print(f"항목 {summary['items']}개 (공구 {summary['groupbuy']} / 육아템 {summary['item']} / 마감 지나 자동 숨김 {summary['hidden']})")
    for w in warns:
        print(f"  [안내] {w}")
    if errors:
        print(f"오류 {len(errors)}건:")
        for e in errors:
            print(f"  [오류] {e}")
        print("FAIL")
        return 1
    print("OK — 문제없어요.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
