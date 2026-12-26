# Widget Wallpaper

[日本語](README.md) | English

A wallpaper for [Wallpaper Engine](https://www.wallpaperengine.io/) that puts a clock, your Google Calendar events and the media you are playing on your desktop.

![Example of the wallpaper, shown in Japanese](docs/screenshot.jpg)

- **Clock**: shows the date, day of the week and time.
- **Calendar**: shows your Google Calendar events by day, 3 days, week or month, or as a schedule.
- **Media**: shows the title, artist, artwork and playback position of what is playing.
- **Appearance**: has two themes and three backgrounds, and you can use your own image as the background.

The wallpaper is available in English, Japanese, Simplified Chinese and Korean. It follows the language of Wallpaper Engine by default, and you can choose another one with **Wallpaper language** in the settings.

> [!IMPORTANT]
> Treat the secret address that the calendar uses like a password. Anyone who has it can read the events in your calendar. See [Before you use it](#before-you-use-it) for details.

## Requirements

- Windows and Wallpaper Engine (developed on Windows 11)
- Google Calendar, if you want to show your events

## Installation

### From the Steam Workshop (recommended)

1. Open the [Steam Workshop page](https://steamcommunity.com/sharedfiles/filedetails/?id=3863221333) and click **Subscribe**.
2. In Wallpaper Engine, open **Installed** and select the wallpaper. Its name starts with "Widget Wallpaper" or "ウィジェット壁紙".

Steam installs updates automatically.

### From GitHub

Use this if you want to modify the wallpaper.

1. Download this repository and extract it.
2. Open PowerShell in the extracted folder and run the following command. It copies the wallpaper to `projects\myprojects\widget-wallpaper` in your Wallpaper Engine folder.

   ```powershell
   powershell -ExecutionPolicy Bypass -File tools\install-wallpaper.ps1
   ```

3. In Wallpaper Engine, select "ウィジェット壁紙" (Widget Wallpaper).

The script shows its messages in Japanese. If it stops because it cannot find Wallpaper Engine, specify the folder:

```powershell
powershell -ExecutionPolicy Bypass -File tools\install-wallpaper.ps1 -WallpaperEnginePath "D:\SteamLibrary\steamapps\common\wallpaper_engine"
```

## Show your Google Calendar events

### 1. Copy the secret address

Use a web browser on a computer, not the mobile app.

1. Open [Google Calendar](https://calendar.google.com/).
2. Click the gear icon at the top right and open **Settings**.
3. On the left, under **Settings for my calendars**, choose the calendar you want to show.
4. Under **Integrate calendar**, copy the **Secret address in iCal format**.

There is also a **Public address in iCal format** nearby, but it only works if your calendar is public. You do not need to make your calendar public, so choose the **secret address**.

### 2. Paste it into the wallpaper

1. Select this wallpaper in Wallpaper Engine.
2. Paste the address into **Google Calendar iCal URL (secret address)** in the settings.

Your events appear after a short wait. You can add one calendar.

## How to use

| To do this | Do this |
| --- | --- |
| Move a card | Drag the card |
| Resize a card | Drag an edge or a corner of the card |
| Change the calendar view | Click **Today**, **3 Days** or another button on the calendar card |
| See earlier or later events | Click the arrows on the calendar card. Click the circle to go back to today |
| See the location and description of an event | Hover over the event |
| Make the media card smaller | Click the arrow at the top right of the card |

At first, a card that explains each setting appears in the center of the screen. Turn off **Show how to use** in the settings to hide it, and turn it on to show it again.

## Settings

Select this wallpaper in Wallpaper Engine to see its settings. Click a group heading to open the group.

| Group | Setting | Description |
| --- | --- | --- |
| (top) | Wallpaper language | Automatic, 日本語, English, 简体中文 or 한국어 |
| | Google Calendar iCal URL | The address your events are loaded from |
| | Show how to use | Shows the card that explains each setting |
| Widgets to show | Clock, Calendar, Media | Shows or hides each card |
| Calendar | View | Today, 3 Days, Week, Month or Schedule |
| | Update interval | How often events are loaded again (15 to 60 minutes) |
| Widget appearance | Theme | Gunmetal or Enamel |
| | Background transparency, Blur behind widgets | How see-through the cards are. The blur is visible with higher transparency |
| | Text shadow | A shadow that makes text easier to read |
| Wallpaper background | Background | Foundry, Blueprint or Old plaster |
| | Background image | Your own image. It replaces the selected background |
| Background image filters | Faded, Monochrome, Darken, Vignette, Grain | Apply only to your own background image. You can combine them |
| Position and size | Lock position and size | Prevents accidental changes. Buttons on the cards still work |
| | Toggle to reset position and size | Restores the original layout each time you switch it on or off |

## Before you use it

### Keep the secret address private

- Anyone who has the address can read the titles, times, locations and descriptions of your events without signing in to Google.
- Do not include the address in screenshots of the settings or in bug reports.
- Before you share your settings for this wallpaper, for example as a preset, clear the address. The settings you share may contain it.
- If someone else has seen the address, reset it on the same Google Calendar settings page. The old address stops working. Then paste the new one into the wallpaper.

### Your events are visible on screen

People can see the events on your desktop when you share your screen, stream or take a screenshot. To hide them, turn off **Calendar** under **Widgets to show**.

### Events are stored on your computer

- To show events when you are offline, the wallpaper stores some of them on your computer, including locations and descriptions. They are not encrypted.
- Because of how Wallpaper Engine works, other web wallpapers used on the same monitor can read this stored data. Do not use this wallpaper together with web wallpapers you do not trust. The iCal URL itself is not stored there.
- The wallpaper connects directly to the address you enter. Neither the address nor your events are sent to the author.

### Events are not updated immediately

Events are loaded at the interval you set (30 minutes by default). Google may also take time to apply changes, so recent changes may not appear right away. For important events, check Google Calendar as well.

This wallpaper only displays events. It cannot add or change events or send notifications.

## Troubleshooting

| Message or problem | What to check |
| --- | --- |
| "Add your calendar URL in the settings to see your events" | The iCal URL has not been entered |
| "Check your calendar URL" | Make sure you pasted the whole secret address, starting with `https://`. An old address that has been reset, or a public address, may not work |
| "Could not load events" | Check your internet connection. The wallpaper tries again automatically |
| You cannot find the secret address | Your administrator may have disabled it for a work or school account. It may also be missing for calendars that other people share with you |
| "Media integration is off" | Turn on media integration in the Wallpaper Engine settings |
| The title or playback position does not appear | The app you are using may not support it |
| You cannot move the cards | Make sure **Lock position and size** is off |

## Customization

The wallpaper is made with plain HTML, CSS and JavaScript. There is no build step. Comments in the code are in Japanese.

| To change | Edit |
| --- | --- |
| Colors, text sizes, spacing, themes, backgrounds and filter strength | `src/styles/tokens.css` |
| Layout and shape of the cards | `src/styles/layout.css` |
| Behavior of each card | `src/modules/` |
| On-screen text and translations | `src/modules/i18n.js` (for the settings, `localization` in `project.json`) |
| Wallpaper Engine settings | `project.json` and `src/adapters/wallpaperBridge.js` |

### Preview in a browser

You can check the wallpaper with sample events and media without Wallpaper Engine. If you have Python, run the following command and open <http://localhost:8000/>.

```powershell
python -m http.server 8000
```

Use the **Preview panel** on the screen to switch the language, the theme and states such as connection errors. The panel itself is shown in the language of your browser. To hide the panel, open `http://localhost:8000/?panel=0`.

To apply your changes to Wallpaper Engine, run `tools\install-wallpaper.ps1` again. After copying, the script automatically reapplies the iCal URL saved in Wallpaper Engine.

The specification is in [SPEC.md](SPEC.md) (in Japanese).

## License

Released under the [MIT License](LICENSE). You are free to modify and redistribute it as long as you keep the copyright notice and the license text.

Copyright (c) 2026 602F
