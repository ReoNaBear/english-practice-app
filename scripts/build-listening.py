"""
把 scripts/listening-src/ 的 Part 2/3/4 原稿轉成 src/data/listening_p2_bank.json ~ listening_p4_bank.json
用法: python scripts/build-listening.py，之後再執行 python scripts/gen-audio.py 產生音檔
"""
import glob
import json
import random
import re

ACC = {"US": "en-US", "GB": "en-GB", "AU": "en-AU", "CA": "en-CA"}


def explain(text: str, script: list[dict]) -> str:
    """解析幾乎只有英文原句時，補上那一句的中文翻譯，零基礎也看得懂"""
    if len(re.findall("[\u4e00-\u9fff]", text)) >= 6 or "就是" in text or "收購" in text:
        return text
    words = set(re.findall(r"[a-z0-9']+", text.lower()))
    best = max(script, key=lambda l: len(words & set(re.findall(r"[a-z0-9']+", l["text"].lower()))))
    return f"關鍵句：{text.rstrip('。')}。這段的意思是「{best['zh'].rstrip('。')}」。"


def build(part: int) -> list[dict]:
    sets: list[dict] = []
    for path in sorted(glob.glob(f"scripts/listening-src/part{part}_*.txt")):
        for no, raw in enumerate(open(path, encoding="utf-8"), 1):
            line = raw.strip()
            if not line or line.startswith("#"):
                continue
            where = f"{path}:{no}"
            if line.startswith("= "):
                f = line[2:].split("|")
                assert len(f) == 4, where
                accents = {"A": ACC[f[1]], "B": ACC[f[2]]} if part == 3 else {"S": ACC[f[1]]}
                sid, diff = f[0], int(f[3] if part == 3 else f[2])
                sets.append({
                    "id": sid, "part": part, "difficulty": diff, "domains": ["TOEIC_Core"],
                    # 換過內容的音檔用新檔名，避免手機快取到舊音檔
                    "audio": f"audio/{sid}_v2.mp3", "script": [], "questions": [],
                })
                # Part 4：女聲用 A、男聲用 B 的聲音
                gender = {"F": "A", "M": "B"}[f[3]] if part == 4 else ""
                continue
            tag, body = line.split(": ", 1)
            cur, f = sets[-1], body.split("|")
            if tag in accents:
                assert len(f) == 2, where
                cur["script"].append({"speaker": tag if part == 3 else gender, "accent": accents[tag], "text": f[0], "zh": f[1]})
            elif tag == "T":
                rows = [r.split(",") for r in f[1:]]
                assert len({len(r) for r in rows}) == 1, where
                cur["chart"] = {"title": f[0], "headers": rows[0], "rows": rows[1:]}
            elif tag == "Q":
                assert len(f) == 6 and len(set(f[1:5])) == 4, where
                opts = f[1:5]
                random.Random(cur["id"] + f[0]).shuffle(opts)
                cur["questions"].append({
                    "q_id": f"q{len(cur['questions']) + 1}", "question_en": f[0], "options": opts,
                    "answer_index": opts.index(f[1]), "explanation_zh": explain(f[5], cur["script"]),
                })
            else:
                raise ValueError(where)
    assert all(len(s["questions"]) == 3 and len(s["script"]) >= 4 for s in sets)
    assert len({s["id"] for s in sets}) == len(sets)
    return sets


def build_part2() -> list[dict]:
    """Part 2：一問三答；選項順序寫進音檔（A/B/C），所以在這裡固定打亂"""
    sets: list[dict] = []
    diff = 1
    for no, raw in enumerate(open("scripts/listening-src/part2.txt", encoding="utf-8"), 1):
        line = raw.strip()
        if not line or line.startswith("#"):
            continue
        if line.startswith("= "):
            diff = int(line.split("|")[1])
            continue
        f = line.split("|")
        assert len(f) in (9, 10) and all(f), f"part2:{no}"
        i = len(sets)
        sid = f"l2_{5 + i:03d}"
        opts = [(f[2], f[3]), (f[4], f[5]), (f[6], f[7])]
        random.Random(sid + f[0]).shuffle(opts)
        accent = list(ACC.values())[i % 4]
        # 一男一女對答，口音與性別輪流
        ask, reply = ("A", "narrator") if (i // 4) % 2 == 0 else ("B", "C")
        sets.append({
            "id": sid, "part": 2, "difficulty": diff, "domains": ["TOEIC_Core"], "audio": f"audio/{sid}_{f[9] if len(f) > 9 else 'v2'}.mp3",
            "script": [{"speaker": ask, "accent": accent, "text": f[0], "zh": f[1]}]
            + [{"speaker": reply, "accent": accent, "text": f"{'ABC'[k]}. {o[0]}", "zh": f"({'ABC'[k]}) {o[1]}"} for k, o in enumerate(opts)],
            "questions": [{"q_id": "q1", "question_en": "Listen to the question and choose the best response.",
                           "options": [o[0] for o in opts], "answer_index": opts.index((f[2], f[3])),
                           "explanation_zh": f"問句是「{f[1]}」{f[8]}。"}],
        })
    assert len({s["script"][0]["text"] for s in sets}) == len(sets)
    return sets


if __name__ == "__main__":
    part2 = build_part2()
    with open("src/data/listening_p2_bank.json", "w", encoding="utf-8", newline="\n") as fp:
        json.dump(part2, fp, ensure_ascii=False, indent=1)
    print(f"Part 2: {len(part2)} 題")
    for p in (3, 4):
        data = build(p)
        with open(f"src/data/listening_p{p}_bank.json", "w", encoding="utf-8", newline="\n") as fp:
            json.dump(data, fp, ensure_ascii=False, indent=1)
        print(f"Part {p}: {len(data)} 組")
