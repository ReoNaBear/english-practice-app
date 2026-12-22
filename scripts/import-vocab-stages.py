"""
從開源 MIT 授權 ECDICT 詞典篩選 12,000 個高頻核心單字，
轉換為繁體中文（台灣用語），依 5 個難度階段（Stage 0~4）輸出至 src/data/vocab_extra/。
用法: python scripts/import-vocab-stages.py <ecdict.csv 路徑> [--limit 12000]
"""
import argparse
import csv
import glob
import json
import os
import re
from opencc import OpenCC

WORD_RE = re.compile(r"^[a-z]{2,18}$")
cc = OpenCC("s2twp")

POS_MAP = {
    "n": "noun",
    "v": "verb",
    "vi": "verb",
    "vt": "verb",
    "a": "adjective",
    "j": "adjective",
    "r": "adverb",
    "d": "adverb",
    "p": "preposition",
    "c": "conjunction",
    "i": "interjection",
    "u": "pronoun",
}


def load_existing_words() -> tuple[set[str], int]:
    words = set()
    max_num = 215
    for f in sorted(glob.glob(os.path.join("src", "data", "vocab_*.json"))):
        with open(f, "r", encoding="utf-8") as fp:
            for item in json.load(fp):
                words.add(item["word"].lower())
                m = re.match(r"vocab_(\d+)", item["id"])
                if m:
                    max_num = max(max_num, int(m.group(1)))
    return words, max_num


def parse_pos(pos_raw: str, trans: str) -> str:
    if pos_raw:
        first = pos_raw.split("/")[0].split(":")[0].strip().lower()
        if first in POS_MAP:
            return POS_MAP[first]
    m = re.match(r"^([a-z]+)\.", trans.strip())
    if m and m.group(1) in POS_MAP:
        return POS_MAP[m.group(1)]
    return "noun"


def clean_zh(trans: str) -> str:
    lines = [re.sub(r"^[a-z]+\.\s*", "", l.strip()) for l in trans.replace("\\n", "\n").splitlines() if l.strip()]
    lines = [l for l in lines if not l.startswith("[")]
    joined = "；".join(lines[:2])
    if len(joined) > 60:
        joined = joined[:58] + "…"
    return cc.convert(joined) if joined else ""


def score_row(row: dict) -> float:
    bnc = int(row["bnc"] or 0)
    frq = int(row["frq"] or 0)
    # bnc/frq 數字越小代表越常見（1 = 最常見）
    ranks = [r for r in (bnc, frq) if r > 0]
    if not ranks:
        return 999999.0
    base = sum(ranks) / len(ranks)
    if row["oxford"] == "1":
        base *= 0.45
    collins = int(row["collins"] or 0)
    if collins >= 3:
        base *= 0.7
    tags = (row["tag"] or "").lower()
    if any(t in tags for t in ("cet4", "cet6", "toefl", "ielts")):
        base *= 0.8
    return base


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("csv_path")
    parser.add_argument("--limit", type=int, default=12000)
    args = parser.parse_args()

    existing, max_id = load_existing_words()
    candidates = []

    with open(args.csv_path, "r", encoding="utf-8", errors="ignore") as fp:
        reader = csv.DictReader(fp)
        for row in reader:
            w = (row.get("word") or "").strip()
            if not WORD_RE.match(w) or w in existing:
                continue
            phon = (row.get("phonetic") or "").strip()
            trans = (row.get("translation") or "").strip()
            if not phon or not trans:
                continue
            sc = score_row(row)
            if sc >= 900000:
                continue
            zh = clean_zh(trans)
            if not zh or not re.search(r"[\u4e00-\u9fff]", zh):
                continue
            candidates.append((sc, w, phon, parse_pos(row.get("pos") or "", trans), zh))

    candidates.sort(key=lambda x: x[0])
    picked = candidates[: args.limit]

    # Stage 切分：0 (0~1000), 1 (1000~3000), 2 (3000~6000), 3 (6000~9000), 4 (9000~12000)
    bounds = [(0, 1000, 0, 1, 1), (1000, 3000, 1, 1, 2), (3000, 6000, 2, 2, 3), (6000, 9000, 3, 2, 4), (9000, 12000, 4, 3, 5)]
    out_dir = os.path.join("src", "data", "vocab_extra")
    os.makedirs(out_dir, exist_ok=True)

    cur_id = max_id
    for start, end, stage, phase, diff in bounds:
        chunk = []
        for idx_in_stage, (_, w, phon, pos, zh) in enumerate(picked[start:end]):
            cur_id += 1
            chunk.append({
                "id": f"vocab_{cur_id:04d}",
                "word": w,
                "phonetic": f"/{phon}/",
                "part_of_speech": pos,
                "meaning_zh": zh,
                "domains": ["TOEIC_Core"],
                "phase": phase,
                "stage": stage,
                "difficulty": diff,
                # 例句由 scripts/vocab-curated/ 人工撰寫,不自動套版
            })
        out_path = os.path.join(out_dir, f"stage_{stage}.json")
        with open(out_path, "w", encoding="utf-8") as fp:
            json.dump(chunk, fp, ensure_ascii=False)
        print(f"wrote {out_path}: {len(chunk)} words")


if __name__ == "__main__":
    main()
