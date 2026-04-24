import { useEffect, useMemo, useRef, useState, KeyboardEvent } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Bookmark, BookmarkPlus, Trash2, Loader2, Users, User as UserIcon,
  Share2, Pin, PinOff, TrendingUp, Globe, Search, X,
} from "lucide-react";
import { toast } from "sonner";
import { useNavigate } from "react-router-dom";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";

interface SavedView {
  id: string;
  user_id: string;
  name: string;
  query_string: string;
  is_shared: boolean;
  is_public: boolean;
  is_pinned: boolean;
  use_count: number;
  created_at: string;
  creator_email?: string | null;
}

interface SavedViewsProps {
  pageKey: string;
  currentQuery: string;
  basePath: string;
}

const MAX_PINS = 2;

type ShareMode = "private" | "team" | "public";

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

/** Audit-log helper — fire-and-forget, never blocks UI */
const logAudit = async (
  action: string,
  targetId: string,
  details: Record<string, unknown>,
) => {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;
  await supabase.from("activity_logs").insert({
    user_id: user.id,
    action,
    target_type: "saved_view",
    target_id: targetId,
    details: details as never,
  });
};

const SavedViews = ({ pageKey, currentQuery, basePath }: SavedViewsProps) => {
  const navigate = useNavigate();
  const [views, setViews] = useState<SavedView[]>([]);
  const [loading, setLoading] = useState(false);
  const [name, setName] = useState("");
  const [shareMode, setShareMode] = useState<ShareMode>("private");
  const [confirmPublic, setConfirmPublic] = useState(false);
  const [saving, setSaving] = useState(false);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [recentlyAppliedId, setRecentlyAppliedId] = useState<string | null>(null);
  const [focusedIndex, setFocusedIndex] = useState<number>(-1);
  const [pinReplaceDialog, setPinReplaceDialog] = useState<{ incoming: SavedView; toReplace: SavedView } | null>(null);
  const [publicConfirmDialog, setPublicConfirmDialog] = useState<{ view: SavedView } | { pendingSave: true } | null>(null);
  const [open, setOpen] = useState(false);
  const [bulkMode, setBulkMode] = useState(false);
  const [bulkSelection, setBulkSelection] = useState<Set<string>>(new Set());
  const [searchTerm, setSearchTerm] = useState("");
  const debouncedSearch = useDebouncedValue(searchTerm, 250);
  const seededRef = useRef(false);
  const rowRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const triggerRef = useRef<HTMLButtonElement | null>(null);

  const fetchViews = async (search = "") => {
    setLoading(true);
    let query = supabase
      .from("admin_saved_views")
      .select("id, user_id, name, query_string, is_shared, is_public, is_pinned, use_count, created_at")
      .eq("page", pageKey)
      .order("use_count", { ascending: false })
      .order("created_at", { ascending: false });

    if (search.trim()) {
      query = query.ilike("name", `%${search.trim()}%`);
    }

    const { data } = await query;
    const rows = (data as SavedView[]) ?? [];

    const sharedUserIds = Array.from(
      new Set(rows.filter((v) => v.is_shared || v.is_public).map((v) => v.user_id))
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

  // Refetch when debounced search changes (server-side filter)
  useEffect(() => {
    fetchViews(debouncedSearch);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearch, pageKey]);

  // On mount: seed defaults once if this admin has none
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

  // Return focus to trigger when popover closes
  useEffect(() => {
    if (!open) {
      // Defer to allow Radix's own focus restoration to settle
      const t = setTimeout(() => triggerRef.current?.focus(), 0);
      return () => clearTimeout(t);
    }
  }, [open]);

  const performSave = async (mode: ShareMode) => {
    setSaving(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setSaving(false); return; }
    const insert = {
      user_id: user.id,
      page: pageKey,
      name: name.trim(),
      query_string: currentQuery,
      is_shared: mode === "team",
      is_public: mode === "public",
    };
    const { data, error } = await supabase
      .from("admin_saved_views")
      .insert(insert)
      .select("id")
      .single();
    if (error) {
      toast.error("Failed to save view");
    } else {
      const label = mode === "public" ? " — shared publicly" : mode === "team" ? " — shared with team" : "";
      toast.success(`Saved "${name.trim()}"${label}`);
      if (data?.id) {
        logAudit("saved_view_created", data.id, { name: name.trim(), share_mode: mode, page: pageKey });
      }
      setName("");
      setShareMode("private");
      await fetchViews(debouncedSearch);
    }
    setSaving(false);
  };

  const handleSave = async () => {
    if (!name.trim()) {
      toast.error("Name your view first");
      return;
    }
    if (shareMode === "public") {
      setPublicConfirmDialog({ pendingSave: true });
      return;
    }
    await performSave(shareMode);
  };

  const applyView = async (view: SavedView) => {
    setViews((vs) =>
      [...vs]
        .map((v) => (v.id === view.id ? { ...v, use_count: v.use_count + 1 } : v))
        .sort((a, b) => b.use_count - a.use_count || +new Date(b.created_at) - +new Date(a.created_at))
    );
    setRecentlyAppliedId(view.id);
    setTimeout(() => {
      setRecentlyAppliedId((id) => (id === view.id ? null : id));
    }, 1500);
    toast.success(`Applied "${view.name}"`, {
      description: `Usage updated (${view.use_count + 1})`,
      duration: 1800,
    });
    supabase.rpc("increment_saved_view_usage", { _view_id: view.id }).then(() => {});
    logAudit("saved_view_applied", view.id, { name: view.name, page: pageKey });
    setOpen(false);
    navigate(`${basePath}${view.query_string ? `?${view.query_string}` : ""}`);
  };

  const handleDelete = async (view: SavedView, e: React.MouseEvent | React.KeyboardEvent) => {
    e.stopPropagation();
    const { error } = await supabase.from("admin_saved_views").delete().eq("id", view.id);
    if (error) {
      toast.error("Failed to delete");
    } else {
      toast.success("View deleted");
      setViews((v) => v.filter((x) => x.id !== view.id));
      logAudit("saved_view_deleted", view.id, { name: view.name, page: pageKey });
    }
  };

  const persistShareFlags = async (
    view: SavedView,
    next: { is_shared?: boolean; is_public?: boolean },
  ) => {
    const update = { ...next };
    const { error } = await supabase
      .from("admin_saved_views")
      .update(update)
      .eq("id", view.id);
    if (error) {
      toast.error("Failed to update sharing");
      return false;
    }
    setViews((vs) => vs.map((v) => (v.id === view.id ? { ...v, ...update } : v)));
    return true;
  };

  const handleToggleTeamShare = async (view: SavedView, e: React.MouseEvent | React.KeyboardEvent) => {
    e.stopPropagation();
    const next = !view.is_shared;
    const ok = await persistShareFlags(view, { is_shared: next });
    if (ok) {
      toast.success(next ? "Shared with admin team" : "Removed from team");
      logAudit(next ? "saved_view_shared_team" : "saved_view_unshared_team", view.id, { name: view.name });
    }
  };

  const handleTogglePublicShare = async (view: SavedView, e: React.MouseEvent | React.KeyboardEvent) => {
    e.stopPropagation();
    if (!view.is_public) {
      // Require explicit confirmation before going public
      setPublicConfirmDialog({ view });
      return;
    }
    const ok = await persistShareFlags(view, { is_public: false });
    if (ok) {
      toast.success("Public sharing disabled");
      logAudit("saved_view_unshared_public", view.id, { name: view.name });
    }
  };

  const confirmPublicShare = async () => {
    if (!publicConfirmDialog) return;
    if ("pendingSave" in publicConfirmDialog) {
      setPublicConfirmDialog(null);
      await performSave("public");
      return;
    }
    const view = publicConfirmDialog.view;
    setPublicConfirmDialog(null);
    const ok = await persistShareFlags(view, { is_public: true });
    if (ok) {
      toast.success("Now shared publicly with everyone signed in");
      logAudit("saved_view_shared_public", view.id, { name: view.name });
    }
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
        const toReplace = [...myPins].sort(
          (a, b) => a.use_count - b.use_count || +new Date(a.created_at) - +new Date(b.created_at)
        )[0];
        setPinReplaceDialog({ incoming: view, toReplace });
        return;
      }
    }
    const ok = await persistPin(view.id, next);
    if (ok) {
      toast.success(next ? "Pinned to quick access" : "Unpinned");
      logAudit(next ? "saved_view_pinned" : "saved_view_unpinned", view.id, { name: view.name });
    }
  };

  const confirmPinReplace = async () => {
    if (!pinReplaceDialog) return;
    const { incoming, toReplace } = pinReplaceDialog;
    setPinReplaceDialog(null);
    const unpinned = await persistPin(toReplace.id, false);
    if (!unpinned) return;
    const pinned = await persistPin(incoming.id, true);
    if (pinned) {
      toast.success(`Pinned "${incoming.name}"`, { description: `Replaced "${toReplace.name}"` });
      logAudit("saved_view_pinned", incoming.id, { name: incoming.name, replaced: toReplace.name });
      logAudit("saved_view_unpinned", toReplace.id, { name: toReplace.name, replaced_by: incoming.name });
    }
  };

  const myPinned = useMemo(
    () => views.filter((v) => v.is_pinned && v.user_id === currentUserId),
    [views, currentUserId],
  );

  const toggleBulkSelect = (id: string) => {
    setBulkSelection((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleBulkUnpin = async () => {
    if (bulkSelection.size === 0) return;
    const ids = Array.from(bulkSelection);
    const { error } = await supabase
      .from("admin_saved_views")
      .update({ is_pinned: false })
      .in("id", ids);
    if (error) {
      toast.error("Failed to unpin selection");
      return;
    }
    setViews((vs) => vs.map((v) => (ids.includes(v.id) ? { ...v, is_pinned: false } : v)));
    toast.success(`Unpinned ${ids.length} view${ids.length === 1 ? "" : "s"}`);
    ids.forEach((id) => {
      const v = views.find((x) => x.id === id);
      if (v) logAudit("saved_view_unpinned", id, { name: v.name, bulk: true });
    });
    setBulkSelection(new Set());
    setBulkMode(false);
  };

  const exitBulkMode = () => {
    setBulkMode(false);
    setBulkSelection(new Set());
  };

  // Keyboard nav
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
      handleToggleTeamShare(focused, e);
    } else if ((e.key === "Delete" || e.key === "Backspace") && focused && focused.user_id === currentUserId) {
      e.preventDefault();
      handleDelete(focused, e);
    }
  };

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
          {bulkMode ? (
            <>
              {myPinned.map((v) => (
                <label
                  key={v.id}
                  className={`flex items-center gap-2 h-9 px-2.5 rounded-md border cursor-pointer transition-colors ${
                    bulkSelection.has(v.id)
                      ? "bg-primary/15 border-primary/50"
                      : "bg-muted/40 border-border hover:bg-muted"
                  }`}
                >
                  <Checkbox
                    checked={bulkSelection.has(v.id)}
                    onCheckedChange={() => toggleBulkSelect(v.id)}
                    aria-label={`Select ${v.name}`}
                  />
                  <Pin className="h-3 w-3 text-primary fill-primary" />
                  <span className="text-sm max-w-[120px] truncate">{v.name}</span>
                </label>
              ))}
              <Button
                size="sm"
                variant="destructive"
                onClick={handleBulkUnpin}
                disabled={bulkSelection.size === 0}
                className="h-9 gap-1"
              >
                <PinOff className="h-3.5 w-3.5" />
                Unpin {bulkSelection.size > 0 ? `(${bulkSelection.size})` : ""}
              </Button>
              <Button size="sm" variant="ghost" onClick={exitBulkMode} className="h-9" aria-label="Exit bulk mode">
                <X className="h-3.5 w-3.5" />
              </Button>
            </>
          ) : (
            <>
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
              {myPinned.length > 1 && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setBulkMode(true)}
                  className="h-9 text-xs text-muted-foreground hover:text-foreground"
                  title="Select multiple to unpin"
                >
                  Select
                </Button>
              )}
            </>
          )}
        </div>
      )}

      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button ref={triggerRef} variant="outline" className="gap-2 bg-muted/50 border-border">
            <Bookmark className="h-4 w-4" />
            Views {views.length > 0 && <span className="text-xs text-muted-foreground">({views.length})</span>}
          </Button>
        </PopoverTrigger>
        <PopoverContent
          className="w-[26rem] p-0"
          align="end"
          // Radix already traps focus by default; we just ensure return-to-trigger via the open effect
          onOpenAutoFocus={(e) => {
            // Allow default — Radix focuses first focusable inside
          }}
        >
          {/* Save block */}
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
            {/* Share mode selector */}
            <div className="space-y-1.5 pt-1">
              <Label className="text-[10px] uppercase tracking-wide text-muted-foreground">Visibility</Label>
              <div className="grid grid-cols-3 gap-1">
                {([
                  { v: "private", icon: UserIcon, label: "Private" },
                  { v: "team", icon: Users, label: "Team" },
                  { v: "public", icon: Globe, label: "Public" },
                ] as const).map(({ v, icon: Icon, label }) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setShareMode(v)}
                    className={`flex flex-col items-center gap-1 px-2 py-1.5 rounded-md border text-[11px] transition-colors ${
                      shareMode === v
                        ? "bg-primary/10 border-primary/40 text-primary"
                        : "bg-muted/40 border-border text-muted-foreground hover:bg-muted"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {label}
                  </button>
                ))}
              </div>
              {shareMode === "public" && (
                <p className="text-[10px] text-amber-600 dark:text-amber-400 leading-snug">
                  Public views are visible to <strong>every signed-in user</strong>. You'll be asked to confirm.
                </p>
              )}
            </div>
          </div>

          {/* Server-side search */}
          <div className="p-2 border-b border-border/60 relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              placeholder="Search saved views…"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="h-8 pl-7 text-xs"
              aria-label="Search saved views"
            />
            {searchTerm !== debouncedSearch && (
              <Loader2 className="absolute right-4 top-1/2 -translate-y-1/2 h-3 w-3 animate-spin text-muted-foreground" />
            )}
          </div>

          {/* Keyboard hints */}
          {views.length > 0 && (
            <div className="px-3 py-1.5 bg-muted/30 border-b border-border/40 text-[10px] text-muted-foreground flex flex-wrap gap-x-3 gap-y-0.5">
              <span><kbd className="px-1 rounded bg-background border border-border font-mono">↑↓</kbd> nav</span>
              <span><kbd className="px-1 rounded bg-background border border-border font-mono">↵</kbd> apply</span>
              <span><kbd className="px-1 rounded bg-background border border-border font-mono">P</kbd> pin</span>
              <span><kbd className="px-1 rounded bg-background border border-border font-mono">S</kbd> team</span>
              <span><kbd className="px-1 rounded bg-background border border-border font-mono">⌫</kbd> delete</span>
            </div>
          )}

          <div className="max-h-80 overflow-y-auto outline-none" onKeyDown={onListKeyDown} tabIndex={-1}>
            {loading ? (
              <div className="p-4 text-center text-xs text-muted-foreground flex items-center justify-center gap-2">
                <Loader2 className="h-3 w-3 animate-spin" /> Loading…
              </div>
            ) : views.length === 0 ? (
              <div className="p-4 text-center text-xs text-muted-foreground">
                {debouncedSearch ? `No views match "${debouncedSearch}"` : "No saved views yet"}
              </div>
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
                        {v.is_public && (
                          <Badge variant="outline" className="h-4 px-1.5 text-[10px] gap-1 bg-amber-500/10 border-amber-500/40 text-amber-700 dark:text-amber-400">
                            <Globe className="h-2.5 w-2.5" /> Public
                          </Badge>
                        )}
                        {v.is_shared && !v.is_public && (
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
                          title={v.is_pinned ? "Unpin" : `Pin (max ${MAX_PINS})`}
                          aria-label={v.is_pinned ? "Unpin" : "Pin"}
                        >
                          {v.is_pinned ? <PinOff className="h-3 w-3" /> : <Pin className="h-3 w-3" />}
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className={`h-7 w-7 p-0 ${v.is_shared ? "text-primary" : "text-muted-foreground hover:text-primary"}`}
                          onClick={(e) => handleToggleTeamShare(v, e)}
                          title={v.is_shared ? "Unshare from team" : "Share with admin team"}
                          aria-label={v.is_shared ? "Unshare team" : "Share team"}
                        >
                          <Share2 className="h-3 w-3" />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className={`h-7 w-7 p-0 ${v.is_public ? "text-amber-600 dark:text-amber-400" : "text-muted-foreground hover:text-amber-600 dark:hover:text-amber-400"}`}
                          onClick={(e) => handleTogglePublicShare(v, e)}
                          title={v.is_public ? "Disable public sharing" : "Share publicly (requires confirmation)"}
                          aria-label={v.is_public ? "Disable public" : "Share publicly"}
                        >
                          <Globe className="h-3 w-3" />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 w-7 p-0 text-muted-foreground hover:text-destructive"
                          onClick={(e) => handleDelete(v, e)}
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

      {/* Public share confirmation */}
      <AlertDialog open={!!publicConfirmDialog} onOpenChange={(o) => !o && setPublicConfirmDialog(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <Globe className="h-4 w-4 text-amber-600 dark:text-amber-400" />
              Share publicly?
            </AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-3 pt-2">
                <p className="text-sm text-muted-foreground">
                  Public views are visible to <strong className="text-foreground">every signed-in user</strong>,
                  not just admins. Make sure the filter doesn't reveal anything sensitive.
                </p>
                <label className="flex items-start gap-2 px-3 py-2 rounded-md bg-amber-500/10 border border-amber-500/40 cursor-pointer">
                  <Checkbox
                    checked={confirmPublic}
                    onCheckedChange={(c) => setConfirmPublic(c === true)}
                    className="mt-0.5"
                  />
                  <span className="text-xs text-foreground leading-snug">
                    I understand this view will be visible to anyone signed in.
                  </span>
                </label>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setConfirmPublic(false)}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={!confirmPublic}
              onClick={() => { setConfirmPublic(false); confirmPublicShare(); }}
            >
              Share publicly
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default SavedViews;
