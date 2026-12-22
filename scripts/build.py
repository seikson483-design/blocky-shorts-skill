"""Run inside the project folder.
  build.py draft            timeline + one test frame per line -> test/sheet.jpg
  build.py draft 1.2,3.5    the same, at chosen seconds
  build.py final OUT.mp4    full render, music, effects, encode"""
import json, math, os, subprocess, sys
here = os.path.dirname(os.path.abspath(__file__)); mode = sys.argv[1] if len(sys.argv) > 1 else 'draft'
run = lambda *a: subprocess.run(a, check=True)
if mode not in ('draft', 'final'): sys.exit(__doc__)
run(sys.executable, os.path.join(here, 'timeline.py'))
TL = json.load(open('timeline.json', encoding='utf-8'))
if mode == 'draft':
    ts = sys.argv[2] if len(sys.argv) > 2 else ','.join(f"{l['start'] + l['dur'] * .7:.2f}" for l in TL['lines'])
    run('node', 'render.js', 'test', ts); n = len(ts.split(',')); c = min(5, n)
    run('ffmpeg', '-y', '-loglevel', 'error', '-i', 'test/t_%02d.jpg', '-vf', f'scale=270:-1,tile={c}x{math.ceil(n / c)}', '-frames:v', '1', 'test/sheet.jpg')
    print('look at', os.path.abspath('test/sheet.jpg'))
else:
    out = sys.argv[2] if len(sys.argv) > 2 else 'short.mp4'
    run('node', 'render.js', 'full', '3'); run(sys.executable, os.path.join(here, 'audio.py'))
    run('ffmpeg', '-y', '-loglevel', 'error', '-framerate', '30', '-i', 'frames/f_%05d.jpg', '-i', 'audio/final.wav', '-c:v', 'libx264', '-preset', 'slow', '-crf', '16',
        '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '256k', '-ar', '48000', '-af', 'loudnorm=I=-14:TP=-1', '-shortest', '-movflags', '+faststart', out)
    print('done:', os.path.abspath(out))
