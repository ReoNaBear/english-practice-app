"""
把 scripts/paraphrase-src.txt 轉成 src/data/paraphrase.json（同義詞替換練習）
用法: python scripts/build-paraphrase.py
"""
import json
import random

items: list[dict] = []
for no, raw in enumerate(open("scripts/paraphrase-src.txt", encoding="utf-8"), 1):
    line = raw.strip()
    if not line or line.startswith("#"):
        continue
    text, phrase, right, a, b, c, zh, note = line.split("|")
    opts = [right, a, b, c]
    assert phrase in text and len(set(opts)) == 4, no
    random.Random(text).shuffle(opts)
    items.append({"id": f"pp_{len(items) + 1:03d}", "text": text, "phrase": phrase, "options": opts, "answer_index": opts.index(right), "zh": zh, "note": note})
assert len({x["text"] for x in items}) == len(items)
with open("src/data/paraphrase.json", "w", encoding="utf-8", newline="\n") as fp:
    json.dump(items, fp, ensure_ascii=False, indent=1)
longest = sum(all(len(o) < len(x["options"][x["answer_index"]]) for i, o in enumerate(x["options"]) if i != x["answer_index"]) for x in items)
print(f"同義詞替換: {len(items)} 題，正解最長 {longest / len(items):.0%}")
