import { useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

type Creative = {
  id: string;
  slot_id: string;
  title: string;
  body: string | null;
  image_url: string | null;
  target_url: string;
  country_tier: "T1" | "T2" | "T3" | "ALL";
  country_codes: string[];
  weight: number;
};

interface AdSlotProps {
  slug: string;
  className?: string;
  /** Rotate to next creative every N ms. 0 = no rotation. */
  rotateMs?: number;
}

const SESSION_KEY = "fa_session_id";
const getSession = () => {
  try { return sessionStorage.getItem(SESSION_KEY); } catch { return null; }
};

/** Weighted random pick */
const pickWeighted = (list: Creative[]) => {
  const total = list.reduce((s, c) => s + Math.max(1, c.weight), 0);
  let r = Math.random() * total;
  for (const c of list) {
    r -= Math.max(1, c.weight);
    if (r <= 0) return c;
  }
  return list[0];
};

const AdSlot = ({ slug, className, rotateMs = 15000 }: AdSlotProps) => {
  const [slotId, setSlotId] = useState<string | null>(null);
  const [pool, setPool] = useState<Creative[]>([]);
  const [current, setCurrent] = useState<Creative | null>(null);
  const loggedRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data: slot } = await (supabase as any)
        .from("ad_slots").select("id").eq("slug", slug).eq("is_active", true).maybeSingle();
      if (!slot || cancelled) return;
      setSlotId(slot.id);
      const { data: creatives } = await (supabase as any)
        .from("ad_creatives").select("*")
        .eq("slot_id", slot.id).eq("is_active", true);
      if (cancelled || !creatives?.length) return;
      setPool(creatives);
      setCurrent(pickWeighted(creatives));
    })();
    return () => { cancelled = true; };
  }, [slug]);

  // Rotator
  useEffect(() => {
    if (!rotateMs || pool.length < 2) return;
    const id = setInterval(() => setCurrent(pickWeighted(pool)), rotateMs);
    return () => clearInterval(id);
  }, [pool, rotateMs]);

  // Log impression (once per creative per mount)
  useEffect(() => {
    if (!current || !slotId) return;
    if (loggedRef.current.has(current.id)) return;
    loggedRef.current.add(current.id);
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      await (supabase as any).from("ad_events").insert({
        creative_id: current.id,
        slot_id: slotId,
        event_type: "impression",
        viewer_id: user?.id ?? null,
        session_id: getSession(),
        path: window.location.pathname,
      });
    })();
  }, [current, slotId]);

  const onClick = async () => {
    if (!current || !slotId) return;
    const { data: { user } } = await supabase.auth.getUser();
    (supabase as any).from("ad_events").insert({
      creative_id: current.id,
      slot_id: slotId,
      event_type: "click",
      viewer_id: user?.id ?? null,
      session_id: getSession(),
      path: window.location.pathname,
    }).then(() => {});
    window.open(current.target_url, "_blank", "noopener,noreferrer");
  };

  if (!current) return null;
  return (
    <aside
      aria-label="Sponsored"
      className={`relative overflow-hidden rounded-xl border border-border bg-card/70 backdrop-blur shadow-sm hover:shadow-md transition-all group ${className ?? ""}`}
    >
      <span className="absolute top-2 right-2 z-10 text-[10px] uppercase tracking-wide px-2 py-0.5 rounded bg-background/80 text-muted-foreground border border-border">
        Sponsored
      </span>
      <button type="button" onClick={onClick} className="block w-full text-left">
        {current.image_url && (
          <div className="aspect-[4/1] md:aspect-[6/1] w-full overflow-hidden bg-muted">
            <img src={current.image_url} alt="" loading="lazy"
              className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-500" />
          </div>
        )}
        <div className="p-3">
          <p className="font-semibold text-sm leading-tight">{current.title}</p>
          {current.body && <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{current.body}</p>}
        </div>
      </button>
    </aside>
  );
};

export default AdSlot;
