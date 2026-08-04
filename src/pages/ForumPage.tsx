import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/hooks/use-toast";
import {
  MessagesSquare, Loader2, ArrowLeft, Pin, Lock, Plus, Send,
  Trash2, MessageCircle, Search,
} from "lucide-react";

type Board = {
  id: string; slug: string; title: string; description: string | null; sort_order: number;
};
type Thread = {
  id: string; board_id: string; author_id: string; title: string; body: string;
  is_pinned: boolean; is_locked: boolean; reply_count: number;
  last_activity_at: string; created_at: string;
};
type Reply = {
  id: string; thread_id: string; author_id: string; body: string; created_at: string;
};

const fmt = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });

const ForumPage = () => {
  const { user, isAdmin } = useAuth();
  const [params, setParams] = useSearchParams();
  const boardSlug = params.get("board");
  const threadId = params.get("thread");

  const [boards, setBoards] = useState<Board[]>([]);
  const [threads, setThreads] = useState<Thread[]>([]);
  const [replies, setReplies] = useState<Reply[]>([]);
  const [names, setNames] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [q, setQ] = useState("");
  const [composing, setComposing] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newBody, setNewBody] = useState("");
  const [replyBody, setReplyBody] = useState("");

  const board = useMemo(() => boards.find((b) => b.slug === boardSlug) ?? null, [boards, boardSlug]);
  const thread = useMemo(() => threads.find((t) => t.id === threadId) ?? null, [threads, threadId]);

  const loadNames = useCallback(async (ids: string[]) => {
    const missing = Array.from(new Set(ids)).filter((id) => id && !names[id]);
    if (missing.length === 0) return;
    const { data } = await supabase
      .from("profiles")
      .select("user_id, full_name, email")
      .in("user_id", missing);
    if (data) {
      setNames((prev) => {
        const next = { ...prev };
        for (const p of data as { user_id: string; full_name: string | null; email: string }[]) {
          next[p.user_id] = p.full_name || p.email.split("@")[0];
        }
        return next;
      });
    }
  }, [names]);

  /* boards */
  useEffect(() => {
    (async () => {
      const { data, error } = await supabase
        .from("forum_boards")
        .select("id, slug, title, description, sort_order")
        .eq("is_active", true)
        .order("sort_order");
      if (error) toast({ title: "Could not load boards", description: error.message, variant: "destructive" });
      setBoards((data as Board[]) ?? []);
      setLoading(false);
    })();
  }, []);

  /* threads of the active board */
  const loadThreads = useCallback(async (bid: string) => {
    const { data } = await supabase
      .from("forum_threads")
      .select("*")
      .eq("board_id", bid)
      .order("is_pinned", { ascending: false })
      .order("last_activity_at", { ascending: false })
      .limit(100);
    const list = (data as Thread[]) ?? [];
    setThreads(list);
    loadNames(list.map((t) => t.author_id));
  }, [loadNames]);

  useEffect(() => {
    if (!board) { setThreads([]); return; }
    loadThreads(board.id);
  }, [board, loadThreads]);

  /* replies of the open thread */
  const loadReplies = useCallback(async (tid: string) => {
    const { data } = await supabase
      .from("forum_replies")
      .select("*")
      .eq("thread_id", tid)
      .order("created_at");
    const list = (data as Reply[]) ?? [];
    setReplies(list);
    loadNames(list.map((r) => r.author_id));
  }, [loadNames]);

  useEffect(() => {
    if (!threadId) { setReplies([]); return; }
    loadReplies(threadId);
    const ch = supabase
      .channel(`forum-thread-${threadId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "forum_replies", filter: `thread_id=eq.${threadId}` },
        () => loadReplies(threadId))
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [threadId, loadReplies]);

  const go = (next: { board?: string | null; thread?: string | null }) => {
    const p = new URLSearchParams(params);
    if ("board" in next) next.board ? p.set("board", next.board) : p.delete("board");
    if ("thread" in next) next.thread ? p.set("thread", next.thread) : p.delete("thread");
    setParams(p, { replace: false });
  };

  const createThread = async () => {
    if (!user || !board) return;
    if (!newTitle.trim() || !newBody.trim()) {
      toast({ title: "Add a title and a message", variant: "destructive" });
      return;
    }
    setBusy(true);
    const { data, error } = await supabase
      .from("forum_threads")
      .insert({ board_id: board.id, author_id: user.id, title: newTitle.trim(), body: newBody.trim() })
      .select("*")
      .single();
    setBusy(false);
    if (error) { toast({ title: "Could not post", description: error.message, variant: "destructive" }); return; }
    setNewTitle(""); setNewBody(""); setComposing(false);
    setThreads((prev) => [data as Thread, ...prev]);
    toast({ title: "Discussion started" });
    go({ thread: (data as Thread).id });
  };

  const postReply = async () => {
    if (!user || !thread) return;
    if (!replyBody.trim()) return;
    setBusy(true);
    const { error } = await supabase
      .from("forum_replies")
      .insert({ thread_id: thread.id, author_id: user.id, body: replyBody.trim() });
    setBusy(false);
    if (error) { toast({ title: "Could not reply", description: error.message, variant: "destructive" }); return; }
    setReplyBody("");
    loadReplies(thread.id);
    setThreads((prev) => prev.map((t) => t.id === thread.id
      ? { ...t, reply_count: t.reply_count + 1, last_activity_at: new Date().toISOString() } : t));
  };

  const toggleFlag = async (t: Thread, field: "is_pinned" | "is_locked") => {
    const { error } = await supabase.from("forum_threads").update({ [field]: !t[field] }).eq("id", t.id);
    if (error) { toast({ title: "Update failed", description: error.message, variant: "destructive" }); return; }
    setThreads((prev) => prev.map((x) => (x.id === t.id ? { ...x, [field]: !t[field] } : x)));
  };

  const removeThread = async (t: Thread) => {
    const { error } = await supabase.from("forum_threads").delete().eq("id", t.id);
    if (error) { toast({ title: "Delete failed", description: error.message, variant: "destructive" }); return; }
    setThreads((prev) => prev.filter((x) => x.id !== t.id));
    if (threadId === t.id) go({ thread: null });
    toast({ title: "Discussion removed" });
  };

  const removeReply = async (r: Reply) => {
    const { error } = await supabase.from("forum_replies").delete().eq("id", r.id);
    if (error) { toast({ title: "Delete failed", description: error.message, variant: "destructive" }); return; }
    setReplies((prev) => prev.filter((x) => x.id !== r.id));
  };

  const nameOf = (id: string) => names[id] ?? "Member";
  const initials = (id: string) => nameOf(id).slice(0, 2).toUpperCase();

  const visibleThreads = threads.filter((t) => {
    const s = q.trim().toLowerCase();
    return !s || `${t.title} ${t.body}`.toLowerCase().includes(s);
  });

  if (loading) {
    return <div className="flex justify-center py-16"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>;
  }

  return (
    <div className="space-y-4 sm:space-y-6 pb-4">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2 min-w-0">
          <span className="p-2 rounded-lg bg-primary/10 shrink-0">
            <MessagesSquare className="h-5 w-5 text-primary" />
          </span>
          <div className="min-w-0">
            <h1 className="font-display text-xl sm:text-2xl font-bold truncate">
              {thread ? thread.title : board ? board.title : "Discussions"}
            </h1>
            <p className="text-xs sm:text-sm text-muted-foreground truncate">
              {thread
                ? `${thread.reply_count} ${thread.reply_count === 1 ? "reply" : "replies"} · started ${fmt(thread.created_at)}`
                : board
                  ? board.description ?? "Family conversation"
                  : "Family discussion boards"}
            </p>
          </div>
        </div>

        {(board || thread) && (
          <Button
            variant="outline"
            size="sm"
            className="self-start"
            onClick={() => (thread ? go({ thread: null }) : go({ board: null }))}
          >
            <ArrowLeft className="h-4 w-4 mr-1" />
            {thread ? "Back to board" : "All boards"}
          </Button>
        )}
      </header>

      {/* ---------- Boards ---------- */}
      {!board && (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {boards.map((b) => (
            <li key={b.id}>
              <button
                onClick={() => go({ board: b.slug, thread: null })}
                className="w-full h-full text-left rounded-xl border border-border bg-card/80 backdrop-blur p-4 hover:border-primary/50 hover:shadow-elevated active:scale-[0.99] transition-all"
              >
                <div className="flex items-center gap-2 mb-2">
                  <span className="h-9 w-9 rounded-lg gradient-warm flex items-center justify-center shrink-0">
                    <MessageCircle className="h-4 w-4 text-primary-foreground" />
                  </span>
                  <h2 className="font-display text-base font-semibold truncate">{b.title}</h2>
                </div>
                <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">{b.description}</p>
              </button>
            </li>
          ))}
        </ul>
      )}

      {/* ---------- Thread list ---------- */}
      {board && !thread && (
        <div className="space-y-3">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search discussions"
                aria-label="Search discussions"
                className="pl-9"
              />
            </div>
            <Button size="sm" onClick={() => setComposing((v) => !v)} className="shrink-0">
              <Plus className="h-4 w-4 mr-1" /> New discussion
            </Button>
          </div>

          {composing && (
            <div className="rounded-xl border border-border bg-card/80 backdrop-blur p-3 sm:p-4 space-y-2">
              <Input
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Title"
                aria-label="Discussion title"
                maxLength={140}
              />
              <Textarea
                value={newBody}
                onChange={(e) => setNewBody(e.target.value)}
                placeholder="Share what's on your mind…"
                aria-label="Discussion message"
                rows={4}
              />
              <div className="flex gap-2 justify-end">
                <Button variant="ghost" size="sm" onClick={() => setComposing(false)}>Cancel</Button>
                <Button size="sm" onClick={createThread} disabled={busy}>
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <><Send className="h-4 w-4 mr-1" /> Post</>}
                </Button>
              </div>
            </div>
          )}

          {visibleThreads.length === 0 ? (
            <p className="text-sm text-muted-foreground py-10 text-center">
              No discussions here yet — start the first one.
            </p>
          ) : (
            <ul className="space-y-2.5">
              {visibleThreads.map((t) => (
                <li
                  key={t.id}
                  className="rounded-xl border border-border bg-card/80 backdrop-blur p-3 sm:p-4 hover:border-primary/40 transition-colors"
                >
                  <div className="flex items-start gap-3">
                    <div className="h-9 w-9 shrink-0 rounded-full gradient-warm flex items-center justify-center text-[11px] font-bold text-primary-foreground">
                      {initials(t.author_id)}
                    </div>
                    <button onClick={() => go({ thread: t.id })} className="min-w-0 flex-1 text-left">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {t.is_pinned && <Pin className="h-3.5 w-3.5 text-primary shrink-0" />}
                        {t.is_locked && <Lock className="h-3.5 w-3.5 text-muted-foreground shrink-0" />}
                        <p className="text-sm font-semibold truncate">{t.title}</p>
                      </div>
                      <p className="text-xs text-muted-foreground line-clamp-2 mt-0.5">{t.body}</p>
                      <p className="text-[11px] text-muted-foreground/80 mt-1">
                        {nameOf(t.author_id)} · {t.reply_count} {t.reply_count === 1 ? "reply" : "replies"} · {fmt(t.last_activity_at)}
                      </p>
                    </button>
                    {(isAdmin || t.author_id === user?.id) && (
                      <div className="flex flex-col sm:flex-row gap-1 shrink-0">
                        {isAdmin && (
                          <>
                            <Button variant="ghost" size="icon" className="h-8 w-8" aria-label={t.is_pinned ? "Unpin discussion" : "Pin discussion"} onClick={() => toggleFlag(t, "is_pinned")}>
                              <Pin className={`h-4 w-4 ${t.is_pinned ? "text-primary" : "text-muted-foreground"}`} />
                            </Button>
                            <Button variant="ghost" size="icon" className="h-8 w-8" aria-label={t.is_locked ? "Unlock discussion" : "Lock discussion"} onClick={() => toggleFlag(t, "is_locked")}>
                              <Lock className={`h-4 w-4 ${t.is_locked ? "text-primary" : "text-muted-foreground"}`} />
                            </Button>
                          </>
                        )}
                        <Button variant="ghost" size="icon" className="h-8 w-8" aria-label="Delete discussion" onClick={() => removeThread(t)}>
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </div>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* ---------- Thread detail ---------- */}
      {thread && (
        <div className="space-y-3">
          <article className="rounded-xl border border-border bg-card/80 backdrop-blur p-3 sm:p-5">
            <div className="flex items-center gap-3 mb-2">
              <div className="h-9 w-9 shrink-0 rounded-full gradient-warm flex items-center justify-center text-[11px] font-bold text-primary-foreground">
                {initials(thread.author_id)}
              </div>
              <div className="min-w-0">
                <p className="text-sm font-medium truncate">{nameOf(thread.author_id)}</p>
                <p className="text-[11px] text-muted-foreground">{fmt(thread.created_at)}</p>
              </div>
            </div>
            <p className="text-sm text-foreground/90 whitespace-pre-wrap break-words">{thread.body}</p>
          </article>

          <ul className="space-y-2.5">
            {replies.map((r) => (
              <li key={r.id} className="rounded-xl border border-border/70 bg-background/60 p-3 flex items-start gap-3">
                <div className="h-8 w-8 shrink-0 rounded-full bg-primary/10 flex items-center justify-center text-[10px] font-bold text-primary">
                  {initials(r.author_id)}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium truncate">
                    {nameOf(r.author_id)} <span className="text-muted-foreground font-normal">· {fmt(r.created_at)}</span>
                  </p>
                  <p className="text-sm text-foreground/90 whitespace-pre-wrap break-words mt-0.5">{r.body}</p>
                </div>
                {(isAdmin || r.author_id === user?.id) && (
                  <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0" aria-label="Delete reply" onClick={() => removeReply(r)}>
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                )}
              </li>
            ))}
          </ul>

          {thread.is_locked ? (
            <p className="text-xs text-muted-foreground flex items-center gap-1.5 py-3">
              <Lock className="h-3.5 w-3.5" /> This discussion is locked by a moderator.
            </p>
          ) : (
            <div className="sticky bottom-16 md:bottom-0 rounded-xl border border-border bg-card/95 backdrop-blur p-2.5 flex items-end gap-2">
              <Textarea
                value={replyBody}
                onChange={(e) => setReplyBody(e.target.value)}
                placeholder="Write a reply…"
                aria-label="Write a reply"
                rows={2}
                className="resize-none text-sm"
              />
              <Button size="icon" onClick={postReply} disabled={busy || !replyBody.trim()} aria-label="Send reply">
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default ForumPage;
