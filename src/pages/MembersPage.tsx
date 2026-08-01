import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Users, Search, Loader2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import FollowButton from "@/components/social/FollowButton";

interface Profile {
  user_id: string;
  full_name: string | null;
  email: string;
  bio: string | null;
  avatar_url: string | null;
}

const MembersPage = () => {
  const [members, setMembers] = useState<Profile[]>([]);
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      const { data } = await supabase
        .from("profiles")
        .select("user_id, full_name, email, bio, avatar_url")
        .order("created_at", { ascending: false })
        .limit(60);
      if (active) {
        setMembers((data as Profile[]) ?? []);
        setLoading(false);
      }
    };
    load();
    return () => { active = false; };
  }, []);

  const filtered = members.filter((m) => {
    const t = `${m.full_name ?? ""} ${m.email}`.toLowerCase();
    return t.includes(q.trim().toLowerCase());
  });

  return (
    <div className="space-y-4 sm:space-y-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2 min-w-0">
          <span className="p-2 rounded-lg bg-primary/10 shrink-0"><Users className="h-5 w-5 text-primary" /></span>
          <div className="min-w-0">
            <h1 className="font-display text-xl sm:text-2xl font-bold truncate">Members</h1>
            <p className="text-xs sm:text-sm text-muted-foreground">Everyone in the family circle</p>
          </div>
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search members"
            aria-label="Search members"
            className="pl-9"
          />
        </div>
      </header>

      {loading ? (
        <div className="flex justify-center py-16"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>
      ) : filtered.length === 0 ? (
        <p className="text-sm text-muted-foreground py-10 text-center">No members found.</p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((m) => {
            const name = m.full_name || m.email.split("@")[0];
            return (
              <li key={m.user_id} className="rounded-xl border border-border bg-card/80 backdrop-blur p-3 sm:p-4 flex items-center gap-3">
                <div className="h-10 w-10 shrink-0 rounded-full gradient-warm flex items-center justify-center text-xs font-bold text-primary-foreground">
                  {name.slice(0, 2).toUpperCase()}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium truncate">{name}</p>
                  <p className="text-[11px] text-muted-foreground truncate">{m.bio || m.email}</p>
                </div>
                <FollowButton targetUserId={m.user_id} />
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};

export default MembersPage;
