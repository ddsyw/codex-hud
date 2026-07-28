import AppKit
import CoreGraphics
import Darwin
import Foundation
import WebKit

// MARK: - Process helpers

func processIsAlive(_ pid: pid_t) -> Bool {
  if pid <= 0 { return false }
  if kill(pid, 0) == 0 { return true }
  // EPERM means the process exists but we are not allowed to signal it.
  return errno == EPERM
}

func parentPid(of pid: pid_t) -> pid_t? {
  if pid <= 0 { return nil }
  var info = kinfo_proc()
  var size = MemoryLayout<kinfo_proc>.stride
  var mib: [Int32] = [CTL_KERN, KERN_PROC, KERN_PROC_PID, pid]
  let ok = mib.withUnsafeMutableBufferPointer { buf -> Bool in
    guard let base = buf.baseAddress else { return false }
    return sysctl(base, 4, &info, &size, nil, 0) == 0
  }
  guard ok else { return nil }
  let ppid = info.kp_eproc.e_ppid
  return ppid > 0 ? ppid : nil
}

func isHelperApplication(_ app: NSRunningApplication) -> Bool {
  let name = (app.localizedName ?? "").lowercased()
  if name.contains("helper") { return true }
  if let path = app.bundleURL?.path.lowercased(), path.contains("helper.app") {
    return true
  }
  if let path = app.executableURL?.path.lowercased(),
     path.contains("/frameworks/") || path.contains("helper.app")
  {
    return true
  }
  return false
}

/// Walk parents until we find a regular main GUI application (skip helpers).
func resolveGuiApplication(from pid: pid_t) -> NSRunningApplication? {
  var current = pid
  var seen = Set<pid_t>()
  var fallback: NSRunningApplication?
  for _ in 0..<24 {
    if current <= 1 || seen.contains(current) { break }
    seen.insert(current)
    if let app = NSRunningApplication(processIdentifier: current),
       app.activationPolicy == .regular
    {
      if isHelperApplication(app) {
        fallback = fallback ?? app
      } else {
        return app
      }
    }
    guard let next = parentPid(of: current), next != current else { break }
    current = next
  }
  return fallback
}

// MARK: - Draggable WebView

final class HudWebView: WKWebView {
  /// Approx. close control in top-right (AppKit y grows upward).
  private let closeSize = NSSize(width: 40, height: 36)

  override func mouseDown(with event: NSEvent) {
    let loc = convert(event.locationInWindow, from: nil)
    let inClose =
      loc.x >= bounds.width - closeSize.width && loc.y >= bounds.height - closeSize.height
    if inClose {
      // Let the HTML close button / click handler run.
      super.mouseDown(with: event)
      return
    }
    window?.performDrag(with: event)
  }
}

// MARK: - View controller

final class HudViewController: NSViewController, WKNavigationDelegate, WKScriptMessageHandler {
  private let webView: HudWebView
  private let fileURL: URL
  private var lastMtime: Date?
  private var timer: Timer?

  init(fileURL: URL) {
    self.fileURL = fileURL
    let config = WKWebViewConfiguration()
    config.suppressesIncrementalRendering = true
    let userController = WKUserContentController()
    config.userContentController = userController
    let wv = HudWebView(frame: .zero, configuration: config)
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

  func userContentController(
    _ userContentController: WKUserContentController,
    didReceive message: WKScriptMessage
  ) {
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

// MARK: - Panel

final class HudPanel: NSPanel {
  override var canBecomeKey: Bool { true }
  override var canBecomeMain: Bool { false }
}

// MARK: - App

final class AppDelegate: NSObject, NSApplicationDelegate {
  var panel: HudPanel!
  var fileURL: URL!
  var ownerPid: pid_t = 0
  var ownerAppPid: pid_t = 0
  var followFocus = true
  var sessionId: String = ""
  var cwdPath: String = ""
  var runtimeDir: String = "" // .../runtime/sessions
  var focusTimer: Timer?
  var isVisible = true

  func applicationDidFinishLaunching(_ notification: Notification) {
    let args = Array(CommandLine.arguments.dropFirst())
    guard let htmlPath = args.first else {
      fputs("usage: float-hud-macos <html-file> [slot] [--owner-pid N] [--owner-app-pid N] [--session ID] [--cwd PATH] [--runtime-dir DIR] [--follow-focus 0|1]\n", stderr)
      NSApp.terminate(nil)
      return
    }
    fileURL = URL(fileURLWithPath: htmlPath)

    var slot: CGFloat = 0
    var i = 1
    while i < args.count {
      let a = args[i]
      if a == "--owner-pid", i + 1 < args.count, let v = Int32(args[i + 1]) {
        ownerPid = pid_t(v); i += 2; continue
      }
      if a == "--owner-app-pid", i + 1 < args.count, let v = Int32(args[i + 1]) {
        ownerAppPid = pid_t(v); i += 2; continue
      }
      if a == "--session", i + 1 < args.count {
        sessionId = args[i + 1]; i += 2; continue
      }
      if a == "--cwd", i + 1 < args.count {
        cwdPath = args[i + 1]; i += 2; continue
      }
      if a == "--runtime-dir", i + 1 < args.count {
        runtimeDir = args[i + 1]; i += 2; continue
      }
      if a == "--follow-focus", i + 1 < args.count {
        followFocus = !(args[i + 1] == "0" || args[i + 1].lowercased() == "false")
        i += 2; continue
      }
      if let parsed = Double(a) { slot = CGFloat(parsed) }
      i += 1
    }

    // Infer runtime/sessions from html path: .../runtime/sessions/<id>/float.html
    if runtimeDir.isEmpty {
      let htmlDir = fileURL.deletingLastPathComponent() // session dir
      runtimeDir = htmlDir.deletingLastPathComponent().path
      if sessionId.isEmpty { sessionId = htmlDir.lastPathComponent }
    }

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
    panel.becomesKeyOnlyIfNeeded = true
    panel.isOpaque = false
    panel.backgroundColor = .clear
    panel.hasShadow = true
    panel.titleVisibility = .hidden
    panel.titlebarAppearsTransparent = true
    panel.isMovableByWindowBackground = true
    panel.collectionBehavior = [.canJoinAllSpaces, .fullScreenAuxiliary]
    panel.sharingType = .readOnly

    let vc = HudViewController(fileURL: fileURL)
    panel.contentViewController = vc

    placeTopRight(slot: slot)
    panel.orderFrontRegardless()
    isVisible = true

    NSEvent.addLocalMonitorForEvents(matching: .keyDown) { event in
      if event.keyCode == 53 { NSApp.terminate(nil); return nil }
      if event.modifierFlags.contains(.command), event.charactersIgnoringModifiers == "w" {
        NSApp.terminate(nil); return nil
      }
      return event
    }

    NotificationCenter.default.addObserver(
      forName: NSWindow.willCloseNotification,
      object: panel,
      queue: .main
    ) { _ in NSApp.terminate(nil) }

    focusTimer = Timer.scheduledTimer(withTimeInterval: 0.2, repeats: true) { [weak self] _ in
      self?.tickBinding()
    }
    NSWorkspace.shared.notificationCenter.addObserver(
      forName: NSWorkspace.didActivateApplicationNotification,
      object: nil,
      queue: .main
    ) { [weak self] _ in self?.tickBinding() }
  }

  private func placeTopRight(slot: CGFloat) {
    let mouse = NSEvent.mouseLocation
    let screen =
      NSScreen.screens.first { NSMouseInRect(mouse, $0.frame, false) }
      ?? NSScreen.main
      ?? NSScreen.screens.first
    guard let screen else { return }
    let frame = screen.visibleFrame
    let width: CGFloat = 400
    let height: CGFloat = 320
    let x = frame.maxX - width - 18 - slot * 28
    let y = frame.maxY - height - 18 - slot * 28
    panel.setFrame(NSRect(x: x, y: y, width: width, height: height), display: true)
  }

  private func ownerApplication() -> NSRunningApplication? {
    if ownerPid > 0, let app = resolveGuiApplication(from: ownerPid) {
      return app
    }
    if ownerAppPid > 0,
       let app = NSRunningApplication(processIdentifier: ownerAppPid),
       !app.isTerminated
    {
      if isHelperApplication(app), let main = resolveGuiApplication(from: ownerAppPid) {
        return main
      }
      return app
    }
    return nil
  }

  private struct PeerMeta {
    var session: String
    var cwd: String
    var project: String
    var ownerPid: pid_t
    var ownerAppPid: pid_t
    var lastActiveAt: Double
    var startedAt: Double
    var alive: Bool
  }

  private func normalizeTty(_ raw: String?) -> String? {
    guard var t = raw?.trimmingCharacters(in: .whitespacesAndNewlines), !t.isEmpty else {
      return nil
    }
    if t == "??" || t == "-" { return nil }
    if t.hasPrefix("/dev/") { t = String(t.dropFirst(5)) }
    return t
  }

  private func ttyOfPid(_ pid: pid_t) -> String? {
    if pid <= 0 { return nil }
    let proc = Process()
    proc.executableURL = URL(fileURLWithPath: "/bin/ps")
    proc.arguments = ["-p", String(pid), "-o", "tty="]
    let pipe = Pipe()
    proc.standardOutput = pipe
    proc.standardError = Pipe()
    do {
      try proc.run()
      proc.waitUntilExit()
    } catch {
      return nil
    }
    let data = pipe.fileHandleForReading.readDataToEndOfFile()
    let raw = String(data: data, encoding: .utf8)
    return normalizeTty(raw)
  }

  /// Best-effort TTY of the front terminal tab/window (iTerm2 / Terminal).
  /// Returns nil when unavailable (permissions, non-terminal host, Orca, …).
  private func frontTerminalTty(for app: NSRunningApplication) -> String? {
    let name = (app.localizedName ?? "").lowercased()
    let bundle = (app.bundleIdentifier ?? "").lowercased()
    let script: String
    if bundle.contains("iterm") || name.contains("iterm") {
      script = """
      tell application "iTerm2"
        if not (exists current window) then return ""
        try
          return tty of current session of current window
        on error
          try
            return tty of current session of current tab of current window
          on error
            return ""
          end try
        end try
      end tell
      """
    } else if bundle.contains("com.apple.terminal") || name == "terminal" {
      script = """
      tell application "Terminal"
        if not (exists front window) then return ""
        try
          return tty of selected tab of front window
        on error
          return ""
        end try
      end tell
      """
    } else {
      return nil
    }

    let proc = Process()
    proc.executableURL = URL(fileURLWithPath: "/usr/bin/osascript")
    proc.arguments = ["-e", script]
    let pipe = Pipe()
    proc.standardOutput = pipe
    proc.standardError = Pipe()
    do {
      try proc.run()
      proc.waitUntilExit()
    } catch {
      return nil
    }
    guard proc.terminationStatus == 0 else { return nil }
    let data = pipe.fileHandleForReading.readDataToEndOfFile()
    return normalizeTty(String(data: data, encoding: .utf8))
  }

  private func titleSuggestsCodex(_ titles: [String]) -> Bool {
    for title in titles {
      let t = title.lowercased()
      if t.contains("codex") { return true }
      // Common tab titles that are clearly not a Codex session.
    }
    return false
  }

  private func readFocusSessionId() -> String? {
    let root = (runtimeDir as NSString).deletingLastPathComponent // runtime/
    let path = (root as NSString).appendingPathComponent("focus-session")
    guard let raw = try? String(contentsOfFile: path, encoding: .utf8) else { return nil }
    let line = raw.split(whereSeparator: \.isNewline).first.map(String.init)
    return line?.trimmingCharacters(in: .whitespacesAndNewlines)
  }

  private func loadPeers() -> [PeerMeta] {
    let fm = FileManager.default
    guard !runtimeDir.isEmpty else { return [] }
    guard let names = try? fm.contentsOfDirectory(atPath: runtimeDir) else { return [] }
    var peers: [PeerMeta] = []
    for name in names {
      let dir = (runtimeDir as NSString).appendingPathComponent(name)
      let metaFile = (dir as NSString).appendingPathComponent("float.meta.json")
      let pidFile = (dir as NSString).appendingPathComponent("float.pid")
      guard let raw = try? String(contentsOfFile: metaFile, encoding: .utf8),
            let data = raw.data(using: .utf8),
            let obj = try? JSONSerialization.jsonObject(with: data) as? [String: Any]
      else { continue }

      var alive = false
      if let pidRaw = try? String(contentsOfFile: pidFile, encoding: .utf8),
         let pidData = pidRaw.data(using: .utf8),
         let pidObj = try? JSONSerialization.jsonObject(with: pidData) as? [String: Any]
      {
        let worker = pidObj["worker"] as? Int ?? 0
        let ui = pidObj["ui"] as? Int ?? 0
        alive = processIsAlive(pid_t(worker)) || processIsAlive(pid_t(ui))
      }
      // Also treat very fresh meta as alive during startup races.
      let lastActiveAt = (obj["lastActiveAt"] as? Double)
        ?? (obj["lastActiveAt"] as? Int).map(Double.init)
        ?? 0
      if !alive && (Date().timeIntervalSince1970 * 1000 - lastActiveAt) < 3000 {
        alive = true
      }
      guard alive else { continue }

      let session = (obj["session"] as? String) ?? name
      let cwd = (obj["cwd"] as? String) ?? ""
      let project = (obj["project"] as? String) ?? (cwd as NSString).lastPathComponent
      let ownerPid = pid_t((obj["ownerPid"] as? Int) ?? 0)
      let appPid = pid_t((obj["ownerAppPid"] as? Int) ?? 0)
      let startedAt = (obj["startedAt"] as? Double)
        ?? (obj["startedAt"] as? Int).map(Double.init)
        ?? 0
      peers.append(
        PeerMeta(
          session: session,
          cwd: cwd,
          project: project,
          ownerPid: ownerPid,
          ownerAppPid: appPid,
          lastActiveAt: lastActiveAt,
          startedAt: startedAt,
          alive: alive
        )
      )
    }
    return peers
  }

  /// Front-to-back on-screen window titles for the host app (Orca/Terminal/…).
  private func frontWindowTitles(for app: NSRunningApplication) -> [String] {
    guard
      let info = CGWindowListCopyWindowInfo(
        [.optionOnScreenOnly, .excludeDesktopElements],
        kCGNullWindowID
      ) as? [[String: Any]]
    else { return [] }

    let appPid = app.processIdentifier
    let bundle = app.bundleIdentifier
    let appName = (app.localizedName ?? "").lowercased()
    var titles: [String] = []

    for win in info {
      let layer = win[kCGWindowLayer as String] as? Int ?? 99
      if layer != 0 { continue }

      let ownerPid = pid_t((win[kCGWindowOwnerPID as String] as? Int) ?? 0)
      let ownerName = ((win[kCGWindowOwnerName as String] as? String) ?? "").lowercased()
      var sameApp = ownerPid == appPid
      if !sameApp, let bundle,
         let other = NSRunningApplication(processIdentifier: ownerPid),
         other.bundleIdentifier == bundle
      {
        sameApp = true
      }
      if !sameApp, !appName.isEmpty, ownerName == appName {
        sameApp = true
      }
      // Orca helpers still belong to the host UI.
      if !sameApp, ownerName.contains("orca"), appName.contains("orca") {
        sameApp = true
      }
      guard sameApp else { continue }

      if let title = win[kCGWindowName as String] as? String {
        let trimmed = title.trimmingCharacters(in: .whitespacesAndNewlines)
        if !trimmed.isEmpty { titles.append(trimmed) }
      }
      if titles.count >= 6 { break }
    }
    return titles
  }

  private func peerMatchScore(_ peer: PeerMeta, titles: [String]) -> Int {
    if titles.isEmpty { return 0 }
    var keys: [String] = []
    if !peer.project.isEmpty { keys.append(peer.project) }
    if !peer.cwd.isEmpty {
      keys.append((peer.cwd as NSString).lastPathComponent)
      // also full path and last 2 components
      keys.append(peer.cwd)
      let parts = peer.cwd.split(separator: "/").map(String.init)
      if parts.count >= 2 {
        keys.append(parts.suffix(2).joined(separator: "/"))
      }
    }
    let lowerTitles = titles.map { $0.lowercased() }
    var score = 0
    for key in keys {
      let k = key.trimmingCharacters(in: CharacterSet(charactersIn: "/")).lowercased()
      if k.count < 2 { continue }
      for title in lowerTitles {
        if title == k { score = max(score, 100) }
        else if title.contains(k) { score = max(score, 80 + min(k.count, 20)) }
        else if k.contains(title), title.count >= 3 { score = max(score, 50) }
      }
    }
    return score
  }

  /// Pick a single winner among matched peers (focus claim / recency).
  private func pickWinner(_ matched: [PeerMeta]) -> PeerMeta? {
    if matched.isEmpty { return nil }
    if matched.count == 1 { return matched[0] }
    if let focused = readFocusSessionId(),
       let hit = matched.first(where: { $0.session == focused })
    {
      return hit
    }
    return matched.max { a, b in
      if a.lastActiveAt != b.lastActiveAt { return a.lastActiveAt < b.lastActiveAt }
      if a.startedAt != b.startedAt { return a.startedAt < b.startedAt }
      return a.session < b.session
    }
  }

  /// Among live floats in the same host app, only the Codex session bound to the
  /// *front terminal window/tab* should show. If the front window is not a Codex
  /// session, hide every float (do not fall back to "last active").
  private func isWinningSession() -> Bool {
    if sessionId.isEmpty { return true }
    let peers = loadPeers()
    if peers.isEmpty { return true }

    let myApp = ownerApplication()
    let myAppPid = myApp?.processIdentifier ?? ownerAppPid

    let group = peers.filter { peer in
      if myAppPid > 0, peer.ownerAppPid > 0 {
        if peer.ownerAppPid == myAppPid { return true }
        if let a = NSRunningApplication(processIdentifier: peer.ownerAppPid),
           let b = myApp,
           let ab = a.bundleIdentifier,
           let bb = b.bundleIdentifier,
           ab == bb
        {
          return true
        }
      }
      // Also keep peers whose owner process lives under the same GUI app tree.
      if myAppPid > 0, peer.ownerPid > 0,
         let peerApp = resolveGuiApplication(from: peer.ownerPid),
         peerApp.processIdentifier == myAppPid
      {
        return true
      }
      return myAppPid <= 0 || peer.ownerAppPid <= 0
    }

    let candidates = group.isEmpty ? peers : group
    // Even a single candidate must hide when the front window is clearly not Codex.
    // (Previously `count <= 1 { return true }` kept the float stuck on non-Codex tabs.)

    // 1) TTY match — strongest signal for iTerm2 / Terminal tab switches.
    if let app = myApp, let frontTty = frontTerminalTty(for: app) {
      let matched = candidates.filter { peer in
        guard let tty = normalizeTty(ttyOfPid(peer.ownerPid)) else { return false }
        return tty == frontTty
      }
      if let winner = pickWinner(matched) {
        return winner.session == sessionId
      }
      // Front tab has a real TTY that no live Codex session owns → hide all.
      return false
    }

    // 2) Window-title match for the frontmost host window/tab.
    if let app = myApp {
      let titles = frontWindowTitles(for: app)
      if !titles.isEmpty {
        let scored = candidates.map { ($0, peerMatchScore($0, titles: titles)) }
        let bestScore = scored.map(\.1).max() ?? 0
        if bestScore > 0 {
          let matched = scored.filter { $0.1 == bestScore }.map(\.0)
          if let winner = pickWinner(matched) {
            return winner.session == sessionId
          }
        }
        // Titles are readable but none map to a Codex project.
        // Only keep a float if the tab title itself looks like Codex (then fall through).
        if !titleSuggestsCodex(titles) {
          return false
        }
      }
    }

    // 3) No reliable front-window context (common without window-title permission):
    // fall back to SessionStart focus claim / recency so multi-session still works.
    if let focused = readFocusSessionId(), !focused.isEmpty {
      if candidates.contains(where: { $0.session == focused }) {
        return focused == sessionId
      }
    }

    if candidates.count <= 1 {
      return candidates.first?.session == sessionId || candidates.isEmpty
    }

    let winner = candidates.max { a, b in
      if a.lastActiveAt != b.lastActiveAt { return a.lastActiveAt < b.lastActiveAt }
      if a.startedAt != b.startedAt { return a.startedAt < b.startedAt }
      return a.session < b.session
    }
    return winner?.session == sessionId
  }

  private func tickBinding() {
    if ownerPid > 0, !processIsAlive(ownerPid) {
      NSApp.terminate(nil)
      return
    }
    // Do not kill when only ownerAppPid dies if owner codex still alive —
    // host helpers can recycle. Only exit when codex owner is gone.

    guard followFocus else {
      // Still enforce single active float among siblings.
      showPanel(isWinningSession())
      return
    }

    let front = NSWorkspace.shared.frontmostApplication
    let selfPid = ProcessInfo.processInfo.processIdentifier
    let ownerApp = ownerApplication()

    if let front, front.processIdentifier == selfPid {
      showPanel(true)
      return
    }

    var hostFocused = true
    if let ownerApp, let front {
      hostFocused =
        front.processIdentifier == ownerApp.processIdentifier
        || (front.bundleIdentifier != nil && front.bundleIdentifier == ownerApp.bundleIdentifier)
    }

    if !hostFocused {
      showPanel(false)
      return
    }

    // Host focused: only the active Codex project/session float should show.
    showPanel(isWinningSession())
  }

  private func showPanel(_ show: Bool) {
    if show {
      if !isVisible {
        panel.orderFrontRegardless()
        isVisible = true
      } else {
        // Keep winning float above older ones.
        panel.orderFrontRegardless()
      }
    } else if isVisible {
      panel.orderOut(nil)
      isVisible = false
    }
  }
}

let app = NSApplication.shared
let delegate = AppDelegate()
app.delegate = delegate
app.setActivationPolicy(.accessory)
app.run()
