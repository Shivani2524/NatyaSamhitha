"use client";

import { Bookmark } from "lucide-react";
import { useAppStore, SavedItem } from "@/lib/store";
import { cn } from "@/lib/utils";
import { motion, AnimatePresence } from "framer-motion";

interface BookmarkButtonProps {
  item: Omit<SavedItem, "timestamp">;
  className?: string;
}

export function BookmarkButton({ item, className }: BookmarkButtonProps) {
  const { savedItems, toggleSavedItem } = useAppStore();
  const isSaved = savedItems.some((i) => i.id === item.id);

  const handleToggle = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isSaved) {
      alert("Already saved");
      return;
    }
    toggleSavedItem({
      ...item,
      timestamp: Date.now(),
      email: useAppStore.getState().userSettings.email,
    });
  };

  return (
    <motion.button
      whileHover={{ scale: 1.1 }}
      whileTap={{ scale: 0.9 }}
      onClick={handleToggle}
      className={cn(
        "p-1.5 rounded-full transition-all duration-200",
        isSaved 
          ? "text-[#F5C878] bg-[#F5C878]/10 shadow-[0_0_10px_rgba(245,200,120,0.2)]" 
          : "text-[var(--muted-foreground)]/50 hover:text-[#F5C878] hover:bg-[var(--accent)]/30",
        className
      )}
      title={isSaved ? "Remove from saved" : "Save this section"}
    >
      <Bookmark 
        className={cn("w-3.5 h-3.5 transition-all duration-300", isSaved && "fill-current")} 
      />
    </motion.button>
  );
}
