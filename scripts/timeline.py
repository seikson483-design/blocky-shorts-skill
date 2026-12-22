"""script.json + narration -> timeline.json + audio/voice.wav.  Run inside the project folder.
A line with "from"/"to" (seconds inside its "src" file) uses recorded speech.
A line without them gets estimated timing and silence, so a draft can be rendered before there is a voice."""
import json, os, re, subprocess, sys
sys.stdout.reconfigure(encoding='utf-8')
SC = json.load(open('script.json', encoding='utf-8'))
GAP = .12; t = .3; tl = []; parts = []; os.makedirs('audio/seg', exist_ok=True)
weight = lambda x: len(re.sub(r'[^\w]', '', x)) + 1.5

def words_of(src):
    f = os.path.splitext(src)[0] + '_w.txt'
    if not os.path.exists(f): return []
    m = [re.match(r'([\d.]+)-([\d.]+)\s+(.*)', x.strip()) for x in open(f, encoding='utf-8')]
    return [(float(x[1]), float(x[2])) for x in m if x]

def spread(tw, s, e):
    T = sum(map(weight, tw)); out = []
    for x in tw:
        d = weight(x) / T * (e - s); out.append({'w': x, 's': s, 'd': d}); s += d
    return out

ids = [l['id'] for l in SC['lines']]
if len(set(ids)) != len(ids): sys.exit('script.json: line ids must be unique')
for l in SC['lines']:
    tw = l['text'].split()
    if 'from' in l:
        src = l.get('src', 'audio/n.mp3'); a, b = l['from'], l['to']; a0, b0 = max(0, a - .04), b + .06; dur = b0 - a0
        fn = f"audio/seg/{l['id']}.wav"
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', src, '-af', f'atrim={a0:.3f}:{b0:.3f},asetpts=N/SR/TB,afade=t=out:st={dur - .05:.3f}:d=0.05', '-ar', '48000', fn], check=True)
        parts.append((fn, t)); ww = [w for w in words_of(src) if a - .08 <= w[0] < b]
        if len(ww) == len(tw): words = [{'w': x, 's': w[0] - a0 + t, 'd': max(.08, w[1] - w[0])} for x, w in zip(tw, ww)]
        else:
            print(f"  {l['id']}: {len(ww)} words heard, {len(tw)} in the script - captions use estimated timing")
            words = spread(tw, (ww[0][0] if ww else a) - a0 + t, (ww[-1][1] if ww else b) - a0 + t)
    else:
        dur = max(.8, sum(map(weight, tw)) * .068); words = spread(tw, t, t + dur)
    tl.append({'id': l['id'], 'start': t, 'dur': dur, 'text': l['text'], 'hl': l.get('hl', []), 'speaker': l.get('speaker', 'hero'), 'words': words})
    t += dur + GAP
total = t + SC.get('tail', 1.8)
json.dump({'total': total, 'lines': tl}, open('timeline.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
if os.path.exists('cuts.json'): os.remove('cuts.json')
cmd = ['ffmpeg', '-y', '-loglevel', 'error']
if parts:
    for fn, _ in parts: cmd += ['-i', fn]
    f = ''.join(f'[{k}]adelay={int(s * 1000)}:all=1[a{k}];' for k, (_, s) in enumerate(parts))
    f += ''.join(f'[a{k}]' for k in range(len(parts))) + f'amix=inputs={len(parts)}:normalize=0,apad=whole_dur={total:.3f}[out]'
    cmd += ['-filter_complex', f, '-map', '[out]']
else: cmd += ['-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=stereo', '-t', f'{total:.3f}']
subprocess.run(cmd + ['-ar', '48000', '-ac', '2', '-c:a', 'pcm_s16le', 'audio/voice.wav'], check=True)
print(f'total {total:.2f}s'); [print(f"  {l['id']:<12}{l['start']:6.2f}  +{l['dur']:.2f}  {l['text']}") for l in tl]
