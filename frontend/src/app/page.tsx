"use client";

import { useRouter } from "next/navigation";
import { HeroSection } from "@/components/hero/HeroSection";
import { SearchBar } from "@/components/search/SearchBar";
import { TopicChips } from "@/components/search/TopicChips";
import { DailyShloka } from "@/components/daily-shloka";
import { useAppStore } from "@/lib/store";
import { FallingLotuses } from "@/components/falling-lotuses";

export default function HomePage() {
  const router = useRouter();
  const addRecentSearch = useAppStore((s) => s.addRecentSearch);

  const handleSearchNavigation = (query: string) => {
    if (!query.trim()) return;
    const sessionId = Date.now().toString();
    addRecentSearch(query);
    const email = useAppStore.getState().userSettings.email;
    useAppStore.getState().createNewSession(sessionId, query, email);
    router.push(`/results?sessionId=${sessionId}&q=${encodeURIComponent(query)}`);
  };

  return (
    <>
      <FallingLotuses />
      <HeroSection
        chips={<TopicChips onSuggestionTap={handleSearchNavigation} />}
      >
        <SearchBar autoFocus onSearch={handleSearchNavigation} onVoiceResult={handleSearchNavigation} />
        <DailyShloka onShlokaClick={handleSearchNavigation} />
      </HeroSection>
    </>
  );
}
