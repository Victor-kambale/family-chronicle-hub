import { useEffect, useRef, useState } from "react";
import { Play, Pause, Volume2, VolumeX, Eye, Maximize2, Loader2, AlertTriangle } from "lucide-react";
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
  autoLoop = false,
}: VideoPlayerProps) => {
  const ref = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(true);
  const [views, setViews] = useState(initialViews);
  const [progress, setProgress] = useState(0);
  const [counted, setCounted] = useState(false);
  const [loading, setLoading] = useState(true);
  const [errored, setErrored] = useState(false);
  const [showOverlay, setShowOverlay] = useState(true);

  // Try autoplay when in viewport — silently fall back to overlay if blocked
  useEffect(() => {
    const el = ref.current;
    if (!el || !autoLoop) return;
    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          el.play()
            .then(() => { setPlaying(true); setShowOverlay(false); })
            .catch(() => { setPlaying(false); setShowOverlay(true); });
        } else {
          el.pause();
          setPlaying(false);
        }
      },
      { threshold: 0.4 }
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
      try {
        const { data: { user } } = await supabase.auth.getUser();
        // Only log views for real (UUID) video ids
        if (/^[0-9a-f-]{36}$/i.test(videoId)) {
          await (supabase as any).from("video_views").insert({
            video_id: videoId,
            viewer_id: user?.id ?? null,
          });
        }
      } catch { /* swallow */ }
    }
  };

  const toggle = () => {
    const el = ref.current;
    if (!el) return;
    if (el.paused) {
      el.play().then(() => { setPlaying(true); setShowOverlay(false); }).catch(() => setErrored(true));
    } else {
      el.pause();
      setPlaying(false);
    }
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
        preload="metadata"
        onTimeUpdate={handleTime}
        onLoadedData={() => { setLoading(false); setErrored(false); }}
        onCanPlay={() => { setLoading(false); setErrored(false); }}
        onError={() => { setErrored(true); setLoading(false); }}
        onClick={toggle}
        className="w-full aspect-video object-cover cursor-pointer bg-black"
      />

      {/* Big tap-to-play overlay (autoplay often blocked on mobile/Safari) */}
      {showOverlay && !errored && (
        <button
          onClick={toggle}
          aria-label="Play video"
          className="absolute inset-0 flex items-center justify-center bg-gradient-to-t from-black/60 via-black/20 to-black/40 transition-opacity hover:from-black/70"
        >
          <span className="h-16 w-16 rounded-full bg-amber-400/90 text-black flex items-center justify-center shadow-2xl shadow-amber-500/40 hover:scale-110 transition-transform glow-pulse">
            {loading ? <Loader2 className="h-7 w-7 animate-spin" /> : <Play className="h-8 w-8 ml-1" fill="currentColor" />}
          </span>
        </button>
      )}

      {/* Error state */}
      {errored && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/85 text-amber-200 text-xs text-center p-4">
          <AlertTriangle className="h-6 w-6" />
          <span>Video unavailable.</span>
          <button
            onClick={() => {
              setErrored(false); setLoading(true);
              const el = ref.current; if (el) { el.load(); }
            }}
            className="px-3 py-1.5 rounded-full bg-amber-400/90 text-black text-[11px] font-bold hover:scale-105 transition-transform"
          >
            Retry
          </button>
        </div>
      )}

      {/* Views badge */}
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
            <button onClick={toggle} aria-label={playing ? "Pause" : "Play"}
              className="p-2 rounded-full bg-white/10 hover:bg-amber-400/30 backdrop-blur-md transition-colors">
              {playing ? <Pause className="h-4 w-4 text-white" /> : <Play className="h-4 w-4 text-white" />}
            </button>
            <button onClick={() => { setMuted((m) => !m); if (ref.current) ref.current.muted = !ref.current.muted; }}
              aria-label={muted ? "Unmute" : "Mute"}
              className="p-2 rounded-full bg-white/10 hover:bg-amber-400/30 backdrop-blur-md transition-colors">
              {muted ? <VolumeX className="h-4 w-4 text-white" /> : <Volume2 className="h-4 w-4 text-white" />}
            </button>
            <button onClick={() => ref.current?.requestFullscreen()} aria-label="Fullscreen"
              className="p-2 rounded-full bg-white/10 hover:bg-amber-400/30 backdrop-blur-md transition-colors">
              <Maximize2 className="h-4 w-4 text-white" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default VideoPlayer;
