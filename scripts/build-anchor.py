"""
產生兩份量尺模考（A、B 卷，各 100 題）到 src/data/anchor/，題目不會出現在平常練習
用法: python scripts/build-anchor.py，之後再執行 gen-audio.py 與 gen-audio-cues.py
"""
import importlib.util
import json
import random
import sys

sys.dont_write_bytecode = True


def tool(name: str):
    spec = importlib.util.spec_from_file_location(name.replace("-", "_"), f"scripts/{name}.py")
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


P1 = tool("build-part1")
ACC = {"US": "en-US", "GB": "en-GB", "AU": "en-AU", "CA": "en-CA"}
G, line, rect, circ, path, person, tree = P1.G, P1.line, P1.rect, P1.circ, P1.path, P1.person, P1.tree


def bird(x, y, c):
    return f'<ellipse cx="{x}" cy="{y-12}" rx="13" ry="8" fill="{c}" stroke="{P1.INK}" stroke-width="2"/>' + circ(x + 11, y - 20, 6, c) + path(f"M{x+17},{y-21} l7,3 l-7,2Z", P1.GOLD) + line([(x - 3, y - 4), (x - 3, y)], P1.INK, 2) + line([(x + 4, y - 4), (x + 4, y)], P1.INK, 2)


BENCH = "".join(rect(120, y, 200, 12, P1.WOOD) for y in (190, 212, 238)) + rect(134, 250, 8, 50, P1.INK) + rect(298, 250, 8, 50, P1.INK)
# (檔名, 圖片說明, 口音, 聲音, 難度, 圖, 正解, 中文, 錯誤選項)
PHOTOS = {
    "a": [
        ("birds", "一位女士坐在長椅上餵地上的鳥", "US", "A", 1, G + tree(560, 300) + BENCH + person(220, 242, P1.TEAL, (60, 30), (78, 14), "long", sit=1) + "".join(line([(330 + i * 9, 212 + i * 16), (331 + i * 9, 216 + i * 16)], P1.WOOD, 4) for i in range(4)) + "".join(bird(x, y, c) for x, y, c in ((372, 316, P1.GREY), (430, 334, P1.CREAM), (482, 312, P1.GREY))),
         "She's feeding some birds.", "她正在餵鳥。", [("She's walking through a park.", "她正走過公園。"), ("She's planting a small tree.", "她正在種一棵小樹。"), ("She's eating lunch at a table.", "她正在桌邊吃午餐。")]),
        ("fishing", "一位男士站在碼頭上釣魚", "GB", "B", 2, '<rect y="230" width="640" height="130" fill="#bcd6d8"/>' + rect(0, 250, 300, 14, P1.WOOD) + "".join(rect(30 + i * 80, 264, 10, 60, P1.WOOD) for i in range(4)) + person(220, 250, P1.RUST, (62, 28), (44, 24)) + line([(268, 156), (420, 70)], P1.WOOD, 4) + line([(420, 70), (430, 276)], P1.INK, 1.5) + "".join(line([(x, y), (x + 40, y)], "#8fb6ba", 3) for x, y in ((380, 300), (480, 270), (540, 320))),
         "A man is fishing from a dock.", "一位男士正在碼頭上釣魚。", [("A man is swimming in a lake.", "一位男士正在湖裡游泳。"), ("A man is tying a boat to a dock.", "一位男士正把船綁在碼頭上。"), ("A man is carrying a bucket of fish.", "一位男士正提著一桶魚。")]),
        ("doorboxes", "幾個紙箱疊在門旁邊，沒有人", "CA", "A", 2, G + rect(380, 80, 120, 220, P1.WOOD) + circ(484, 196, 5, P1.GOLD) + P1.box(180, 300, 80, 56) + P1.box(268, 300, 80, 56) + P1.box(196, 244, 72, 50) + P1.box(276, 244, 66, 50) + P1.box(236, 194, 62, 44),
         "Some boxes are stacked near a door.", "幾個箱子疊在門附近。", [("Some boxes are being opened.", "幾個箱子正被打開。"), ("A door has been left wide open.", "一扇門敞開著。"), ("Packages are being put into a car.", "包裹正被放進車裡。")]),
    ],
    "b": [
        ("camera", "一位男士拿著相機對著樹拍照", "AU", "B", 1, G + tree(480, 300, 1.4) + person(220, 300, P1.BLUE, (62, -16), (34, -14)) + rect(260, 142, 34, 24, P1.INK) + circ(292, 154, 8, P1.GREY),
         "He's taking a photograph.", "他正在拍照。", [("He's cutting some branches.", "他正在剪樹枝。"), ("He's resting under a tree.", "他正在樹下休息。"), ("He's looking at a painting.", "他正在看一幅畫。")]),
        ("movetable", "一男一女合力抬著一張桌子", "US", "A", 2, G + P1.window(270, 40, 110, 80) + P1.table(210, 196, 230, 62) + person(180, 300, P1.GOLD, (56, 32), (24, 34)) + person(470, 300, P1.PLUM, (-24, 34), (-56, 32), "long", look=-1),
         "They're carrying a table.", "他們正抬著一張桌子。", [("They're setting a table for dinner.", "他們正在擺晚餐的餐具。"), ("They're sitting next to a window.", "他們正坐在窗邊。"), ("They're painting a wooden table.", "他們正在油漆木桌。")]),
        ("plants", "幾盆植物排在窗戶下方的架子上，沒有人", "GB", "B", 2, G + P1.window(200, 40, 250, 120) + rect(150, 236, 350, 12, P1.WOOD) + rect(170, 248, 10, 52, P1.WOOD) + rect(470, 248, 10, 52, P1.WOOD) + "".join(P1.plant(x, 236) for x in (200, 283, 366, 449)),
         "Some plants are lined up below a window.", "幾盆植物排在窗戶下方。", [("Some plants are being watered.", "有人正在替幾盆植物澆水。"), ("Some flowers are being sold at a market.", "市場上正在賣一些花。"), ("A window is covered by a long curtain.", "窗戶被長窗簾遮住。")]),
    ],
}


def mix(seed: str, right, wrong: list) -> tuple[list, int]:
    opts = [right, *wrong]
    assert len({str(o) for o in opts}) == len(opts), seed
    random.Random(seed).shuffle(opts)
    return opts, opts.index(right)


for form, base in (("a", 900), ("b", 950)):
    photos = []
    for i, (slug, alt, acc, who, diff, art, en, zh, wrong) in enumerate(PHOTOS[form]):
        sid, img = f"l1_{base + i + 1}", f"images/part1/q_{slug}.svg"
        with open(f"public/{img}", "w", encoding="utf-8", newline="\n") as fp:
            fp.write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360"><rect width="640" height="360" fill="#fbf5e6"/>{art}</svg>\n')
        opts, ans = mix(sid + en, (en, zh), wrong)
        photos.append({"id": sid, "part": 1, "difficulty": diff, "domains": ["TOEIC_Core"], "audio": f"audio/{sid}.mp3", "image": img, "image_alt": alt,
                       "script": [{"speaker": who, "accent": ACC[acc], "text": f"{'ABCD'[k]}. {o[0]}", "zh": f"({'ABCD'[k]}) {o[1]}"} for k, o in enumerate(opts)],
                       "questions": [{"q_id": "q1", "question_en": "Choose the statement that best describes the picture.", "options": [o[0] for o in opts],
                                      "answer_index": ans, "explanation_zh": f"圖中是{alt}，所以選「{zh.rstrip('。')}」。"}]})
    part = {k: [] for k in ("P2", "P3", "P4", "P5", "P6", "P7")}
    sec, tested, diff5 = "", "", 0
    for no, raw in enumerate(open(f"scripts/anchor-src/{form}.txt", encoding="utf-8"), 1):
        s, where = raw.strip(), f"{form}.txt:{no}"
        if s.startswith("## "):
            sec = s[3:]
            continue
        if not s or s.startswith("#"):
            continue
        items = part[sec]
        n = base + len(items) + 1
        if s.startswith("= "):
            f = s[2:].split("|")
            common = {"domains": ["TOEIC_Core"]}
            if sec in ("P3", "P4"):
                sid = f"l{sec[1]}_{n}"
                items.append({"id": sid, "part": int(sec[1]), "difficulty": int(f[2] if sec == "P3" else f[1]), **common, "audio": f"audio/{sid}.mp3", "script": [], "questions": []})
                voice = {"A": ("A", ACC[f[0]]), "B": ("B", ACC[f[1]])} if sec == "P3" else {"S": ({"F": "A", "M": "B"}[f[2]], ACC[f[0]])}
            elif sec == "P5":
                tested, diff5 = f[0], int(f[1])
            elif sec == "P6":
                items.append({"id": f"p6_{n}", "title": f[0], "doc_type": f[1], **common, "difficulty": int(f[2]), "content_en": "", "content_zh": "", "questions": []})
            else:
                items.append({"id": f"read_ch4_{(80 if form == 'a' else 90) + len(items) + 1}", "chapter": 4, "title": f[0], **common, "difficulty": int(f[1]), "estimated_seconds": int(f[2]), "passages": [], "questions": []})
            continue
        if sec == "P2":
            f = s.split("|")
            assert len(f) == 9 and all(f), where
            sid = f"l2_{n}"
            opts, ans = mix(sid + f[0], (f[2], f[3]), [(f[4], f[5]), (f[6], f[7])])
            k0 = len(items)
            ask, reply = ("A", "narrator") if (k0 // 4) % 2 == 0 else ("B", "C")
            acc = list(ACC.values())[k0 % 4]
            items.append({"id": sid, "part": 2, "difficulty": 2 if k0 < 5 else 3, "domains": ["TOEIC_Core"], "audio": f"audio/{sid}.mp3",
                          "script": [{"speaker": ask, "accent": acc, "text": f[0], "zh": f[1]}] + [{"speaker": reply, "accent": acc, "text": f"{'ABC'[k]}. {o[0]}", "zh": f"({'ABC'[k]}) {o[1]}"} for k, o in enumerate(opts)],
                          "questions": [{"q_id": "q1", "question_en": "Listen to the question and choose the best response.", "options": [o[0] for o in opts], "answer_index": ans, "explanation_zh": f"問句是「{f[1]}」{f[8]}。"}]})
            continue
        if sec == "P5":
            f = s.split("|")
            assert len(f) == 7 and all(f) and f[0].count("____") == 1, where
            opts, ans = mix(f[0], f[1], f[2:5])
            items.append({"id": f"p5_{n}", "sentence": f[0], "options": opts, "answer_index": ans, "tested": tested, "explanation_zh": f"{f[5]}，所以選 {f[1]}。句意：{f[6]}", "domains": ["TOEIC_Core"], "difficulty": diff5})
            continue
        tag, body = s.split(": ", 1)
        cur, f = items[-1], body.split("|")
        q = {"q_id": f"q{len(cur['questions']) + 1}"}
        if tag == "Q" and sec == "P6":
            assert len(f) == 6, where
            end = "." if f[0] == "sentence_insertion" else ""
            k = len(cur["questions"]) + 1
            if end:
                cur["content_en"] = cur["content_en"].replace(f"[{k}].", f"[{k}]")
            opts, ans = mix(cur["id"] + f[1], f[1] + end, [o + end for o in f[2:5]])
            cur["questions"].append({**q, "blank_num": k, "kind": f[0], "options": opts, "answer_index": ans, "explanation_zh": f[5] + "。"})
        elif tag == "Q":
            kind = [f.pop(0)] if sec == "P7" else []
            assert len(f) == 6, where
            opts, ans = mix(cur["id"] + f[0], f[1], f[2:5])
            cur["questions"].append({**q, **({"question_type": kind[0]} if kind else {}), "question_en": f[0], "options": opts, "answer_index": ans, "explanation_zh": f[5]})
        elif tag == "T":
            rows = [r.split(",") for r in f[1:]]
            assert len({len(r) for r in rows}) == 1, where
            cur["chart"] = {"title": f[0], "headers": rows[0], "rows": rows[1:]}
        elif sec in ("P3", "P4"):
            assert len(f) == 2, where
            cur["script"].append({"speaker": voice[tag][0], "accent": voice[tag][1], "text": f[0], "zh": f[1]})
        elif sec == "P6":
            cur[{"E": "content_en", "Z": "content_zh"}[tag]] = body.replace("\\n", "\n")
        elif tag == "P":
            cur["passages"].append({"type": body, "content_en": "", "content_zh": "", "grammar_highlights": []})
        elif tag == "H":
            a, b = body.split(" => ")
            cur["passages"][-1]["grammar_highlights"].append({"sentence": a, "structure": b})
        else:
            cur["passages"][-1][{"E": "content_en", "Z": "content_zh"}[tag]] = body
    out = {"listening": photos + part["P2"] + part["P3"] + part["P4"], "part5": part["P5"], "part6": part["P6"], "reading": part["P7"]}
    count = lambda xs: sum(len(x.get("questions", [0])) for x in xs)
    assert (count(out["listening"]), count(out["part5"]), count(out["part6"]), count(out["reading"])) == (50, 15, 8, 27), {k: count(v) for k, v in out.items()}
    for kind, xs in out.items():
        with open(f"src/data/anchor/{kind}_{form}.json", "w", encoding="utf-8", newline="\n") as fp:
            json.dump(xs, fp, ensure_ascii=False, indent=1)
    print(f"量尺 {form.upper()} 卷: 100 題")
