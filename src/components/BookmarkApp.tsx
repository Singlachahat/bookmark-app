"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import type { Bookmark } from "@/types/bookmark";
import { createClient } from "@/lib/supabase/client";

const BOOKMARK_COLUMNS = "id,user_id,url,title,created_at" as const;

function setRealtimeAuth(
  client: ReturnType<typeof createClient>,
  token: string,
) {
  (client.realtime as unknown as { setAuth?: (t: string) => void }).setAuth?.(token);
}

type BookmarkAppProps = {
  userId: string;
};

export function BookmarkApp({ userId }: BookmarkAppProps) {
  const supabase = useMemo(() => createClient(), []);
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);

  const [bookmarks, setBookmarks] = useState<Bookmark[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");
  const [error, setError] = useState<string | null>(null);

  const loadBookmarks = useCallback(async () => {
    setError(null);
    const { data, error: loadError } = await supabase
      .from("bookmarks")
      .select(BOOKMARK_COLUMNS)
      .order("created_at", { ascending: false });
    if (loadError) {
      setError(loadError.message);
      return;
    }
    setBookmarks((data ?? []) as Bookmark[]);
  }, [supabase]);

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        if (session?.access_token) {
          setRealtimeAuth(supabase, session.access_token);
        }
      },
    );
    return () => subscription.unsubscribe();
  }, [supabase]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    loadBookmarks().finally(() => {
      if (!cancelled) setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [userId, loadBookmarks]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.access_token) {
        setRealtimeAuth(supabase, session.access_token);
      }
      if (cancelled) return;
      const channel = supabase
        .channel(`bookmarks:${userId}`)
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "bookmarks",
            filter: `user_id=eq.${userId}`,
          },
          (payload) => {
            setBookmarks((current) => {
              if (payload.eventType === "INSERT") {
                const row = payload.new as Bookmark;
                if (current.some((b) => b.id === row.id)) return current;
                return [row, ...current];
              }
              if (payload.eventType === "DELETE") {
                const { id } = payload.old as Pick<Bookmark, "id">;
                return current.filter((b) => b.id !== id);
              }
              if (payload.eventType === "UPDATE") {
                const row = payload.new as Bookmark;
                return current.map((b) => (b.id === row.id ? row : b));
              }
              return current;
            });
          },
        )
        .subscribe();
      if (!cancelled) channelRef.current = channel;
    })();
    return () => {
      cancelled = true;
      const ch = channelRef.current;
      if (ch) supabase.removeChannel(ch);
      channelRef.current = null;
    };
  }, [supabase, userId]);

  async function addBookmark(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const trimmedTitle = title.trim();
    const trimmedUrl = url.trim();
    if (!trimmedTitle || !trimmedUrl) {
      setError("Please provide both a title and a URL.");
      return;
    }
    setSubmitting(true);
    try {
      const { data, error: insertError } = await supabase
        .from("bookmarks")
        .insert({
          user_id: userId,
          title: trimmedTitle,
          url: trimmedUrl,
        })
        .select(BOOKMARK_COLUMNS)
        .single();
      if (insertError) {
        setError(insertError.message);
        return;
      }
      setTitle("");
      setUrl("");
      if (data) {
        const row = data as Bookmark;
        setBookmarks((current) =>
          current.some((b) => b.id === row.id) ? current : [row, ...current],
        );
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function deleteBookmark(id: string) {
    setError(null);
    const { error: deleteError } = await supabase
      .from("bookmarks")
      .delete()
      .eq("id", id);
    if (deleteError) {
      setError(deleteError.message);
      return;
    }
    setBookmarks((current) => current.filter((b) => b.id !== id));
  }

  const inputClass =
    "h-10 rounded-xl border border-zinc-800 bg-zinc-950 px-3 text-zinc-50 placeholder:text-zinc-500 outline-none focus:border-zinc-500";

  return (
    <section className="mt-8">
      <form onSubmit={addBookmark} className="grid gap-3">
        <div className="grid gap-2 sm:grid-cols-2">
          <label className="grid gap-1 text-sm">
            <span className="text-zinc-300">Title</span>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Example: Supabase docs"
              className={inputClass}
            />
          </label>
          <label className="grid gap-1 text-sm">
            <span className="text-zinc-300">URL</span>
            <input
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://supabase.com/docs"
              className={inputClass}
            />
          </label>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex h-10 items-center justify-center rounded-xl bg-white px-4 text-sm font-medium text-zinc-950 hover:bg-zinc-200 disabled:opacity-50"
          >
            {submitting ? "Adding..." : "Add bookmark"}
          </button>
          {error && <p className="text-sm text-red-400">{error}</p>}
        </div>
      </form>

      <div className="mt-8">
        <h2 className="text-sm font-semibold text-zinc-100">Your bookmarks</h2>
        {loading ? (
          <p className="mt-3 text-sm text-zinc-400">Loading…</p>
        ) : bookmarks.length === 0 ? (
          <p className="mt-3 text-sm text-zinc-400">
            No bookmarks yet. Add your first one above.
          </p>
        ) : (
          <ul className="mt-3 grid gap-2">
            {bookmarks.map((b) => (
              <li
                key={b.id}
                className="flex items-center justify-between gap-4 rounded-2xl border border-zinc-800 bg-zinc-950/40 px-4 py-3"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-zinc-50">
                    {b.title}
                  </p>
                  <a
                    href={b.url}
                    target="_blank"
                    rel="noreferrer"
                    className="truncate text-sm text-zinc-400 hover:text-zinc-200 hover:underline"
                  >
                    {b.url}
                  </a>
                </div>
                <button
                  type="button"
                  onClick={() => deleteBookmark(b.id)}
                  className="shrink-0 rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-zinc-200 hover:bg-zinc-900"
                >
                  Delete
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
