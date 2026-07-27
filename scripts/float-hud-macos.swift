import AppKit
import Foundation
import WebKit

final class HudViewController: NSViewController, WKNavigationDelegate, WKScriptMessageHandler {
  private let webView: WKWebView
  private let fileURL: URL
  private var lastMtime: Date?
  private var timer: Timer?

  init(fileURL: URL) {
    self.fileURL = fileURL
    let config = WKWebViewConfiguration()
    config.suppressesIncrementalRendering = true
    let userController = WKUserContentController()
    config.userContentController = userController
    let wv = WKWebView(frame: .zero, configuration: config)
    wv.setValue(false, forKey: "drawsBackground")
    wv.navigationDelegate = nil
    self.webView = wv
    super.init(nibName: nil, bundle: nil)
    userController.add(self, name: "hud")
  }

  required init?(coder: NSCoder) { fatalError("init(coder:) has not been implemented") }

  deinit {
    webView.configuration.userContentController.removeScriptMessageHandler(forName: "hud")
  }

  override func loadView() {
    view = NSView(frame: NSRect(x: 0, y: 0, width: 380, height: 280))
    view.wantsLayer = true
    view.layer?.backgroundColor = NSColor.clear.cgColor

    webView.translatesAutoresizingMaskIntoConstraints = false
    view.addSubview(webView)
    NSLayoutConstraint.activate([
      webView.leadingAnchor.constraint(equalTo: view.leadingAnchor),
      webView.trailingAnchor.constraint(equalTo: view.trailingAnchor),
      webView.topAnchor.constraint(equalTo: view.topAnchor),
      webView.bottomAnchor.constraint(equalTo: view.bottomAnchor),
    ])
  }

  override func viewDidLoad() {
    super.viewDidLoad()
    reloadIfNeeded(force: true)
    timer = Timer.scheduledTimer(withTimeInterval: 0.25, repeats: true) { [weak self] _ in
      self?.reloadIfNeeded(force: false)
    }
  }

  func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
    let body = String(describing: message.body).lowercased()
    if message.name == "hud", body.contains("close") {
      NSApp.terminate(nil)
    }
  }

  private func reloadIfNeeded(force: Bool) {
    let values = try? fileURL.resourceValues(forKeys: [.contentModificationDateKey])
    let mtime = values?.contentModificationDate
    if force || mtime != lastMtime {
      lastMtime = mtime
      if FileManager.default.fileExists(atPath: fileURL.path) {
        webView.loadFileURL(fileURL, allowingReadAccessTo: fileURL.deletingLastPathComponent())
      }
    }
  }
}

final class HudPanel: NSPanel {
  override var canBecomeKey: Bool { true }
  override var canBecomeMain: Bool { false }

  override func mouseDown(with event: NSEvent) {
    makeKeyAndOrderFront(nil)
    super.mouseDown(with: event)
  }
}

final class AppDelegate: NSObject, NSApplicationDelegate {
  var panel: HudPanel!
  var fileURL: URL!

  func applicationDidFinishLaunching(_ notification: Notification) {
    let args = CommandLine.arguments
    guard args.count >= 2 else {
      fputs("usage: float-hud-macos <html-file>\n", stderr)
      NSApp.terminate(nil)
      return
    }
    fileURL = URL(fileURLWithPath: args[1])

    let style: NSWindow.StyleMask = [.borderless, .nonactivatingPanel, .fullSizeContentView, .resizable]
    panel = HudPanel(
      contentRect: NSRect(x: 0, y: 0, width: 400, height: 300),
      styleMask: style,
      backing: .buffered,
      defer: false
    )
    panel.level = .floating
    panel.isFloatingPanel = true
    panel.hidesOnDeactivate = false
    panel.becomesKeyOnlyIfNeeded = false
    panel.isOpaque = false
    panel.backgroundColor = .clear
    panel.hasShadow = true
    panel.titleVisibility = .hidden
    panel.titlebarAppearsTransparent = true
    panel.isMovableByWindowBackground = true
    panel.collectionBehavior = [.canJoinAllSpaces, .fullScreenAuxiliary, .stationary]
    panel.sharingType = .readOnly

    let vc = HudViewController(fileURL: fileURL)
    panel.contentViewController = vc

    var slot: CGFloat = 0
    if args.count >= 3, let parsed = Double(args[2]) {
      slot = CGFloat(parsed)
    }

    if let screen = NSScreen.main {
      let frame = screen.visibleFrame
      let width: CGFloat = 400
      let height: CGFloat = 320
      let x = frame.maxX - width - 18 - slot * 28
      let y = frame.maxY - height - 18 - slot * 28
      panel.setFrame(NSRect(x: x, y: y, width: width, height: height), display: true)
    }

    panel.makeKeyAndOrderFront(nil)
    NSApp.activate(ignoringOtherApps: false)

    NSEvent.addLocalMonitorForEvents(matching: .keyDown) { event in
      if event.keyCode == 53 { // esc
        NSApp.terminate(nil)
        return nil
      }
      if event.modifierFlags.contains(.command), event.charactersIgnoringModifiers == "w" {
        NSApp.terminate(nil)
        return nil
      }
      return event
    }

    NotificationCenter.default.addObserver(
      forName: NSWindow.willCloseNotification,
      object: panel,
      queue: .main
    ) { _ in
      NSApp.terminate(nil)
    }
  }
}

let app = NSApplication.shared
let delegate = AppDelegate()
app.delegate = delegate
app.setActivationPolicy(.accessory) // no dock icon / no terminal dependency
app.run()
