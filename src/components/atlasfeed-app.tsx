"use client";

import { useCallback, useEffect, useState } from "react";
import { LoaderCircle } from "lucide-react";
import { ApiError, apiRequest } from "@/components/api";
import { AuthScreen } from "@/components/auth-screen";
import { Workspace } from "@/components/workspace";
import type { AppSnapshot } from "@/lib/types";

export type MutationRunner = (
  path: string,
  init: RequestInit,
  successMessage?: string,
) => Promise<boolean>;

export function AtlasFeedApp(): React.ReactElement {
  const [snapshot, setSnapshot] = useState<AppSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [authenticated, setAuthenticated] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [toast, setToast] = useState<{ message: string; tone: "success" | "error" } | null>(
    null,
  );

  const loadSnapshot = useCallback(async () => {
    try {
      const data = await apiRequest<AppSnapshot>("/api/app", { cache: "no-store" });
      setSnapshot(data);
      setAuthenticated(true);
      setLoadError("");
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        setSnapshot(null);
        setAuthenticated(false);
        setLoadError("");
        return;
      }
      setLoadError(error instanceof Error ? error.message : "Unable to load the workspace.");
      throw error;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSnapshot().catch(() => undefined);
  }, [loadSnapshot]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const runMutation: MutationRunner = useCallback(
    async (path, init, successMessage) => {
      try {
        await apiRequest(path, init);
        await loadSnapshot();
        if (successMessage) setToast({ message: successMessage, tone: "success" });
        return true;
      } catch (error) {
        setToast({
          message: error instanceof Error ? error.message : "The request could not be completed.",
          tone: "error",
        });
        return false;
      }
    },
    [loadSnapshot],
  );

  async function logout(): Promise<void> {
    await apiRequest("/api/auth/logout", { method: "POST" });
    setSnapshot(null);
    setAuthenticated(false);
  }

  if (loading) {
    return (
      <main className="loading-screen" aria-label="Loading AtlasFeed">
        <div className="brand-mark brand-mark-large" aria-hidden="true">
          <span>AF</span>
        </div>
        <LoaderCircle className="spin" size={20} />
      </main>
    );
  }

  if (!authenticated || !snapshot) {
    if (loadError) {
      return (
        <main className="loading-screen load-error-screen">
          <div className="brand-mark brand-mark-large"><span>AF</span></div>
          <div><strong>Workspace unavailable</strong><p>{loadError}</p></div>
          <button className="button button-secondary" onClick={() => void loadSnapshot().catch(() => undefined)}>
            Try again
          </button>
        </main>
      );
    }
    return <AuthScreen onAuthenticated={loadSnapshot} />;
  }

  return (
    <>
      <Workspace
        snapshot={snapshot}
        onMutate={runMutation}
        onRefresh={loadSnapshot}
        onLogout={logout}
      />
      {toast ? (
        <div className={`toast toast-${toast.tone}`} role="status">
          <span className="toast-indicator" />
          {toast.message}
        </div>
      ) : null}
    </>
  );
}
