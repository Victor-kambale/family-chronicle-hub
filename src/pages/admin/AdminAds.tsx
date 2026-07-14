import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { toast } from "sonner";
import { Plus, Trash2, MousePointerClick, Eye, Power } from "lucide-react";

type Slot = { id: string; slug: string; name: string; is_active: boolean; width: number | null; height: number | null };
type Creative = {
  id: string; slot_id: string; title: string; body: string | null; image_url: string | null;
  target_url: string; country_tier: string; weight: number; is_active: boolean;
};
type Stats = Record<string, { impressions: number; clicks: number }>;

const emptyForm = { slot_id: "", title: "", body: "", image_url: "", target_url: "", country_tier: "ALL", weight: 1 };

const AdminAds = () => {
  const [slots, setSlots] = useState<Slot[]>([]);
  const [creatives, setCreatives] = useState<Creative[]>([]);
  const [stats, setStats] = useState<Stats>({});
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);

  const load = async () => {
    const [{ data: s }, { data: c }, { data: ev }] = await Promise.all([
      (supabase as any).from("ad_slots").select("*").order("slug"),
      (supabase as any).from("ad_creatives").select("*").order("created_at", { ascending: false }),
      (supabase as any).from("ad_events").select("creative_id,event_type"),
    ]);
    setSlots(s || []);
    setCreatives(c || []);
    const agg: Stats = {};
    (ev || []).forEach((e: any) => {
      const row = agg[e.creative_id] ||= { impressions: 0, clicks: 0 };
      if (e.event_type === "impression") row.impressions++; else if (e.event_type === "click") row.clicks++;
    });
    setStats(agg);
  };

  useEffect(() => { load(); }, []);

  const save = async () => {
    if (!form.slot_id || !form.title || !form.target_url) {
      toast.error("Slot, title and target URL are required"); return;
    }
    const { error } = await (supabase as any).from("ad_creatives").insert({
      slot_id: form.slot_id, title: form.title, body: form.body || null,
      image_url: form.image_url || null, target_url: form.target_url,
      country_tier: form.country_tier, weight: Number(form.weight) || 1,
    });
    if (error) return toast.error(error.message);
    toast.success("Ad creative added");
    setForm(emptyForm); setOpen(false); load();
  };

  const toggle = async (c: Creative) => {
    await (supabase as any).from("ad_creatives").update({ is_active: !c.is_active }).eq("id", c.id);
    load();
  };
  const remove = async (id: string) => {
    if (!confirm("Delete this creative?")) return;
    await (supabase as any).from("ad_creatives").delete().eq("id", id);
    load();
  };
  const toggleSlot = async (s: Slot) => {
    await (supabase as any).from("ad_slots").update({ is_active: !s.is_active }).eq("id", s.id);
    load();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="font-display text-2xl md:text-3xl font-bold">Ads Manager</h1>
          <p className="text-sm text-muted-foreground">Slots, creatives, country tiers, and live performance.</p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button><Plus className="h-4 w-4 mr-2" /> New creative</Button>
          </DialogTrigger>
          <DialogContent className="max-w-lg">
            <DialogHeader><DialogTitle>Create ad creative</DialogTitle></DialogHeader>
            <div className="space-y-3">
              <div>
                <Label>Slot</Label>
                <Select value={form.slot_id} onValueChange={(v) => setForm({ ...form, slot_id: v })}>
                  <SelectTrigger><SelectValue placeholder="Choose a slot" /></SelectTrigger>
                  <SelectContent>
                    {slots.map((s) => <SelectItem key={s.id} value={s.id}>{s.name} ({s.slug})</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div><Label>Title</Label><Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></div>
              <div><Label>Body</Label><Textarea rows={2} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} /></div>
              <div><Label>Image URL</Label><Input value={form.image_url} onChange={(e) => setForm({ ...form, image_url: e.target.value })} placeholder="https://…" /></div>
              <div><Label>Target URL</Label><Input value={form.target_url} onChange={(e) => setForm({ ...form, target_url: e.target.value })} placeholder="https://…" /></div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label>Country tier</Label>
                  <Select value={form.country_tier} onValueChange={(v) => setForm({ ...form, country_tier: v })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ALL">All countries</SelectItem>
                      <SelectItem value="T1">Tier 1 (US/UK/CA/AU/DE)</SelectItem>
                      <SelectItem value="T2">Tier 2 (EU rest, LATAM, APAC)</SelectItem>
                      <SelectItem value="T3">Tier 3 (Africa, SEA rest)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Weight</Label>
                  <Input type="number" min={1} value={form.weight} onChange={(e) => setForm({ ...form, weight: Number(e.target.value) })} />
                </div>
              </div>
            </div>
            <DialogFooter><Button onClick={save}>Create</Button></DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {/* Slots */}
      <Card>
        <CardHeader><CardTitle>Slots</CardTitle></CardHeader>
        <CardContent className="grid gap-3 md:grid-cols-3">
          {slots.map((s) => (
            <div key={s.id} className="border rounded-lg p-3 flex items-start justify-between gap-3 bg-card/50">
              <div>
                <p className="font-medium">{s.name}</p>
                <p className="text-xs text-muted-foreground font-mono">{s.slug}</p>
                <p className="text-xs mt-1">{s.width}×{s.height}</p>
              </div>
              <Button size="sm" variant={s.is_active ? "default" : "outline"} onClick={() => toggleSlot(s)}>
                <Power className="h-3.5 w-3.5 mr-1" /> {s.is_active ? "On" : "Off"}
              </Button>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Creatives */}
      <Card>
        <CardHeader><CardTitle>Creatives</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          {creatives.length === 0 && <p className="text-sm text-muted-foreground">No creatives yet.</p>}
          {creatives.map((c) => {
            const slot = slots.find((s) => s.id === c.slot_id);
            const st = stats[c.id] || { impressions: 0, clicks: 0 };
            const ctr = st.impressions ? ((st.clicks / st.impressions) * 100).toFixed(1) : "0.0";
            return (
              <div key={c.id} className="border rounded-lg p-3 flex items-center justify-between gap-3 flex-wrap bg-card/50">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="font-medium truncate">{c.title}</p>
                    <Badge variant="outline">{c.country_tier}</Badge>
                    <Badge variant="secondary">w{c.weight}</Badge>
                    {!c.is_active && <Badge variant="destructive">Paused</Badge>}
                  </div>
                  <p className="text-xs text-muted-foreground truncate">{slot?.name} · <a href={c.target_url} target="_blank" rel="noreferrer" className="underline">{c.target_url}</a></p>
                </div>
                <div className="flex items-center gap-4 text-xs text-muted-foreground">
                  <span className="flex items-center gap-1"><Eye className="h-3.5 w-3.5" />{st.impressions}</span>
                  <span className="flex items-center gap-1"><MousePointerClick className="h-3.5 w-3.5" />{st.clicks}</span>
                  <span>CTR {ctr}%</span>
                </div>
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" onClick={() => toggle(c)}>{c.is_active ? "Pause" : "Resume"}</Button>
                  <Button size="sm" variant="ghost" onClick={() => remove(c.id)}><Trash2 className="h-4 w-4" /></Button>
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>
    </div>
  );
};

export default AdminAds;
