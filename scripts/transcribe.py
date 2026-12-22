"""Word timings for a narration file.  usage: transcribe.py audio/n.mp3 [language=he] [model=small]
Writes audio/n_w.txt with one "start-end word" per line."""
import os, subprocess, sys
import numpy as np
from faster_whisper import WhisperModel
sys.stdout.reconfigure(encoding='utf-8')
src = sys.argv[1]; lang = sys.argv[2] if len(sys.argv) > 2 else 'he'; model = sys.argv[3] if len(sys.argv) > 3 else 'small'
pcm = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', src, '-f', 'f32le', '-ac', '1', '-ar', '16000', '-'], capture_output=True, check=True).stdout
segs, _ = WhisperModel(model, device='cpu', compute_type='int8').transcribe(np.frombuffer(pcm, np.float32), language=lang, word_timestamps=True)
out = [f'{w.start:.2f}-{w.end:.2f} {w.word.strip()}' for s in segs for w in s.words]
open(os.path.splitext(src)[0] + '_w.txt', 'w', encoding='utf-8').write('\n'.join(out))
print('\n'.join(out))
