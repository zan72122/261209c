"""Generate the English voice files for c01 (Say It! こえで いろぬり).

Usage (needs kokoro-onnx, soundfile, pocketsphinx, numpy and ffmpeg):
    python gen_audio.py <kokoro-v1.0.onnx> <voices-v1.0.bin> <out_dir>

Model: Kokoro-82M (Apache-2.0) via kokoro-onnx, voice af_heart.
For every sentence it also measures, with pocketsphinx forced alignment,
where the key word starts, so the game can light up the "frame" badge and
then the picture in step with the voice.  Writes <out_dir>/meta.js.
"""
import json
import os
import subprocess
import sys

import numpy as np
import soundfile as sf
from kokoro_onnx import Kokoro
from pocketsphinx import Decoder

VOICE = "af_heart"
SR = 24000

# id, text, number of words that belong to the frame (the part the bird says as the hint)
SENTENCES = [
    ("red", "It's red.", 1), ("yellow", "It's yellow.", 1), ("green", "It's green.", 1),
    ("blue", "It's blue.", 1), ("pink", "It's pink.", 1),
    ("cat", "It's a cat.", 2), ("dog", "It's a dog.", 2), ("rabbit", "It's a rabbit.", 2),
    ("pig", "It's a pig.", 2),
    ("apples", "I like apples.", 2), ("bananas", "I like bananas.", 2),
    ("cookies", "I like cookies.", 2), ("icecream", "I like ice cream.", 2),
    ("fish", "I see a fish.", 3), ("crab", "I see a crab.", 3), ("whale", "I see a whale.", 3),
    ("turtle", "I see a turtle.", 3),
    ("jump", "I can jump.", 2), ("run", "I can run.", 2), ("dance", "I can dance.", 2),
    ("sing", "I can sing.", 2),
    ("happy", "I'm happy.", 1), ("hungry", "I'm hungry.", 1), ("sleepy", "I'm sleepy.", 1),
    ("cold", "I'm cold.", 1),
]
FRAMES = [
    ("its", "It's..."), ("itsa", "It's a..."), ("ilike", "I like..."),
    ("isee", "I see a..."), ("ican", "I can..."), ("im", "I'm..."),
]
GUIDE = [
    ("hello", "Hello! Let's play!"), ("go", "Let's go!"), ("listen", "Listen!"),
    ("turn", "Your turn!"), ("sayit", "Say it!"),
    ("p1", "Great!"), ("p2", "Good job!"), ("p3", "Wonderful!"), ("p4", "Super!"),
    ("p5", "Fantastic!"), ("done", "Hooray! You did it!"),
]
SPEED_SENT = 0.85
SPEED_GUIDE = 1.0


def trim(x, lead=0.03, tail=0.10, thr=0.012):
    a = np.abs(x)
    idx = np.where(a > thr)[0]
    if len(idx) == 0:
        return x, 0.0
    s = max(0, idx[0] - int(lead * SR))
    e = min(len(x), idx[-1] + int(tail * SR))
    y = x[s:e].copy()
    f = int(0.01 * SR)  # 10 ms fades
    y[:f] *= np.linspace(0, 1, f)
    y[-f:] *= np.linspace(1, 0, f)
    return y, s / SR


def to16k(x):
    n = int(len(x) * 16000 / SR)
    y = np.interp(np.linspace(0, len(x) - 1, n), np.arange(len(x)), x)
    return (np.clip(y, -1, 1) * 32767).astype(np.int16).tobytes()


def recog(x):
    d = Decoder(samprate=16000)
    d.start_utt(); d.process_raw(to16k(x), full_utt=True); d.end_utt()
    return d.hyp().hypstr if d.hyp() else ""


def align(x, words):
    d = Decoder(samprate=16000)
    d.set_align_text(" ".join(words))
    d.start_utt(); d.process_raw(to16k(x), full_utt=True); d.end_utt()
    return [(s.word, s.start_frame / 100, s.end_frame / 100) for s in d.seg()]


def words_of(text):
    t = text.lower().replace("...", " ").replace(".", " ").replace("!", " ").replace(",", " ").replace("?", " ")
    return [w for w in t.split() if w]


def write_mp3(x, path):
    wav = path[:-4] + ".tmp.wav"
    peak = float(np.abs(x).max()) or 1.0
    sf.write(wav, x * (0.89 / peak), SR)
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", wav, "-ac", "1", "-ar", str(SR),
                    "-codec:a", "libmp3lame", "-b:a", "48k", path], check=True)
    os.remove(wav)


def main():
    onnx, voices, out = sys.argv[1:4]
    os.makedirs(out, exist_ok=True)
    k = Kokoro(onnx, voices)
    meta = {"sentences": {}, "frames": {}, "guide": {}}
    report = []
    for sid, text, nframe in SENTENCES:
        x, _ = k.create(text, voice=VOICE, speed=SPEED_SENT, lang="en-us")
        x, _ = trim(np.asarray(x, dtype=np.float32))
        w = words_of(text)
        seg = [s for s in align(x, w) if not s[0].startswith("<") and not s[0].startswith("</")]
        hyp = recog(x)
        split = seg[nframe][1] if len(seg) > nframe else None
        dur = len(x) / SR
        write_mp3(x, os.path.join(out, f"s_{sid}.mp3"))
        meta["sentences"][sid] = {"text": text, "dur": round(dur, 3), "split": split,
                                  "words": [[a, b, c] for a, b, c in seg]}
        report.append((sid, text, hyp, round(dur, 2), split))
    for fid, text in FRAMES:
        x, _ = k.create(text, voice=VOICE, speed=SPEED_SENT, lang="en-us")
        x, _ = trim(np.asarray(x, dtype=np.float32))
        write_mp3(x, os.path.join(out, f"f_{fid}.mp3"))
        meta["frames"][fid] = {"text": text, "dur": round(len(x) / SR, 3)}
        report.append((fid, text, recog(x), round(len(x) / SR, 2), None))
    for gid, text in GUIDE:
        x, _ = k.create(text, voice=VOICE, speed=SPEED_GUIDE, lang="en-us")
        x, _ = trim(np.asarray(x, dtype=np.float32))
        write_mp3(x, os.path.join(out, f"g_{gid}.mp3"))
        meta["guide"][gid] = {"text": text, "dur": round(len(x) / SR, 3)}
        report.append((gid, text, recog(x), round(len(x) / SR, 2), None))
    with open(os.path.join(out, "meta.js"), "w") as f:
        f.write("// generated by tools/gen_audio.py (Kokoro-82M af_heart, Apache-2.0)\n")
        f.write("window.AUDIO_META = " + json.dumps(meta, ensure_ascii=False, indent=1) + ";\n")
    for r in report:
        print("\t".join(str(v) for v in r))


if __name__ == "__main__":
    main()
