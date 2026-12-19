# Testing and contributing

Use a branch and a pull request, and mention which Mac and macOS version you tested. A fork is welcome. Run `make test` on macOS and follow the editor test instructions in the README. The Swift shell is in `Mac/`. The offline drawing code lives in `Web/`.

## First Mac check

Use a blank desktop and the included rooftop cat or another synthetic image. Avoid sharing real screenshots or clipboard contents when reporting bugs.

1. Build with `make install`. Try the sample before granting screen access. Draw an arrow, move its tip, add two lines of text with Shift + Return, then edit the label by double-clicking it. Check a bright and a dark part of the image.
2. Copy, then in Preview choose File → New from Clipboard. Verify the sample is 1280 × 848 and the selection box is gone. Save a PNG and compare it in Preview. Confirm a black cover hides the intended area at full size.
3. From another app press ⇧⌘2. Deny the first request if practical and confirm that opening and pasting still work. Allow Screen Recording and relaunch. Capture a small region, then test a window with Space. Potoo should disappear before selection. Esc should leave the previous edit intact.
4. Check a Retina display, a second monitor if available, and a desktop Space change. Compare pixel size before and after copy. Use ⌘V to paste an image, then paste text while typing a label. Check the difference between ⌘C and ⇧⌘C.
5. Undo a crop, redo it, then test closing with an uncopied edit. Change the global shortcut, quit and reopen. Check that the menu bar entry still works after closing the editor.
6. On one 2× display, capture a synthetic test image. Choose **Images → Below → Capture region…** and cancel with Esc. Confirm the original stays intact. Repeat with a narrower region and save the PNG. Check that the width matches the first snip, the heights add up in pixels, and the space to the right of the lower snip is transparent. One Undo should restore just the first image.
7. Draw an arrow on the sample without copying or saving. Press ⇧⌘2 and finish a test capture. The prompt should appear only after selection. Press Esc, then Undo. The sample should remain and only the arrow should disappear. Redo the arrow, capture again and press Return. Both pictures should appear side by side. Undo should remove only the new snip. Repeat with **Replace Current Edit** and verify that only the new picture remains and Undo is disabled.

Please report expected and actual behaviour, the build or commit, and the smallest steps that reproduce a problem. Flag any unexpected permission, clipboard change, blank capture or crash first.

## Design

Keep the shortest route from capture to paste quick. Aim for a playful interface and predictable image output. Controls, handles and backgrounds belong outside exports. Please discuss any new network feature or persistent screenshot storage before implementing it.

Only Cover may hide things. New effects that blur, pixelate, dim, glitch or shift real pixels are styles, not redaction, so don't label or present them as a way to hide details. If Cover gets a decorative style such as glitch static, draw it over solid black with noise from a random source that never reads the image. It should never move, sample or blend the pixels underneath. Keep the cover opaque and snapped to whole pixels. Add a test that renders the styled cover over two different images and checks that the covered pixels come out identical.
