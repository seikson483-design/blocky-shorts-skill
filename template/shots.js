// One shot per line in script.json, keyed by the line id.
// t = video time, lt = time since the shot began, d = shot length (seconds).
// Everything must be a function of t: frames are rendered out of order.
const FN = {
  hook(t, lt, d) { // wide night city, push in on the club
    citySet(t);
    put(hero, 0, SY, 1.5, Math.PI); pose(hero, t, { expr: 'curious', headPitch: -.2 });
    setCam(vl(V(2, 2.4, 15), V(.6, 2.8, 10), eOut(lt / d)), V(0, 4.0, FZ), 48, t, .6);
  },
  rule(t, lt, d) { // the red carpet and the number
    citySet(t);
    put(ido, 1.9, SY, FZ + 1.6, -.3); pose(ido, t, { expr: 'smirk' });
    setCam(vl(V(-1.6, 1.8, 3.4), V(-.8, 2.0, 1.8), eIO(lt / d)), V(.4, 2.6, FZ), 50, t, .5);
    const s = wsAt('rule', 3); if (t > s) pill('2,000', 'מנויים = כניסה', t - s);
  },
  stuck(t, lt, d) { // hero in his room next to the big phone
    useSet('room'); drawPhone(1700);
    put(hero, RX + 1.3, 0, -1.4, .35); pose(hero, t, { expr: 'sad', headPitch: .12 });
    setCam(vl(V(RX + 2.3, 2.0, 6.4), V(RX + 2.3, 2.0, 5.4), eIO(lt / d)), V(RX + 2.3, 1.7, -2), 46, t, .4);
  },
  friend(t, lt, d) { // friends laughing at the party
    useSet('inside');
    put(ido, IX - .5, 0, 1.0, .1); pose(ido, t, { expr: 'joy', laugh: 1 });
    put(noa, IX + 1.3, 0, .6, -.3); pose(noa, t, { expr: 'joy', laugh: 1 });
    setCam(vl(V(IX + .4, 2.1, 7.6), V(IX + .4, 2.1, 6.8), eOut(lt / d)), V(IX + .4, 1.7, 0), 46, t, .8);
  },
  run(t, lt, d) { // running through the park at sunset
    useSet('park'); park.userData.ball.visible = false;
    const z = PZ - 8 + lt * 5;
    put(hero, 0, 0, z, 0); pose(hero, t, { run: 1, expr: 'determined', noBlink: true });
    setCam(V(1.4, 1.9, z + 5), V(0, 1.6, z), 48, t, 1.4);
  },
  reveal(t, lt, d) { // THE drop: flash, confetti, everyone cheers
    citySet(t); setSign(null, 2.2 + Math.max(0, 1 - lt / .3) * 4);
    $('flash').style.opacity = Math.max(0, 1 - lt / .25);
    city.userData.door.position.x = -1.7 * eOut(lt / .5); city.userData.doorGlow.visible = true;
    put(hero, 0, SY, -2.4, 0); pose(hero, t, { expr: 'joy', cheer: 1, noBlink: true });
    [[ido, -2.4, -2], [noa, 2.4, -2], [ben, -3.7, -2.8], [by1, 3.7, -2.8]].forEach(([c, x, z]) => { put(c, x, SY, z, -x * .1); pose(c, t, { expr: 'joy', cheer: 1 }); });
    updConf(t, 0, 5, -2, L.reveal.start);
    setCam(vl(V(0, 3.4, 10), V(0, 3.0, 8), eOut(lt / d)), V(0, 2.7, FZ), 52, t, 1);
  },
  cta(t, lt, d) { // hero talks to the viewer, subscribe button gets tapped
    citySet(t);
    put(hero, 0, SY, -1, 0); pose(hero, t, { expr: 'happy', noBlink: true }); pointCam(hero);
    setCam(vl(V(.4, 2.3, 3.8), V(.3, 2.25, 3.0), eIO(lt / d)), V(0, 2.4, -1.2), 46, t, .5);
    subUI(t, L.cta.start + .1, L.cta.start + 1.6, 'הירשמו', 'נרשמת!');
  },
};
