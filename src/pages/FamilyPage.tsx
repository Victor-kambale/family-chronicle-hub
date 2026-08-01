import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { TreePine, Loader2 } from "lucide-react";

interface Profile {
  user_id: string;
  full_name: string | null;
  email: string;
  created_at: string;
}

const FamilyPage = () => {
  const [people, setPeople] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    (async () => {
      const { data } = await supabase
        .from("profiles")
        .select("user_id, full_name, email, created_at")
        .order("created_at", { ascending: true })
        .limit(80);
      if (active) {
        setPeople((data as Profile[]) ?? []);
        setLoading(false);
      }
    })();
    return () => { active = false; };
  }, []);

  const generations = useMemo(() => {
    const size = 4;
    const out: Profile[][] = [];
    for (let i = 0; i < people.length; i += size) out.push(people.slice(i, i + size));
    return out;
  }, [people]);

  return (
    <div className="space-y-4 sm:space-y-6">
      <header className="flex items-center gap-2">
        <span className="p-2 rounded-lg bg-primary/10 shrink-0"><TreePine className="h-5 w-5 text-primary" /></span>
        <div className="min-w-0">
          <h1 className="font-display text-xl sm:text-2xl font-bold truncate">Family Tree</h1>
          <p className="text-xs sm:text-sm text-muted-foreground">Members grouped by the order they joined</p>
        </div>
      </header>

      {loading ? (
        <div className="flex justify-center py-16"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>
      ) : people.length === 0 ? (
        <p className="text-sm text-muted-foreground text-center py-10">No family members yet.</p>
      ) : (
        <div className="space-y-6">
          {generations.map((row, i) => (
            <div key={i} className="relative">
              <p className="text-[11px] uppercase tracking-wider text-muted-foreground mb-2">Circle {i + 1}</p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3">
                {row.map((p) => {
                  const name = p.full_name || p.email.split("@")[0];
                  return (
                    <div key={p.user_id} className="rounded-xl border border-border bg-card/80 backdrop-blur p-3 text-center">
                      <div className="mx-auto h-9 w-9 rounded-full gradient-warm flex items-center justify-center text-[11px] font-bold text-primary-foreground">
                        {name.slice(0, 2).toUpperCase()}
                      </div>
                      <p className="mt-2 text-xs font-medium truncate">{name}</p>
                      <p className="text-[10px] text-muted-foreground">
                        {new Date(p.created_at).getFullYear()}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default FamilyPage;
