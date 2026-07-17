import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Heart, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

interface Props {
  videoId: string;
  className?: string;
}

export default function LikeButton({ videoId, className }: Props) {
  const { user } = useAuth();
  const [count, setCount] = useState<number>(0);
  const [liked, setLiked] = useState(false);
  const [loading, setLoading] = useState(false);

  const load = async () => {
    const { count: c } = await (supabase as any)
      .from("video_likes")
      .select("id", { count: "exact", head: true })
      .eq("video_id", videoId);
    setCount(c ?? 0);
    if (user) {
      const { data } = await (supabase as any)
        .from("video_likes")
        .select("id")
        .eq("video_id", videoId)
        .eq("user_id", user.id)
        .maybeSingle();
      setLiked(!!data);
    }
  };

  useEffect(() => {
    load();
    const ch = (supabase as any)
      .channel(`likes-${videoId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "video_likes", filter: `video_id=eq.${videoId}` },
        () => load()
      )
      .subscribe();
    return () => { (supabase as any).removeChannel(ch); };
    // eslint-disable-next-line
  }, [videoId, user?.id]);

  const toggle = async () => {
    if (!user) return toast.error("Sign in to like videos");
    setLoading(true);
    if (liked) {
      const { error } = await (supabase as any)
        .from("video_likes").delete().eq("video_id", videoId).eq("user_id", user.id);
      if (error) toast.error(error.message); else setLiked(false);
    } else {
      const { error } = await (supabase as any)
        .from("video_likes").insert({ video_id: videoId, user_id: user.id });
      if (error) toast.error(error.message); else setLiked(true);
    }
    setLoading(false);
  };

  return (
    <button
      onClick={toggle}
      disabled={loading}
      aria-pressed={liked}
      aria-label={liked ? "Unlike video" : "Like video"}
      className={cn(
        "inline-flex items-center gap-1.5 text-xs font-medium rounded-full px-2.5 py-1 border transition-all",
        liked
          ? "bg-rose-500/10 border-rose-500/40 text-rose-500 hover:bg-rose-500/20"
          : "border-border/60 text-muted-foreground hover:text-foreground hover:border-foreground/40",
        className
      )}
    >
      {loading ? (
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
      ) : (
        <Heart className={cn("h-3.5 w-3.5 transition-transform", liked && "fill-current scale-110")} />
      )}
      <span>{count}</span>
    </button>
  );
}
