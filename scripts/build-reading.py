"""
把 scripts/reading-src/ 的閱讀原稿轉成 src/data/reading_ch*b.json
用法: python scripts/build-reading.py
"""
import json
import random

for ch in (1, 2, 3, 4):
    items: list[dict] = []
    path = f"scripts/reading-src/ch{ch}.txt"
    for no, raw in enumerate(open(path, encoding="utf-8"), 1):
        line = raw.strip()
        if not line or line.startswith("#"):
            continue
        where = f"{path}:{no}"
        if line.startswith("= "):
            rid, title, diff, sec = line[2:].split("|")
            items.append({"id": rid, "chapter": ch, "title": title, "domains": ["TOEIC_Core"], "difficulty": int(diff),
                          "estimated_seconds": int(sec), "passages": [], "questions": []})
            continue
        tag, body = line.split(": ", 1)
        cur = items[-1]
        if tag == "P":
            cur["passages"].append({"type": body, "content_en": "", "content_zh": "", "grammar_highlights": []})
        elif tag == "E":
            cur["passages"][-1]["content_en"] = body
        elif tag == "Z":
            cur["passages"][-1]["content_zh"] = body
        elif tag == "H":
            sentence, structure = body.split(" => ")
            cur["passages"][-1]["grammar_highlights"].append({"sentence": sentence, "structure": structure})
        elif tag == "Q":
            f = body.split("|")
            assert len(f) == 7 and len(set(f[2:6])) == 4, where
            opts = f[2:6]
            random.Random(cur["id"] + f[1]).shuffle(opts)
            cur["questions"].append({"q_id": f"q{len(cur['questions']) + 1}", "question_type": f[0], "question_en": f[1],
                                     "options": opts, "answer_index": opts.index(f[2]), "explanation_zh": f[6]})
        else:
            raise ValueError(where)
    with open(f"src/data/reading_ch{ch}b.json", "w", encoding="utf-8", newline="\n") as fp:
        json.dump(items, fp, ensure_ascii=False, indent=1)
    print(f"第 {ch} 章: {len(items)} 篇")
