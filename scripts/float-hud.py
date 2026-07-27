#!/usr/bin/env python3
"""Minimal always-on-top floating HUD window for codex-hud (macOS/Linux)."""
from __future__ import annotations

import os
import sys
import tkinter as tk
from pathlib import Path
from tkinter import font as tkfont


def main() -> int:
    if len(sys.argv) < 2:
        print("usage: float-hud.py <frame-file>", file=sys.stderr)
        return 2

    frame_path = Path(sys.argv[1])
    title = os.environ.get("CODEX_HUD_FLOAT_TITLE", "codex-hud")
    poll_ms = int(os.environ.get("CODEX_HUD_FLOAT_POLL_MS", "300"))
    alpha = float(os.environ.get("CODEX_HUD_FLOAT_ALPHA", "0.94"))
    width_chars = int(os.environ.get("CODEX_HUD_FLOAT_WIDTH", "52"))

    root = tk.Tk()
    root.title(title)
    root.configure(bg="#0b1220")
    try:
        root.attributes("-topmost", True)
    except tk.TclError:
        pass
    try:
        root.attributes("-alpha", alpha)
    except tk.TclError:
        pass

    # Place near top-right on first map
    root.update_idletasks()
    sw = root.winfo_screenwidth()
    win_w = max(360, width_chars * 9)
    win_h = 220
    x = max(20, sw - win_w - 24)
    y = 48
    root.geometry(f"{win_w}x{win_h}+{x}+{y}")

    mono = tkfont.Font(family="Menlo", size=12)
    # fallback families
    for family in ("Menlo", "SF Mono", "Monaco", "Consolas", "Courier New"):
        try:
            mono = tkfont.Font(family=family, size=12)
            if family.lower().replace(" ", "") in {f.lower().replace(" ", "") for f in tkfont.families()}:
                break
        except tk.TclError:
            continue

    header = tk.Label(
        root,
        text="codex-hud",
        anchor="w",
        bg="#0b1220",
        fg="#34d399",
        font=tkfont.Font(family=mono.actual("family"), size=11, weight="bold"),
        padx=10,
        pady=6,
    )
    header.pack(fill="x")

    text = tk.Text(
        root,
        bg="#0b1220",
        fg="#e5e7eb",
        insertbackground="#e5e7eb",
        relief="flat",
        borderwidth=0,
        highlightthickness=0,
        wrap="none",
        font=mono,
        padx=10,
        pady=4,
    )
    text.pack(fill="both", expand=True)
    text.configure(state="disabled")

    hint = tk.Label(
        root,
        text="drag title bar to move · ⌘W / Esc close",
        anchor="w",
        bg="#0b1220",
        fg="#6b7280",
        font=tkfont.Font(family=mono.actual("family"), size=10),
        padx=10,
        pady=4,
    )
    hint.pack(fill="x")

    state = {"last": None, "mtime": None}

    def set_frame(content: str) -> None:
        if content == state["last"]:
            return
        state["last"] = content
        text.configure(state="normal")
        text.delete("1.0", "end")
        text.insert("1.0", content.rstrip() + "\n")
        text.configure(state="disabled")
        # Auto-resize height to content (capped)
        lines = max(4, min(18, content.count("\n") + 2))
        root.geometry(f"{win_w}x{60 + lines * 18}+{root.winfo_x()}+{root.winfo_y()}")

    def poll() -> None:
        try:
            if frame_path.exists():
                mtime = frame_path.stat().st_mtime_ns
                if mtime != state["mtime"]:
                    state["mtime"] = mtime
                    set_frame(frame_path.read_text(encoding="utf-8", errors="replace"))
            else:
                set_frame("waiting for codex-hud frame…")
        except Exception as exc:  # noqa: BLE001
            set_frame(f"float error: {exc}")
        root.after(poll_ms, poll)

    def on_close(_event=None):
        root.destroy()
        return "break"

    root.bind("<Escape>", on_close)
    root.bind("<Command-w>", on_close)
    root.protocol("WM_DELETE_WINDOW", on_close)

    set_frame("starting…")
    poll()
    root.mainloop()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
