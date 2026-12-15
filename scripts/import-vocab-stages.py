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
            if pos == "verb":
                en_b = f"Our department plans to {w} the new process next quarter."
                zh_b = f"我們部門計畫下一季執行 {w}（{zh}）這個新流程。"
                en_w = f"Could you help {w} this before Friday's deadline?"
                zh_w = f"週五截止前你能幫忙 {w}（{zh}）嗎？"
            elif pos == "adjective":
                en_b = f"The manager proposed a {w} solution for the regional office."
                zh_b = f"經理為區域辦公室提出了一個 {w}（{zh}）的方案。"
                en_w = f"Feedback from the client was surprisingly {w}."
                zh_w = f"客戶給的回饋出乎意料地 {w}（{zh}）。"
            elif pos == "adverb":
                en_b = f"The support team responded {w} to every customer inquiry."
                zh_b = f"客服團隊對每筆顧客詢問都 {w}（{zh}）地回覆。"
                en_w = f"Please review the attached spreadsheet {w}."
                zh_w = f"請 {w}（{zh}）檢視隨附的試算表。"
            else:
                en_b = f"Please review the {w} before tomorrow's client meeting."
                zh_b = f"請在明天客戶會議前先檢視這份 {w}（{zh}）。"
                en_w = f"We discussed the {w} during today's team sync."
                zh_w = f"我們在今天的團隊會議討論了 {w}（{zh}）。"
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
                "contexts": {
                    "toeic_business": {"en": en_b, "zh": zh_b},
                    "workplace_pro": {"en": en_w, "zh": zh_w},
                    "local_usage": {
                        "us_local": f"Let's check {w} before the deadline.",
                        "uk_local": f"Shall we review {w} ahead of the deadline?",
                        "slang_note_zh": "核心高頻字彙，建議搭配聽音與例句記憶。",
                    },
                },
            })
        out_path = os.path.join(out_dir, f"stage_{stage}.json")
        with open(out_path, "w", encoding="utf-8") as fp:
            json.dump(chunk, fp, ensure_ascii=False)
        print(f"wrote {out_path}: {len(chunk)} words")


if __name__ == "__main__":
    main()
