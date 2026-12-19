import AppKit
import Carbon
import QuartzCore
import ImageIO
import WebKit
import UniformTypeIdentifiers

private let shortcuts: [(String, UInt32, UInt32)] = [
    ("⇧⌘2", UInt32(kVK_ANSI_2), UInt32(cmdKey | shiftKey)),
    ("⇧⌥S", UInt32(kVK_ANSI_S), UInt32(optionKey | shiftKey)),
    ("⇧⌘1", UInt32(kVK_ANSI_1), UInt32(cmdKey | shiftKey))
]

/// The app icon's bird at menu-bar size: a round head, a scalloped hem of feathers, two hollow eyes,
/// pupils with square catchlights and a small beak. Coordinates are points in a 20 x 18 image, y down.
/// Drawn as a template image, so only the alpha matters and macOS tints it for a light or dark bar.
func menuBarBird() -> NSImage {
    NSImage(size: NSSize(width: 20, height: 18), flipped: true) { _ in
        guard let context = NSGraphicsContext.current else { return false }
        func disc(_ x: Double, _ y: Double, _ radius: Double) -> NSBezierPath {
            NSBezierPath(ovalIn: NSRect(x: x - radius, y: y - radius, width: 2 * radius, height: 2 * radius))
        }
        NSColor.black.set()
        NSBezierPath(ovalIn: NSRect(x: 1.5, y: 0.6, width: 17, height: 15)).fill()
        for degrees in stride(from: 30.0, through: 150.0, by: 20.0) {      // the hem: seven small tufts along the lower edge
            let angle = degrees * Double.pi / 180
            disc(10 + 7.7 * cos(angle), 8.1 + 6.7 * sin(angle), 1.5).fill()
        }
        context.compositingOperation = .destinationOut                    // the eyes and the beak are holes in the bird
        disc(5.8, 7.4, 3.9).fill()
        disc(14.2, 7.4, 3.9).fill()
        let beak = NSBezierPath()
        beak.move(to: NSPoint(x: 8.6, y: 11.6))
        beak.line(to: NSPoint(x: 11.4, y: 11.6))
        beak.line(to: NSPoint(x: 10, y: 13.6))
        beak.close()
        beak.fill()
        context.compositingOperation = .sourceOver
        disc(6.15, 7.6, 2.65).fill()
        disc(13.85, 7.6, 2.65).fill()
        context.compositingOperation = .destinationOut                    // a square catchlight in each pupil
        for x in [4.6, 12.3] { NSBezierPath(rect: NSRect(x: x, y: 5.8, width: 1.7, height: 1.7)).fill() }
        context.compositingOperation = .sourceOver
        return true
    }
}

final class Potoo: NSObject, NSApplicationDelegate, NSWindowDelegate, WKScriptMessageHandler, WKNavigationDelegate {
    private var window: NSWindow!
    private var web: WKWebView!
    private var status: NSStatusItem!
    private var key: EventHotKeyRef?
    private var handler: EventHandlerRef?
    private var shortcutMenu = NSMenu(title: "Capture Shortcut")
    private var capturing = false
    private var checkingUpdates = false
    private var editing = false
    private var unsaved = false
    private var ready = false
    private var sourceScale: CGFloat = 1
    private var runningTest = CommandLine.arguments.contains("--self-test")
    private let page = Bundle.main.resourceURL!.appendingPathComponent("Web/index.html")

    func applicationDidFinishLaunching(_ notification: Notification) {
        let config = WKWebViewConfiguration()
        config.websiteDataStore = .nonPersistent()
        config.userContentController.add(self, name: "potoo")
        web = WKWebView(frame: NSRect(x: 0, y: 0, width: 1100, height: 720), configuration: config)
        web.navigationDelegate = self
        window = NSWindow(contentRect: web.frame, styleMask: [.titled, .closable, .miniaturizable, .resizable],
                          backing: .buffered, defer: false)
        window.title = "Potoo"
        window.isReleasedWhenClosed = false
        window.appearance = NSAppearance(named: .darkAqua)
        window.contentMinSize = NSSize(width: 760, height: 520)
        window.backgroundColor = NSColor(calibratedWhite: 0.08, alpha: 1)
        window.contentView = web
        window.delegate = self
        window.center()
        if runningTest {
            DispatchQueue.main.asyncAfter(deadline: .now() + 25) { self.finishTest(false, "Timed out") }
        } else {
            setupMenus()
            setupHotKey()
            window.setFrameAutosaveName("Potoo editor")
            showEditor()
        }
        web.loadFileURL(page, allowingReadAccessTo: page.deletingLastPathComponent())
    }

    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        let local = action.request.url?.standardizedFileURL.path == page.standardizedFileURL.path
        decisionHandler(action.request.url?.isFileURL == true && local && action.targetFrame?.isMainFrame == true ? .allow : .cancel)
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        if runningTest { finishTest(false, "Web content process terminated") }
        ready = false
        editing = false
        unsaved = false
        web.loadFileURL(page, allowingReadAccessTo: page.deletingLastPathComponent())
        alert("The editor had to restart", "Any unsaved edits in memory were lost.")
    }

    func applicationShouldHandleReopen(_ sender: NSApplication, hasVisibleWindows flag: Bool) -> Bool {
        if !capturing { showEditor() }
        return false
    }

    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool { false }
    func applicationShouldTerminate(_ sender: NSApplication) -> NSApplication.TerminateReply {
        if capturing { return .terminateCancel }
        return canReplace() ? .terminateNow : .terminateCancel
    }
    func windowShouldClose(_ sender: NSWindow) -> Bool {
        guard canReplace() else { return false }
        sourceScale = 1
        send("reset")
        unsaved = false
        return true
    }

    @objc private func showEditor() {
        NSApp.unhide(nil)
        NSApp.activate(ignoringOtherApps: true)
        window.deminiaturize(nil)
        window.makeKeyAndOrderFront(nil)
        window.makeFirstResponder(web)
    }

    @discardableResult
    private func item(_ menu: NSMenu, _ title: String, _ command: String, _ key: String = "",
                      _ mods: NSEvent.ModifierFlags = .command) -> NSMenuItem {
        let i = NSMenuItem(title: title, action: #selector(menuAction(_:)), keyEquivalent: key)
        i.keyEquivalentModifierMask = mods
        i.representedObject = command
        i.target = self
        menu.addItem(i)
        return i
    }

    private func setupMenus() {
        let bar = NSMenu()
        func submenu(_ name: String) -> NSMenu {
            let menu = NSMenu(title: name)
            let entry = NSMenuItem()
            bar.addItem(entry)
            entry.submenu = menu
            return menu
        }
        let app = submenu("Potoo")
        app.addItem(withTitle: "About Potoo", action: #selector(NSApplication.orderFrontStandardAboutPanel(_:)), keyEquivalent: "")
        item(app, "Check for Updates…", "updates")
        let hk = NSMenuItem(title: "Capture Shortcut", action: nil, keyEquivalent: "")
        app.addItem(hk)
        hk.submenu = shortcutMenu
        for (index, title) in (shortcuts.map { $0.0 } + ["Off"]).enumerated() {
            item(shortcutMenu, title, "hotkey").tag = index
        }
        app.addItem(.separator())
        app.addItem(withTitle: "Hide Potoo", action: #selector(NSApplication.hide(_:)), keyEquivalent: "h")
        app.addItem(withTitle: "Quit Potoo", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")
        let file = submenu("File")
        item(file,"New Capture","capture","n")
        item(file,"Open Image…","open","o")
        item(file,"Save PNG…","save","s")
        item(file,"Copy & Hide","copyHide","c",[.command,.shift])
        file.addItem(.separator())
        file.addItem(withTitle: "Close", action: #selector(NSWindow.performClose(_:)), keyEquivalent: "w")
        let edit = submenu("Edit")
        item(edit,"Undo","undo","z")
        item(edit,"Redo","redo","z",[.command,.shift])
        edit.addItem(.separator())
        edit.addItem(withTitle:"Cut", action:#selector(NSText.cut(_:)), keyEquivalent:"x")
        item(edit,"Copy","copy","c")
        item(edit,"Paste","paste","v")
        edit.addItem(withTitle:"Select All", action:#selector(NSText.selectAll(_:)), keyEquivalent:"a")
        let view = submenu("View")
        item(view,"Zoom In","zoomIn","=")
        item(view,"Zoom Out","zoomOut","-")
        item(view,"Fit Image","fit","0")
        NSApp.mainMenu = bar

        status = NSStatusBar.system.statusItem(withLength: NSStatusItem.squareLength)
        let badge = menuBarBird()
        badge.isTemplate = true
        badge.accessibilityDescription = "Potoo"
        status.button?.image = badge
        status.button?.toolTip = "Potoo"
        let menu = NSMenu()
        item(menu,"New Capture","capture")
        item(menu,"Show Potoo","show")
        item(menu,"Paste Image","pasteImage")
        item(menu,"Open Image…","open")
        menu.addItem(.separator())
        item(menu,"Check for Updates…","updates")
        menu.addItem(withTitle:"Quit Potoo", action:#selector(NSApplication.terminate(_:)), keyEquivalent:"")
        status.menu = menu
    }

    @objc private func menuAction(_ sender: NSMenuItem) {
        guard let command = sender.representedObject as? String, !capturing else { return }
        if command == "show" { showEditor(); return }
        if command == "hotkey" { setHotKey(sender.tag);return }
        if editing && ["copy","paste","undo","redo"].contains(command) {
            NSApp.sendAction(Selector(command + ":"), to: nil, from: sender)
            return
        }
        switch command {
        case "updates": checkForUpdates()
        case "capture": capture()
        case "open": openImage()
        case "paste", "pasteImage": pasteImage()
        default: send(command)
        }
    }

    private func checkForUpdates() {
        guard !runningTest, !checkingUpdates, NSApp.modalWindow == nil,
              let version = Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String,
              let installed = PotooRelease(version) else { return }
        checkingUpdates = true
        showEditor()
        send("notice", "Checking GitHub for updates…")
        Task { @MainActor in
            defer { self.checkingUpdates = false }
            let latest = try? await PotooRelease.check()
            // Never interrupt a snip or reopen a window the user has closed.
            guard !self.capturing, self.window.isVisible, NSApp.modalWindow == nil else { return }
            let panel = NSAlert()
            let links: [URL]
            if let latest, latest.isNewer(than: installed) {
                panel.messageText = "Potoo \(latest.version) is available"
                panel.informativeText = "You have \(version). Download the ZIP from GitHub in your browser. Save your work, quit Potoo, unzip the download and replace Potoo in Applications."
                panel.addButton(withTitle: "Download ZIP…")
                panel.addButton(withTitle: "Release Notes")
                links = [latest.download, latest.notes]
            } else if latest != nil {
                panel.messageText = "You’re up to date"
                panel.informativeText = "You have Potoo \(version). GitHub has no newer Mac build."
                links = []
            } else {
                panel.messageText = "Couldn’t check for updates"
                panel.informativeText = "You have Potoo \(version). Try again later or see the releases on GitHub."
                panel.addButton(withTitle: "Open GitHub…")
                links = [PotooRelease.releases]
            }
            panel.addButton(withTitle: links.isEmpty ? "OK" : "Later").keyEquivalent = "\u{1b}"
            let choice = panel.runModal().rawValue - NSApplication.ModalResponse.alertFirstButtonReturn.rawValue
            if links.indices.contains(choice), !NSWorkspace.shared.open(links[choice]) {
                self.alert("Couldn’t open your browser", PotooRelease.releases.absoluteString)
            }
        }
    }

    private func setupHotKey() {
        var spec = EventTypeSpec(eventClass: OSType(kEventClassKeyboard), eventKind: UInt32(kEventHotKeyPressed))
        let err = InstallEventHandler(GetApplicationEventTarget(), { _, _, _ in
            DispatchQueue.main.async { (NSApp.delegate as? Potoo)?.capture() }
            return noErr
        }, 1, &spec, nil, &handler)
        if err == noErr { setHotKey(UserDefaults.standard.integer(forKey:"shortcut")) }
        else { setHotKey(shortcuts.count) }
    }

    private func setHotKey(_ index: Int) {
        if let k = key { UnregisterEventHotKey(k); key = nil }
        let enabled = shortcuts.indices.contains(index)
        if enabled {
            let (_, code, mods) = shortcuts[index]
            let id = EventHotKeyID(signature: OSType(0x534E5052), id: 1)
            let result = RegisterEventHotKey(code, mods, id, GetApplicationEventTarget(), 0, &key)
            if result != noErr {
                setHotKey(shortcuts.count)
                alert("Shortcut unavailable", "Choose another under Potoo → Capture Shortcut.")
                return
            }
        }
        UserDefaults.standard.set(index,forKey:"shortcut")
        for option in shortcutMenu.items { option.state = option.tag == index ? .on : .off }
        let label = enabled ? shortcuts[index].0 : "⌘N in app"
        status.menu?.items.first?.title = enabled ? "New Capture    " + label : "New Capture"
        send("shortcut",label)
    }

    private func alert(_ title: String, _ message: String) {
        let a = NSAlert()
        a.messageText = title
        a.informativeText = message
        a.runModal()
    }

    private func canReplace() -> Bool {
        if !unsaved { return true }
        showEditor()
        let a = NSAlert()
        a.messageText = "Discard the current edit?"
        a.informativeText = "Use Copy or Save PNG first to keep it."
        a.addButton(withTitle:"Keep editing")
        a.addButton(withTitle:"Discard")
        return a.runModal() == .alertSecondButtonReturn
    }

    private func capture(place: String = "replace") {
        guard ready, !capturing, !runningTest, NSApp.modalWindow == nil else { return }
        if !CGPreflightScreenCaptureAccess() && !CGRequestScreenCaptureAccess() {
            showEditor()
            let a = NSAlert()
            a.messageText = "Allow Potoo to capture your screen"
            a.informativeText = "Enable Potoo under Privacy & Security → Screen Recording (or Screen & System Audio Recording), then quit and reopen the app. You can still open or paste images."
            a.addButton(withTitle: "Open System Settings")
            a.addButton(withTitle: "Later")
            if a.runModal() == .alertFirstButtonReturn,
               let url = URL(string:"x-apple.systempreferences:com.apple.preference.security?Privacy_ScreenCapture") {
                NSWorkspace.shared.open(url)
            }
            return
        }
        let wasVisible = window.isVisible && !window.isMiniaturized && !NSApp.isHidden
        let showOnCancel = NSApp.isActive && wasVisible
        capturing = true
        let launchCapture = {
            DispatchQueue.global(qos:.userInitiated).async {
                let result = Self.interactivePNG()
                DispatchQueue.main.async {
                    self.capturing = false
                    switch result {
                    case .success(let png):
                        if let png = png {
                            // Ask only after capture. Return keeps both. Escape drops only the new snip.
                            var destination = place
                            if self.unsaved && place == "replace" {
                                self.showEditor()
                                let panel = NSAlert()
                                panel.messageText = "Keep both pictures?"
                                panel.informativeText = "Keep Both adds the new snip beside your unsaved edit. If it won’t fit there, Potoo tries below, then on top. Replacing the edit or discarding the snip can’t be undone."
                                panel.addButton(withTitle: "Keep Both").keyEquivalent = "\r"
                                panel.addButton(withTitle: "Replace Current Edit")
                                panel.addButton(withTitle: "Discard New Snip").keyEquivalent = "\u{1b}"
                                switch panel.runModal() {
                                case .alertFirstButtonReturn: destination = "keepBoth"
                                case .alertSecondButtonReturn: destination = "replace"
                                default: return
                                }
                            }
                            self.loadPNG(png, place: destination)
                        } else if showOnCancel { self.showEditor() }
                        else if wasVisible { self.window.orderFront(nil) }
                    case .failure(let error):
                        self.showEditor()
                        self.alert("Couldn’t capture",error.localizedDescription)
                    }
                }
            }
        }
        if wasVisible {
            window.orderOut(nil)
            CATransaction.flush()
            // Give the window server a couple frames to drop the window and shadow before freezing.
            DispatchQueue.main.asyncAfter(deadline:.now()+0.04, execute: launchCapture)
        } else {
            launchCapture()
        }
    }

    nonisolated private static func interactivePNG() -> Result<Data?,Error> {
        let files = FileManager.default
        let dir = files.temporaryDirectory.appendingPathComponent(UUID().uuidString, isDirectory: true)
        do {
            try files.createDirectory(at: dir, withIntermediateDirectories: false, attributes: [.posixPermissions:0o700])
            defer { try? files.removeItem(at: dir) }
            let url = dir.appendingPathComponent("Selection.png")
            let tool = Process()
            tool.executableURL = URL(fileURLWithPath:"/usr/sbin/screencapture")
            tool.arguments = ["-i","-x","-t","png",url.path]
            try tool.run()
            tool.waitUntilExit()
            guard files.fileExists(atPath:url.path) else { return .success(nil) }
            return .success(try Data(contentsOf:url))
        } catch { return .failure(error) }
    }

    private static func normalizedScale(_ raw: CGFloat) -> CGFloat {
        guard raw.isFinite && raw > 1.01 else { return 1 }
        let clamped = min(4, raw)
        let nearest = clamped.rounded()
        return abs(clamped - nearest) < 0.02 ? nearest : clamped
    }

    private static func imageScale(from data: Data) -> CGFloat {
        guard let src = CGImageSourceCreateWithData(data as CFData, nil),
              let props = CGImageSourceCopyPropertiesAtIndex(src, 0, nil) as? [CFString: Any] else { return 1 }
        if let dpi = (props[kCGImagePropertyDPIWidth] as? NSNumber)?.doubleValue, dpi > 72 {
            return normalizedScale(CGFloat(dpi / 72.0))
        }
        if let dpi = (props[kCGImagePropertyDPIHeight] as? NSNumber)?.doubleValue, dpi > 72 {
            return normalizedScale(CGFloat(dpi / 72.0))
        }
        return 1
    }

    private static func isValidPNG(_ data: Data) -> Bool {
        guard let src = CGImageSourceCreateWithData(data as CFData, nil),
              CGImageSourceGetType(src) == UTType.png.identifier as CFString,
              CGImageSourceGetCount(src) > 0 else { return false }
        return true
    }

    private static func encodePNG(_ rawCanvasPNG: Data, scale: CGFloat) -> (png: Data, tiff: Data?)? {
        guard let src = CGImageSourceCreateWithData(rawCanvasPNG as CFData, nil),
              let cgImage = CGImageSourceCreateImageAtIndex(src, 0, nil) else { return nil }
        let s = normalizedScale(scale)
        let dpi = 72.0 * Double(s)
        let out = NSMutableData()
        guard let dest = CGImageDestinationCreateWithData(out, UTType.png.identifier as CFString, 1, nil) else { return nil }
        let props: [CFString: Any] = [
            kCGImagePropertyDPIWidth: dpi,
            kCGImagePropertyDPIHeight: dpi
        ]
        CGImageDestinationAddImage(dest, cgImage, props as CFDictionary)
        guard CGImageDestinationFinalize(dest) else { return nil }
        let rep = NSBitmapImageRep(cgImage: cgImage)
        rep.size = NSSize(width: CGFloat(cgImage.width) / s, height: CGFloat(cgImage.height) / s)
        return (out as Data, rep.tiffRepresentation)
    }

    private func openImage(place: String = "replace") {
        guard ready, !capturing else { return }
        showEditor()
        let panel = NSOpenPanel()
        panel.allowedContentTypes = [.png,.jpeg,.heic,.tiff,.webP]
        panel.allowsMultipleSelection = false
        guard panel.runModal() == .OK, let url = panel.url, place != "replace" || canReplace() else { return }
        if let raw = try? Data(contentsOf: url) {
            let detected = Self.imageScale(from: raw)
            if Self.isValidPNG(raw) {
                loadPNG(raw, scale: detected, place: place)
                return
            }
            if let image = NSImage(data: raw) {
                importImage(image, scale: detected, place: place)
                return
            }
        }
        guard let image = NSImage(contentsOf:url) else { alert("Can’t open image", "Choose a different image file.");return }
        importImage(image, place: place)
    }

    private func pasteImage(place: String = "overlay") {
        guard ready, !capturing else { return }
        showEditor()
        let pb = NSPasteboard.general
        if let png = pb.data(forType: .png), Self.isValidPNG(png) {
            loadPNG(png, scale: Self.imageScale(from: png), place: place)
            return
        }
        if let tiff = pb.data(forType: .tiff), let rep = NSBitmapImageRep(data: tiff),
           let png = rep.representation(using: .png, properties: [:]) {
            let scale = rep.size.width > 0 ? Self.normalizedScale(CGFloat(rep.pixelsWide) / rep.size.width) : Self.imageScale(from: tiff)
            loadPNG(png, scale: scale, place: place)
            return
        }
        guard let image = NSImage(pasteboard: pb) else { send("notice","Copy an image first.");return }
        importImage(image, place: place)
    }

    private func importImage(_ image: NSImage, scale: CGFloat? = nil, place: String = "replace") {
        guard let tiff = image.tiffRepresentation, let rep = NSBitmapImageRep(data:tiff),
              let png = rep.representation(using:.png,properties:[:]) else {
            alert("Couldn’t read image","Try a PNG or JPEG.");return
        }
        let inferred = rep.size.width > 0 ? Self.normalizedScale(CGFloat(rep.pixelsWide) / rep.size.width) : 1
        loadPNG(png, scale: scale ?? inferred, place: place)
    }

    private func loadPNG(_ png: Data, scale: CGFloat? = nil, place: String = "replace") {
        let incomingScale = Self.normalizedScale(scale ?? Self.imageScale(from: png))
        showEditor()
        send("image", ["png": png.base64EncodedString(), "scale": Double(incomingScale), "place":place])
    }

    private func send(_ kind: String, _ payload: Any = "") {
        guard ready else { return }
        web.callAsyncJavaScript("return await window.snip.receive(kind, payload)",
            arguments: ["kind":kind, "payload":payload], in:nil, in:.page) { result in
            if case .failure(let error) = result {
                if self.runningTest { self.finishTest(false,error.localizedDescription) }
                else { self.alert("Editor error", error.localizedDescription) }
            }
        }
    }

    private func export(_ command: String, _ encoded: String) {
        guard let raw = Data(base64Encoded:encoded),
              let encodedOut = Self.encodePNG(raw, scale: sourceScale) else { send("notice","Couldn’t read the rendered PNG.");return }
        let png = encodedOut.png
        if command == "save" {
            let panel = NSSavePanel()
            panel.allowedContentTypes = [.png]
            panel.nameFieldStringValue = "Potoo.png"
            guard panel.runModal() == .OK, let url = panel.url else { return }
            do { try png.write(to:url,options:.atomic);send("done","Saved PNG") }
            catch { alert("Couldn’t save PNG",error.localizedDescription) }
        } else {
            let pb = NSPasteboard.general
            pb.clearContents()
            guard pb.setData(png,forType:.png) else { send("notice","Clipboard unavailable.");return }
            if let tiff = encodedOut.tiff { pb.setData(tiff,forType:.tiff) }
            send("done","Copied to clipboard")
            if command == "copyHide" { NSApp.hide(nil) }
        }
    }

    private func finishTest(_ ok: Bool,_ message: String) -> Never {
        print(message)
        exit(ok ? 0 : 1)
    }

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.frameInfo.isMainFrame, message.webView === web,
              let body = message.body as? [String:Any], let kind=body["kind"] as? String else { return }
        let value = body["value"] as? String ?? ""
        if kind == "ready" {
            ready = true
            if runningTest { send("selfTest");return }
            send("fonts",NSFontManager.shared.availableFontFamilies.sorted())
            let index=UserDefaults.standard.integer(forKey:"shortcut")
            send("shortcut",shortcuts.indices.contains(index) ? shortcuts[index].0 : "⌘N in app")
            return
        }
        if runningTest {
            if kind=="testFailed" { finishTest(false,value) }
            if kind=="testPNG" {
                guard let data=Data(base64Encoded:value), let rep=NSBitmapImageRep(data:data),
                      rep.pixelsWide==320, rep.pixelsHigh==180 else { finishTest(false,"Bad WebKit PNG") }
                // Verify 2x Retina export preserves all pixels while encoding 144 DPI and half logical points.
                guard let retina = Self.encodePNG(data, scale: 2.0),
                      let pngRep = NSBitmapImageRep(data: retina.png),
                      pngRep.pixelsWide == 320, pngRep.pixelsHigh == 180,
                      abs(Self.imageScale(from: retina.png) - 2.0) < 0.01,
                      let tiffData = retina.tiff, let tiffImg = NSImage(data: tiffData),
                      abs(tiffImg.size.width - 160) < 0.5, abs(tiffImg.size.height - 90) < 0.5 else {
                    finishTest(false,"Bad Retina PNG/TIFF metadata")
                }
                finishTest(true,"PASS — native bridge, WebKit rendering, PNG dimensions and 2x Retina DPI")
            }
            return
        }
        switch kind {
        case "editing": editing = value=="yes"
        case "dirty": unsaved = value=="yes"
        case "capture": capture()
        case "scale":
            if let n = Double(value) { sourceScale = Self.normalizedScale(CGFloat(n)) }
        case "add", "captureAt", "pasteAt":
            guard ["overlay", "right", "below"].contains(value) else { return }
            if kind == "captureAt" { capture(place:value) }
            else if kind == "pasteAt" { pasteImage(place:value) }
            else { openImage(place:value) }
        case "open": openImage()
        case "paste": pasteImage()
        case "sample": if canReplace() { sourceScale = 1; send("sample") }
        case "copy","copyHide","save": export(kind,value)
        default: break
        }
    }
}

let app = NSApplication.shared
let delegate = Potoo()
app.setActivationPolicy(CommandLine.arguments.contains("--self-test") ? .accessory : .regular)
app.delegate = delegate
app.run()
