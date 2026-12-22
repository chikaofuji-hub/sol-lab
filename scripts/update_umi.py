"""気象庁のデータから、お店ページの「海のようす」用の public/shop/umi.json を作ります。

- 天気・波: 気象庁 天気予報（東京都）の「伊豆諸島北部」の今日の天気と波の予報
- 水温: 気象庁 日本沿岸域の海面水温「伊豆諸島北部沿岸」（area307）の最新の日の値
- 英語のページ用に、天気と波を英語に直したもの（weather_en, wave_en）と英語の日付（updated_en）も書きます。
  知らないことばが入っていて英語にできないときは書きません（英語のページには日本語のまま出ます）。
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
    lines = [l for l in get(SST_URL).splitlines() if l.strip() and l[0].isdigit()]
    y, m, d, _area, _flag, temp = [x.strip() for x in lines[-1].split(",")]
    return f"{float(temp):.1f}", f"{int(m)}月{int(d)}日"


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
    try:
        t, day = water_temp()
        out["water_temp"] = t
        out["water_temp_date"] = day
    except Exception as e:  # noqa: BLE001
        print("water_temp:", e, file=sys.stderr)
    now = datetime.now(JST)
    youbi = "月火水木金土日"[now.weekday()]
    out["updated"] = f"{now.month}月{now.day}日（{youbi}）"
    out["updated_en"] = now.strftime("%a, %b ") + str(now.day)
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, indent=2)
    print(json.dumps(out, ensure_ascii=False))


if __name__ == "__main__":
    main()
