# Snipurr

A tiny macOS screenshot editor with a neon pen and a rooftop cat. Capture, point, type, copy.

![A pink arrow and an outlined caption in the Snipurr editor](Art/editor.png)

## Run from source

Install Apple's Command Line Tools if needed with `xcode-select --install`. In Terminal on a Mac with macOS 13 or newer:

```sh
git clone https://github.com/jerika999/Snipurr.git
cd Snipurr
make install
```

This builds a universal app for Apple silicon and Intel, signs it locally with an ad hoc signature, copies it to your user Applications folder and opens it. No npm, package manager or account is needed. For development, `make run` opens the build in place. Quit a running copy before installing a new one.

## The first minute

1. Choose **Try a sample** to meet the cat. You can edit, copy and save without screen access.
2. Press **⇧⌘2** from any app. Drag a region, or press Space to select a window. Esc cancels. The first time, allow Snipurr under System Settings → Privacy & Security → Screen Recording or Screen & System Audio Recording. Quit and reopen if prompted.
3. Drag from the tail of an arrow to its tip. Press **T**, click where the words go and type. Return finishes the label. Shift + Return adds a line. Double-click a label to edit it.
4. **⌘C** copies a flattened image. **⇧⌘C** copies and hides the editor. **⌘S** saves a PNG.

Change the shortcut or switch it off in **Snipurr → Capture Shortcut**. Closing the window leaves Snipurr in the menu bar. Use **⌘Q** to quit.

| Key | Tool |
| --- | --- |
| V | Select, move or resize a mark |
| A | Arrow |
| T | Text with an outline or filled label |
| R / E | Rectangle / ellipse. Hold Shift while drawing for a square or circle |
| P | Freehand pen |
| X | Opaque black cover |
| C | Crop by dragging |
| ⌘N / ⌘O / ⌘V | Capture / open / paste image |
| ⌘Z / ⇧⌘Z | Undo / redo |
| Arrows / Shift + arrows | Nudge by 1 / 10 source pixels |
| Delete / Esc | Delete / deselect or cancel |
| ⌘0 / ⌘= / ⌘− | Fit / zoom in / zoom out |

## Local by design

The native shell uses AppKit, Apple's interactive screen capture and a bundled WebKit editor. The editor has no network features, telemetry or sign-in. It uses the Mac's installed fonts. The shot goes into a private temporary folder during capture and Snipurr removes the folder after reading it. A crash or forced quit during capture could leave that temporary file. The editor holds one image and up to 80 undo steps in memory. Your system clipboard and saved files are yours to manage.

Use Cover on sensitive details and check the flattened result before sharing it. A cover remains editable in Snipurr until the document is closed. Exporting does not change the source file. There is no autosaved project history.

## Development

Run `make test` for a universal build and an offline WebKit smoke test using synthetic pixels. The macOS workflow does this on pushes and pull requests. No screen permission, real screenshot or clipboard access is needed by the smoke test.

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
