# Testing and contributing

Use a branch and a pull request, and mention which Mac and macOS version you tested. A fork is welcome. Run `make test` on macOS and follow the editor test instructions in the README. The Swift shell is in `Mac/`. The offline drawing code lives in `Web/`.

## First Mac check

Use a blank desktop and the included rooftop cat or another synthetic image. Avoid sharing real screenshots or clipboard contents when reporting bugs.

1. Build with `make install`. Try the sample before granting screen access. Draw an arrow, move its tip, add two lines of text with Shift + Return, then edit the label by double-clicking it. Check a bright and a dark part of the image.
2. Copy, then in Preview choose File → New from Clipboard. Verify the sample is 1280 × 848 and the selection box is gone. Save a PNG and compare it in Preview. Confirm a black cover hides the intended area at full size.
3. From another app press ⇧⌘2. Deny the first request if practical and confirm that opening and pasting still work. Allow Screen Recording and relaunch. Capture a small region, then test a window with Space. Snipurr should disappear before selection. Esc should leave the previous edit intact.
4. Check a Retina display, a second monitor if available, and a desktop Space change. Compare pixel size before and after copy. Use ⌘V to paste an image, then paste text while typing a label. Check the difference between ⌘C and ⇧⌘C.
5. Undo a crop, redo it, then test closing with an uncopied edit. Change the global shortcut, quit and reopen. Check that the menu bar entry still works after closing the editor.

Please report expected and actual behaviour, the build or commit, and the smallest steps that reproduce a problem. Flag any unexpected permission, clipboard change, blank capture or crash first.

## Design

Keep the shortest route from capture to paste quick. Aim for a playful interface and predictable image output. Controls, handles and backgrounds belong outside exports. Please discuss any new network feature or persistent screenshot storage before implementing it.
