import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Bookmark, BookmarkPlus, Trash2, Loader2, Users, User as UserIcon, Share2 } from "lucide-react";
import { toast } from "sonner";
import { useNavigate } from "react-router-dom";

interface SavedView {
  id: string;
  user_id: string;
  name: string;
  query_string: string;
  is_shared: boolean;
  created_at: string;
}

interface SavedViewsProps {
  /** Logical page key, e.g. "transactions" */
  pageKey: string;
  /** Current URL query string (without the leading "?") to save when the user clicks Save */
  currentQuery: string;
  /** Base path to navigate to when applying a view, e.g. "/admin/transactions" */
  basePath: string;
}

/**
 * Default smart presets seeded once per admin per page on first visit.
 * Query strings must match the same param shape used in URL persistence.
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
      .select("id, user_id, name, query_string, is_shared, created_at")
      .eq("page", pageKey)
      .order("created_at", { ascending: false });
    setViews((data as SavedView[]) ?? []);
    setLoading(false);
    return data ?? [];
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
      const myViews = (existing as SavedView[]).filter((v) => v.user_id === user.id);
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

  const handleApply = (qs: string) => {
    navigate(`${basePath}${qs ? `?${qs}` : ""}`);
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

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline" className="gap-2 bg-muted/50 border-border">
          <Bookmark className="h-4 w-4" />
          Views {views.length > 0 && <span className="text-xs text-muted-foreground">({views.length})</span>}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-96 p-0" align="end">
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
        <div className="max-h-72 overflow-y-auto">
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
                  onClick={() => handleApply(v.query_string)}
                  className="w-full flex items-center justify-between gap-2 px-3 py-2 text-left hover:bg-muted/50 transition-colors border-b border-border/40 last:border-0"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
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
                    </div>
                    <p className="text-xs text-muted-foreground truncate">
                      {v.query_string ? `?${v.query_string}` : "default view"}
                    </p>
                  </div>
                  {mine && (
                    <div className="flex items-center gap-0.5 shrink-0">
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
  );
};

export default SavedViews;
