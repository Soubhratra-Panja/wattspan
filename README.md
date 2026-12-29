# WattSpan

**How long can the lights, Wi-Fi and fan stay on during a power cut?** Enter the energy you have, pin your essentials and see which schedules get you to your target.

[**Open WattSpan**](https://soubhratra-panja.github.io/wattspan/) · [Test runs](https://github.com/Soubhratra-Panja/wattspan/actions/workflows/test.yml) · [Download source](https://github.com/Soubhratra-Panja/wattspan/archive/refs/heads/main.zip)

[![The example fan schedule extends the plan by two hours, from 10 pm to midnight](preview.jpg)](https://soubhratra-panja.github.io/wattspan/)

## Try the evening plan

Press **Load example**, then **Plan to midnight**. With 240 Wh of usable energy, the example household keeps a 10 W router and a 10 W lamp running. The 40 W fan gets the first 30 minutes of every hour for six hours.

| Fan schedule from 6 pm | Power until | Fan time by midnight | Router and light time by midnight |
| --- | --- | ---: | ---: |
| Always on | 10 pm | 4 h | 4 h |
| First half of each hour | Midnight | 3 h | 6 h |
| Off | 6 am next day | 0 h | 6 h |

The fan trades one hour of use for two more hours of lighting and Wi-Fi. These are illustrative inputs. Tap a device name to enter your own wattage, range, list position or custom intervals. Times in the interval editor are minutes since the outage began.

## What the planner does

- Enter usable Wh directly, or calculate them from rated Wh × (charge − reserve) × efficiency, using fractions for percentages. Direct input bypasses those adjustments.
- Follow the remaining energy curve and per-device tracks. Save a baseline to see a second curve, the change in runtime, Wh left at the target and minutes per device. Undo restores the previous plan.
- Protect pinned devices first. The planner allocates remaining energy to enabled flexible devices in list order. It rounds down to whole minutes and distributes time across the available hours. It replaces flexible schedules, skips disabled devices and reports an energy shortage when the pinned loads alone exceed the budget.
- Load the page online once and allow the offline cache to finish. Plans stay in this browser. Export a self-contained HTML plan or use the print dialog to save a PDF. Clearing local data erases saved settings and the comparison.

## Model and limits

The simulation follows each switching event and interpolates the exact moment energy runs out. The 24-hour window uses local clock arithmetic. Equal start and target times mean a full day. Changes to the clock clear the baseline. The planner supports 12 devices and 24 time intervals per device. For estimated loads, the chart uses the midpoint and the planner budgets for the upper estimate. Actual power can vary. Battery condition, startup surges, inverter limits and changing loads are outside this model. WattSpan cannot switch hardware or guarantee uptime.

## Run locally

Open `index.html` or serve this directory on localhost. Offline caching requires HTTPS or localhost. To produce one portable app file with Node.js 24, run

```sh
node build.cjs
```

Open `build/WattSpan.html` with no server or installation. The build also writes an example export. The application has no runtime package dependencies or remote assets.

## Verify

```sh
node --test tests.cjs
node build.cjs
npm install --no-save --no-package-lock --ignore-scripts playwright@1.58.2
npx playwright install chromium --only-shell
node browser.cjs
```

[GitHub Actions](https://github.com/Soubhratra-Panja/wattspan/actions/workflows/test.yml) runs the model suite and checks a local copy in an isolated Chromium session. Coverage includes every target minute, overnight depletion, keyboard editing, validation, mobile layout, 200% zoom, saving without connectivity, unavailable storage, printable output and the standalone app. Test artifacts include desktop and phone previews, an HTML plan and a sample PDF.
