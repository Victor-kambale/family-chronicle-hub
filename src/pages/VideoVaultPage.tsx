import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Video as VideoIcon, Sparkles, Flame, Globe2, UserCircle2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import VideoPlayer from "@/components/VideoPlayer";
import CreatorUploadDialog from "@/components/CreatorUploadDialog";
import { Badge } from "@/components/ui/badge";
import AdSlot from "@/components/ads/AdSlot";
import CommentsPanel from "@/components/social/CommentsPanel";
import FollowButton from "@/components/social/FollowButton";
import LikeButton from "@/components/social/LikeButton";

interface VideoRow {
  id: string;
  title: string;
  description: string | null;
  storage_path: string;
  thumbnail_path: string | null;
  view_count: number;
  creator_id: string;
  created_at: string;
  is_published?: boolean;
}

// Real, reliably-hosted sample videos (Google's public gtv-videos-bucket + posters via Unsplash)
const SAMPLE_VIDEOS = [
  {
    id: "sample-1",
    title: "Family Reunion 2026 — Highlights",
    creator: "heritage",
    src: "https://storage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4",
    poster: "https://images.unsplash.com/photo-1529156069898-49953e39b3ac?w=1200&q=80&auto=format&fit=crop",
    views: 12453,
  },
  {
    id: "sample-2",
    title: "Heritage Stories — Grandma's Recipes",
    creator: "kitchen",
    src: "https://storage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4",
    poster: "https://images.unsplash.com/photo-1511795409834-ef04bbd61622?w=1200&q=80&auto=format&fit=crop",
    views: 8921,
  },
  {
    id: "sample-3",
    title: "Wedding Day Cinematic Reel",
    creator: "cinema",
    src: "https://storage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4",
    poster: "https://images.unsplash.com/photo-1519741497674-611481863552?w=1200&q=80&auto=format&fit=crop",
    views: 24102,
  },
  {
    id: "sample-4",
    title: "Kids First Birthday Compilation",
    creator: "family",
    src: "https://storage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4",
    poster: "https://images.unsplash.com/photo-1530103862676-de8c9debad1d?w=1200&q=80&auto=format&fit=crop",
    views: 5611,
  },
];

const VideoVaultPage = () => {
  const { user } = useAuth();
  const [videos, setVideos] = useState<VideoRow[]>([]);
  const [myVideos, setMyVideos] = useState<VideoRow[]>([]);
  const [signedUrls, setSignedUrls] = useState<Record<string, string>>({});

  const load = async () => {
    const { data } = await (supabase as any)
      .from("creator_videos")
      .select("*")
      .eq("is_published", true)
      .order("created_at", { ascending: false })
      .limit(48);
    setVideos((data as VideoRow[]) ?? []);

    if (user) {
      const { data: mine } = await (supabase as any)
        .from("creator_videos")
        .select("*")
        .eq("creator_id", user.id)
        .order("created_at", { ascending: false })
        .limit(24);
      setMyVideos((mine as VideoRow[]) ?? []);
    } else {
      setMyVideos([]);
    }
  };

  useEffect(() => { load(); /* eslint-disable-next-line */ }, [user?.id]);

  useEffect(() => {
    (async () => {
      const all = [...videos, ...myVideos];
      const next: Record<string, string> = {};
      for (const v of all) {
        if (next[v.id]) continue;
        const { data } = await (supabase as any).storage
          .from("creator-videos")
          .createSignedUrl(v.storage_path, 60 * 60);
        if (data?.signedUrl) next[v.id] = data.signedUrl;
      }
      setSignedUrls(next);
    })();
  }, [videos, myVideos]);

  return (
    <div className="space-y-8">
      {/* Hero */}
      <div className="relative overflow-hidden rounded-3xl glass-dark p-8 md:p-12 glow-anim">
        <div className="absolute -top-32 -right-20 w-96 h-96 rounded-full bg-amber-500/30 blur-3xl float-anim pointer-events-none" />
        <div className="absolute -bottom-24 left-1/3 w-72 h-72 rounded-full bg-yellow-300/15 blur-3xl pointer-events-none" />
        <div className="relative max-w-3xl">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full glass-gold mb-4">
            <Flame className="h-3.5 w-3.5 text-amber-300" />
            <span className="text-xs uppercase tracking-widest text-amber-100 font-bold">Video Vault</span>
          </div>
          <h1 className="font-display text-4xl md:text-6xl font-black leading-tight">
            <span className="gradient-gold-pan">Premium stories.</span>
            <br />
            <span className="text-white">Real earnings.</span>
          </h1>
          <p className="mt-4 text-white/70 text-base md:text-lg max-w-xl">
            Upload heritage videos, family moments, and cinematic memories. Every play credits your wallet instantly.
          </p>
          <div className="mt-6 flex items-center gap-3">
            <CreatorUploadDialog onUploaded={load} />
            <div className="hidden md:flex items-center gap-1.5 text-xs text-amber-200/60">
              <Globe2 className="h-3.5 w-3.5" /> Global CDN delivery
            </div>
          </div>
        </div>


        {/* ticker */}
        <div className="relative mt-10 overflow-hidden">
          <div className="ticker-track flex gap-8 whitespace-nowrap text-amber-200/40 font-display text-sm uppercase tracking-widest">
            {Array.from({ length: 2 }).map((_, i) => (
              <div key={i} className="flex gap-8">
                <span>Heritage</span><span>•</span><span>Reunions</span><span>•</span>
                <span>Weddings</span><span>•</span><span>Recipes</span><span>•</span>
                <span>Memorials</span><span>•</span><span>Anniversaries</span><span>•</span>
                <span>Travel</span><span>•</span><span>Birthdays</span><span>•</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <AdSlot slug="video-vault-side" className="max-w-2xl" />


      {/* Featured grid */}
      <div>
        <div className="flex items-end justify-between mb-4">
          <h2 className="font-display text-2xl font-bold text-foreground flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-amber-500" /> Featured
          </h2>
          <span className="text-xs text-muted-foreground">Auto-play loop on scroll</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {SAMPLE_VIDEOS.map((v, i) => (
            <motion.div
              key={v.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.08 }}
            >
              <VideoPlayer
                videoId={v.id}
                src={v.src}
                poster={v.poster}
                title={v.title}
                creator={v.creator}
                initialViews={v.views}
              />
            </motion.div>
          ))}
        </div>
      </div>

      {/* My uploads */}
      {user && myVideos.length > 0 && (
        <div>
          <div className="flex items-end justify-between mb-4">
            <h2 className="font-display text-2xl font-bold text-foreground flex items-center gap-2">
              <UserCircle2 className="h-5 w-5 text-amber-500" /> My uploads
            </h2>
            <span className="text-xs text-muted-foreground">{myVideos.length} video{myVideos.length === 1 ? "" : "s"}</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {myVideos.map((v) => (
              <div key={v.id} className="space-y-2">
                <VideoPlayer
                  videoId={v.id}
                  src={signedUrls[v.id] ?? ""}
                  title={v.title}
                  initialViews={v.view_count}
                />
                <div className="flex items-center justify-between px-1">
                  <Badge variant={v.is_published ? "default" : "secondary"} className="text-[10px]">
                    {v.is_published ? "Live" : "Hidden"}
                  </Badge>
                  <span className="text-[11px] text-muted-foreground font-mono">{v.view_count.toLocaleString()} views</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Creator uploads */}
      {videos.length > 0 && (
        <div>
          <h2 className="font-display text-2xl font-bold text-foreground mb-4 flex items-center gap-2">
            <VideoIcon className="h-5 w-5 text-amber-500" /> Community uploads
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {videos.map((v, i) => (
              <motion.div
                key={v.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.05 }}
                className="space-y-2"
              >
                <VideoPlayer
                  videoId={v.id}
                  src={signedUrls[v.id] ?? ""}
                  title={v.title}
                  initialViews={v.view_count}
                />
                <div className="flex items-center justify-between px-1 gap-2">
                  <FollowButton targetUserId={v.creator_id} />
                  <div className="flex items-center gap-2">
                    <LikeButton videoId={v.id} />
                    <span className="text-[11px] text-muted-foreground font-mono">{v.view_count.toLocaleString()} views</span>
                  </div>
                </div>
                <CommentsPanel videoId={v.id} compact />
              </motion.div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default VideoVaultPage;
