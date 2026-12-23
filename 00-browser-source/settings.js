/* Arcane Spark - your settings. Edit the values between the quotes, save, then press "Refresh" on the Browser Source in OBS.
   Anything you put in the browser-source URL (e.g. alert.html?name=Mira&theme=frost) wins over this file. */
window.ARCANE_SETTINGS = {
  "type": "follow",              // follow | sub | gift | donation | raid | milestone
  "name": "Riddlewick",          // shown name (demo / test); for a milestone: the milestone text, e.g. "1,000 Followers"
  "count": 5,                    // gift: number of gifted subs
  "amount": "€5.00",          // donation: amount as you want it shown
  "viewers": 42,                 // raid: viewer count
  "detail": "",                  // sub: optional line under the name, e.g. "6 months"
  "label": "",                   // small line above the name (empty = the alert's own label)
  "theme": "arcane",             // arcane | inferno | frost | venom
  "duration": 0,                 // seconds (0 = default). follow 3-5, sub 4-6, gift/donation 4-7, raid/milestone 5-8
  "sound": true,                 // play the alert sound
  "volume": 70,                  // 0 to 100
  "intensity": "normal",         // normal | low  (low = fewer particles, softer burst, no twinkles)
  "motion": "full",              // full | reduced (no bounce, no spin, no particles; also follows the system setting)
  "text": true,                  // false = text-free (add your own text in OBS)
  "scale": 1,                    // 0.5 to 1.5
  "position": "center",          // center | top | bottom | top-left | top-right | bottom-left | bottom-right
  "glow": "",                    // optional custom colour, e.g. "#ff66cc"
  "metal": ""                    // optional custom trim colour, e.g. "#e9c47a"
};
