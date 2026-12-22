"""Create a new short.  usage: new.py path/to/project"""
import os, shutil, subprocess, sys
here = os.path.dirname(os.path.abspath(__file__)); dst = os.path.abspath(sys.argv[1])
if os.path.exists(dst) and os.listdir(dst): sys.exit(f'{dst} already exists and is not empty')
shutil.copytree(os.path.join(here, '..', 'template'), dst, dirs_exist_ok=True, ignore=shutil.ignore_patterns('node_modules'))
os.makedirs(os.path.join(dst, 'audio'), exist_ok=True)
subprocess.run('npm install --no-audit --no-fund', shell=True, cwd=dst, check=True)
print('ready:', dst)
