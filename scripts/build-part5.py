"""
把 scripts/part5-src/ 的人工原稿轉成 src/data/part5_bank.json
用法: python scripts/build-part5.py
"""
import glob
import json
import random

items: list[dict] = []
seen: set[str] = set()
cat, diff = "", 1
for path in sorted(glob.glob("scripts/part5-src/*.txt")):
    for no, raw in enumerate(open(path, encoding="utf-8"), 1):
        line = raw.strip()
        where = f"{path}:{no}"
        if not line or line.startswith("#"):
            continue
        if line.startswith("= "):
            cat, d = line[2:].split("|")
            diff = int(d)
            continue
        f = line.split("|")
        assert len(f) == 7 and all(f) and f[0].count("____") == 1, where
        opts = f[1:5]
        assert len(set(opts)) == 4, where
        assert f[0] not in seen, where
        seen.add(f[0])
        random.Random(f[0]).shuffle(opts)
        items.append({
            "id": "", "sentence": f[0], "options": opts, "answer_index": opts.index(f[1]), "tested": cat,
            "explanation_zh": f"{f[5].rstrip('。')}，所以選 {f[1]}。句意：{f[6]}", "domains": ["TOEIC_Core"], "difficulty": diff,
        })
# 依難度由淺到深排，同難度內打散考點
random.Random(20261222).shuffle(items)
items.sort(key=lambda x: x["difficulty"])
for i, x in enumerate(items):
    x["id"] = f"p5_{76 + i:03d}"
with open("src/data/part5_bank.json", "w", encoding="utf-8", newline="\n") as fp:
    json.dump(items, fp, ensure_ascii=False, indent=1)
print(f"Part 5: {len(items)} 題")

# 後來加的題目:依原稿順序接著編號，原本題目的編號不變，錯題紀錄才不會對錯
extra: list[dict] = []
for path in sorted(glob.glob("scripts/part5-src/extra/*.txt")):
    for no, raw in enumerate(open(path, encoding="utf-8"), 1):
        line = raw.strip()
        where = f"{path}:{no}"
        if not line or line.startswith("#"):
            continue
        if line.startswith("= "):
            cat, d = line[2:].split("|")
            diff = int(d)
            continue
        f = line.split("|")
        assert len(f) == 7 and all(f) and f[0].count("____") == 1 and len(set(f[1:5])) == 4 and f[0] not in seen, where
        seen.add(f[0])
        opts = f[1:5]
        random.Random(f[0]).shuffle(opts)
        extra.append({
            "id": f"p5_{76 + len(items) + len(extra):03d}", "sentence": f[0], "options": opts, "answer_index": opts.index(f[1]), "tested": cat,
            "explanation_zh": f"{f[5].rstrip('。')}，所以選 {f[1]}。句意：{f[6]}", "domains": ["TOEIC_Core"], "difficulty": diff,
        })
with open("src/data/part5_bank2.json", "w", encoding="utf-8", newline="\n") as fp:
    json.dump(extra, fp, ensure_ascii=False, indent=1)
print(f"Part 5 追加: {len(extra)} 題")
