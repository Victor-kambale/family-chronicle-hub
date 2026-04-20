import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Bookmark, BookmarkPlus, Trash2, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useNavigate } from "react-router-dom";

interface SavedView {
  id: string;
  name: string;
  query_string: string;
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

const SavedViews = ({ pageKey, currentQuery, basePath }: SavedViewsProps) => {
  const navigate = useNavigate();
  const [views, setViews] = useState<SavedView[]>([]);
  const [loading, setLoading] = useState(false);
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);

  const fetchViews = async () => {
    setLoading(true);
    const { data } = await supabase
      .from("admin_saved_views")
      .select("id, name, query_string, created_at")
      .eq("page", pageKey)
      .order("created_at", { ascending: false });
    setViews(data ?? []);
    setLoading(false);
  };

  useEffect(() => {
    fetchViews();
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
    });
    if (error) {
      toast.error("Failed to save view");
    } else {
      toast.success(`Saved "${name.trim()}"`);
      setName("");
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

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline" className="gap-2 bg-muted/50 border-border">
          <Bookmark className="h-4 w-4" />
          Views {views.length > 0 && <span className="text-xs text-muted-foreground">({views.length})</span>}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-80 p-0" align="end">
        <div className="p-3 border-b border-border">
          <p className="text-xs font-medium text-muted-foreground mb-2">Save current filters as…</p>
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
        </div>
        <div className="max-h-72 overflow-y-auto">
          {loading ? (
            <div className="p-4 text-center text-xs text-muted-foreground">Loading…</div>
          ) : views.length === 0 ? (
            <div className="p-4 text-center text-xs text-muted-foreground">No saved views yet</div>
          ) : (
            views.map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => handleApply(v.query_string)}
                className="w-full flex items-center justify-between gap-2 px-3 py-2 text-left hover:bg-muted/50 transition-colors border-b border-border/40 last:border-0"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-foreground truncate">{v.name}</p>
                  <p className="text-xs text-muted-foreground truncate">
                    {v.query_string ? `?${v.query_string}` : "default view"}
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-7 w-7 p-0 text-muted-foreground hover:text-destructive shrink-0"
                  onClick={(e) => handleDelete(v.id, e)}
                  aria-label={`Delete ${v.name}`}
                >
                  <Trash2 className="h-3 w-3" />
                </Button>
              </button>
            ))
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
};

export default SavedViews;
