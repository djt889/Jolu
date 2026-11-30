"""
生成宣传片无版权立体声轻科技垫底配乐 + S01→S02 干脆切场声（44.1kHz 16-bit WAV）。
用法：python synth-bgm.py <out.wav> <duration_sec> <cut_sfx_sec>
"""
import math
import sys
import wave

import numpy as np


def main():
    out_path = sys.argv[1]
    duration = float(sys.argv[2])
    cut_sec = float(sys.argv[3])
    sr = 44100
    n = int(duration * sr)
    t = np.arange(n, dtype=np.float32) / sr

    # 温暖克制的和声进行（Fmaj9 -> Dm9 -> Bbmaj7 -> C6，每 4 秒一换）
    chords = [
        [174.61, 220.00, 261.63, 329.63, 392.00],  # Fmaj9
        [146.83, 220.00, 261.63, 329.63, 349.23],  # Dm9
        [116.54, 174.61, 220.00, 261.63, 349.23],  # Bbmaj9
        [130.81, 196.00, 220.00, 261.63, 329.63],  # C6
    ]
    bar_len = 4.0
    pad_l = np.zeros(n, dtype=np.float32)
    pad_r = np.zeros(n, dtype=np.float32)

    num_bars = int(math.ceil(duration / bar_len))
    for b in range(num_bars):
        s_idx = int(b * bar_len * sr)
        e_idx = min(n, int((b + 1.35) * bar_len * sr))
        if s_idx >= n:
            break
        seg_t = t[s_idx:e_idx] - b * bar_len
        seg_len = (e_idx - s_idx) / sr
        env = np.sin(np.clip(seg_t / seg_len, 0, 1) * math.pi) ** 1.15
        freqs = chords[b % len(chords)]
        chord_l = np.zeros_like(seg_t)
        chord_r = np.zeros_like(seg_t)
        for i, f in enumerate(freqs):
            detune = 1.0018 if i % 2 == 0 else 0.9984
            amp = 0.22 / (1 + i * 0.28)
            chord_l += amp * np.sin(2 * math.pi * f * seg_t + i * 0.4)
            chord_r += amp * np.sin(2 * math.pi * f * detune * seg_t + i * 0.9)
        pad_l[s_idx:e_idx] += chord_l * env
        pad_r[s_idx:e_idx] += chord_r * env

    # S01 痛点段压低明亮度，S02 起打开柔和律动脉冲（116 BPM）
    bpm = 116.0
    beat_sec = 60.0 / bpm
    beat_phase = (t % beat_sec) / beat_sec
    pulse_env = np.exp(-beat_phase * 7.5) * np.where(t >= cut_sec, 1.0, 0.25)
    sub_bass = 0.16 * np.sin(2 * math.pi * 58.27 * t) * pulse_env

    # 轻盈高频晶格泛音（仅在 S02 之后轻点缀，避开人声中频 400Hz-3.2kHz）
    arp_notes = [523.25, 659.25, 783.99, 1046.50, 783.99, 659.25]
    step_sec = beat_sec / 2.0
    step_idx = (t / step_sec).astype(np.int32) % len(arp_notes)
    step_phase = (t % step_sec) / step_sec
    arp_freq = np.choose(step_idx, arp_notes)
    arp_env = np.exp(-step_phase * 11.0) * np.where(t >= cut_sec, 0.045, 0.0)
    arp_l = arp_env * np.sin(2 * math.pi * arp_freq * t)
    arp_r = arp_env * np.sin(2 * math.pi * arp_freq * 1.001 * t + 0.6)

    left = pad_l * 0.55 + sub_bass + arp_l
    right = pad_r * 0.55 + sub_bass + arp_r

    # S01 -> S02 干脆切场声 + 品牌清脆双音 Chime（对应分镜「一声干脆的切场声收束成绿色光点」）
    c0 = max(0, int((cut_sec - 0.18) * sr))
    c1 = min(n, int((cut_sec + 1.10) * sr))
    if c1 > c0:
        ct = t[c0:c1] - (cut_sec - 0.18)
        # 短促收束扫频 + 清透双泛音
        whoosh = np.sin(2 * math.pi * (180 + 920 * np.clip(ct / 0.18, 0, 1) ** 2) * ct) * np.exp(-((ct - 0.14) ** 2) / 0.004) * 0.35
        chime_t = np.maximum(0.0, ct - 0.18)
        chime_gate = (ct >= 0.18).astype(np.float32)
        chime = chime_gate * (
            0.28 * np.sin(2 * math.pi * 880.0 * chime_t) * np.exp(-chime_t * 3.8)
            + 0.22 * np.sin(2 * math.pi * 1318.5 * chime_t) * np.exp(-chime_t * 4.5)
        )
        left[c0:c1] += whoosh + chime
        right[c0:c1] += whoosh * 0.92 + chime * 1.05

    # 片头 0.8s 淡入，片尾 2.8s 渐弱收尾（对应 S10「音乐渐弱收尾」）
    fade_in = np.clip(t / 0.8, 0.0, 1.0)
    fade_out = np.clip((duration - t) / 2.8, 0.0, 1.0) ** 1.3
    master = fade_in * fade_out * 0.55
    left *= master
    right *= master

    stereo = np.stack([left, right], axis=-1)
    stereo = np.clip(stereo, -0.98, 0.98)
    pcm = (stereo * 32767.0).astype(np.int16)

    with wave.open(out_path, "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        wf.writeframes(pcm.tobytes())


if __name__ == "__main__":
    main()
