# Scene API for shots.js

`FN` maps a line id to `(t, lt, d) => {}`: video time, time since the shot began, shot length. Before every frame all sets, characters and overlays are hidden, so each shot turns on what it needs. `THREE` is in scope; y is up, 1 unit is about half a character's width. Characters are about 2.7 tall and face +z (toward the camera) at `rotY = 0`; `Math.PI` shows their back.

## Sets

| Call | Place | Origin and landmarks |
|---|---|---|
| `citySet(t, signTexture?)` | Neon night street with the club | Ground `SY`; club front at `z = FZ` (-6.5), sign centre `y = 5.3`, red carpet runs from `FZ` to about -1; road at z 1-10. Cars drive by themselves |
| `useSet('room')` | Daytime bedroom | Centre `(RX, 0, 0)`; back wall z -4; giant phone at `(RX + 3.2, 1.95, -2.4)` |
| `useSet('inside')` | Party in the club | Centre `(IX, 0, 0)`; table with a burger at z -0.4; back wall z -5 |
| `useSet('park')` | Park at sunset | Path along z, centre `(0, 0, PZ)` |

- `neonSign(top, big, color?, glow?, topColor?)` makes a sign texture. Create it once, above `const FN`, and pass it to `citySet`.
- `setSign(texture or null, brightness = 2.2)`, for flicker or a flash.
- City: `city.userData.door.position.x = -1.7` opens the door, `city.userData.doorGlow.visible = true` lights the opening; `updRain(t, cx, cz)` adds rain.
- Phone: `drawPhone(count, glitch = 0, subscribed = false)`, only in `room`.
- Park: `park.userData.ball` is a football.

## Characters

`hero` (orange), `ido` (black, glasses), `noa` (pink, blonde), `ben` (striped), `tom` (purple), `by1` (green), `by2` (plaid).
New one, above `const FN`: `makeChar({ id, skin, shirt, pants, hair, hairStyle: 'sweep|short|spiky|long|curly', iris, glasses, lashes, blush, jacket, pattern: 'stripes|plaid', shirt2, shoes })`.

- `put(c, x, y, z, rotY)`, then `pose(c, t, options)`. Use `y = SY` in the city and `0` elsewhere.
- `expr`: `neutral happy joy sad worried determined angry smirk shocked curious`
- Actions: `walk run dance cheer wave talk scheme laugh point crouch holdPhone`, `kick: 0..1`, `shake: 1`
- Fine control: `look: [x, y]`, `headYaw`, `headPitch`, `headRoll`, `noBlink`
- After `pose`: `pointCam(c)` points at the viewer; `faceTo(c, x, z)` turns; `c.root.scale.setScalar(k)` resizes; `c.arms[0 or 1].rotation`, `c.head.rotation`.

## Camera

`setCam(position, target, fov, t, shake)` with `V(x, y, z)` and `vl(a, b, k)`.
Close-up: 3-4 units from the character, target y about 1.95, fov 44. Two people: 6-7 units. Sign and crowd: z 8-15, target y 4-5, fov 50. The frame is tall and narrow, so keep people within about 1.5 units of the centre at 7 units away.

## Overlays

- `pill(number, label, sinceSeconds, background?)`: the big counter at the top.
- `subUI(t, showAt, tapAt or null, text, doneText, background?)`: a button with a tapping hand.
- `recUI(lt)`: camera recording frame.
- Progress bar: `$('bar').style.display = 'block'`, then set `$('bcur').textContent`, `$('bgoal').textContent`, `$('bfill').style.width`.
- `$('flash').style.opacity`, `$('redv').style.opacity` (red danger edges).
- `updConf(t, x, y, z, startTime)`: confetti.

Call only one of `pill`, the bar and `recUI` in a shot; they share the top of the frame.

## Time

- `L.<id>.start`, `L.<id>.dur`
- `wsAt('id', n)`: when word n (from 0) is spoken. Use it to land an action on a word.
- Easing: `eOut eIO eBack`, plus `clamp lerp`. Repeatable randomness: `rng(seed)`.
