# YouTube Time Control

YouTube Time Control is a Chrome extension that limits how much time you spend watching YouTube.

Say you want to watch YouTube for no more than **20 minutes in any hour**. The extension adds up your watch time over the past hour and blocks playback when you’ve used your 20 minutes. As earlier viewing falls outside that hour, you get that time back.

## Local installation

Download and extract the ZIP from this repository, or clone it. Chrome loads the files directly.

```sh
git clone https://github.com/dedvnutree/youtube-time-control.git
```

1. Open `chrome://extensions` in desktop Chrome 120 or later.
2. Turn on **Developer mode** and click **Load unpacked**.
3. Select the project folder containing `manifest.json`.
4. Refresh any open YouTube and YouTube Music tabs. Open YouTube Time Control from the **Extensions** menu in the toolbar.

If you already installed the extension from this folder, click **Reload** on its card and refresh your YouTube tabs.

## Settings

- **Watch limit** and **Tracking window** set how much playback is allowed and how far back it counts. The default is 1 hour over the past 24 hours.
- **Track YouTube Music** includes `music.youtube.com` in tracking and blocking. Turning it off keeps any playback already recorded.
- **Playback statistics** shows totals for today, this week, this month, and this year in your local time. Weeks start on Monday. Simultaneous playback across tabs counts once.
- **Clear history** resets the playback history used for the limit and all four statistics. Data is stored locally in your Chrome profile.

## Inspiration

Inspired by SkySlicer500’s [YouTube Limiter for Firefox](https://addons.mozilla.org/en-US/firefox/addon/limiter-youtube/).
