"""
產生聽力練習用的背景音 public/audio/bg_*.mp3（人聲是把現有的聽力錄音疊在一起，聽不出內容）
用法: python scripts/gen-ambience.py
"""
import glob
import subprocess

import imageio_ffmpeg

FF = imageio_ffmpeg.get_ffmpeg_exe()
SEC = 24
# 前後各 2 秒交疊，循環播放時聽不出接縫
LOOP = f"asplit[a][b];[a]atrim=2:{SEC + 2},asetpts=PTS-STARTPTS,afade=t=out:st={SEC - 2}:d=2[m];[b]atrim=0:2,asetpts=PTS-STARTPTS,afade=t=in:d=2,adelay={(SEC - 2) * 1000}[h];[m][h]amix=2:normalize=0"
voices = sorted(glob.glob("public/audio/l[34]_0[0-2]?_v2.mp3"))


def babble(n: int, low: int, echo: str = "") -> tuple[list[str], str]:
    """n 個人同時說話，去掉高頻後像隔著一段距離"""
    pick = voices[:: max(1, len(voices) // n)][:n]
    args = [a for f in pick for a in ("-stream_loop", "-1", "-i", f)]
    parts = "".join(f"[{i}]atrim={i % 5}:{SEC + 8},asetpts=PTS-STARTPTS,atempo={0.9 + 0.04 * (i % 6):.2f}[v{i}];" for i in range(n))
    return args, parts + "".join(f"[v{i}]" for i in range(n)) + f"amix={n}:normalize=0,lowpass=f={low}{echo}"


SCENES = {
    "cafe": (*babble(8, 1800), "anoisesrc=c=pink:a=0.02:r=24000"),
    "station": (*babble(10, 1100, ",aecho=0.8:0.7:90|170:0.5|0.35"), "anoisesrc=c=brown:a=0.12:r=24000"),
    "street": ([], "", "anoisesrc=c=brown:a=0.5:r=24000,tremolo=f=0.12:d=0.7,lowpass=f=900"),
}
for name, (args, voice, noise) in SCENES.items():
    for level, lufs in (("low", -36), ("high", -27)):
        n = len(args) // 4
        src = [*args, "-f", "lavfi", "-t", str(SEC + 4), "-i", noise]
        graph = (f"{voice}[p];[p][{n}]amix=2:duration=shortest:normalize=0," if voice else "[0]") + f"loudnorm=I={lufs}:TP=-6:LRA=5,aresample=24000,{LOOP}"
        out = f"public/audio/bg_{name}_{level}.mp3"
        subprocess.run([FF, "-y", "-v", "error", *src, "-filter_complex", graph, "-t", str(SEC), "-ac", "1", "-ar", "24000", "-b:a", "32k", out], check=True)
        print(out)
