import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { CheckCircle, EyeOff, Eye, Search, Trash2, DollarSign, Loader2, Save } from "lucide-react";

interface VideoRow {
  id: string;
  title: string;
  description: string | null;
  storage_path: string;
  view_count: number;
  is_published: boolean;
  creator_id: string;
  created_at: string;
  profiles?: { email?: string; full_name?: string };
}

const AdminVideos = () => {
  const { toast } = useToast();
  const [videos, setVideos] = useState<VideoRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [rate, setRate] = useState<string>("0.001");
  const [rateId, setRateId] = useState<string | null>(null);
  const [savingRate, setSavingRate] = useState(false);

  const load = async () => {
    setLoading(true);
    const [vRes, cRes] = await Promise.all([
      (supabase as any)
        .from("creator_videos")
        .select("*, profiles!creator_videos_creator_id_fkey(email, full_name)")
        .order("created_at", { ascending: false })
        .limit(200),
      (supabase as any).from("monetization_config").select("id,base_rate_per_view").order("created_at", { ascending: true }).limit(1).maybeSingle(),
    ]);
    setVideos(vRes.data ?? []);
    if (cRes.data) { setRate(String(cRes.data.base_rate_per_view)); setRateId(cRes.data.id); }
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const togglePublish = async (v: VideoRow) => {
    const { error } = await (supabase as any).from("creator_videos").update({ is_published: !v.is_published }).eq("id", v.id);
    if (error) return toast({ title: "Update failed", description: error.message, variant: "destructive" });
    toast({ title: v.is_published ? "Unpublished" : "Published" });
    load();
  };

  const removeVideo = async (v: VideoRow) => {
    if (!confirm(`Delete "${v.title}"? This cannot be undone.`)) return;
    await supabase.storage.from("creator-videos").remove([v.storage_path]).catch(() => {});
    const { error } = await (supabase as any).from("creator_videos").delete().eq("id", v.id);
    if (error) return toast({ title: "Delete failed", description: error.message, variant: "destructive" });
    toast({ title: "Video deleted" });
    load();
  };

  const saveRate = async () => {
    const n = Number(rate);
    if (!Number.isFinite(n) || n < 0) return toast({ title: "Invalid rate", variant: "destructive" });
    setSavingRate(true);
    const payload: any = { base_rate_per_view: n };
    const q = rateId
      ? (supabase as any).from("monetization_config").update(payload).eq("id", rateId)
      : (supabase as any).from("monetization_config").insert(payload);
    const { error } = await q;
    setSavingRate(false);
    if (error) return toast({ title: "Save failed", description: error.message, variant: "destructive" });
    toast({ title: "Rate updated" });
    load();
  };

  const filtered = videos.filter((v) => {
    const q = search.toLowerCase();
    return !q
      || v.title.toLowerCase().includes(q)
      || (v.profiles?.email ?? "").toLowerCase().includes(q)
      || (v.profiles?.full_name ?? "").toLowerCase().includes(q);
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-foreground">Video Moderation</h1>
          <p className="text-muted-foreground text-sm mt-1">Approve, publish, or remove creator uploads.</p>
        </div>
        <div className="flex items-center gap-2">
          <DollarSign className="h-4 w-4 text-muted-foreground" />
          <Input
            type="number" min={0} step={0.0001} value={rate}
            onChange={(e) => setRate(e.target.value)}
            className="w-32 font-mono"
            aria-label="Base rate per view"
          />
          <span className="text-xs text-muted-foreground">USD / view</span>
          <Button size="sm" onClick={saveRate} disabled={savingRate}>
            {savingRate ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4 mr-1" />} Save
          </Button>
        </div>
      </div>

      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search title or creator…" className="pl-10" />
      </div>

      <div className="rounded-xl border border-border bg-card overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="border-border bg-muted/30">
              <TableHead>Title</TableHead>
              <TableHead>Creator</TableHead>
              <TableHead>Views</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Uploaded</TableHead>
              <TableHead>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading && (
              <TableRow><TableCell colSpan={6} className="text-center py-8"><Loader2 className="h-5 w-5 animate-spin inline" /></TableCell></TableRow>
            )}
            {!loading && filtered.length === 0 && (
              <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground py-8">No videos found</TableCell></TableRow>
            )}
            {filtered.map((v) => (
              <TableRow key={v.id} className="border-border hover:bg-muted/20">
                <TableCell className="font-medium max-w-[260px] truncate">{v.title}</TableCell>
                <TableCell className="text-sm text-muted-foreground">{v.profiles?.full_name || v.profiles?.email || "—"}</TableCell>
                <TableCell className="font-mono tabular-nums">{v.view_count.toLocaleString()}</TableCell>
                <TableCell>
                  <Badge className={v.is_published ? "bg-[hsl(142,71%,45%)]/15 text-[hsl(142,71%,45%)] border-[hsl(142,71%,45%)]/30" : "bg-muted text-muted-foreground border-border"}>
                    {v.is_published ? "Published" : "Hidden"}
                  </Badge>
                </TableCell>
                <TableCell className="text-xs text-muted-foreground">{new Date(v.created_at).toLocaleDateString()}</TableCell>
                <TableCell>
                  <div className="flex gap-2">
                    <Button size="sm" variant="outline" onClick={() => togglePublish(v)} aria-label={v.is_published ? "Unpublish" : "Publish"}>
                      {v.is_published ? <><EyeOff className="h-4 w-4 mr-1" /> Hide</> : <><Eye className="h-4 w-4 mr-1" /> Publish</>}
                    </Button>
                    <Button size="sm" variant="destructive" onClick={() => removeVideo(v)} aria-label="Delete video">
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
};

export default AdminVideos;
