"use client";

import { useRouter } from "next/navigation";
import { HeroSection } from "@/components/hero/HeroSection";
import { SearchBar } from "@/components/search/SearchBar";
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

  const handleFocusNavigate = () => {
    // Navigate to an empty results page (chat mode) when user clicks the search bar
    const sessionId = Date.now().toString();
    router.push(`/results?sessionId=${sessionId}`);
  };

  return (
    <>
      <FallingLotuses />
      <HeroSection>
        <SearchBar
          onSearch={handleSearchNavigation}
          onVoiceResult={handleSearchNavigation}
          onInputFocus={handleFocusNavigate}
        />
      </HeroSection>
    </>
  );
}
