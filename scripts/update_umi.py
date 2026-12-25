"""気象庁のデータから、お店ページの「海のようす」用の public/shop/umi.json を作ります。

- 天気・波: 気象庁 天気予報（東京都）の「伊豆諸島北部」の今日の天気と波の予報
- 水温: 気象庁 日本沿岸域の海面水温「伊豆諸島北部沿岸」（area307）の最新の日の値
- 英語のページ用に、天気と波を英語に直したもの（weather_en, wave_en）と英語の日付（updated_en）も書きます。
  知らないことばが入っていて英語にできないときは書きません（英語のページには日本語のまま出ます）。
- 前日の値（yesterday）: 水温は海面水温の表のひとつ前の日の値。天気と波は、いま公開中の umi.json に
  前の日の予報が入っていればそれを引き継ぎます（気象庁の予報データには前の日の分がないため）。
取れなかった項目は書きません（ページには「—」のまま出ます）。
"""
import json
import sys
import unicodedata
import urllib.request
from datetime import datetime, timedelta, timezone

FORECAST_URL = "https://www.jma.go.jp/bosai/forecast/data/forecast/130000.json"
SST_URL = "https://ds.data.jma.go.jp/gmd/kaiyou/data/db/kaikyo/series/engan/txt/area307.txt"
AREA_NAME = "伊豆諸島北部"
OUT = "public/shop/umi.json"
WATER_OUT = "public/shop/water.json"
PUBLISHED_URL = "https://sol-lab.jp/shop/umi.json"  # いま公開中のもの（前日の予報を引き継ぐため）
JST = timezone(timedelta(hours=9))


def get(url):
    req = urllib.request.Request(url, headers={"User-Agent": "sol-lab-site-updater"})
    with urllib.request.urlopen(req, timeout=30) as r:
        return r.read().decode("utf-8")


def clean(text):
    return unicodedata.normalize("NFKC", text).replace("\u3000", " ").strip()


def forecast():
    """伊豆諸島北部の今日の天気と波を返す。"""
    data = json.loads(get(FORECAST_URL))
    weather = wave = None
    for ts in data[0]["timeSeries"]:
        for area in ts.get("areas", []):
            if area.get("area", {}).get("name") != AREA_NAME:
                continue
            if area.get("weathers") and not weather:
                weather = clean(area["weathers"][0])
            if area.get("waves") and not wave:
                wave = clean(area["waves"][0]).replace(" ", "")
    return weather, wave


# 気象庁の天気のことば → 英語（よく出る言い方だけ。ほかのことばが入っていたら英語にしない）
SKY = {"晴れ": "sunny", "くもり": "cloudy", "雨": "rain", "雪": "snow", "みぞれ": "sleet",
       "大雨": "heavy rain", "雷雨": "thunderstorms", "霧": "fog"}
WHEN = {"朝": "in the morning", "昼前": "in the late morning", "昼頃": "around noon",
        "昼過ぎ": "in the afternoon", "夕方": "in the evening", "夜": "at night",
        "夜のはじめ頃": "in the early evening", "夜遅く": "late at night",
        "明け方": "early in the morning", "未明": "before dawn", "日中": "during the day"}
SKIP = {"から", "で", "を伴い", "を伴う", "激しく", "降る", "では", "は", "ところ", "強く"}


def weather_en(text):
    parts, how, when, local = [], None, None, False
    for t in text.split():
        if t in SKY or t == "雷":
            word = "thunder" if t == "雷" else SKY[t]
            if not parts:
                phrase = word
            elif local:
                phrase = f"{word} in places"
            elif t == "雷":
                phrase = "with thunder"
            elif how == "時々":
                phrase = f"{word} at times"
            elif how == "一時":
                phrase = f"{word} for a while"
            elif how in ("後", "のち"):
                phrase = f"{word} later"
            else:
                phrase = word
            if when and not local:
                phrase = f"{word} {when}"
            parts.append(phrase)
            how = when = None
        elif t in ("時々", "一時", "後", "のち"):
            how = t
        elif t in WHEN:
            when = WHEN[t]
        elif t == "所により":
            local = True
        elif t in SKIP:
            continue
        else:
            return None
    if not parts:
        return None
    s = ", ".join(dict.fromkeys(parts))
    return s[:1].upper() + s[1:]


def wave_en(text):
    import re
    s = text.replace("メートル", " m").replace("うねりを伴う", ", with swell")
    s = s.replace("後", ", then ").replace("時々", ", occasionally ").replace("一時", ", at times ")
    s = re.sub(r"\s+", " ", s).replace(" ,", ",").strip(" ,")
    if re.search(r"[^\x00-\x7f]", s):
        return None
    return s


def water_temp():
    """最新の日と、そのひとつ前の日の水温を返す: [(温度, "M月D日", "YYYY-MM-DD"), ...]"""
    lines = [l for l in get(SST_URL).splitlines() if l.strip() and l[0].isdigit()]
    out = []
    for line in lines[-2:][::-1]:
        y, m, d, _area, _flag, temp = [x.strip() for x in line.split(",")]
        out.append((f"{float(temp):.1f}", f"{int(m)}月{int(d)}日", f"{int(y):04d}-{int(m):02d}-{int(d):02d}"))
    return out


def water_monthly(year):
    """その年の月ごとの平均水温（1〜12月）。12か月そろわないときは None。"""
    months = {}
    for line in get(SST_URL).splitlines():
        if not line.startswith(f"{year},"):
            continue
        _y, m, _d, _area, _flag, temp = [x.strip() for x in line.split(",")]
        months.setdefault(int(m), []).append(float(temp))
    if sorted(months) != list(range(1, 13)):
        return None
    return [round(sum(months[m]) / len(months[m]), 1) for m in range(1, 13)]


def previous_forecast(today):
    """公開中の umi.json から、前の日（today の前日）の天気と波を返す。"""
    yday = (datetime.fromisoformat(today) - timedelta(days=1)).date().isoformat()
    try:
        prev = json.loads(get(PUBLISHED_URL))
    except Exception as e:  # noqa: BLE001
        print("previous:", e, file=sys.stderr)
        return {}
    if prev.get("date") == yday:  # 前の日に作ったもの → その日の予報が前日の分
        src = prev
    elif prev.get("date") == today:  # 今日すでに作ったもの → その前日の分を引き継ぐ
        src = prev.get("yesterday") or {}
    else:
        return {}
    if src.get("date") != yday:
        return {}
    keys = ("weather", "weather_en", "wave", "wave_en")
    return {"date": yday, **{k: src[k] for k in keys if src.get(k)}}


def main():
    out = {}
    try:
        weather, w = forecast()
        if weather:
            out["weather"] = weather
            en = weather_en(weather)
            if en:
                out["weather_en"] = en
        if w:
            out["wave"] = w
            en = wave_en(w)
            if en:
                out["wave_en"] = en
    except Exception as e:  # noqa: BLE001
        print("forecast:", e, file=sys.stderr)
    now = datetime.now(JST)
    today = now.date().isoformat()
    out["date"] = today
    yesterday = previous_forecast(today)
    try:
        temps = water_temp()
        t, day, _iso = temps[0]
        out["water_temp"] = t
        out["water_temp_date"] = day
        if len(temps) > 1:
            out["water_temp_prev"] = temps[1][0]
            out["water_temp_prev_date"] = temps[1][2]
    except Exception as e:  # noqa: BLE001
        print("water_temp:", e, file=sys.stderr)
    if len(yesterday) > 1:
        out["yesterday"] = yesterday
    youbi = "月火水木金土日"[now.weekday()]
    out["updated"] = f"{now.month}月{now.day}日（{youbi}）"
    out["updated_en"] = now.strftime("%a, %b ") + str(now.day)
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, indent=2)
    print(json.dumps(out, ensure_ascii=False))
    # 「水温の目安」のグラフ用（去年の月平均）。取れないときは前のファイルのまま
    try:
        water_year = now.year if now.month == 12 else now.year - 1  # 12月は今年分を出す
        months = water_monthly(water_year)
        if months:
            with open(WATER_OUT, "w", encoding="utf-8") as f:
                json.dump({"year": water_year, "months": months}, f)
    except Exception as e:  # noqa: BLE001
        print("water_monthly:", e, file=sys.stderr)


if __name__ == "__main__":
    main()
