import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Settings, Loader2, LogOut } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

const SettingsPage = () => {
  const { user, signOut } = useAuth();
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [bio, setBio] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!user) return;
    let active = true;
    (async () => {
      const { data } = await supabase
        .from("profiles")
        .select("full_name, phone, bio")
        .eq("user_id", user.id)
        .maybeSingle();
      if (active) {
        setFullName(data?.full_name ?? "");
        setPhone(data?.phone ?? "");
        setBio(data?.bio ?? "");
        setLoading(false);
      }
    })();
    return () => { active = false; };
  }, [user]);

  const save = async () => {
    if (!user) return;
    setSaving(true);
    const { error } = await supabase
      .from("profiles")
      .update({ full_name: fullName, phone, bio })
      .eq("user_id", user.id);
    setSaving(false);
    if (error) toast.error("Could not save your profile");
    else toast.success("Profile updated");
  };

  return (
    <div className="space-y-4 sm:space-y-6 max-w-2xl">
      <header className="flex items-center gap-2">
        <span className="p-2 rounded-lg bg-primary/10 shrink-0"><Settings className="h-5 w-5 text-primary" /></span>
        <div className="min-w-0">
          <h1 className="font-display text-xl sm:text-2xl font-bold truncate">Settings</h1>
          <p className="text-xs sm:text-sm text-muted-foreground truncate">{user?.email}</p>
        </div>
      </header>

      {loading ? (
        <div className="flex justify-center py-16"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>
      ) : (
        <div className="rounded-xl border border-border bg-card/80 backdrop-blur p-4 sm:p-6 space-y-4">
          <div className="space-y-2">
            <Label htmlFor="fullName">Full name</Label>
            <Input id="fullName" value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Your name" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="phone">Phone</Label>
            <Input id="phone" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+243..." inputMode="tel" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="bio">Bio</Label>
            <Textarea id="bio" value={bio} onChange={(e) => setBio(e.target.value)} rows={4} placeholder="Tell your family about you" />
          </div>
          <div className="flex flex-col sm:flex-row gap-2 pt-2">
            <Button onClick={save} disabled={saving} className="sm:w-auto w-full">
              {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Save changes
            </Button>
            <Button variant="outline" onClick={signOut} className="sm:w-auto w-full">
              <LogOut className="mr-2 h-4 w-4" /> Sign out
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};

export default SettingsPage;
