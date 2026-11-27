#!/usr/bin/env python3
"""Generate assets/activity.svg: a space-themed contribution graph.

Data comes from the public contribution calendar and the GitHub REST API.
Only the standard library is used. Output is a self-contained animated SVG:
tiles brighten as an orbital scan sweeps across the year.
"""
import datetime as dt
import json
import os
import random
import re
import urllib.request
from html import escape

USER = os.environ.get("GH_USER", "Syed-Asadullah-Nasir")
OUT = os.environ.get("OUT", "assets/activity.svg")
TOKEN = os.environ.get("GITHUB_TOKEN")
HEADERS = {"User-Agent": "profile-activity-generator"}

W, PAD = 960, 36
MONO = "'SFMono-Regular',Consolas,'Liberation Mono',Menlo,monospace"
SANS = "'Segoe UI',-apple-system,'Helvetica Neue',Arial,sans-serif"
LEVEL_FILL = ["#0F1A33", "#1E3A8A", "#3B82F6", "#38BDF8", "#E0F2FE"]
LANG_FILL = ["#38BDF8", "#3B82F6", "#8B5CF6", "#C4B5FD", "#CBD5E1"]
SWEEP, CYCLE = 10.0, 12.0  # seconds: scan duration, full loop


def fetch(url, api=False):
    headers = dict(HEADERS)
    if api and TOKEN:
        headers["Authorization"] = f"Bearer {TOKEN}"
    with urllib.request.urlopen(urllib.request.Request(url, headers=headers), timeout=30) as r:
        return r.read().decode("utf-8")


def contributions():
    html = fetch(f"https://github.com/users/{USER}/contributions")
    counts = {}
    for target, text in re.findall(r'for="(contribution-day-component-\d+-\d+)"[^>]*>([^<]*)</tool-tip>', html):
        m = re.match(r"\s*([\d,]+) contribution", text)
        counts[target] = int(m.group(1).replace(",", "")) if m else 0
    days = []
    for tag in re.findall(r"<td[^>]*data-date=[^>]*>", html):
        date = re.search(r'data-date="([\d-]+)"', tag)
        ident = re.search(r'id="(contribution-day-component-(\d+)-(\d+))"', tag)
        level = re.search(r'data-level="(\d)"', tag)
        if date and ident and level:
            days.append({
                "date": dt.date.fromisoformat(date.group(1)),
                "row": int(ident.group(2)),
                "col": int(ident.group(3)),
                "level": int(level.group(1)),
                "count": counts.get(ident.group(1), 0),
            })
    if not days:
        raise SystemExit("No contribution data found")
    return days


def streaks(days):
    ordered = sorted(days, key=lambda d: d["date"])
    longest = run = 0
    for d in ordered:
        run = run + 1 if d["count"] > 0 else 0
        longest = max(longest, run)
    current = 0
    tail = list(reversed(ordered))
    if tail and tail[0]["count"] == 0:
        tail = tail[1:]  # today may not have activity yet
    for d in tail:
        if d["count"] == 0:
            break
        current += 1
    return current, longest


def languages():
    try:
        repos = json.loads(fetch(f"https://api.github.com/users/{USER}/repos?per_page=100&type=owner", api=True))
        totals = {}
        for repo in repos:
            if repo.get("fork"):
                continue
            for lang, size in json.loads(fetch(repo["languages_url"], api=True)).items():
                totals[lang] = totals.get(lang, 0) + size
        whole = sum(totals.values())
        if not whole:
            return []
        top = sorted(totals.items(), key=lambda kv: -kv[1])[:5]
        return [(name, size / whole * 100) for name, size in top]
    except Exception as exc:  # keep the graph even if the API is unavailable
        print(f"languages skipped: {exc}")
        return []


def stars(rng, n, height, avoid=None):
    out = []
    for _ in range(n):
        x, y = rng.randint(8, W - 8), rng.randint(8, height - 8)
        if avoid and avoid(x, y):
            continue
        r = rng.choice([0.6, 0.8, 0.8, 1, 1.2])
        c = rng.choice(["#F8FAFC", "#CBD5E1", "#CBD5E1", "#38BDF8"])
        o = round(0.25 + rng.random() * 0.5, 2)
        out.append(f'<circle cx="{x}" cy="{y}" r="{r}" fill="{c}" opacity="{o}"/>')
    return "".join(out)


def render(days, langs):
    weeks = max(d["col"] for d in days) + 1
    pitch = (W - 2 * PAD) / weeks
    size = pitch - 4
    gx, gy = PAD, 200
    gw, gh = pitch * weeks, pitch * 7
    total = sum(d["count"] for d in days)
    current, longest = streaks(days)
    height = 456 if langs else 372
    rng = random.Random(11)

    glow, tiles = [], []
    for d in sorted(days, key=lambda d: (d["col"], d["row"])):
        x, y = gx + d["col"] * pitch, gy + d["row"] * pitch
        base = f'x="{x:.1f}" y="{y:.1f}" width="{size:.1f}" height="{size:.1f}" rx="2.5" fill="{LEVEL_FILL[d["level"]]}"'
        if d["level"] == 0:
            tiles.append(f'<rect {base} stroke="#16233F" stroke-width=".8"/>')
            continue
        if d["level"] >= 3:
            glow.append(f'<rect {base}/>')
        begin = SWEEP * (x + size / 2 - gx + 30) / (gw + 60)
        tiles.append(
            f'<rect {base} opacity=".72"><animate attributeName="opacity" values=".72;1;.72;.72" '
            f'keyTimes="0;.03;.12;1" dur="{CYCLE:g}s" begin="{begin:.2f}s" repeatCount="indefinite"/></rect>'
        )

    months, last_col, last_month = [], -9, None
    for d in sorted(days, key=lambda d: (d["col"], d["row"])):
        if d["row"] != 0:
            continue
        if (d["date"].day <= 7 or d["col"] == 0) and d["date"].month != last_month and d["col"] - last_col >= 3:
            months.append(
                f'<text x="{gx + d["col"] * pitch:.1f}" y="{gy - 12}" font-family="{MONO}" font-size="11" fill="#64748B">'
                f'{d["date"].strftime("%b").upper()}</text>'
            )
            last_col, last_month = d["col"], d["date"].month

    stats = []
    for i, (value, label) in enumerate([(total, "CONTRIBUTIONS"), (current, "CURRENT STREAK (DAYS)"), (longest, "LONGEST STREAK (DAYS)")]):
        x = PAD + i * 294
        stats.append(
            f'<text x="{x}" y="116" font-family="{SANS}" font-size="46" font-weight="700" fill="#F8FAFC">{value:,}</text>'
            f'<text x="{x}" y="140" font-family="{MONO}" font-size="12" letter-spacing="2" fill="#38BDF8">{label}</text>'
        )

    legend_x = W - PAD - 5 * 15 - 30 - 40
    legend = "".join(
        f'<rect x="{legend_x + 30 + i * 15}" y="{gy + gh + 12}" width="11" height="11" rx="2.5" fill="{c}"/>'
        for i, c in enumerate(LEVEL_FILL)
    )
    legend += (
        f'<text x="{legend_x + 22}" y="{gy + gh + 21.5}" text-anchor="end" font-family="{MONO}" font-size="11" fill="#64748B">LESS</text>'
        f'<text x="{legend_x + 30 + 5 * 15 + 6}" y="{gy + gh + 21.5}" font-family="{MONO}" font-size="11" fill="#64748B">MORE</text>'
    )

    lang_svg = ""
    if langs:
        by = gy + gh + 62
        inner = W - 2 * PAD
        segs, x = [], PAD
        for i, (_, pct) in enumerate(langs):
            wseg = inner * pct / sum(p for _, p in langs)
            segs.append(f'<rect x="{x:.1f}" y="{by + 12}" width="{wseg:.1f}" height="10" fill="{LANG_FILL[i]}"/>')
            x += wseg
        items = "".join(
            f'<circle cx="{PAD + 5 + i * 177}" cy="{by + 46}" r="5" fill="{LANG_FILL[i]}"/>'
            f'<text x="{PAD + 17 + i * 177}" y="{by + 51}" font-family="{MONO}" font-size="14" fill="#CBD5E1">'
            f'{escape(name[:11])} <tspan fill="#64748B">{pct:.0f}%</tspan></text>'
            for i, (name, pct) in enumerate(langs)
        )
        lang_svg = (
            f'<text x="{PAD}" y="{by}" font-family="{MONO}" font-size="12" letter-spacing="2" fill="#38BDF8">MOST USED LANGUAGES</text>'
            f'<clipPath id="bar"><rect x="{PAD}" y="{by + 12}" width="{inner}" height="10" rx="5"/></clipPath>'
            f'<rect x="{PAD}" y="{by + 12}" width="{inner}" height="10" rx="5" fill="#0F1A33"/>'
            f'<g clip-path="url(#bar)">{"".join(segs)}</g>{items}'
        )

    star_layer = stars(rng, 70, height, lambda x, y: x < 700 and 60 < y < 150 or (gx - 4 < x < gx + gw + 4 and gy - 6 < y < gy + gh + 6))
    summary = f"{total:,} contributions in the last year, current streak {current} days, longest streak {longest} days."
    beam_h = gh + 16

    return f'''<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{height}" viewBox="0 0 {W} {height}" fill="none" role="img" aria-label="Contribution galaxy. {escape(summary)}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#080D1B"/><stop offset="1" stop-color="#101A32"/></linearGradient>
    <radialGradient id="neb"><stop offset="0" stop-color="#3B82F6" stop-opacity=".2"/><stop offset="1" stop-color="#3B82F6" stop-opacity="0"/></radialGradient>
    <radialGradient id="pl" cx=".35" cy=".3" r=".85"><stop offset="0" stop-color="#C4B5FD"/><stop offset=".5" stop-color="#7C6CF0"/><stop offset="1" stop-color="#1E1B4B"/></radialGradient>
    <linearGradient id="beam" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#38BDF8" stop-opacity="0"/><stop offset=".85" stop-color="#38BDF8" stop-opacity=".22"/><stop offset="1" stop-color="#E0F2FE" stop-opacity=".6"/></linearGradient>
    <filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3"/></filter>
    <clipPath id="card"><rect width="{W}" height="{height}" rx="14"/></clipPath>
    <clipPath id="grid"><rect x="{gx}" y="{gy - 8}" width="{gw:.1f}" height="{beam_h}"/></clipPath>
  </defs>
  <g clip-path="url(#card)">
    <rect width="{W}" height="{height}" fill="url(#bg)"/>
    <ellipse cx="760" cy="230" rx="440" ry="200" fill="url(#neb)"/>
    {star_layer}

    <text x="{PAD}" y="44" font-family="{MONO}" font-size="13" letter-spacing="3" fill="#F8FAFC">CONTRIBUTION GALAXY</text>
    <text x="{W - PAD}" y="44" text-anchor="end" font-family="{MONO}" font-size="12" letter-spacing="2" fill="#64748B">LAST 12 MONTHS</text>
    <path d="M{PAD} 60H{W - PAD}" stroke="#1E2A4A"/>
    {"".join(stats)}

    <g transform="translate(886 100)">
      <ellipse rx="44" ry="11" transform="rotate(-18)" stroke="#38BDF8" stroke-opacity=".18" stroke-dasharray="2 6"/>
      <circle r="18" fill="url(#pl)"/>
      <ellipse rx="30" ry="7" transform="rotate(-18)" stroke="#CBD5E1" stroke-opacity=".6" stroke-width="1.5"/>
    </g>

    {"".join(months)}
    <g filter="url(#glow)" opacity=".75">{"".join(glow)}</g>
    {"".join(tiles)}
    <g clip-path="url(#grid)">
      <rect x="{gx - 60}" y="{gy - 8}" width="60" height="{beam_h}" fill="url(#beam)">
        <animateTransform attributeName="transform" type="translate" values="0 0;{gw + 60:.0f} 0;{gw + 60:.0f} 0" keyTimes="0;{SWEEP / CYCLE:.4f};1" dur="{CYCLE:g}s" repeatCount="indefinite"/>
      </rect>
    </g>
    {legend}
    {lang_svg}
  </g>
  <rect x=".5" y=".5" width="{W - 1}" height="{height - 1}" rx="13.5" stroke="#1E2A4A"/>
</svg>
'''


def main():
    days = contributions()
    svg = render(days, languages())
    os.makedirs(os.path.dirname(OUT) or ".", exist_ok=True)
    with open(OUT, "w", encoding="utf-8", newline="\n") as fh:
        fh.write(svg)
    print(f"wrote {OUT} ({len(svg) // 1024} KB, {len(days)} days)")


if __name__ == "__main__":
    main()
