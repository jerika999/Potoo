# <img src="Art/icon.png" width="76" alt=""> Potoo

A tiny screenshot editor with a neon pen, a big-eyed night bird and a rooftop cat. Capture, point, type, copy.

**Wide Awake** is the 1254 × 1254 Dock icon. Tern used image generation to reinterpret the original [pixel bird](Web/potoo.svg) in glass and light. Its little pixel counterpart is still in the editor. Kit drew the monochrome menu bar version.

![Potoo’s stamp picker, a comet arrow and a rooftop bird at sunset](Art/editor.png)

## Get the preview

- **Mac** · [Download Potoo for Apple silicon or Intel](https://github.com/jerika999/Potoo/releases/download/v0.2.4/Potoo.zip). Unzip and move Potoo into Applications. This early build is ad hoc signed, without Apple notarization. If macOS blocks it, use the source build below.
- **Windows** · [Download the standalone editor](https://github.com/jerika999/Potoo/releases/download/v0.2.4/Potoo-Windows.html). Save the HTML file, open it in Edge or Chrome, press **Win + Shift + S** to snip, then **Ctrl + V** in the editor. Use **Ctrl + C** to copy or **Ctrl + S** to download a PNG. Capture and clipboard history are handled by Windows. This portable edition has no background process or global shortcut of its own.

## Check for updates

- **Mac** · Choose **Potoo → Check for Updates…** or use the menu-bar bird. The app checks [GitHub releases](https://github.com/jerika999/Potoo/releases) for a newer Mac build, including previews. Choose **Download ZIP…** to download in your browser. Save your edits, quit Potoo, unzip the new copy and replace the app in Applications.
- **Windows** · Open **Help & updates** to see your version and follow the GitHub link. Compare versions, save any edits, then replace the old HTML with the new **Potoo-Windows.html** and reopen it.

Editing and exporting work offline. Only an explicit Mac update check asks GitHub for public release information. The native app sends no images, filenames or account credentials. There are no background checks or automatic installs. Windows opens the releases page in your browser when you follow the link.

## Run from source on macOS

Install Apple's Command Line Tools if needed with `xcode-select --install`. In Terminal on a Mac with macOS 13 or newer:

```sh
git clone https://github.com/jerika999/Potoo.git
cd Potoo
make install
```

This builds a universal app for Apple silicon and Intel, signs it locally with an ad hoc signature, copies it to your user Applications folder and opens it. No npm, package manager or account is needed. For development, `make run` opens the build in place. Quit a running copy before installing a new one. Note: because each ad hoc rebuild produces a new code signature, macOS may require removing and re-enabling Potoo under Privacy & Security → Screen Recording after rebuilding.

## The first minute on Mac

1. Choose **Try a sample** to meet the cat. You can edit, copy and save without screen access.
2. Press **⇧⌘2** from any app. Drag a region, or press Space to select a window. Esc cancels. The first time, allow Potoo under System Settings → Privacy & Security → Screen Recording or Screen & System Audio Recording. Quit and reopen if prompted.
3. Drag from the tail of an arrow to its tip. Press **T**, click where the words go and type. Return finishes the label. Shift + Return adds a line. Double-click a label to edit it.
4. **⌘C** copies a flattened image. **⇧⌘C** copies and hides the editor. **⌘S** saves a PNG.

Change the shortcut or switch it off in **Potoo → Capture Shortcut**. Closing the window leaves Potoo in the menu bar. Use **⌘Q** to quit.

## Night Flight

**Press F** or open the sparkle button at the bottom. Pick a style from the previews. A style applies to the selected mark and future marks of that kind. Click a palette colour to switch the quick swatches between Arcade, After hours and Mochi. Press Esc to dismiss the picker.

Try the **Stardust** or **Circuit** pen, a **Target** box, the **Spotlight** oval, or a **Glitch** text label. Use **S** to stamp a bird, heart or numbered step. Click for a single stamp or drag from its centre to size it.

**Text outlines** · Pick **T** or select existing text. Finish typing with Return, then press **F** or click **Styles**. In **Edge**, choose **None** for bare letters, **Auto** for contrast, black, white or the rainbow swatch for a custom colour. The choice carries over to the next text. Turn **Label** on to set the background colour instead. Neon has its own glow.

**Press I** for image layers and canvas controls.

- In **Images**, choose **On top**, **Beside** (right) or **Below**, then **Choose file…**, **Paste image** or **Capture region…** (Mac). The menu remembers your placement for this canvas. The main Paste button and paste shortcut always place images on top.
- With the menu open, use **← / →** to choose placement and **↓ / ↑** to reach a source or picture. Press **Return** to choose it or **Esc** to close the menu.
- Press **V** to move an image or drag the two corner handles to resize it. The Images menu lists each picture, including ones that are behind others. To front and To back reorder images beneath the annotations.
- With a picture selected, use **Crop image**, then drag over the part to keep. The canvas and the other pictures stay put. **C** crops the whole composition.
- **Expand canvas** adds transparent, white or midnight space. Canvas limits are 48 million pixels and 16,384 pixels on either axis. Potoo exports at the canvas pixel size, with Mac display scale taken from the first picture.

On Mac, **⇧⌘2** captures first. Press Esc while selecting a region to cancel the capture. If you finish a capture with unsaved edits, Potoo asks **Keep both pictures?**

- **Keep Both** (Return) adds the new snip on the right. If the canvas would be too wide or too large, Potoo tries placing it below, then as a movable layer on top. A notice tells you when the placement changes. Undo removes the addition.
- **Replace Current Edit** opens the new snip and discards the old edit and its undo history.
- **Discard New Snip** (Esc) leaves the current edit and its undo history intact.

| Key | Tool |
| --- | --- |
| V | Select or move a mark. Drag handles to resize arrows, shapes or covers |
| A | Arrow |
| T | Text with an outline or filled label |
| R / E | Rectangle / ellipse. Hold Shift while drawing for a square or circle |
| P | Freehand pen |
| F / I | Style picker / images and canvas |
| S | Stamp |
| X | Opaque black cover |
| C | Crop by dragging |
| ⌘N / ⌘O / ⌘V | Capture / open / paste image |
| ⌘Z / ⇧⌘Z | Undo / redo |
| Arrows / Shift + arrows | Nudge by 1 / 10 source pixels |
| Delete / Esc | Delete / deselect or cancel |
| ⌘0 / ⌘= / ⌘− | Fit / zoom in / zoom out |

## Local by design

The native shell uses AppKit, Apple's interactive screen capture and a bundled WebKit editor. The editor has no network features, telemetry or sign-in. It uses the Mac's installed fonts. The shot goes into a private temporary folder during capture and Potoo removes the folder after reading it. A crash or forced quit during capture could leave that temporary file. The editor holds the current canvas, its image layers and up to 80 undo steps in memory. Your system clipboard and saved files are yours to manage.

Use **Cover** on sensitive details. Each cover paints solid black over whole pixels before adding optional glitch bars or caution stripes. Spotlight and other decorative effects can leave the original readable. Covers remain editable until you close the document. Exporting leaves source files unchanged. There is no autosaved project history.

**Use a separate cover for each image.** A cover follows one image as you move, nudge, resize or crop it. When you draw or move a cover, Potoo picks the top image under its centre, or the image it overlaps most if the centre is over empty space. Select the cover to check which image it follows. When pictures overlap, cover each one before stacking them. Check the flattened PNG before sharing.

On Windows, a cover only covers Potoo's copy, because Snipping Tool keeps the original snip. Unless you have turned off Snipping Tool's automatic saving, the original is in Pictures\Screenshots. If clipboard history (Win + V) is on, the original is there too. After covering something private, delete those copies. A standard Mac capture goes from the temporary folder directly into the editor. Pasting from a clipboard or using the macOS Control modifier can leave an original on the clipboard.

## Development

The Mac build generates its icon set from `Art/icon.png`. To regenerate the [Windows shortcut icon](https://github.com/jerika999/Potoo/releases/download/v0.2.4/Potoo.ico) and browser tab art on Windows, run `pwsh -File scripts/windows-icon.ps1` before building the portable edition.

Run `make test` for a universal build and an offline WebKit smoke test using synthetic pixels. The macOS workflow does this on pushes and pull requests. No screen permission, real screenshot or clipboard access is needed by the smoke test. For Windows, `node scripts/portable.cjs` packages the same editor as `build/Potoo-Windows.html`. With Playwright and Edge available in PowerShell, set `$env:BROWSER_CHANNEL='msedge'` and run `node Tests/portable.cjs` to check it.

For the browser interaction tests, use Node 22 or newer and a local Playwright installation. These development dependencies aren't bundled in the app.

```sh
node --test Tests/geometry.test.cjs
npm install --no-save --no-package-lock --ignore-scripts playwright@1.59.1
./node_modules/.bin/playwright install webkit
ENGINE=webkit node Tests/editor.cjs
```

The browser suite uses a simulated Mac bridge. See [the Mac checklist](CONTRIBUTING.md) for real-device tests.

This is an early preview. Builds are ad hoc signed and have no Apple Developer ID or notarization. The sample and automated tests cannot verify the capture prompt, menu shortcut, window placement or paste into another app on your Mac. Please report your macOS version and steps with synthetic examples only.

[MIT license](LICENSE) · Created by Jerika and the flock.
