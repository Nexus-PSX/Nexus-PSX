#!/usr/bin/env python3
"""
Nexus PSX - daily data update (replaces the VLOOKUP / Update Data / Save Data steps).

Reads the Pine Screener CSV, overlays its columns onto the current data.json,
recomputes the columns your SourceData sheet derives from them, rebuilds the
sector table, and writes a new data.json.

Fundamentals (EPS, revenue, ROE, scores ... ) are NOT touched: they only change
when you do a quarterly refresh with admin.html > Update Data.

Usage:
  python tools/update_data.py --csv incoming/pinescreener_x_2026-11-27.csv
         [--data data.json] [--out data.json] [--price-date YYYY-MM-DD]
Exit codes: 0 ok (or nothing changed), 2 refused (sanity check failed).
Standard library only.
"""
import argparse, csv, json, math, os, re, sys, time
from datetime import date, datetime, timedelta, timezone

# TradingView CSV header  ->  data.json column   (from your mapping sheet)
MAPPING = {
    "1. Signal Date Out": "Signal date",
    "1b. Signal Price Out": "Signal Price",
    "2. Active Return Output": "Signal Return %",
    "3. Screener Liquidity Out": "Liquid Stock",
    "4. Screener Code Output": "Signal Status",
    "5. Day Change % Output": "Day Change %",
    "6. Week Return % (WTD)": "Current Week Return %",
    "7. Month Return % (MTD)": "Current Month Return %",
    "8. Quarter Return % (QTD)": "Past 3 Months Return %",
    "9. YTD Return %": "YTD Return %",
    "9b. Rolling 30D Return %": "Rolling 1M%",
    "9c. Rolling 90D Return %": "Rolling 3M%",
    "9ca. Rolling 180D (6M) Return %": "Rolling 6M%",
    "9d. Rolling 1Y Return %": "Rolling 1Y%",
    "10. Accumulation Phase Output": "Accumulation",
    "11. Daily Close Output": "Price",
    "11b. Day Change Amount Output": "Day Change",
    "12. Screener Relative Volume Out": "Relative Vol",
    "13. Daily Volume Output": "Volume",
    "14. P/E Ratio Output": "P/E Ratio",
    "15. P/B Ratio Output": "P/B Ratio",
    "NE1. Signal Date Out (No EMA)": "NEMI Signal date",
    "NE1b. Signal Price Out (No EMA)": "NEMI Signal Price",
    "NE2. Active Return Output (No EMA)": "NEMI Signal Return %",
    "NE4. Screener Code Output (No EMA)": "NEMI Signal Status",
    "16. RSI Divergence Code (1=Bull, -1=Bear, 0=None)": "DIV",
    "17. FVG Code (1=Bull, -1=Bear, 0=None)": "FVG",
}
INDEX_NAME = "KSE 100 Index"      # benchmark row used by "Vs Index"
MAX_MISSING_FRACTION = 0.05       # refuse if >5% of tickers are absent from the CSV
MIN_MATCH_FRACTION = 0.90


# ---------- helpers ----------------------------------------------------------
def norm_header(h):
    return re.sub(r"\s+", " ", (h or "").replace("\ufeff", "")).strip().lower()

def norm_symbol(s):
    s = str(s or "").strip().upper()
    return s.split(":", 1)[1] if ":" in s else s

def tidy(v):
    """Whole floats -> int, like JSON.stringify does in the browser."""
    if isinstance(v, float):
        if math.isnan(v) or math.isinf(v):
            return None
        if v.is_integer() and abs(v) < 1e15:
            return int(v)
    return v

def vlookup_value(raw):
    """Mimic Excel: IFERROR(VLOOKUP(...),0) - empty cell -> 0, numbers -> numbers."""
    raw = (raw or "").strip()
    if raw == "":
        return 0
    try:
        return tidy(float(raw))
    except ValueError:
        return raw

def num(v):
    """Excel-style 'is this a usable number' (text, blanks and bools are not)."""
    if isinstance(v, bool) or v is None:
        return None
    if isinstance(v, (int, float)) and math.isfinite(v):
        return float(v)
    return None

def to_n(v):
    """JS parseFloat-like, as app.js uses for sector averages."""
    if isinstance(v, bool) or v is None:
        return None
    if isinstance(v, (int, float)):
        return float(v) if math.isfinite(v) else None
    m = re.match(r"\s*[-+]?(\d+\.?\d*|\.\d+)([eE][-+]?\d+)?", str(v))
    return float(m.group(0)) if m else None

def safe_div(a, b):
    a, b = num(a), num(b)
    if a is None or b is None or b == 0:
        return 0
    return tidy(a / b)


# ---------- derived columns (formulas copied from your SourceData sheet) ------
def derive(rows):
    # Discount Ratio = IFERROR(total improvement / YTD Return %, 0)
    # FV upside      = IFERROR(Fair Value / Price - 1, 0)
    for r in rows:
        r["Discount Ratio"] = safe_div(r.get("total improvement"), r.get("YTD Return %"))
        fv, px = num(r.get("Fair Value")), num(r.get("Price"))
        if fv is not None and fv > 0 and px not in (None, 0):
            r["FV upside"] = tidy(fv / px - 1)
        elif fv == 0:
            pass            # index / fund rows with no fair value: leave as in your sheet (blank)
        else:
            r["FV upside"] = 0   # text such as 'NM' -> IFERROR(...,0)

    # Vs Index - same nested IF as the sheet, benchmark = "KSE 100 Index" row
    bench = next((r for r in rows if str(r.get("Name") or "").strip() == INDEX_NAME), None)
    if bench is None:
        return "benchmark row '%s' not found - 'Vs Index' left unchanged" % INDEX_NAME
    bm, b3 = num(bench.get("Current Month Return %")), num(bench.get("Rolling 3M%"))
    if bm is None or b3 is None:
        return "benchmark row has no returns - 'Vs Index' left unchanged"
    for r in rows:
        m, q = num(r.get("Current Month Return %")), num(r.get("Rolling 3M%"))
        if m is None or q is None:
            continue
        if m > bm:
            r["Vs Index"] = ("Leading" if (m > 0 and q > 0) else "Defensive") if q > b3 else "Improving"
        else:
            r["Vs Index"] = "Weakening" if q > b3 else "Lagging"
    return None


# ---------- sector table (port of computeSectorRowsFromCompanies) -------------
def sector_rows(companies):
    def avg(rows, field):
        vals = [x for x in (to_n(d.get(field)) for d in rows) if x is not None]
        return sum(vals) / len(vals) if vals else None
    mx = 0.0
    for d in companies:
        n = to_n(d.get("Latest Div Y Q"))
        if n is not None:
            mx = max(mx, abs(n))
    divisor = 100 if mx > 1 else 1
    by = {}
    for d in companies:
        s = str(d.get("Sector") or "").strip()
        if not s or s == "0":
            continue
        by.setdefault(s, []).append(d)
    out = []
    for s, rows in by.items():
        dy = avg(rows, "Latest Div Y Q")
        out.append({
            "sector": s, "companies": len(rows),
            "epsQ": avg(rows, "Latest EPS  Q"), "epsQG": avg(rows, "EPS Q G%"),
            "revQG": avg(rows, "REV Q G%"), "epsTTM": avg(rows, "Latest TTM EPS Q"),
            "opMargin": avg(rows, "Op Income-Q"), "netMargin": avg(rows, "Net Income -Q"),
            "roe": avg(rows, "ROE 2026-Q1"), "de": avg(rows, "Debt/Equity 2026-Q1"),
            "cfo": avg(rows, "CFO 2026-Q1"),
            "divYield": None if dy is None else dy / divisor,
            "totalScore": avg(rows, "total improvement"), "qtrScore": None, "ttmScore": None,
            "peRatio": avg(rows, "P/E Ratio"), "pbRatio": avg(rows, "P/B Ratio"),
            "relVol": avg(rows, "Relative Vol"), "discRatio": avg(rows, "Discount Ratio"),
            "p1d": avg(rows, "Day Change %"), "p1w": avg(rows, "Current Week Return %"),
            "p1m": avg(rows, "Current Month Return %"), "p3m": avg(rows, "Past 3 Months Return %"),
            "pYTD": avg(rows, "YTD Return %"), "pRoll1m": avg(rows, "Rolling 1M%"),
            "pRoll3m": avg(rows, "Rolling 3M%"), "pRoll6m": avg(rows, "Rolling 6M%"),
            "pRoll1y": avg(rows, "Rolling 1Y%"),
        })
    return [{k: tidy(v) for k, v in s.items()} for s in out]


# ---------- main -------------------------------------------------------------
def read_csv(path):
    with open(path, newline="", encoding="utf-8-sig") as f:
        rd = csv.reader(f)
        header = next(rd)
        body = [r for r in rd if any(c.strip() for c in r)]
    return header, body

def pick_price_date(csv_path, override):
    if override:
        if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", override):
            sys.exit("--price-date must be YYYY-MM-DD")
        return override
    m = re.findall(r"(\d{4}-\d{2}-\d{2})", os.path.basename(csv_path))
    d = date.fromisoformat(m[-1]) if m else datetime.now(timezone.utc).date()
    if d.weekday() == 6: d -= timedelta(days=2)      # Sunday -> Friday
    elif d.weekday() == 5: d -= timedelta(days=1)    # Saturday -> Friday
    return d.isoformat()

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--csv", required=True)
    ap.add_argument("--data", default="data.json")
    ap.add_argument("--out", default="data.json")
    ap.add_argument("--price-date")
    a = ap.parse_args()

    with open(a.data, encoding="utf-8") as f:
        payload = json.load(f)
    rows = payload["source"]
    live = [r for r in rows if r.get("Ticker") not in (None, "", 0, "0")]
    before = json.dumps(rows, sort_keys=True)

    header, body = read_csv(a.csv)
    hidx = {norm_header(h): i for i, h in enumerate(header)}
    sym_i = hidx.get("symbol")
    missing_cols = [h for h in MAPPING if norm_header(h) not in hidx]
    if sym_i is None or missing_cols:
        print("REFUSED: CSV is missing column(s): %s" % (["Symbol"] if sym_i is None else missing_cols))
        return 2

    lookup = {}
    for r in body:                       # first occurrence wins, like VLOOKUP
        lookup.setdefault(norm_symbol(r[sym_i]), r)

    matched, absent = 0, []
    for row in live:
        src = lookup.get(norm_symbol(row["Ticker"]))
        if src is None:                  # sheet behaviour: IFERROR(...,0)
            absent.append(str(row["Ticker"]))
            for col in MAPPING.values():
                row[col] = 0
            continue
        matched += 1
        for h, col in MAPPING.items():
            i = hidx[norm_header(h)]
            row[col] = vlookup_value(src[i] if i < len(src) else "")

    n = len(live)
    if n == 0 or matched / n < MIN_MATCH_FRACTION or len(absent) / n > MAX_MISSING_FRACTION:
        print("REFUSED: only %d of %d tickers found in the CSV (%d absent). Looks like a bad export - data.json NOT changed." % (matched, n, len(absent)))
        print("Absent:", ", ".join(absent[:40]))
        return 2
    priced = sum(1 for r in live if num(r.get("Price")) not in (None, 0))
    if priced < 0.8 * n:
        print("REFUSED: only %d of %d tickers have a price. data.json NOT changed." % (priced, n))
        return 2

    warn = derive(live)
    payload["source"] = rows
    payload["sector"] = sector_rows(live)

    changed = json.dumps(rows, sort_keys=True) != before
    price_date = pick_price_date(a.csv, a.price_date)
    if not changed and payload.get("priceDate") == price_date:
        print("No change: CSV gives identical data (market holiday or same file re-uploaded). data.json left alone.")
        return 0
    payload["updatedAt"] = int(time.time() * 1000)
    payload["priceDate"] = price_date

    with open(a.out, "w", encoding="utf-8") as f:
        json.dump(payload, f, ensure_ascii=False, separators=(",", ":"), allow_nan=False)

    extra = [h for h in header if norm_header(h) not in {norm_header(x) for x in MAPPING} | {"symbol", "description"}]
    new_syms = sorted(set(lookup) - {norm_symbol(r["Ticker"]) for r in live})
    print("OK  priceDate=%s  tickers=%d  matched=%d  absent=%d" % (price_date, n, matched, len(absent)))
    if absent:  print("Absent from CSV (set to 0, as in your sheet):", ", ".join(absent))
    if new_syms: print("In CSV but not in data.json (ignored):", ", ".join(new_syms))
    if extra:   print("Unmapped CSV columns (ignored):", ", ".join(extra))
    if warn:    print("WARNING:", warn)
    return 0

if __name__ == "__main__":
    sys.exit(main())
