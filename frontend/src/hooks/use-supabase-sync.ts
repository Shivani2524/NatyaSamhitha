"use client";

import { useEffect, useRef } from "react";
import { useAppStore } from "@/lib/store";
import { createClient } from "@/lib/supabase/client";

/**
 * Hook to sync user settings and saved items between Zustand and Supabase.
 * Only runs if a user is authenticated.
 */
export function useSupabaseSync() {
  const { userSettings, savedItems, updateUserSettings, toggleSavedItem, removeSavedItem } = useAppStore();
  
  const isInitialLoad = useRef(true);
  const prevSettingsStr = useRef(JSON.stringify(userSettings));
  const prevSavedItemsStr = useRef(JSON.stringify(savedItems));
  
  useEffect(() => {
    const supabase = createClient();

    // 1. Initial Load: Fetch from Supabase and merge into Zustand
    async function fetchUserData() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        useAppStore.getState().setCurrentUser(null);
        isInitialLoad.current = false;
        prevSettingsStr.current = JSON.stringify(useAppStore.getState().userSettings);
        prevSavedItemsStr.current = JSON.stringify(useAppStore.getState().savedItems);
        return; // Anonymous user, rely on localStorage
      }
      
      // Update local storage partition for this user
      useAppStore.getState().setCurrentUser(user.email || user.id);

      updateUserSettings({ email: user.email });

      // Fetch Preferences
      const { data: prefs, error: prefsErr } = await supabase
        .from("user_preferences")
        .select("*")
        .eq("user_id", user.id)
        .single();
        
      if (!prefsErr && prefs) {
        updateUserSettings({
          fontSize: prefs.font_size,
          theme: prefs.theme,
          defaultScript: prefs.default_script,
          dailyShloka: prefs.daily_shloka,
          inlineTranslation: prefs.inline_translation,
        });
        useAppStore.setState({ soundEnabled: prefs.sound_enabled });
      }

      // Fetch Saved Items
      const { data: items, error: itemsErr } = await supabase
        .from("saved_items")
        .select("*")
        .eq("user_id", user.id);
        
      if (!itemsErr && items) {
        const currentSavedIds = useAppStore.getState().savedItems.map(i => i.id);
        // Add items from DB that aren't in local store yet
        items.forEach((item) => {
          if (!currentSavedIds.includes(item.id)) {
            useAppStore.getState().savedItems.push({
              id: item.id,
              sessionId: item.session_id,
              topic: item.topic,
              blockType: item.block_type,
              content: item.content,
              timestamp: new Date(item.created_at).getTime(),
              email: user.email,
            });
          }
        });
        // Note: we're directly modifying the array and then setting it to trigger a re-render
        useAppStore.setState({ savedItems: [...useAppStore.getState().savedItems] });
      }

      isInitialLoad.current = false;
      // Update refs to avoid triggering an immediate save
      prevSettingsStr.current = JSON.stringify(useAppStore.getState().userSettings);
      prevSavedItemsStr.current = JSON.stringify(useAppStore.getState().savedItems);
    }

    fetchUserData();
  }, []);

  // Listen for Auth changes (Login/Logout) to switch store partitions
  useEffect(() => {
    const supabase = createClient();
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_IN" && session?.user) {
        useAppStore.getState().setCurrentUser(session.user.email || session.user.id);
      } else if (event === "SIGNED_OUT") {
        useAppStore.getState().setCurrentUser(null);
      }
    });
    
    return () => {
      subscription.unsubscribe();
    };
  }, []);

  // 2. Watch Settings: Upsert to Supabase
  useEffect(() => {
    if (isInitialLoad.current) return;

    const currentSettingsStr = JSON.stringify(userSettings);
    if (currentSettingsStr === prevSettingsStr.current) return;

    prevSettingsStr.current = currentSettingsStr;

    const saveSettings = async () => {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const soundEnabled = useAppStore.getState().soundEnabled;

      await supabase.from("user_preferences").upsert({
        user_id: user.id,
        font_size: userSettings.fontSize,
        theme: userSettings.theme,
        default_script: userSettings.defaultScript,
        daily_shloka: userSettings.dailyShloka,
        inline_translation: userSettings.inlineTranslation,
        sound_enabled: soundEnabled,
        updated_at: new Date().toISOString(),
      }, { onConflict: "user_id" });
    };

    const timeout = setTimeout(saveSettings, 1000); // 1s debounce
    return () => clearTimeout(timeout);
  }, [userSettings]);

  // 3. Watch Saved Items: Sync to Supabase
  useEffect(() => {
    if (isInitialLoad.current) return;

    const currentSavedItemsStr = JSON.stringify(savedItems);
    if (currentSavedItemsStr === prevSavedItemsStr.current) return;
    
    prevSavedItemsStr.current = currentSavedItemsStr;

    const syncSavedItems = async () => {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // Simplest robust sync strategy: clear and re-insert 
      // (safe for bookmarks since it's a small list)
      await supabase.from("saved_items").delete().eq("user_id", user.id);
      
      if (savedItems.length > 0) {
        const rows = savedItems.map(item => ({
          id: item.id,
          user_id: user.id,
          session_id: item.sessionId,
          topic: item.topic,
          block_type: item.blockType,
          content: item.content,
          created_at: new Date(item.timestamp).toISOString(),
        }));
        await supabase.from("saved_items").insert(rows);
      }
    };

    const timeout = setTimeout(syncSavedItems, 1000); // 1s debounce
    return () => clearTimeout(timeout);
  }, [savedItems]);
}
