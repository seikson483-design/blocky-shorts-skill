# Blocky Shorts

סקיל ל-Claude Code שמכין שורטים בתלת ממד עם דמויות קוביות: תסריט, סצנות, כתוביות מילה-מילה בעברית, מוזיקה, אפקטים וקובץ MP4 מוכן (1080x1920).

A Claude Code skill that makes blocky 3D cartoon Shorts, from idea to finished MP4, with word-by-word Hebrew or English captions.

![Example frames](example.jpg)

## התקנה / Install

צריך / You need: [Claude Code](https://claude.com/claude-code), Node 18+, Python 3.10+, FFmpeg, Google Chrome.

Windows (PowerShell):

```powershell
git clone https://github.com/seikson483-design/blocky-shorts-skill "$HOME\.claude\skills\blocky-shorts"
pip install -r "$HOME\.claude\skills\blocky-shorts\requirements.txt"
```

Mac / Linux:

```bash
git clone https://github.com/seikson483-design/blocky-shorts-skill ~/.claude/skills/blocky-shorts
pip install -r ~/.claude/skills/blocky-shorts/requirements.txt
```

## שימוש / Use

פותחים שיחה חדשה ב-Claude Code וכותבים / Start a new Claude Code session and type:

```
/blocky-shorts תכין לי שורט על [נושא]. קודם תסריט.
```

הפרומפט המלא / Full prompt: [PROMPT.md](PROMPT.md)

## קול / Voice

הסקיל לא כולל קול. מקליטים לבד או משתמשים בשירות כמו ElevenLabs, והכתוביות מסתנכרנות לקול. בלי קול מקבלים טיוטה עם מוזיקה וכתוביות.

No voice is included. Record your own or use a text-to-speech service; captions sync to it. Without one you get a draft with music and captions.

נבדק על Windows 11. על Mac ו-Linux עוד לא נבדק. / Tested on Windows 11; Mac and Linux are untested.

## Credits

נוצר עבור הערוץ [SEIKSON](https://www.youtube.com/channel/UCC0FczWmAA9Supg0M62D8tQ), עם Claude. Uses [Three.js](https://threejs.org) and the [Heebo](https://fonts.google.com/specimen/Heebo) font. Not affiliated with Roblox.
