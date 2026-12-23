"""
算出每個聽力音檔裡「每一句」的起訖秒數，寫進 src/lib/audioCues.json，給逐句精聽使用
用法: python scripts/gen-audio-cues.py（在 gen-audio.py 之後執行）

作法：先找出所有停頓，再依每句的字數與標點推估長度，選出整體最吻合的切法。
最佳和次佳切法太接近就報錯，不會默默寫入錯的時間。
"""
import glob
import json
import re
import subprocess
from concurrent.futures import ThreadPoolExecutor

import imageio_ffmpeg

FF = imageio_ffmpeg.get_ffmpeg_exe()


def expected(text: str) -> float:
    """依字數與標點粗估一句要念幾秒（語速 +18%）"""
    body = text.rstrip(".?!")
    return 0.25 + 0.056 * len(body) + 0.75 * len(re.findall(r"[.?!](?=\s)", body)) + 0.2 * len(re.findall(r"[,;:]", body))


def cues(item: dict) -> tuple[str, list[list[float]] | None, str]:
    path = "public/" + item["audio"]
    log = subprocess.run([FF, "-hide_banner", "-i", path, "-af", "silencedetect=noise=-45dB:d=0.15", "-f", "null", "-"],
                         capture_output=True).stderr.decode("utf-8", "replace")
    times = re.findall(r"time=(\d+):(\d+):([\d.]+)", log)[-1]
    total = int(times[0]) * 3600 + int(times[1]) * 60 + float(times[2])
    starts = [float(x) for x in re.findall(r"silence_start: (-?[\d.]+)", log)]
    ends = [float(x) for x in re.findall(r"silence_end: ([\d.]+)", log)]
    first = ends[0] if starts and starts[0] <= 0.3 else 0.0
    last = starts[-1] if len(starts) > len(ends) or (ends and ends[-1] >= total - 0.2) else total
    # 插入的靜音就有 0.35 秒，短於這個的不可能是句子分界
    gaps = [(s, e) for s, e in zip(starts, ends) if s > 0.3 and e < total - 0.2 and e - s >= 0.5]
    want = [expected(l["text"]) for l in item["script"]]
    n = len(want)
    if len(gaps) < n - 1:
        return item["audio"], None, f"只找到 {len(gaps)} 個停頓，需要 {n - 1} 個"
    scale = (last - first - 0.9 * (n - 1)) / sum(want)
    want = [w * scale for w in want]

    def cost(i: int, s: float, e: float) -> float:
        return ((e - s - want[i]) / (0.3 + 0.12 * want[i])) ** 2

    # best[g] = 用第 g 個停頓當第 i 句結尾時，成本最低的兩種切法
    best = {g: [(cost(0, first, gaps[g][0]), (g,))] for g in range(len(gaps))}
    for i in range(1, n - 1):
        best = {g: sorted((c + cost(i, gaps[h][1], gaps[g][0]), cut + (g,)) for h in best if h < g for c, cut in best[h])[:2]
                for g in range(len(gaps)) if any(h < g for h in best)}
    final = sorted((c + cost(n - 1, gaps[g][1], last), cut) for g in best for c, cut in best[g])
    if not final:
        return item["audio"], None, "找不到切法"
    c0, cut = final[0]
    second = final[1][0] if len(final) > 1 else 99.0
    # 長度推估分不出高下時，若切點剛好也是最長的幾個停頓、而且明顯比其他停頓長，仍可採用
    by_len = sorted(range(len(gaps)), key=lambda g: gaps[g][0] - gaps[g][1])
    size = [gaps[g][1] - gaps[g][0] for g in by_len]
    longest = set(by_len[: n - 1]) == set(cut) and (len(size) == n - 1 or size[n - 2] - size[n - 1] >= 0.12)
    if c0 > 3.5 * n or (second - c0 < 1.5 and not longest):
        return item["audio"], None, f"不夠確定：最佳 {c0:.1f}，次佳 {second:.1f}"
    edges = [first, *[t for g in cut for t in gaps[g]], last]
    out = [[round(max(0, edges[i] - 0.08), 2), round(min(total, edges[i + 1] + 0.12), 2)] for i in range(0, len(edges), 2)]
    return item["audio"], out, ""


if __name__ == "__main__":
    items = [x for f in sorted(glob.glob("src/data/listening_*.json") + glob.glob("src/data/anchor/listening_*.json")) for x in json.load(open(f, encoding="utf-8"))]
    with ThreadPoolExecutor(6) as ex:
        res = list(ex.map(cues, items))
    bad = [(a, why) for a, c, why in res if c is None]
    for a, why in bad:
        print("無法切句", a, why)
    with open("src/lib/audioCues.json", "w", encoding="utf-8", newline="\n") as fp:
        fp.write("{\n" + ",\n".join(f'"{a}":{json.dumps(c, separators=(",", ":"))}' for a, c, _ in res if c) + "\n}\n")
    print(f"完成 {len(res) - len(bad)} 個，失敗 {len(bad)} 個")
    raise SystemExit(1 if bad else 0)
