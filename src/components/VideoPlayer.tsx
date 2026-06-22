import { useEffect, useRef, useState } from "react";
import { Play, Pause, Volume2, VolumeX, Eye, Maximize2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

interface VideoPlayerProps {
  videoId: string;
  src: string;
  poster?: string;
  title: string;
  creator?: string;
  initialViews?: number;
  autoLoop?: boolean;
}

const VideoPlayer = ({
  videoId,
  src,
  poster,
  title,
  creator,
  initialViews = 0,
  autoLoop = true,
}: VideoPlayerProps) => {
  const ref = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(true);
  const [views, setViews] = useState(initialViews);
  const [progress, setProgress] = useState(0);
  const [counted, setCounted] = useState(false);

  // Auto-play loop on intersection
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && autoLoop) {
          el.play().catch(() => {});
          setPlaying(true);
        } else {
          el.pause();
          setPlaying(false);
        }
      },
      { threshold: 0.5 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [autoLoop]);

  const handleTime = async () => {
    const el = ref.current;
    if (!el) return;
    setProgress((el.currentTime / (el.duration || 1)) * 100);
    if (!counted && el.currentTime > 2) {
      setCounted(true);
      setViews((v) => v + 1);
      const { data: { user } } = await supabase.auth.getUser();
      await (supabase as any).from("video_views").insert({
        video_id: videoId,
        viewer_id: user?.id ?? null,
      });
    }
  };

  const toggle = () => {
    const el = ref.current;
    if (!el) return;
    if (el.paused) { el.play(); setPlaying(true); }
    else { el.pause(); setPlaying(false); }
  };

  return (
    <div className="group relative rounded-2xl overflow-hidden glass-dark tilt-3d glow-anim">
      <div className="absolute inset-0 pointer-events-none shimmer-line opacity-40" />
      <video
        ref={ref}
        src={src}
        poster={poster}
        muted={muted}
        loop={autoLoop}
        playsInline
        onTimeUpdate={handleTime}
        onClick={toggle}
        className="w-full aspect-video object-cover cursor-pointer"
      />
      {/* Overlay info */}
      <div className="absolute top-3 right-3 flex items-center gap-2 px-3 py-1.5 rounded-full glass-gold backdrop-blur-md">
        <Eye className="h-3.5 w-3.5 text-amber-300" />
        <span className="text-xs font-bold text-amber-100 tabular-nums">{views.toLocaleString()}</span>
      </div>

      {/* Bottom controls */}
      <div className="absolute bottom-0 left-0 right-0 p-4 bg-gradient-to-t from-black/90 via-black/60 to-transparent">
        <div className="h-1 w-full bg-white/15 rounded-full overflow-hidden mb-3">
          <div
            className="h-full bg-gradient-to-r from-amber-400 to-yellow-200 transition-[width] duration-200"
            style={{ width: `${progress}%` }}
          />
        </div>
        <div className="flex items-center justify-between">
          <div className="min-w-0">
            <h3 className="font-display text-base font-bold text-white truncate">{title}</h3>
            {creator && <p className="text-xs text-amber-200/80 truncate">@{creator}</p>}
          </div>
          <div className="flex items-center gap-1.5">
            <button
              onClick={toggle}
              aria-label={playing ? "Pause" : "Play"}
              className="p-2 rounded-full bg-white/10 hover:bg-amber-400/30 backdrop-blur-md transition-colors"
            >
              {playing ? <Pause className="h-4 w-4 text-white" /> : <Play className="h-4 w-4 text-white" />}
            </button>
            <button
              onClick={() => setMuted((m) => !m)}
              aria-label={muted ? "Unmute" : "Mute"}
              className="p-2 rounded-full bg-white/10 hover:bg-amber-400/30 backdrop-blur-md transition-colors"
            >
              {muted ? <VolumeX className="h-4 w-4 text-white" /> : <Volume2 className="h-4 w-4 text-white" />}
            </button>
            <button
              onClick={() => ref.current?.requestFullscreen()}
              aria-label="Fullscreen"
              className="p-2 rounded-full bg-white/10 hover:bg-amber-400/30 backdrop-blur-md transition-colors"
            >
              <Maximize2 className="h-4 w-4 text-white" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default VideoPlayer;
