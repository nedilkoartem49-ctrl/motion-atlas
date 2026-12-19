"""
Procedural Studio-Grade Beat-Synced Soundtrack & Motion SFX Synthesizer
15.000 seconds exact | 48 kHz Stereo | 120 BPM | Key: F Minor / Ab Major
Synced to exact visual cues of Motion Showreel 2026.
"""
import math
import numpy as np
from scipy.signal import butter, sosfilt
from scipy.io import wavfile

SR = 48000
DUR = 15.0
N = int(SR * DUR)
t_all = np.arange(N, dtype=np.float64) / SR
rng = np.random.default_rng(202604)


def midi_to_hz(m):
    return 440.0 * (2.0 ** ((m - 69) / 12.0))


def lowpass(sig, cutoff, order=3):
    cutoff = max(30.0, min(SR * 0.45, cutoff))
    sos = butter(order, cutoff / (SR * 0.5), btype='low', output='sos')
    return sosfilt(sos, sig)


def highpass(sig, cutoff, order=2):
    cutoff = max(20.0, min(SR * 0.45, cutoff))
    sos = butter(order, cutoff / (SR * 0.5), btype='high', output='sos')
    return sosfilt(sos, sig)


def bandpass(sig, lo, hi, order=2):
    lo = max(30.0, min(SR * 0.42, lo))
    hi = max(lo + 40.0, min(SR * 0.46, hi))
    sos = butter(order, [lo / (SR * 0.5), hi / (SR * 0.5)], btype='band', output='sos')
    return sosfilt(sos, sig)


def add_stereo(buf, start_s, sig_l, sig_r=None, gain=1.0):
    if sig_r is None:
        sig_r = sig_l
    idx = int(round(start_s * SR))
    if idx >= N:
        return
    length = min(len(sig_l), N - idx)
    if length <= 0:
        return
    buf[idx:idx + length, 0] += sig_l[:length] * gain
    buf[idx:idx + length, 1] += sig_r[:length] * gain


def synth_kick(dur=0.34, punch=1.0):
    n = int(SR * dur)
    t = np.arange(n) / SR
    # Pitch envelope: 165 Hz -> 43 Hz
    freq = 43.0 + 122.0 * np.exp(-t * 36.0)
    phase = 2.0 * np.pi * np.cumsum(freq) / SR
    body = np.sin(phase) * np.exp(-t * 9.5)
    # Crisp transient click
    click = np.sin(2 * np.pi * 1600 * t) * np.exp(-t * 220.0) * 0.25
    sig = np.tanh((body + click) * 1.45) * punch
    return sig


def synth_snare(dur=0.22):
    n = int(SR * dur)
    t = np.arange(n) / SR
    tone = np.sin(2 * np.pi * (215.0 * np.exp(-t * 14.0)) * t) * np.exp(-t * 24.0) * 0.45
    noise_l = bandpass(rng.standard_normal(n), 1200, 7500) * np.exp(-t * 18.0) * 0.65
    noise_r = bandpass(rng.standard_normal(n), 1200, 7500) * np.exp(-t * 18.0) * 0.65
    return tone + noise_l, tone + noise_r


def synth_hat(dur=0.065, open_hat=False):
    if open_hat:
        dur = 0.22
    n = int(SR * dur)
    t = np.arange(n) / SR
    decay = 12.0 if open_hat else 68.0
    sig = highpass(rng.standard_normal(n), 6800) * np.exp(-t * decay)
    return sig * 0.26


def synth_pad_chord(midi_notes, dur, cutoff=1800.0, swell=0.18, release=0.35):
    n = int(SR * dur)
    t = np.arange(n) / SR
    l_mix = np.zeros(n)
    r_mix = np.zeros(n)

    for idx, m in enumerate(midi_notes):
        base_f = midi_to_hz(m)
        # 3 detuned lush oscillators spread in stereo
        for det, pan in [(-0.005, 0.2), (0.0, 0.5), (0.0055, 0.8)]:
            f = base_f * (1.0 + det)
            ph = 2 * np.pi * f * t + idx * 0.7
            # Warm saw + soft sine hybrid
            osc = 0.55 * np.sin(ph) + 0.28 * np.sin(2 * ph) * 0.5 + 0.20 * (2 * ((f * t) % 1.0) - 1)
            l_mix += osc * (1.0 - pan)
            r_mix += osc * pan

    l_mix = lowpass(l_mix / len(midi_notes), cutoff, order=3)
    r_mix = lowpass(r_mix / len(midi_notes), cutoff, order=3)

    env = np.ones(n)
    att_n = min(n, int(SR * swell))
    rel_n = min(n, int(SR * release))
    if att_n > 0:
        env[:att_n] = np.linspace(0, 1, att_n) ** 1.4
    if rel_n > 0:
        env[-rel_n:] *= np.linspace(1, 0, rel_n) ** 1.5
    return l_mix * env, r_mix * env


def synth_pluck(midi_note, dur=0.38, bright=1.0):
    n = int(SR * dur)
    t = np.arange(n) / SR
    f = midi_to_hz(midi_note)
    # Glassy FM marimba/bell pluck
    mod_idx = 2.6 * bright * np.exp(-t * 22.0)
    sig = np.sin(2 * np.pi * f * t + mod_idx * np.sin(2 * np.pi * f * 2.0 * t))
    sig += 0.25 * np.sin(2 * np.pi * f * 3.0 * t) * np.exp(-t * 18.0)
    env = (1.0 - np.exp(-t * 450.0)) * np.exp(-t * 9.5)
    return sig * env


def synth_sub_bass(midi_note, dur):
    n = int(SR * dur)
    t = np.arange(n) / SR
    f = midi_to_hz(midi_note)
    sig = np.sin(2 * np.pi * f * t) + 0.22 * np.sin(4 * np.pi * f * t)
    env = (1.0 - np.exp(-t * 90.0)) * np.minimum(1.0, np.linspace(1.0, 0.0, n) * 8.0 + 0.2)
    env[-int(SR * 0.04):] *= np.linspace(1, 0, int(SR * 0.04))
    return np.tanh(sig * 1.15) * env * 0.42


def synth_riser(dur, f_start=220.0, f_end=4800.0):
    n = int(SR * dur)
    t = np.arange(n) / SR
    p = t / dur
    noise = rng.standard_normal(n)
    # Time-varying sweep via pitched resonant noise + harmonic sweep
    f_sweep = f_start * ((f_end / f_start) ** (p ** 1.8))
    ph = 2 * np.pi * np.cumsum(f_sweep) / SR
    tone = np.sin(ph) * 0.22
    filt = bandpass(noise, 400, 6200) * (p ** 2.2) * 0.55
    env = (p ** 1.6) * (1.0 - np.exp(-(dur - t) * 90.0))
    return (tone + filt) * env


def synth_impact(dur=0.95):
    n = int(SR * dur)
    t = np.arange(n) / SR
    sub_f = 34.0 + 110.0 * np.exp(-t * 14.0)
    sub = np.sin(2 * np.pi * np.cumsum(sub_f) / SR) * np.exp(-t * 3.6) * 0.85
    burst_l = lowpass(rng.standard_normal(n), 3200) * np.exp(-t * 9.0) * 0.42
    burst_r = lowpass(rng.standard_normal(n), 3200) * np.exp(-t * 9.0) * 0.42
    sparkle = np.sin(2 * np.pi * 1760 * t) * np.exp(-t * 16.0) * 0.14
    return np.tanh(sub + burst_l + sparkle), np.tanh(sub + burst_r + sparkle)


def synth_whoosh(dur=0.38):
    n = int(SR * dur)
    t = np.arange(n) / SR
    env = np.sin(np.pi * t / dur) ** 1.6
    nl = bandpass(rng.standard_normal(n), 350, 3800) * env * 0.55
    nr = bandpass(rng.standard_normal(n), 450, 4200) * env * 0.55
    return nl, nr


def synth_ui_click():
    dur = 0.24
    n = int(SR * dur)
    t = np.arange(n) / SR
    # Tactile tick + clean ascending harmonic confirmation chime (C6 -> F6)
    tick = np.sin(2 * np.pi * 2400 * t) * np.exp(-t * 320.0) * 0.45
    chime1 = np.sin(2 * np.pi * midi_to_hz(84) * t) * np.exp(-t * 18.0) * 0.28
    chime2 = np.sin(2 * np.pi * midi_to_hz(89) * np.maximum(0, t - 0.045)) * (t >= 0.045) * np.exp(-np.maximum(0, t - 0.045) * 14.0) * 0.26
    return tick + chime1 + chime2


def add_stereo_reverb(buf, wet=0.22):
    out = buf.copy()
    # Multi-tap lush stereo delay/diffusion network
    taps = [
        (0.037, 0.32, 0.18),
        (0.071, 0.22, 0.30),
        (0.119, 0.24, 0.16),
        (0.183, 0.14, 0.22),
        (0.267, 0.12, 0.10),
        (0.351, 0.08, 0.10),
    ]
    rev = np.zeros_like(buf)
    for d_s, gl, gr in taps:
        d = int(d_s * SR)
        rev[d:, 0] += buf[:-d, 0] * gl + buf[:-d, 1] * (gr * 0.4)
        rev[d:, 1] += buf[:-d, 1] * gr + buf[:-d, 0] * (gl * 0.4)
    rev[:, 0] = lowpass(rev[:, 0], 4800, order=2)
    rev[:, 1] = lowpass(rev[:, 1], 4800, order=2)
    return out + rev * wet


def build_soundtrack():
    drums = np.zeros((N, 2), dtype=np.float64)
    music = np.zeros((N, 2), dtype=np.float64)
    sfx = np.zeros((N, 2), dtype=np.float64)

    # 1. KICK PATTERN (120 BPM with breathing drops right before major transitions)
    kick_times = [
        0.50, 1.00, 1.50,
        2.50, 3.00, 3.50, 4.00, 4.50, 5.00,
        5.50, 6.00, 6.50, 7.00, 7.50,
        8.00, 8.50, 9.00, 9.50, 10.00,
        10.75, 11.25, 11.75, 12.25,
        13.00, 13.50, 14.00,
    ]
    sidechain = np.ones(N, dtype=np.float64)
    for kt in kick_times:
        k = synth_kick(0.32, punch=0.88)
        add_stereo(drums, kt, k, k, gain=0.88)
        # Smooth ducking envelope for sidechain pump!
        idx = int(kt * SR)
        sc_len = min(int(0.26 * SR), N - idx)
        if sc_len > 0:
            st = np.arange(sc_len) / SR
            duck = 1.0 - 0.62 * np.exp(-st * 16.0)
            sidechain[idx:idx + sc_len] = np.minimum(sidechain[idx:idx + sc_len], duck)

    # 2. SNARE / RIM-CLAP GROOVE
    snare_times = [1.00, 2.00, 3.00, 4.00, 5.00, 6.00, 7.00, 8.50, 9.50, 11.25, 12.25, 13.50]
    for st in snare_times:
        sl, sr = synth_snare()
        add_stereo(drums, st, sl, sr, gain=0.52)

    # 3. 16TH-NOTE HI-HAT GROOVE (active in high-energy acts)
    for i in range(int(DUR / 0.125)):
        ht = i * 0.125
        if ht < 0.50 or (2.15 <= ht < 2.50) or (5.20 <= ht < 5.50) or (12.68 <= ht < 13.00) or ht >= 14.25:
            continue
        is_open = (i % 4 == 2)
        h = synth_hat(open_hat=is_open)
        vel = 0.58 if (i % 2 == 0) else 0.30
        pan = 0.35 if (i % 2 == 0) else 0.65
        add_stereo(drums, ht, h * (1 - pan), h * pan, gain=vel)

    # 4. LUSH CHORD PROGRESSION (F minor / Ab major cinematic future electronic)
    chords = [
        (0.00, 2.50, [53, 60, 63, 67, 68], 1400.0, 0.22),  # Fm9 (Act I)
        (2.50, 3.00, [49, 56, 60, 63, 65], 2100.0, 0.12),  # DbMaj9 (Act II 3D)
        (5.50, 2.50, [56, 60, 63, 67, 72], 2600.0, 0.10),  # AbMaj7 (Act III Particles)
        (8.00, 1.50, [53, 60, 63, 68, 72], 2400.0, 0.08),  # Fm7 (Act IV Light UI)
        (9.50, 1.25, [58, 61, 65, 68, 72], 2900.0, 0.06),  # Bbm9 (Act IV Toggle Boost!)
        (10.75, 1.25, [49, 56, 60, 63, 68], 2700.0, 0.08), # DbMaj9 (Act V Vector)
        (12.00, 1.00, [51, 58, 63, 67, 70], 3400.0, 0.08), # Ebadd9 (Act V Lift)
        (13.00, 2.00, [53, 60, 65, 68, 72, 75], 3800.0, 0.08),  # Fm11 Hero Finale!
    ]
    for start, dur, notes, cut, sw in chords:
        pl, pr = synth_pad_chord(notes, dur, cutoff=cut, swell=sw, release=min(0.45, dur * 0.35))
        add_stereo(music, start, pl, pr, gain=0.46)

    # 5. WARM SUB BASS ROOT PROGRESSION
    bass_prog = [
        (0.50, 1.85, 41),  # F1
        (2.50, 2.75, 37),  # Db1
        (5.50, 2.25, 44),  # Ab1
        (8.00, 1.45, 41),  # F1
        (9.50, 1.15, 46),  # Bb1
        (10.75, 1.20, 37), # Db1
        (12.00, 0.72, 39), # Eb1
        (13.00, 1.75, 41), # F1 Finale!
    ]
    for start, dur, note in bass_prog:
        b = synth_sub_bass(note, dur)
        add_stereo(music, start, b, b, gain=0.72)

    # 6. GLASSY ARPEGGIATOR MELODY (F minor pentatonic sparkling plucks)
    arp_scale = [65, 68, 72, 75, 77, 80, 75, 72]
    for step in range(int(14.0 / 0.25)):
        at = step * 0.25
        if at < 0.25 or (2.15 <= at < 2.50) or (5.20 <= at < 5.50) or (12.68 <= at < 13.00):
            continue
        note = arp_scale[step % len(arp_scale)]
        if at >= 8.00 and at < 10.75:
            note += 12 if (step % 4 == 3) else 0  # Bright sparkle in Light Mode UI!
        if at >= 13.00:
            note = [77, 80, 84, 87][step % 4]  # High shimmering finale chimes
        pl = synth_pluck(note, dur=0.36, bright=1.2 if at >= 8.0 else 0.85)
        pan = 0.25 + 0.5 * ((step % 4) / 3.0)
        gain = 0.22 if at < 5.5 else 0.26
        add_stereo(music, at, pl * (1 - pan), pl * pan, gain=gain)

    # 7. PRECISION MOTION-SYNCED TRANSITION & INTERACTION SFX
    # Opening power chime at 0.00s
    add_stereo(sfx, 0.00, synth_pluck(77, 0.55, 1.4), synth_pluck(84, 0.55, 1.4), gain=0.28)
    # Kinetic type glitch clicks at 1.50s and 1.85s
    for gt in [1.50, 1.85]:
        wl, wr = synth_whoosh(0.14)
        add_stereo(sfx, gt - 0.04, wl, wr, gain=0.45)
    # Portal riser (2.00 -> 2.50s) + 3D SDF reveal impact (2.50s)
    r1 = synth_riser(0.50, 280, 3800)
    add_stereo(sfx, 2.00, r1, r1, gain=0.48)
    i1l, i1r = synth_impact(0.85)
    add_stereo(sfx, 2.50, i1l, i1r, gain=0.68)

    # 3D Sculpture charge-up (5.12 -> 5.50s) + Detonation burst (5.50s)
    r2 = synth_riser(0.38, 180, 5200)
    add_stereo(sfx, 5.12, r2, r2, gain=0.58)
    i2l, i2r = synth_impact(1.00)
    add_stereo(sfx, 5.50, i2l, i2r, gain=0.82)

    # Laser slice shutter whoosh (7.72 -> 8.00s) + bright Light Mode UI chime (8.00s)
    w3l, w3r = synth_whoosh(0.30)
    add_stereo(sfx, 7.72, w3l, w3r, gain=0.65)
    add_stereo(sfx, 8.00, synth_pluck(84, 0.5, 1.5), synth_pluck(89, 0.5, 1.5), gain=0.25)

    # EXACT UI Toggle Click + confirmation ping at 9.50s!
    clk = synth_ui_click()
    add_stereo(sfx, 9.50, clk, clk, gain=0.72)

    # Liquid ink wave wipe whoosh (10.42 -> 10.75s)
    w4l, w4r = synth_whoosh(0.36)
    add_stereo(sfx, 10.42, w4l, w4r, gain=0.68)

    # Vortex implosion riser (12.66 -> 13.00s) + MASSIVE FINALE DROP (13.00s)
    r5 = synth_riser(0.34, 320, 6800)
    add_stereo(sfx, 12.66, r5, r5, gain=0.68)
    i5l, i5r = synth_impact(1.35)
    add_stereo(sfx, 13.00, i5l, i5r, gain=0.90)
    # Finale shimmering bell chord
    add_stereo(sfx, 13.00, synth_pluck(84, 1.4, 1.3), synth_pluck(89, 1.4, 1.3), gain=0.32)

    # Apply smooth sidechain ducking to music bus
    music[:, 0] *= sidechain
    music[:, 1] *= sidechain

    # Add lush stereo reverb to music + sfx
    music_wet = add_stereo_reverb(music, wet=0.28)
    sfx_wet = add_stereo_reverb(sfx, wet=0.22)

    # Master bus mix
    master = drums * 0.92 + music_wet * 0.85 + sfx_wet * 0.88

    # Smooth micro fade-in (15ms) and clean fade-out (14.65s -> 15.00s)
    fi = int(0.015 * SR)
    master[:fi] *= np.linspace(0.0, 1.0, fi)[:, None]
    fo = int(0.35 * SR)
    master[-fo:] *= (np.linspace(1.0, 0.0, fo) ** 1.6)[:, None]

    # Mastering soft limiter & normalization to -1.0 dBFS
    master = np.tanh(master * 1.15)
    peak = np.max(np.abs(master)) + 1e-9
    master = master * (0.89 / peak)

    pcm16 = np.clip(master * 32767.0, -32768, 32767).astype(np.int16)
    from pathlib import Path
    out_path = str(Path(__file__).with_name('soundtrack.wav'))
    wavfile.write(out_path, SR, pcm16)
    print(f'Synthesized soundtrack: {out_path} ({DUR:.3f}s, {SR}Hz stereo, peak={peak:.3f})')


if __name__ == '__main__':
    build_soundtrack()
