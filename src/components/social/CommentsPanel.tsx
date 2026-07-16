import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { MessageSquare, Trash2, Loader2 } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { toast } from "sonner";

interface CommentRow {
  id: string;
  video_id: string;
  author_id: string;
  body: string;
  created_at: string;
  author_email?: string | null;
}

interface Props {
  videoId: string;
  compact?: boolean;
}

export default function CommentsPanel({ videoId, compact }: Props) {
  const { user } = useAuth();
  const [items, setItems] = useState<CommentRow[]>([]);
  const [body, setBody] = useState("");
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [open, setOpen] = useState(!compact);

  const load = async () => {
    setLoading(true);
    const { data: comments } = await (supabase as any)
      .from("video_comments")
      .select("id, video_id, author_id, body, created_at")
      .eq("video_id", videoId)
      .order("created_at", { ascending: false })
      .limit(100);
    const rows = (comments as CommentRow[]) ?? [];
    // hydrate author emails
    const ids = Array.from(new Set(rows.map((r) => r.author_id)));
    if (ids.length) {
      const { data: profs } = await (supabase as any)
        .from("profiles")
        .select("user_id, full_name")
        .in("user_id", ids);
      const map = new Map<string, string>();
      (profs ?? []).forEach((p: any) => map.set(p.user_id, p.full_name));
      rows.forEach((r) => (r.author_email = map.get(r.author_id) ?? "Member"));
    }
    setItems(rows);
    setLoading(false);
  };

  useEffect(() => { if (open) load(); /* eslint-disable-next-line */ }, [videoId, open]);

  const submit = async () => {
    if (!user) return toast.error("Sign in to comment");
    const trimmed = body.trim();
    if (trimmed.length < 1) return;
    setSending(true);
    const { error } = await (supabase as any)
      .from("video_comments")
      .insert({ video_id: videoId, author_id: user.id, body: trimmed });
    setSending(false);
    if (error) return toast.error(error.message);
    setBody("");
    load();
  };

  const remove = async (id: string) => {
    const { error } = await (supabase as any).from("video_comments").delete().eq("id", id);
    if (error) return toast.error(error.message);
    setItems((prev) => prev.filter((c) => c.id !== id));
  };

  if (compact && !open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition"
      >
        <MessageSquare className="h-3.5 w-3.5" /> Comments
      </button>
    );
  }

  return (
    <div className="rounded-xl border border-border/60 bg-card/60 backdrop-blur p-3 space-y-3">
      <div className="flex items-center gap-2 text-sm font-semibold">
        <MessageSquare className="h-4 w-4 text-amber-500" /> Comments
        {loading && <Loader2 className="h-3 w-3 animate-spin text-muted-foreground" />}
      </div>

      {user ? (
        <div className="flex gap-2">
          <Textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Share a thought…"
            className="min-h-[60px] text-sm"
            maxLength={2000}
          />
          <Button onClick={submit} disabled={sending || !body.trim()} size="sm" className="self-end">
            {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Post"}
          </Button>
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">Sign in to leave a comment.</p>
      )}

      <ul className="space-y-2 max-h-72 overflow-y-auto pr-1">
        {items.map((c) => (
          <li key={c.id} className="text-sm p-2 rounded-lg bg-background/60 border border-border/40">
            <div className="flex items-center justify-between gap-2 mb-0.5">
              <span className="text-xs font-medium text-amber-600 dark:text-amber-400">
                {c.author_email ?? "Member"}
              </span>
              <div className="flex items-center gap-2">
                <span className="text-[10px] text-muted-foreground">
                  {formatDistanceToNow(new Date(c.created_at), { addSuffix: true })}
                </span>
                {user?.id === c.author_id && (
                  <button
                    onClick={() => remove(c.id)}
                    className="text-muted-foreground hover:text-destructive"
                    aria-label="Delete comment"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                )}
              </div>
            </div>
            <p className="whitespace-pre-wrap text-foreground/90 text-sm">{c.body}</p>
          </li>
        ))}
        {!loading && items.length === 0 && (
          <li className="text-xs text-muted-foreground text-center py-4">Be the first to comment.</li>
        )}
      </ul>
    </div>
  );
}
