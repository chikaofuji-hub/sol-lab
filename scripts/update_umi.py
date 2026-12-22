"""気象庁のデータから、お店ページの「海のようす」用の public/shop/umi.json を作ります。

- 天気・波: 気象庁 天気予報（東京都）の「伊豆諸島北部」の今日の天気と波の予報
- 水温: 気象庁 日本沿岸域の海面水温「伊豆諸島北部沿岸」（area307）の最新の日の値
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
        if w:
            out["wave"] = w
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
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, indent=2)
    print(json.dumps(out, ensure_ascii=False))


if __name__ == "__main__":
    main()
