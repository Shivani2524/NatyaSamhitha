"use client";

import { useAppStore } from "@/lib/store";

export function PreferencesSection() {
  const { userSettings, updateUserSettings, scriptMode, setScriptMode } = useAppStore();

  return (
    <div className="space-y-8 max-w-xl">
      <div>
        <h2 className="font-nav text-2xl tracking-[0.1em] uppercase text-[var(--gold-bright)] mb-1">Preferences</h2>
        <p className="text-base text-[var(--muted-foreground)] font-body">Customize your reading experience</p>
      </div>

      {/* Default Script */}
      <SettingRow label="Default Script" description="Choose your preferred script for displaying shlokas">
        <div className="flex gap-2">
          {(["devanagari", "iast"] as const).map((s) => (
            <button key={s} onClick={() => { updateUserSettings({ defaultScript: s }); setScriptMode(s); }}
              className={`px-4 py-2 rounded-lg text-base font-body capitalize transition-all ${
                userSettings.defaultScript === s
                  ? "bg-[var(--gold-royal)]/25 text-[var(--gold-bright)] border border-[var(--gold-royal)]/40"
                  : "bg-[var(--muted)] text-[var(--muted-foreground)] border border-[var(--border)] hover:bg-[var(--accent)]"
              }`}
            >{s === "devanagari" ? "देवनागरी" : "Translations"}</button>
          ))}
        </div>
      </SettingRow>

      {/* Font Size */}
      <SettingRow label="Reading Font Size" description="Adjust the size of shloka text">
        <div className="flex gap-2">
          {(["small", "medium", "large"] as const).map((size) => (
            <button key={size} onClick={() => updateUserSettings({ fontSize: size })}
              className={`px-4 py-2 rounded-lg text-base font-body capitalize transition-all ${
                userSettings.fontSize === size
                  ? "bg-[var(--gold-royal)]/25 text-[var(--gold-bright)] border border-[var(--gold-royal)]/40"
                  : "bg-[var(--muted)] text-[var(--muted-foreground)] border border-[var(--border)] hover:bg-[var(--accent)]"
              }`}
            >{size}</button>
          ))}
        </div>
      </SettingRow>

      {/* Theme */}
      <SettingRow label="Theme" description="Choose your visual preference">
        <div className="flex gap-2">
          {(["dark", "light", "system"] as const).map((t) => (
            <button key={t} onClick={() => updateUserSettings({ theme: t })}
              className={`px-4 py-2 rounded-lg text-base font-body capitalize transition-all ${
                userSettings.theme === t
                  ? "bg-[var(--gold-royal)]/25 text-[var(--gold-bright)] border border-[var(--gold-royal)]/40"
                  : "bg-[var(--muted)] text-[var(--muted-foreground)] border border-[var(--border)] hover:bg-[var(--accent)]"
              }`}
            >{t}</button>
          ))}
        </div>
      </SettingRow>

      {/* Inline Translation */}
      <SettingRow label="Inline Translation" description="How word meanings are displayed">
        <div className="flex gap-2">
          {([["always", "Always Show"], ["hover", "Show on Hover"]] as const).map(([val, label]) => (
            <button key={val} onClick={() => updateUserSettings({ inlineTranslation: val })}
              className={`px-4 py-2 rounded-lg text-base font-body transition-all ${
                userSettings.inlineTranslation === val
                  ? "bg-[var(--gold-royal)]/25 text-[var(--gold-bright)] border border-[var(--gold-royal)]/40"
                  : "bg-[var(--muted)] text-[var(--muted-foreground)] border border-[var(--border)] hover:bg-[var(--accent)]"
              }`}
            >{label}</button>
          ))}
        </div>
      </SettingRow>

      {/* Daily Shloka */}
      <SettingRow label="Daily Shloka" description="Show 2 inspiring verses on your dashboard, rotating every 6 hours">
        <button
          onClick={() => updateUserSettings({ dailyShloka: !userSettings.dailyShloka })}
          className={`relative w-12 h-6 rounded-full transition-colors duration-300 ${
            userSettings.dailyShloka ? "bg-[var(--gold-royal)]" : "bg-[var(--muted)]"
          }`}
        >
          <div className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform duration-300 ${
            userSettings.dailyShloka ? "translate-x-6" : "translate-x-0.5"
          }`} />
        </button>
      </SettingRow>

      {/* Audio Speed (future) */}
      <SettingRow label="Audio Pronunciation Speed" description="Coming soon — text-to-speech for chanting">
        <div className="flex gap-2 opacity-40 pointer-events-none">
          {["Slow", "Medium", "Fast"].map((s) => (
            <span key={s} className="px-4 py-2 rounded-lg text-base font-body bg-[var(--muted)] text-[var(--muted-foreground)] border border-[var(--border)]">{s}</span>
          ))}
        </div>
      </SettingRow>
    </div>
  );
}

function SettingRow({ label, description, children }: { label: string; description: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-[var(--card)] border border-[var(--border)]">
      <div>
        <p className="text-base text-[var(--foreground)] font-body font-semibold">{label}</p>
        <p className="text-sm text-[var(--muted-foreground)] font-body mt-0.5">{description}</p>
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}
