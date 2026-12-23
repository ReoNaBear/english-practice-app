"""
批次產生多益聽力 MP3（免費 edge-tts + imageio-ffmpeg）
用法:
  python scripts/gen-audio.py             # 僅產生尚未存在的音檔（預設語速 +18%）
  python scripts/gen-audio.py --rate +20% # 自訂語速（建議 +15% ~ +25% 商業實戰口語）
  python scripts/gen-audio.py --force     # 強制重新生成全部音檔
"""
import argparse
import asyncio
import glob
import json
import os
import subprocess
import tempfile
import edge_tts
import imageio_ffmpeg

VOICES = {
    "en-US": {"A": "en-US-JennyNeural", "B": "en-US-GuyNeural", "C": "en-US-AriaNeural", "narrator": "en-US-AndrewNeural"},
    "en-GB": {"A": "en-GB-HollieNeural", "B": "en-GB-OliverNeural", "C": "en-GB-HollieNeural", "narrator": "en-GB-OliverNeural"},
    "en-AU": {"A": "en-AU-NatashaNeural", "B": "en-AU-WilliamMultilingualNeural", "C": "en-AU-NatashaNeural", "narrator": "en-AU-WilliamMultilingualNeural"},
    "en-CA": {"A": "en-CA-ClaraNeural", "B": "en-CA-LiamNeural", "C": "en-CA-ClaraNeural", "narrator": "en-CA-LiamNeural"},
}


async def synth_item(item: dict, out_path: str, rate: str, ffmpeg: str) -> None:
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        silence = os.path.join(tmp, "silence.mp3")
        subprocess.run(
            [ffmpeg, "-y", "-f", "lavfi", "-i", "anullsrc=r=24000:cl=mono", "-t", "0.35", "-b:a", "32k", silence],
            check=True,
            capture_output=True,
        )

        parts = []
        for idx, line in enumerate(item["script"]):
            voice = VOICES[line["accent"]][line["speaker"]]
            part = os.path.join(tmp, f"line_{idx:03d}.mp3")
            last_err = None
            # 失敗就報錯，不改用美式語音，免得口音和畫面標示不符
            for attempt in range(4):
                try:
                    await edge_tts.Communicate(line["text"], voice, rate=rate).save(part)
                    last_err = None
                    break
                except Exception as e:
                    last_err = e
                    await asyncio.sleep(1.0 * (attempt + 1))
            if last_err is not None:
                raise last_err
            parts.append(part)
            if idx < len(item["script"]) - 1:
                parts.append(silence)

        list_file = os.path.join(tmp, "concat.txt")
        with open(list_file, "w", encoding="utf-8") as f:
            for p in parts:
                f.write(f"file '{p.replace(chr(92), '/')}'\n")

        subprocess.run(
            [ffmpeg, "-y", "-f", "concat", "-safe", "0", "-i", list_file, "-ac", "1", "-ar", "24000", "-b:a", "32k", out_path],
            check=True,
            capture_output=True,
        )


async def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--rate", default="+18%", help="edge-tts 語速，預設 +18%（商業實戰 15%~25%）")
    parser.add_argument("--force", action="store_true", help="覆寫已存在的 MP3")
    args = parser.parse_args()

    ffmpeg = imageio_ffmpeg.get_ffmpeg_exe()
    files = sorted(glob.glob("src/data/listening_*.json") + glob.glob("src/data/anchor/listening_*.json"))
    items = []
    for f in files:
        with open(f, "r", encoding="utf-8") as fp:
            items.extend(json.load(fp))

    todo = []
    skipped = 0
    for item in items:
        out_path = os.path.join("public", item["audio"])
        if not args.force and os.path.exists(out_path):
            skipped += 1
        else:
            todo.append((item, out_path))

    sem = asyncio.Semaphore(4)
    done = 0
    failed: list[str] = []

    async def worker(item: dict, out_path: str) -> None:
        nonlocal done
        async with sem:
            try:
                await synth_item(item, out_path, args.rate, ffmpeg)
            except Exception as e:
                failed.append(item["id"])
                print(f"失敗 {item['id']}: {e!r}")
                return
            done += 1
            if done % 10 == 0 or done == len(todo):
                print(f"progress: {done}/{len(todo)} ({out_path})")

    await asyncio.gather(*(worker(it, op) for it, op in todo))
    print(f"完成：新生成 {done} 檔、略過已存在 {skipped} 檔（語速 {args.rate}）")
    if failed:
        raise SystemExit(f"有 {len(failed)} 檔失敗，請重跑一次：{failed}")


if __name__ == "__main__":
    asyncio.run(main())
