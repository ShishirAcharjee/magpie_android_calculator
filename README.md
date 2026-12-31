# Magpie

An offline scientific calculator for Android that looks and works like a real pocket calculator.

<p align="center">
  <a href="https://github.com/ShishirAcharjee/magpie_android_calculator/raw/main/download/Magpie.apk"><img src="docs/download-button.svg" alt="Download APK" width="260"></a><br>
  Version 1.1 · Android 7 or newer · about 200 KB · no permissions, no ads
</p>

<p align="center"><img src="docs/screenshot.png" alt="Magpie showing 1/3 + 1/4 = 7/12" width="320"></p>

**To install:** download the APK, open it on your phone, and allow "install from unknown sources" when Android asks.

## Features

- 12 modes: Calculate, Complex, Base-N, Matrix, Vector, Statistics, Distribution, Spreadsheet, Table, Equation, Inequality, Ratio
- Fractions, roots and π shown exactly, laid out as on paper
- SOLVE, CALC, integrals, derivatives, 47 scientific constants, unit conversions, QR codes
- Memory and settings are kept between uses; SHIFT then AC (OFF) closes the app

## Build

**Android Studio:** open this folder, let it sync, press Run. **Command line without Google's SDK (Debian/Ubuntu):** `tools/build-apk.sh`
(packages are listed at the top of the script); the APK lands in `build/apk/`.

The script signs with `magpie-debug.keystore`, creating it if missing. That file is not in this repository. Android only installs
an update over an existing copy when both were signed with the same key, so an APK you build yourself will not install over the
one above until you uninstall it.

## Layout

| Path (`app/src/main/`) | What it does |
|---|---|
| `java/…/MainActivity.java` | full-screen WebView, key vibration |
| `assets/www/face.js` | draws the body and keys, handles touch |
| `assets/www/lcd.js`, `fonts.js` | the 192×72 dot display and its fonts |
| `assets/www/engine.js` | parser and exact arithmetic |
| `assets/www/app.js`, `modes.js` | key behaviour, menus, the 12 modes |

`node tests/manual.test.js` presses keys and checks the display against worked examples from the user guide.
Text on the body (name, model) is in `face.js`. Fonts: Saira and Krona One (SIL OFL), X11 bitmap fonts; see `licenses/`.

## Note

Magpie is an independent project. It is not made, endorsed by or affiliated with Casio.
