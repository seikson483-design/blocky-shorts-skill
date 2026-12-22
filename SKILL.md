---
name: blocky-shorts
description: Makes finished vertical YouTube Shorts / TikToks / Reels in a blocky 3D cartoon style (cube characters, neon night city, word-by-word Hebrew captions, narration, music and sound effects), from idea to MP4. Use when the user asks for a blocky short, a 3D short with cube or Roblox-like characters, a "2K CLUB"-style video, a subscriber-milestone or subscriber-raffle short, or says "שורט בלוקי", "סרטון בסגנון הזה", "סרטון תלת ממד עם דמויות קוביות", "סרטון ל-X סאבים". Not for editing existing footage.
---

# Blocky Shorts

Turns an idea into a 1080x1920, 30 fps, 15-40 second story: script, voice, 3D scenes, captions, music, effects, MP4.
Talk to the user in their language. The captions support Hebrew and English.

`SKILL` below is the folder that holds this file. Run the scripts with the user's Python (`python` or `python3`).

## Requirements

Node 18+, Python 3.10+, FFmpeg, Google Chrome. Python packages: `pip install -r SKILL/requirements.txt`.
If something is missing, tell the user what and how to get it. `CHROME_PATH` overrides Chrome detection.

## 1. Settle the idea

Needed: the topic, the channel name and handle, and what the viewer should do at the end. Take what the user already gave; ask in one message only for what is missing. If they have no topic, offer 3-4 one-line ideas.

Then write the script and show it to the user before recording a voice:

- 6-10 lines, one shot each, 3-9 words a line. 50-80 words in total.
- Line 1 is a strange fact or a promise that works with no context. No greetings.
- Build: rule or goal -> problem -> someone doubts the hero -> attempt -> **one drop** (the reveal) -> call to action.
- Short spoken sentences. One joke or twist. End on a question or an action the viewer can answer in a comment.
- Numbers and names must be true. Never invent a subscriber count, a winner or a quote. Get the count from the user.
- If a real viewer is named, use only the public display name and check gender before writing Hebrew.

## 2. Create the project

```
python SKILL/scripts/new.py <folder>/<short-name>
```

Run everything else from inside that folder. Edit only `script.json` and `shots.js`; the template contains a full working example of both.

`script.json`:

| Field | Meaning |
|---|---|
| `config` | `channel`, `handle`, `sign` (neon sign on the club), `banner` (inside the party), `goal` (phone progress bar) |
| `drop` | id of the reveal line: gets a riser before it and a music dip on it |
| `lines[].id` | unique; must match a shot name in `shots.js` |
| `lines[].text`, `hl` | caption text, and the words to paint yellow |
| `lines[].speaker` | `hero` (default) or `friend` (pink captions) |
| `lines[].music` | `intro`, `tense`, `sad`, `drive`, `end`, `none` |
| `lines[].sfx` | `boom crowd sparkle ding tick pop thump glitch whoosh`; a name, or `{"name","word","gain"}` to hit on a word |
| `lines[].src`, `from`, `to` | the recorded speech for the line, in seconds; leave out until there is a voice |

## 3. Voice

Lines without `from`/`to` get estimated timing and silence, so scenes can be drafted first.

Ask how they want the voice: their own recording, or a text-to-speech service they have (ElevenLabs works well in Hebrew; emotion tags such as `[excited]` help). Do not clone anyone's voice without their consent, and never type the user's password or API key. Generating may spend their credits, so say so first.

For Hebrew TTS add vowel marks where the reading is ambiguous, such as שֶׁלְּךָ (to a man) or שֶׁלָּךְ (to a woman), and write numbers as words. Keep vowel marks out of the captions.

Save it as `audio/n.mp3` (a second voice as another file), then:

```
python SKILL/scripts/transcribe.py audio/n.mp3 he
```

It prints `start-end word`. Use it to set `from` (first word start) and `to` (last word end) for each line. The transcript can misspell words; only its times matter. You cannot hear the audio, so ask the user to check pronunciation.

## 4. Scenes

Read `references/scene-api.md`, then write one function per line id in `shots.js`. Rules that keep the style:

- Every shot moves: a slow push-in with `vl(from, to, eIO(lt / d))`. Alternate wide and close shots, and change set or angle on every line.
- Show what the line says. The picture carries the joke; do not leave the hero just standing there.
- Faces stay out of the caption band (about 58-66% of the way down the frame).
- Vary expressions, and let side characters react.
- Only one drop: flash, confetti and `boom` together, nowhere else.
- Every value depends on `t` or `lt` only. No `Math.random()`, no state carried between frames.

## 5. Check, then render

```
python SKILL/scripts/build.py draft
```

Open `test/sheet.jpg` and look at every frame. Check for: a character cut off or the camera inside one, faces behind captions, text cropped or reversed, washed-out white areas, empty frames. Fix and repeat; `draft 3.2,7.8` tests chosen seconds. Then:

```
python SKILL/scripts/build.py final <name>.mp4
```

This takes from under a minute to several minutes depending on the graphics card.

## 6. Deliver

Send the MP4 with a title (under 70 characters, curiosity first, `#shorts`), a two-line description and a pinned-comment question. Say what you did not check, such as how the voice sounds. Upload or schedule only if the user clearly approves that specific video.

Do not use real logos, club crests, game assets or real people's likeness. The characters are original; keep them that way.
