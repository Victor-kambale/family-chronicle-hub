import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Bookmark, BookmarkPlus, Trash2, Loader2, Users, User as UserIcon,
  Share2, Pin, PinOff, TrendingUp,
} from "lucide-react";
import { toast } from "sonner";
import { useNavigate } from "react-router-dom";

interface SavedView {
  id: string;
  user_id: string;
  name: string;
  query_string: string;
  is_shared: boolean;
  is_pinned: boolean;
  use_count: number;
  created_at: string;
  creator_email?: string | null;
}

interface SavedViewsProps {
  /** Logical page key, e.g. "transactions" */
  pageKey: string;
  /** Current URL query string (without the leading "?") to save when the user clicks Save */
  currentQuery: string;
  /** Base path to navigate to when applying a view, e.g. "/admin/transactions" */
  basePath: string;
}

const MAX_PINS = 2;

/**
 * Default smart presets seeded once per admin per page on first visit.
 */
const DEFAULT_PRESETS: Record<string, { name: string; query_string: string }[]> = {
  transactions: [
    { name: "Pending verification", query_string: "status=pending_verification" },
    {
      name: "Refunded this month",
      query_string: (() => {
        const d = new Date();
        const from = new Date(d.getFullYear(), d.getMonth(), 1).toISOString().slice(0, 10);
        return `status=refunded&from=${from}`;
      })(),
    },
    {
      name: "Failed last 7 days",
      query_string: (() => {
        const from = new Date(Date.now() - 7 * 86400000).toISOString().slice(0, 10);
        return `status=failed&from=${from}`;
      })(),
    },
  ],
};

const SavedViews = ({ pageKey, currentQuery, basePath }: SavedViewsProps) => {
  const navigate = useNavigate();
  const [views, setViews] = useState<SavedView[]>([]);
  const [loading, setLoading] = useState(false);
  const [name, setName] = useState("");
  const [shareNew, setShareNew] = useState(false);
  const [saving, setSaving] = useState(false);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const seededRef = useRef(false);

  const fetchViews = async () => {
    setLoading(true);
    const { data } = await supabase
      .from("admin_saved_views")
      .select("id, user_id, name, query_string, is_shared, is_pinned, use_count, created_at")
      .eq("page", pageKey)
      .order("use_count", { ascending: false })
      .order("created_at", { ascending: false });

    const rows = (data as SavedView[]) ?? [];

    // Hydrate creator emails for shared views (we already have our own)
    const sharedUserIds = Array.from(
      new Set(rows.filter((v) => v.is_shared).map((v) => v.user_id))
    );
    let emailMap: Record<string, string> = {};
    if (sharedUserIds.length > 0) {
      const { data: profiles } = await supabase
        .from("profiles")
        .select("user_id, email")
        .in("user_id", sharedUserIds);
      emailMap = Object.fromEntries((profiles ?? []).map((p) => [p.user_id, p.email]));
    }
    const enriched = rows.map((v) => ({ ...v, creator_email: emailMap[v.user_id] ?? null }));
    setViews(enriched);
    setLoading(false);
    return enriched;
  };

  // On mount: load views, then seed defaults once if this admin has none for this page
  useEffect(() => {
    let cancelled = false;
    const init = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (cancelled) return;
      setCurrentUserId(user?.id ?? null);

      const existing = await fetchViews();
      if (cancelled || seededRef.current || !user) return;

      const presets = DEFAULT_PRESETS[pageKey];
      const myViews = existing.filter((v) => v.user_id === user.id);
      if (presets && myViews.length === 0) {
        seededRef.current = true;
        const rows = presets.map((p) => ({
          user_id: user.id,
          page: pageKey,
          name: p.name,
          query_string: p.query_string,
          is_shared: false,
        }));
        const { error } = await supabase.from("admin_saved_views").insert(rows);
        if (!error) await fetchViews();
      }
    };
    init();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pageKey]);

  const handleSave = async () => {
    if (!name.trim()) {
      toast.error("Name your view first");
      return;
    }
    setSaving(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setSaving(false); return; }
    const { error } = await supabase.from("admin_saved_views").insert({
      user_id: user.id,
      page: pageKey,
      name: name.trim(),
      query_string: currentQuery,
      is_shared: shareNew,
    });
    if (error) {
      toast.error("Failed to save view");
    } else {
      toast.success(`Saved "${name.trim()}"${shareNew ? " — shared with team" : ""}`);
      setName("");
      setShareNew(false);
      await fetchViews();
    }
    setSaving(false);
  };

  const applyView = async (view: SavedView) => {
    // Optimistic local bump so the popover re-sorts immediately
    setViews((vs) =>
      [...vs]
        .map((v) => (v.id === view.id ? { ...v, use_count: v.use_count + 1 } : v))
        .sort((a, b) => b.use_count - a.use_count || +new Date(b.created_at) - +new Date(a.created_at))
    );
    // Fire-and-forget RPC bump
    supabase.rpc("increment_saved_view_usage", { _view_id: view.id }).then(() => {});
    navigate(`${basePath}${view.query_string ? `?${view.query_string}` : ""}`);
  };

  const handleDelete = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const { error } = await supabase.from("admin_saved_views").delete().eq("id", id);
    if (error) {
      toast.error("Failed to delete");
    } else {
      toast.success("View deleted");
      setViews((v) => v.filter((x) => x.id !== id));
    }
  };

  const handleToggleShare = async (view: SavedView, e: React.MouseEvent) => {
    e.stopPropagation();
    const next = !view.is_shared;
    const { error } = await supabase
      .from("admin_saved_views")
      .update({ is_shared: next })
      .eq("id", view.id);
    if (error) {
      toast.error("Failed to update sharing");
    } else {
      toast.success(next ? "Shared with team" : "Made private");
      setViews((vs) => vs.map((v) => (v.id === view.id ? { ...v, is_shared: next } : v)));
    }
  };

  const handleTogglePin = async (view: SavedView, e: React.MouseEvent) => {
    e.stopPropagation();
    const next = !view.is_pinned;
    if (next) {
      const myPinned = views.filter((v) => v.user_id === currentUserId && v.is_pinned).length;
      if (myPinned >= MAX_PINS) {
        toast.error(`You can pin up to ${MAX_PINS} views`);
        return;
      }
    }
    const { error } = await supabase
      .from("admin_saved_views")
      .update({ is_pinned: next })
      .eq("id", view.id);
    if (error) {
      toast.error("Failed to update pin");
    } else {
      toast.success(next ? "Pinned to quick access" : "Unpinned");
      setViews((vs) => vs.map((v) => (v.id === view.id ? { ...v, is_pinned: next } : v)));
    }
  };

  // Pinned views owned by the current admin show in the quick-access bar
  const myPinned = views.filter((v) => v.is_pinned && v.user_id === currentUserId);

  return (
    <div className="flex items-center gap-2 flex-wrap">
      {/* Quick-access pinned bar */}
      {myPinned.length > 0 && (
        <div className="flex items-center gap-1.5">
          {myPinned.map((v) => (
            <Button
              key={v.id}
              size="sm"
              variant="outline"
              onClick={() => applyView(v)}
              className="h-9 gap-1.5 bg-primary/5 border-primary/30 text-foreground hover:bg-primary/10"
              title={`Apply "${v.name}"`}
            >
              <Pin className="h-3 w-3 text-primary fill-primary" />
              <span className="max-w-[120px] truncate">{v.name}</span>
            </Button>
          ))}
        </div>
      )}

      <Popover>
        <PopoverTrigger asChild>
          <Button variant="outline" className="gap-2 bg-muted/50 border-border">
            <Bookmark className="h-4 w-4" />
            Views {views.length > 0 && <span className="text-xs text-muted-foreground">({views.length})</span>}
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-[26rem] p-0" align="end">
          <div className="p-3 border-b border-border space-y-2">
            <p className="text-xs font-medium text-muted-foreground">Save current filters as…</p>
            <div className="flex gap-2">
              <Input
                placeholder="e.g. Pending this week"
                value={name}
                onChange={(e) => setName(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleSave()}
                className="h-9 text-sm"
              />
              <Button size="sm" onClick={handleSave} disabled={saving} className="gap-1 shrink-0">
                {saving ? <Loader2 className="h-3 w-3 animate-spin" /> : <BookmarkPlus className="h-3 w-3" />}
                Save
              </Button>
            </div>
            <div className="flex items-center justify-between pt-1">
              <Label htmlFor="share-new" className="text-xs text-muted-foreground flex items-center gap-1.5 cursor-pointer">
                <Share2 className="h-3 w-3" />
                Share with all admins
              </Label>
              <Switch id="share-new" checked={shareNew} onCheckedChange={setShareNew} />
            </div>
          </div>
          <div className="max-h-80 overflow-y-auto">
            {loading ? (
              <div className="p-4 text-center text-xs text-muted-foreground">Loading…</div>
            ) : views.length === 0 ? (
              <div className="p-4 text-center text-xs text-muted-foreground">No saved views yet</div>
            ) : (
              views.map((v) => {
                const mine = v.user_id === currentUserId;
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => applyView(v)}
                    className="w-full flex items-center justify-between gap-2 px-3 py-2 text-left hover:bg-muted/50 transition-colors border-b border-border/40 last:border-0"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        {v.is_pinned && mine && (
                          <Pin className="h-3 w-3 text-primary fill-primary shrink-0" />
                        )}
                        <p className="text-sm font-medium text-foreground truncate">{v.name}</p>
                        {v.is_shared && (
                          <Badge variant="outline" className="h-4 px-1.5 text-[10px] gap-1 bg-primary/10 border-primary/30 text-primary">
                            <Users className="h-2.5 w-2.5" /> Team
                          </Badge>
                        )}
                        {!mine && (
                          <Badge variant="outline" className="h-4 px-1.5 text-[10px] gap-1 bg-muted text-muted-foreground border-border">
                            <UserIcon className="h-2.5 w-2.5" /> Shared
                          </Badge>
                        )}
                        {v.use_count > 0 && (
                          <Badge variant="outline" className="h-4 px-1.5 text-[10px] gap-1 bg-muted/40 text-muted-foreground border-border">
                            <TrendingUp className="h-2.5 w-2.5" /> {v.use_count}
                          </Badge>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground truncate">
                        {v.query_string ? `?${v.query_string}` : "default view"}
                      </p>
                      {!mine && v.creator_email && (
                        <p className="text-[10px] text-muted-foreground/70 truncate mt-0.5">
                          shared by {v.creator_email}
                        </p>
                      )}
                    </div>
                    {mine && (
                      <div className="flex items-center gap-0.5 shrink-0">
                        <Button
                          size="sm"
                          variant="ghost"
                          className={`h-7 w-7 p-0 ${v.is_pinned ? "text-primary" : "text-muted-foreground hover:text-primary"}`}
                          onClick={(e) => handleTogglePin(v, e)}
                          title={v.is_pinned ? "Unpin" : `Pin to quick access (max ${MAX_PINS})`}
                          aria-label={v.is_pinned ? "Unpin" : "Pin"}
                        >
                          {v.is_pinned ? <PinOff className="h-3 w-3" /> : <Pin className="h-3 w-3" />}
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className={`h-7 w-7 p-0 ${v.is_shared ? "text-primary" : "text-muted-foreground hover:text-primary"}`}
                          onClick={(e) => handleToggleShare(v, e)}
                          title={v.is_shared ? "Make private" : "Share with team"}
                          aria-label={v.is_shared ? "Unshare" : "Share"}
                        >
                          <Share2 className="h-3 w-3" />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 w-7 p-0 text-muted-foreground hover:text-destructive"
                          onClick={(e) => handleDelete(v.id, e)}
                          aria-label={`Delete ${v.name}`}
                        >
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      </div>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
};

export default SavedViews;
