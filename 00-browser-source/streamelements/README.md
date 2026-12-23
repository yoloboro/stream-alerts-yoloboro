# Riddlewick Arcane: StreamElements live alerts

The widget reacts to your real stream events through a StreamElements **Custom widget**. StreamElements sends the events
to the widget itself, so you never paste a password, token or API key anywhere.

## What works where

| Route | What it does | Status |
|---|---|---|
| **Offline demo** (`widget.html?demo=1`, or Demo mode in `settings.html`) | Plays made-up events. Good for testing, rehearsing and recording. | Tested (Chrome, Edge) |
| **Test keys** (OBS: right-click the source > Interact, press 1-6) | Plays one test alert per key. | Tested in Chrome and Edge, not in OBS |
| **StreamElements custom widget** (this folder) | Live follower, subscriber, gifted subs (community gifts as one alert), tip, cheer (optional) and raid alerts. Milestone plays when your follower total reaches the number you set. | Built from StreamElements' public widget documentation. Tested in a local simulation of those documented events, **not yet on a live StreamElements account** |
| Streamlabs, Twitch API directly, YouTube, Kick | | **Not supported** by the widget. Use the transparent WebM or HTML alerts in your alert tool instead |

## Setup (about 10 minutes)

1. **Host the files.** StreamElements widgets cannot read files from your computer, so the `00-browser-source` folder must be online:
   - Easiest free option: drag the `00-browser-source` folder into **Netlify Drop** (app.netlify.com/drop), or put it in a **GitHub Pages** repository.
   - Copy the address it gives you, for example `https://your-name.github.io/riddlewick-arcane/`.
   - The host must use **https**. It must also allow fonts to be loaded from other sites (CORS). GitHub Pages and Netlify both do this out of the box.
2. In StreamElements open **Streaming tools > Overlays**. Create or open an overlay. Add **Static / Custom > Custom widget** and click **Open editor**.
3. Open each file in Notepad (or any text editor), copy everything and paste it into the matching tab, replacing what is there:
   - `HTML-tab.txt` into the HTML tab
   - `CSS-tab.txt` into the CSS tab
   - `JS-tab.txt` into the JS tab
   - `FIELDS-tab.json` into the FIELDS tab

   Click **Done**.
4. In the widget's left panel, under **Setup**, paste your hosted address. It must end with `/`.
5. Make the widget cover the whole 1920 x 1080 overlay, then pick your colourway, font, sounds and position.
6. Press the **Test** buttons in the left panel, or StreamElements' own **Emulate** events, to check it.
7. Add the overlay to OBS as StreamElements describes (Browser source with the overlay link).

## Notes

- **Queue:** alerts play one after another. Up to 30 can wait in line.
- **Community gifts:** a gift of 20 subs plays once ("20 Gifted Subs"), not 20 times.
- **Turning alerts off:** turn off any alert in the **Alerts** group. Cheers can also show through the donation design.
- **Sounds:** the sounds come from your hosted `sound` folder. Turn them off under **Sound and placement**.
- **Text:** names are cut at 40 characters, and long names shrink to fit the banner.
