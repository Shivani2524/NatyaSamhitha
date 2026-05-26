"use client";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { isAdmin, type AdminRole } from "@/lib/permissions";

interface AdminUser {
  id: string;
  email: string;
  role: AdminRole;
  avatarUrl?: string;
}

export function useAdmin() {
  const [user, setUser] = useState<AdminUser | null>(null);
  const [token, setToken] = useState<string>("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const supabase = createClient();

    const mockDevUser = () => {
      setUser({
        id: "dev-mock-id",
        email: "keerthana@example.com",
        role: "super_admin",
        avatarUrl: undefined,
      });
      setToken("mock-dev-token");
    };

    async function getUser() {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        if (process.env.NODE_ENV === "development") {
          mockDevUser();
        } else {
          setUser(null);
        }
        setLoading(false);
        return;
      }

      const role = session.user.app_metadata?.role || "user";
      if (!isAdmin(role)) {
        if (process.env.NODE_ENV === "development") {
          mockDevUser();
        } else {
          setUser(null);
        }
        setLoading(false);
        return;
      }

      setUser({
        id: session.user.id,
        email: session.user.email || "",
        role: role as AdminRole,
        avatarUrl: session.user.user_metadata?.avatar_url,
      });
      setToken(session.access_token);
      setLoading(false);
    }

    getUser();

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session) {
        const role = session.user.app_metadata?.role || "user";
        if (isAdmin(role)) {
          setUser({
            id: session.user.id,
            email: session.user.email || "",
            role: role as AdminRole,
            avatarUrl: session.user.user_metadata?.avatar_url,
          });
          setToken(session.access_token);
        } else if (process.env.NODE_ENV === "development") {
          mockDevUser();
        } else {
          setUser(null);
          setToken("");
        }
      } else {
        if (process.env.NODE_ENV === "development") {
          mockDevUser();
        } else {
          setUser(null);
          setToken("");
        }
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  return { user, token, loading };
}
