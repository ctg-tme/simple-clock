# Simple Clock

Simple Clock is a quiet, glanceable world clock. The name is used in the browser tab; the clock view itself has no app title or footer. It uses the browser's local time zone by default, shows weather for each clock's time-zone region inside that clock, and supports up to six clocks in a responsive grid. Text scales to each card's size.

Live site: [https://ctg-tme.github.io/simple-clock/](https://ctg-tme.github.io/simple-clock/)

## URL options

Put query parameters after `#`. The first time zone uses `tz`; additional zones use `tz2` through `tz6`. A zone appears when its `tzN` parameter is set. Add `titleN` and `messageN` for optional text on that clock. The first clock uses `title` and `message` without a number.

Spaces in time-zone names are accepted and normalized. In a URL, encode spaces as `%20` and `#` in colors as `%23`.

| Clock | Time zone | Title | Message |
| --- | --- | --- | --- |
| 1 | `tz` | `title` | `message` |
| 2 | `tz2` | `title2` | `message2` |
| 3 | `tz3` | `title3` | `message3` |
| 4 | `tz4` | `title4` | `message4` |
| 5 | `tz5` | `title5` | `message5` |
| 6 | `tz6` | `title6` | `message6` |

Additional options:

| Parameter | Purpose |
| --- | --- |
| `bg` or `backgroundColor` | Background color, such as `%230b1020` |
| `text` or `textColor` | Text color, such as `%23ffffff` |
| `theme` | A Simple-WebWidget palette name. Supported: `ArcticNight`, `Auto`, `CarbonBlack`, `ChiliPlum`, `CrystalMist`, `EveningFjord`, `FirstLight`, `FoggyMoor`, `Light`, `MeadowStone`, `Night`, `PebbleShoal`, `PoppyBreeze`, `SandShoal`, `SmokedRose` |
| `winter` | Snow, lights, and icicles appear only in the device's local December. Lights follow each card border; each card gets 0–4 randomly shaped, downward-pointing icicles on its top and bottom edges, with at least one per card. Snow uses a bounded pool of up to 236 flakes on desktop and 128 in lightweight mode. Set `winter=false` to disable all winter effects; automatic behavior is the default. |
| `hideSettings=true` | Hide the settings gear. Click anywhere five times in quick succession to reopen the settings panel; the panel can then unhide the gear. |
| `performance=light` | Use lighter rendering on any device: fewer snowflakes, no per-flake blur, and simpler glass rendering. RoomOS and QtWebEngine browsers use this mode automatically unless overridden. |
| `performance=quality` | Force full rendering, including the desktop snowflake pool and glass effects, even when RoomOS or QtWebEngine is detected. Use only on devices that can maintain smooth animation. |

When `theme` is set, it supplies the page background and text palette and takes precedence over `bg` and `text`. `Auto` uses `EveningFjord`, `Night` uses `CarbonBlack`, and `Light` uses `FirstLight`. The cards keep their translucent glass surfaces in every palette.

Open the gear in the lower-right corner to edit the hash options. Add time zones with **Add time zone** (up to six clocks); empty rows stay until removed with **×**. Choose preset color swatches or open **Custom** for any color. **Reset** clears all hash options. Tap outside the panel to close it, or use **Copy link** to copy the configured URL.

## Examples

1. **Default local clock** — leave the hash empty. The browser's system time zone is used automatically.

2. **One clock with a title and message**

   ```text
   #tz=America%2FNew%20York&title=New%20York&message=Home%20time
   ```

3. **Two clocks**

   ```text
   #tz=America%2FNew_York&title=Home&tz2=Europe%2FLondon&title2=London&message2=Team%20HQ
   ```

4. **Three clocks, each with its own title and message**

   ```text
   #tz=America%2FNew_York&title=Home&message=Local%20time&tz2=Europe%2FLondon&title2=London&message2=Team%20HQ&tz3=Asia%2FTokyo&title3=Tokyo&message3=Good%20morning
   ```

5. **Six clocks in a 2-by-3 grid**

   ```text
   #tz=America%2FNew_York&title=New%20York&tz2=Europe%2FLondon&title2=London&tz3=Asia%2FTokyo&title3=Tokyo&tz4=Australia%2FSydney&title4=Sydney&tz5=Europe%2FParis&title5=Paris&tz6=America%2FLos_Angeles&title6=Los%20Angeles
   ```

6. **Choose background and text colors**

   ```text
   #tz=America%2FNew_York&bg=%230b1020&text=%23dce8ff
   ```

7. **Friendly time-zone spelling with spaces** — this is equivalent to `America/New_York` after normalization.

   ```text
   #tz=America%2FNew%20York&title=New%20York
   ```

8. **Use a palette** — the theme takes precedence over the supplied custom colors.

   ```text
   #theme=ChiliPlum&tz=America%2FNew_York&bg=%23000000&text=%23ffffff
   ```

9. **Disable December snow**

   ```text
   #theme=ArcticNight&winter=false&tz=America%2FNew_York
   ```

The Pages workflow is the standard static deployment workflow from `actions/starter-workflows`; there is no app build step. In repository settings, set **Pages → Build and deployment → Source** to **GitHub Actions**.
