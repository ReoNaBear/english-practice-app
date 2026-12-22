"""
把 scripts/part6-src.txt 的人工原稿轉成 src/data/part6_03.json
用法: python scripts/build-part6.py
"""
import json
import random

items: list[dict] = []
for no, raw in enumerate(open("scripts/part6-src.txt", encoding="utf-8"), 1):
    line = raw.strip()
    if not line or line.startswith("#"):
        continue
    if line.startswith("= "):
        title, doc, diff = line[2:].split("|")
        items.append({"id": f"p6_{9 + len(items):03d}", "title": title, "doc_type": doc, "domains": ["TOEIC_Core"],
                      "difficulty": int(diff), "content_en": "", "content_zh": "", "questions": []})
        continue
    tag, body = line.split(": ", 1)
    cur = items[-1]
    if tag == "E":
        cur["content_en"] = body.replace("\\n", "\n")
    elif tag == "Z":
        cur["content_zh"] = body.replace("\\n", "\n")
    else:
        f = body.split("|")
        assert len(f) == 6 and len(set(f[1:5])) == 4, no
        n = len(cur["questions"]) + 1
        opts = [o + "." if f[0] == "sentence_insertion" else o for o in f[1:5]]
        right = opts[0]
        if f[0] == "sentence_insertion":
            # 選項已含句點，移除文章空格後多餘的句點
            cur["content_en"] = cur["content_en"].replace(f"[{n}].", f"[{n}]")
        random.Random(cur["id"] + f[1]).shuffle(opts)
        cur["questions"].append({"q_id": f"q{n}", "blank_num": n, "kind": f[0], "options": opts,
                                 "answer_index": opts.index(right), "explanation_zh": f[5] + "。"})
assert all(len(x["questions"]) == 4 for x in items)
with open("src/data/part6_03.json", "w", encoding="utf-8", newline="\n") as fp:
    json.dump(items, fp, ensure_ascii=False, indent=1)
print(f"Part 6: {len(items)} 篇")
