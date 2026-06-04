"use client";

const shortcutGroups = [
  {
    title: "Chat & Messages",
    shortcuts: [
      { keys: "Enter", action: "Send message" },
      { keys: "Shift + Enter", action: "New line (without sending)" },
      { keys: "Ctrl + Shift + R", action: "Regenerate last AI response" },
      { keys: "Ctrl + L", action: "Clear current chat" },
    ],
  },
  {
    title: "Navigation",
    shortcuts: [
      { keys: "Ctrl + N", action: "Start a new chat" },
      { keys: "Ctrl + K", action: "Focus the search bar" },
      { keys: "Alt + ←", action: "Previous conversation" },
      { keys: "Alt + →", action: "Next conversation" },
      { keys: "Ctrl + Home", action: "Scroll to top" },
      { keys: "Ctrl + End", action: "Scroll to bottom" },
      { keys: "↑ / ↓", action: "Navigate chat history" },
      { keys: "Esc", action: "Close modal or sidebar" },
    ],
  },
  {
    title: "Content & Reading",
    shortcuts: [
      { keys: "Ctrl + /", action: "Toggle Devanagari ↔ IAST" },
      { keys: "Ctrl + B", action: "Bookmark highlighted shloka" },
      { keys: "Ctrl + Shift + F", action: "Increase font size" },
      { keys: "Ctrl + -", action: "Decrease font size" },
    ],
  },
  {
    title: "App Controls",
    shortcuts: [
      { keys: "Ctrl + ,", action: "Open Settings" },
      { keys: "Ctrl + D", action: "Toggle Dark/Light theme" },
      { keys: "Ctrl + S", action: "Save current conversation" },
      { keys: "Ctrl + E", action: "Export chat as PDF" },
      { keys: "Ctrl + P", action: "Redirects to secure PDF export" },
      { keys: "?", action: "Show shortcuts overlay" },
    ],
  },
];

export function ShortcutsSection() {
  return (
    <div className="space-y-8 max-w-2xl">
      <div>
        <h2 className="font-nav text-xl tracking-[0.1em] uppercase text-[var(--gold-bright)] mb-1">Keyboard Shortcuts</h2>
        <p className="text-sm text-[var(--muted-foreground)] font-body">Press <kbd className="px-1.5 py-0.5 rounded bg-[var(--muted)] text-[var(--gold-pale)] text-xs font-mono">?</kbd> anywhere to see this quick reference</p>
      </div>

      {shortcutGroups.map((group) => (
        <div key={group.title} className="space-y-3">
          <h3 className="text-xs text-[var(--gold-royal)] uppercase tracking-[0.2em] font-nav font-semibold">{group.title}</h3>
          <div className="rounded-xl overflow-hidden border border-[var(--border)]">
            {group.shortcuts.map((shortcut, i) => (
              <div key={shortcut.keys}
                className={`flex items-center justify-between gap-4 px-4 py-3 ${i > 0 ? "border-t border-[var(--border)]" : ""} bg-[var(--card)] hover:bg-[var(--accent)] transition-colors`}
              >
                <span className="text-xs sm:text-sm text-[var(--foreground)]/70 font-body">{shortcut.action}</span>
                <kbd className="px-2.5 py-1 rounded-md bg-[var(--muted)] text-[var(--gold-pale)] text-xs font-mono border border-[var(--border)] shrink-0">
                  {shortcut.keys}
                </kbd>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
