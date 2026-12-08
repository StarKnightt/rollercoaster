first, reply with just your reasoning effort number, nothing else. then do the task below.

build a rollercoaster ride you can ride in the browser with three.js, first person from the front seat.

the feeling: the slow click-click-click up the lift hill, the whole park spread out below you at the top, then your stomach drops.

the look:
- a big sunny theme park on a perfect summer afternoon: bright blue sky with a few soft clouds, warm sun, crisp shadows. bright and colourful everywhere, never dark or moody.
- a tall steel coaster: bright red track and white supports, a train of open cars with lap bars, your hands and the lap bar visible at the bottom of the frame.
- around and below the track: a ferris wheel, carousel, food stands with striped awnings, flags, crowds of small people, palm trees, a lake with paddle boats, paths and gardens.
- like a real GoPro / POV ride video: wide lens, slight vibration on the track, motion blur and speed at the bottom of the drop.

the wow moments (make each one perfect):
- the lift hill: slow climb, the chain clicking, the park slowly revealed below, a short pause at the very top.
- the first drop: near-vertical, the ground rushing up, wind roaring.
- then a vertical loop, a corkscrew, airtime hills, a near-miss dive close to the trees and the lake, a fast dark tunnel that bursts back into sunlight, and the brake run back into the station.

the play:
- press start and ride. look around freely with the mouse or by dragging (phone too). the ride loops forever.
- a cinematic mode that also shows the coaster from outside (chase cam, drone shots, from the crowd looking up).
- sounds made in code: chain lift clicks, wheels on the track, wind rising with speed, distant crowd and screams on the drop, park music.

github repo name: StarKnightt/rollercoaster
rules:
- everything procedural or code-made. no downloaded models, textures or audio unless free with a clear license.
- use my world-taste skill fully (F:\world-taste\skills\world-taste, also github.com/StarKnightt/world-taste): read SKILL.md and its references first, pick the closest art direction, plan the camera shots, then pull 10-20 real reference photos in total with refs.mjs (about 4-5 per camera: POV on a coaster, the drop, a sunny theme park from above, coaster from the ground), look at every one and keep only true matches. after every big change run world-check against those photos and go through the slop list. don't ship anything that hasn't passed the check against the real photos.
- 60fps on an rtx 4060. works on phone too.
- the first frame must already be beautiful.
- copy the <!-- star-toast --> script block from the end of index.html in F:\sky-islands into this game's index.html, with the repo name changed. keep a ?hud=0 recording mode that hides all UI including it.
- i'm away and can't answer questions. make your own calls and keep going until it's done. if the power goes out you'll be stopped: keep PROGRESS.md up to date with the exact next step.
- when it's done: record 8-10 cinematic clips of 6-10 s each with your own frame-by-frame recorder (?hud=0, 1920x1080 60fps, with the game's own sound) into media/cinematic/. then make one cut of 40-45 s for X with these rules: the first 3 seconds are the single best moment (the first drop from the front seat), cut to a different shot every 3 seconds or so, never show the same shot or angle twice, no slow intro, every good shot in the first half, end bright on a wide shot of the park. write a README in the same style as github.com/StarKnightt/golden-line (read it first), with screenshots. push it to a new public github repo (name above) with github pages on. leave a DONE.md with the live link, run instructions and what you'd improve next.

- IMPORTANT: before recording, read EDIT-NOTES.md in this folder. Its rules replace the cut rules above.
