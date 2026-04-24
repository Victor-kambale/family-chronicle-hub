import { useEffect, useRef, useState, KeyboardEvent } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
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
  const [recentlyAppliedId, setRecentlyAppliedId] = useState<string | null>(null);
  const [focusedIndex, setFocusedIndex] = useState<number>(-1);
  const [pinReplaceDialog, setPinReplaceDialog] = useState<{ incoming: SavedView; toReplace: SavedView } | null>(null);
  const seededRef = useRef(false);
  const rowRefs = useRef<Array<HTMLButtonElement | null>>([]);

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
    // Highlight that the usage just bumped
    setRecentlyAppliedId(view.id);
    setTimeout(() => {
      setRecentlyAppliedId((id) => (id === view.id ? null : id));
    }, 1500);
    toast.success(`Applied "${view.name}"`, {
      description: `Usage updated (${view.use_count + 1})`,
      duration: 1800,
    });
    // Fire-and-forget RPC bump
    supabase.rpc("increment_saved_view_usage", { _view_id: view.id }).then(() => {});
    navigate(`${basePath}${view.query_string ? `?${view.query_string}` : ""}`);
  };

  const handleDelete = async (id: string, e: React.MouseEvent | React.KeyboardEvent) => {
    e.stopPropagation();
    const { error } = await supabase.from("admin_saved_views").delete().eq("id", id);
    if (error) {
      toast.error("Failed to delete");
    } else {
      toast.success("View deleted");
      setViews((v) => v.filter((x) => x.id !== id));
    }
  };

  const persistShare = async (view: SavedView, next: boolean) => {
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

  const handleToggleShare = (view: SavedView, e: React.MouseEvent | React.KeyboardEvent) => {
    e.stopPropagation();
    persistShare(view, !view.is_shared);
  };

  const persistPin = async (viewId: string, next: boolean) => {
    const { error } = await supabase
      .from("admin_saved_views")
      .update({ is_pinned: next })
      .eq("id", viewId);
    if (error) {
      toast.error("Failed to update pin");
      return false;
    }
    setViews((vs) => vs.map((v) => (v.id === viewId ? { ...v, is_pinned: next } : v)));
    return true;
  };

  const handleTogglePin = async (view: SavedView, e: React.MouseEvent | React.KeyboardEvent) => {
    e.stopPropagation();
    const next = !view.is_pinned;

    if (next) {
      const myPins = views.filter((v) => v.user_id === currentUserId && v.is_pinned);
      if (myPins.length >= MAX_PINS) {
        // Show confirmation that explains which pin will be replaced (oldest = lowest use)
        const toReplace = [...myPins].sort(
          (a, b) => a.use_count - b.use_count || +new Date(a.created_at) - +new Date(b.created_at)
        )[0];
        setPinReplaceDialog({ incoming: view, toReplace });
        return;
      }
    }

    const ok = await persistPin(view.id, next);
    if (ok) toast.success(next ? "Pinned to quick access" : "Unpinned");
  };

  const confirmPinReplace = async () => {
    if (!pinReplaceDialog) return;
    const { incoming, toReplace } = pinReplaceDialog;
    setPinReplaceDialog(null);
    const unpinned = await persistPin(toReplace.id, false);
    if (!unpinned) return;
    const pinned = await persistPin(incoming.id, true);
    if (pinned) {
      toast.success(`Pinned "${incoming.name}"`, {
        description: `Replaced "${toReplace.name}"`,
      });
    }
  };

  // Pinned views owned by the current admin show in the quick-access bar
  const myPinned = views.filter((v) => v.is_pinned && v.user_id === currentUserId);

  // Keyboard navigation inside the popover list
  const onListKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (views.length === 0) return;
    const focused = focusedIndex >= 0 && focusedIndex < views.length ? views[focusedIndex] : null;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      const next = Math.min(focusedIndex + 1, views.length - 1);
      setFocusedIndex(next);
      rowRefs.current[next]?.focus();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      const next = Math.max(focusedIndex - 1, 0);
      setFocusedIndex(next);
      rowRefs.current[next]?.focus();
    } else if (e.key === "Enter" && focused) {
      e.preventDefault();
      applyView(focused);
    } else if ((e.key === "p" || e.key === "P") && focused && focused.user_id === currentUserId) {
      e.preventDefault();
      handleTogglePin(focused, e);
    } else if ((e.key === "s" || e.key === "S") && focused && focused.user_id === currentUserId) {
      e.preventDefault();
      handleToggleShare(focused, e);
    } else if ((e.key === "Delete" || e.key === "Backspace") && focused && focused.user_id === currentUserId) {
      e.preventDefault();
      handleDelete(focused.id, e);
    }
  };

  // Quick-access bar keyboard support: left/right + Enter to apply, U to unpin
  const onPinnedBarKeyDown = (e: KeyboardEvent<HTMLButtonElement>, view: SavedView, index: number) => {
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      e.preventDefault();
      const dir = e.key === "ArrowRight" ? 1 : -1;
      const next = (index + dir + myPinned.length) % myPinned.length;
      const el = document.getElementById(`pinned-quick-${myPinned[next].id}`);
      el?.focus();
    } else if (e.key === "u" || e.key === "U") {
      e.preventDefault();
      handleTogglePin(view, e);
    }
  };

  return (
    <div className="flex items-center gap-2 flex-wrap">
      {/* Quick-access pinned bar */}
      {myPinned.length > 0 && (
        <div className="flex items-center gap-1.5" role="toolbar" aria-label="Pinned saved views">
          {myPinned.map((v, i) => (
            <Button
              key={v.id}
              id={`pinned-quick-${v.id}`}
              size="sm"
              variant="outline"
              onClick={() => applyView(v)}
              onKeyDown={(e) => onPinnedBarKeyDown(e, v, i)}
              className={`h-9 gap-1.5 bg-primary/5 border-primary/30 text-foreground hover:bg-primary/10 transition-colors ${
                recentlyAppliedId === v.id ? "ring-2 ring-primary/60 bg-primary/15" : ""
              }`}
              title={`Apply "${v.name}" — press U to unpin`}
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

          {/* Keyboard hints */}
          {views.length > 0 && (
            <div className="px-3 py-1.5 bg-muted/30 border-b border-border/40 text-[10px] text-muted-foreground flex flex-wrap gap-x-3 gap-y-0.5">
              <span><kbd className="px-1 rounded bg-background border border-border font-mono">↑↓</kbd> navigate</span>
              <span><kbd className="px-1 rounded bg-background border border-border font-mono">↵</kbd> apply</span>
              <span><kbd className="px-1 rounded bg-background border border-border font-mono">P</kbd> pin</span>
              <span><kbd className="px-1 rounded bg-background border border-border font-mono">S</kbd> share</span>
              <span><kbd className="px-1 rounded bg-background border border-border font-mono">⌫</kbd> delete</span>
            </div>
          )}

          <div className="max-h-80 overflow-y-auto outline-none" onKeyDown={onListKeyDown} tabIndex={-1}>
            {loading ? (
              <div className="p-4 text-center text-xs text-muted-foreground">Loading…</div>
            ) : views.length === 0 ? (
              <div className="p-4 text-center text-xs text-muted-foreground">No saved views yet</div>
            ) : (
              views.map((v, idx) => {
                const mine = v.user_id === currentUserId;
                const recent = recentlyAppliedId === v.id;
                return (
                  <button
                    key={v.id}
                    ref={(el) => (rowRefs.current[idx] = el)}
                    type="button"
                    onClick={() => applyView(v)}
                    onFocus={() => setFocusedIndex(idx)}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-left transition-colors border-b border-border/40 last:border-0 outline-none focus-visible:bg-muted ${
                      recent ? "bg-primary/10 ring-1 ring-inset ring-primary/40" : "hover:bg-muted/50"
                    }`}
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
                          <Badge
                            variant="outline"
                            className={`h-4 px-1.5 text-[10px] gap-1 border-border transition-colors ${
                              recent ? "bg-primary/20 text-primary border-primary/40" : "bg-muted/40 text-muted-foreground"
                            }`}
                          >
                            <TrendingUp className="h-2.5 w-2.5" /> {v.use_count}
                          </Badge>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground truncate">
                        {v.query_string ? `?${v.query_string}` : "default view"}
                      </p>
                      {!mine && (
                        <p className="text-[10px] text-muted-foreground/70 truncate mt-0.5">
                          shared by {v.creator_email || "an admin"}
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

      {/* Pin replacement confirmation */}
      <AlertDialog open={!!pinReplaceDialog} onOpenChange={(o) => !o && setPinReplaceDialog(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <Pin className="h-4 w-4 text-primary" />
              Pin limit reached ({MAX_PINS})
            </AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-3 pt-2">
                <p className="text-sm text-muted-foreground">
                  You can pin up to {MAX_PINS} views. Pinning{" "}
                  <span className="font-medium text-foreground">"{pinReplaceDialog?.incoming.name}"</span>{" "}
                  will unpin your least-used pinned view:
                </p>
                <div className="flex items-center gap-2 px-3 py-2 rounded-md bg-muted border border-border">
                  <PinOff className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                  <span className="text-sm font-medium text-foreground truncate">
                    {pinReplaceDialog?.toReplace.name}
                  </span>
                  {pinReplaceDialog && pinReplaceDialog.toReplace.use_count > 0 && (
                    <Badge variant="outline" className="h-4 px-1.5 text-[10px] gap-1 ml-auto bg-muted/40 text-muted-foreground border-border">
                      <TrendingUp className="h-2.5 w-2.5" /> {pinReplaceDialog.toReplace.use_count}
                    </Badge>
                  )}
                </div>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={confirmPinReplace}>Replace pin</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default SavedViews;
