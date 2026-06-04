import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { RecentSearch, FilterState, VoiceState, ChatMessage } from "@/types";

export interface Session {
  id: string;
  title: string;
  updatedAt: number;
  messages: ChatMessage[];
  email?: string;
}

export interface SavedItem {
  id: string; // unique identifier
  sessionId: string;
  topic: string;
  blockType: string;
  content: string;
  timestamp: number;
  email?: string;
}

export interface UserSettings {
  fontSize: "small" | "medium" | "large";
  theme: "dark" | "light" | "system";
  defaultScript: "devanagari" | "iast";
  dailyShloka: boolean;
  inlineTranslation: "always" | "hover";
  email?: string;
}

interface AppState {
  // Recent searches
  recentSearches: RecentSearch[];
  addRecentSearch: (query: string) => void;
  removeRecentSearch: (query: string) => void;
  clearRecentSearches: () => void;

  // Filters (deprecated, to be removed)
  filters: FilterState;
  toggleFilter: (filter: keyof FilterState) => void;
  resetFilters: () => void;

  // Voice
  voiceState: VoiceState;
  setVoiceState: (state: VoiceState) => void;

  // Offline
  isOffline: boolean;
  setOffline: (offline: boolean) => void;

  // Sidebar
  sidebarOpen: boolean;
  setSidebarOpen: (open: boolean) => void;
  toggleSidebar: () => void;

  // Sound
  soundEnabled: boolean;
  toggleSound: () => void;

  // Script mode (Devanagari = pure Sanskrit, IAST = romanized)
  scriptMode: "devanagari" | "iast";
  toggleScriptMode: () => void;
  setScriptMode: (mode: "devanagari" | "iast") => void;

  // Sessions (for sidebar history)
  activeSessionId: string | null;
  setActiveSessionId: (id: string | null) => void;
  sessions: Record<string, Session>;
  createNewSession: (id: string, initialQuery: string, email?: string) => void;
  addSession: (id: string, title: string) => void;
  removeSession: (id: string) => void;
  addMessageToSession: (sessionId: string, message: ChatMessage) => void;
  updateMessageInSession: (sessionId: string, messageId: string, updates: Partial<ChatMessage>) => void;
  truncateSessionMessages: (sessionId: string, messageId: string) => void;

  // Saved Items
  savedItems: SavedItem[];
  toggleSavedItem: (item: SavedItem) => void;
  removeSavedItem: (id: string) => void;

  // User Settings
  userSettings: UserSettings;
  updateUserSettings: (settings: Partial<UserSettings>) => void;

  // Multi-user Local Data Partitioning
  currentUser: string | null;
  setCurrentUser: (email: string | null) => void;
  usersData: Record<string, {
    recentSearches: RecentSearch[];
    sessions: Record<string, Session>;
  }>;
}

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      // Recent searches
      recentSearches: [],
      addRecentSearch: (query: string) => {
        const trimmed = query.trim();
        if (!trimmed) return;
        const existing = get().recentSearches.filter(
          (s) => s.query.toLowerCase() !== trimmed.toLowerCase()
        );
        set({
          recentSearches: [
            { query: trimmed, timestamp: Date.now() },
            ...existing,
          ].slice(0, 10),
        });
      },
      removeRecentSearch: (query: string) =>
        set((state) => ({
          recentSearches: state.recentSearches.filter(
            (s) => s.query.toLowerCase() !== query.toLowerCase()
          ),
        })),
      clearRecentSearches: () => set({ recentSearches: [] }),

      // Filters
      filters: { rasa: false, mudra: false, chapter: false },
      toggleFilter: (filter) =>
        set((state) => ({
          filters: { ...state.filters, [filter]: !state.filters[filter] },
        })),
      resetFilters: () =>
        set({ filters: { rasa: false, mudra: false, chapter: false } }),

      // Voice
      voiceState: "idle",
      setVoiceState: (voiceState) => set({ voiceState }),

      // Offline
      isOffline: false,
      setOffline: (isOffline) => set({ isOffline }),

      // Sidebar
      sidebarOpen: false,
      setSidebarOpen: (sidebarOpen) => set({ sidebarOpen }),
      toggleSidebar: () => set((state) => ({ sidebarOpen: !state.sidebarOpen })),

      // Sound
      soundEnabled: true,
      toggleSound: () => set((state) => ({ soundEnabled: !state.soundEnabled })),

      // Script mode
      scriptMode: "devanagari" as const,
      toggleScriptMode: () =>
        set((state) => ({
          scriptMode: state.scriptMode === "devanagari" ? "iast" : "devanagari",
        })),
      setScriptMode: (mode: "devanagari" | "iast") => set({ scriptMode: mode }),

      // Sessions
      activeSessionId: null,
      setActiveSessionId: (id) => set({ activeSessionId: id }),
      sessions: {},
      createNewSession: (id: string, initialQuery: string, email?: string) =>
        set((state) => ({
          activeSessionId: id,
          sessions: {
            ...state.sessions,
            [id]: { id, title: initialQuery, updatedAt: Date.now(), messages: [], email },
          },
        })),
      addSession: (id: string, title: string) =>
        set((state) => ({
          sessions: {
            ...state.sessions,
            [id]: { id, title, updatedAt: Date.now(), messages: [] },
          },
        })),
      removeSession: (id: string) =>
        set((state) => {
          const { [id]: _, ...rest } = state.sessions;
          return { sessions: rest };
        }),
      addMessageToSession: (sessionId, message) =>
        set((state) => {
          const session = state.sessions[sessionId];
          if (!session) return state;
          return {
            sessions: {
              ...state.sessions,
              [sessionId]: {
                ...session,
                updatedAt: Date.now(),
                messages: [...session.messages, message],
              },
            },
          };
        }),
      updateMessageInSession: (sessionId, messageId, updates) =>
        set((state) => {
          const session = state.sessions[sessionId];
          if (!session) return state;
          return {
            sessions: {
              ...state.sessions,
              [sessionId]: {
                ...session,
                updatedAt: Date.now(),
                messages: session.messages.map((m) =>
                  m.id === messageId ? { ...m, ...updates } : m
                ),
              },
            },
          };
        }),
      truncateSessionMessages: (sessionId, messageId) =>
        set((state) => {
          const session = state.sessions[sessionId];
          if (!session) return state;
          const msgIndex = session.messages.findIndex((m) => m.id === messageId);
          if (msgIndex === -1) return state;
          
          const newMessages = session.messages.slice(0, msgIndex + 1);
          const isFirstMessage = session.messages[0]?.id === messageId;
          const updatedSession = {
            ...session,
            updatedAt: Date.now(),
            messages: newMessages,
            title: isFirstMessage && newMessages[0] ? newMessages[0].content : session.title
          };

          return {
            sessions: {
              ...state.sessions,
              [sessionId]: updatedSession,
            },
          };
        }),

      // Saved Items
      savedItems: [],
      toggleSavedItem: (item) =>
        set((state) => {
          const exists = state.savedItems.some((i) => i.id === item.id);
          if (exists) {
            return { savedItems: state.savedItems.filter((i) => i.id !== item.id) };
          }
          return { savedItems: [item, ...state.savedItems] };
        }),
      removeSavedItem: (id) =>
        set((state) => ({
          savedItems: state.savedItems.filter((i) => i.id !== id),
        })),

      // User Settings
      userSettings: {
        fontSize: "medium",
        theme: "system",
        defaultScript: "devanagari",
        dailyShloka: true,
        inlineTranslation: "hover",
      },
      updateUserSettings: (settings) =>
        set((state) => ({
          userSettings: { ...state.userSettings, ...settings },
        })),

      // Multi-user Data Partitioning
      currentUser: null,
      usersData: {},
      setCurrentUser: (email) => set((state) => {
        if (state.currentUser === email) return state; // No change

        // Flush current active state to the outgoing user's slot
        const newUsersData = { ...state.usersData };
        const key = state.currentUser || "anonymous";
        newUsersData[key] = {
          recentSearches: [...state.recentSearches],
          sessions: { ...state.sessions },
        };

        // Load incoming user's state
        const nextKey = email || "anonymous";
        let nextRecentSearches: RecentSearch[] = [];
        let nextSessions: Record<string, Session> = {};
        
        if (newUsersData[nextKey]) {
          nextRecentSearches = newUsersData[nextKey].recentSearches;
          nextSessions = newUsersData[nextKey].sessions;
        }

        return {
          currentUser: email,
          usersData: newUsersData,
          recentSearches: nextRecentSearches,
          sessions: nextSessions,
          activeSessionId: null, // Clear active session on user switch
        };
      }),
    }),
    {
      name: "natya-samhita-store",
      partialize: (state) => ({
        recentSearches: state.recentSearches,
        soundEnabled: state.soundEnabled,
        scriptMode: state.scriptMode,
        sessions: state.sessions,
        savedItems: state.savedItems,
        userSettings: state.userSettings,
        currentUser: state.currentUser,
        usersData: state.usersData,
      }),
    }
  )
);
