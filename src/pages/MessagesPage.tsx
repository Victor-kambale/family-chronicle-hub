import { useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Loader2, Send, MessageCircle, Search } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { toast } from "sonner";

interface DM {
  id: string;
  sender_id: string;
  recipient_id: string;
  body: string;
  read_at: string | null;
  created_at: string;
}

interface ProfileLite { user_id: string; full_name: string | null; }

export default function MessagesPage() {
  const { user } = useAuth();
  const [threads, setThreads] = useState<Record<string, { last: DM; profile?: ProfileLite; unread: number }>>({});
  const [active, setActive] = useState<string | null>(null);
  const [messages, setMessages] = useState<DM[]>([]);
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [results, setResults] = useState<ProfileLite[]>([]);
  const scrollRef = useRef<HTMLDivElement>(null);

  const loadThreads = async () => {
    if (!user) return;
    const { data } = await (supabase as any)
      .from("direct_messages")
      .select("*")
      .or(`sender_id.eq.${user.id},recipient_id.eq.${user.id}`)
      .order("created_at", { ascending: false })
      .limit(200);
    const list = (data as DM[]) ?? [];
    const map: Record<string, { last: DM; unread: number }> = {};
    for (const m of list) {
      const other = m.sender_id === user.id ? m.recipient_id : m.sender_id;
      if (!map[other]) map[other] = { last: m, unread: 0 };
      if (m.recipient_id === user.id && !m.read_at) map[other].unread++;
    }
    const ids = Object.keys(map);
    let profs: ProfileLite[] = [];
    if (ids.length) {
      const { data: p } = await (supabase as any)
        .from("profiles").select("user_id, full_name").in("user_id", ids);
      profs = (p as ProfileLite[]) ?? [];
    }
    const enriched: typeof threads = {};
    for (const id of ids) {
      enriched[id] = { ...map[id], profile: profs.find((p) => p.user_id === id) };
    }
    setThreads(enriched);
    setLoading(false);
  };

  const loadMessages = async (other: string) => {
    if (!user) return;
    const { data } = await (supabase as any)
      .from("direct_messages")
      .select("*")
      .or(`and(sender_id.eq.${user.id},recipient_id.eq.${other}),and(sender_id.eq.${other},recipient_id.eq.${user.id})`)
      .order("created_at", { ascending: true })
      .limit(500);
    setMessages((data as DM[]) ?? []);
    setTimeout(() => scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight }), 50);
    // mark read
    await (supabase as any)
      .from("direct_messages")
      .update({ read_at: new Date().toISOString() })
      .eq("recipient_id", user.id)
      .eq("sender_id", other)
      .is("read_at", null);
  };

  useEffect(() => { loadThreads(); /* eslint-disable-next-line */ }, [user?.id]);
  useEffect(() => { if (active) loadMessages(active); /* eslint-disable-next-line */ }, [active]);

  useEffect(() => {
    if (!user) return;
    const ch = (supabase as any)
      .channel(`dm-${user.id}`)
      .on("postgres_changes",
        { event: "INSERT", schema: "public", table: "direct_messages", filter: `recipient_id=eq.${user.id}` },
        (payload: any) => {
          loadThreads();
          if (active && payload.new.sender_id === active) loadMessages(active);
        })
      .subscribe();
    return () => { (supabase as any).removeChannel(ch); };
    // eslint-disable-next-line
  }, [user?.id, active]);

  const send = async () => {
    if (!user || !active) return;
    const t = body.trim();
    if (!t) return;
    setSending(true);
    const { error } = await (supabase as any)
      .from("direct_messages").insert({ sender_id: user.id, recipient_id: active, body: t });
    setSending(false);
    if (error) return toast.error(error.message);
    setBody("");
    loadMessages(active);
    loadThreads();
  };

  const runSearch = async (q: string) => {
    setSearch(q);
    if (q.trim().length < 2) { setResults([]); return; }
    const { data } = await (supabase as any)
      .from("profiles").select("user_id, full_name")
      .ilike("full_name", `%${q}%`).limit(8);
    setResults(((data as ProfileLite[]) ?? []).filter((p) => p.user_id !== user?.id));
  };

  const threadList = useMemo(
    () => Object.entries(threads).sort((a, b) => new Date(b[1].last.created_at).getTime() - new Date(a[1].last.created_at).getTime()),
    [threads]
  );

  return (
    <div className="max-w-6xl mx-auto">
      <div className="mb-4 flex items-center gap-2">
        <MessageCircle className="h-6 w-6 text-amber-500" />
        <h1 className="text-2xl font-display font-bold">Messages</h1>
      </div>

      <div className="grid md:grid-cols-[320px_1fr] gap-4 h-[calc(100vh-220px)] min-h-[500px]">
        {/* Threads */}
        <aside className="rounded-xl border border-border/60 bg-card/60 backdrop-blur flex flex-col overflow-hidden">
          <div className="p-3 border-b space-y-2">
            <div className="relative">
              <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => runSearch(e.target.value)}
                placeholder="Find a member…"
                className="pl-8 h-9"
              />
            </div>
            {results.length > 0 && (
              <ul className="rounded-lg border bg-background/80 divide-y">
                {results.map((r) => (
                  <li key={r.user_id}>
                    <button
                      onClick={() => { setActive(r.user_id); setResults([]); setSearch(""); }}
                      className="w-full text-left px-3 py-2 text-sm hover:bg-accent"
                    >
                      {r.full_name ?? "Member"}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <ul className="flex-1 overflow-y-auto divide-y">
            {loading && <li className="p-4 text-center"><Loader2 className="h-4 w-4 animate-spin mx-auto" /></li>}
            {!loading && threadList.length === 0 && (
              <li className="p-6 text-center text-xs text-muted-foreground">
                No conversations yet. Search for a member to start.
              </li>
            )}
            {threadList.map(([other, t]) => (
              <li key={other}>
                <button
                  onClick={() => setActive(other)}
                  className={`w-full text-left p-3 hover:bg-accent transition ${active === other ? "bg-accent" : ""}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold truncate">{t.profile?.full_name ?? "Member"}</span>
                    {t.unread > 0 && (
                      <span className="text-[10px] bg-amber-500 text-white rounded-full px-1.5 py-0.5 font-bold">
                        {t.unread}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground truncate mt-0.5">{t.last.body}</p>
                  <p className="text-[10px] text-muted-foreground mt-0.5">
                    {formatDistanceToNow(new Date(t.last.created_at), { addSuffix: true })}
                  </p>
                </button>
              </li>
            ))}
          </ul>
        </aside>

        {/* Conversation */}
        <section className="rounded-xl border border-border/60 bg-card/60 backdrop-blur flex flex-col overflow-hidden">
          {!active ? (
            <div className="flex-1 flex items-center justify-center text-sm text-muted-foreground p-6 text-center">
              Pick a conversation or search for a member to start messaging.
            </div>
          ) : (
            <>
              <div className="px-4 py-3 border-b text-sm font-semibold">
                {threads[active]?.profile?.full_name ?? "Member"}
              </div>
              <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-2">
                {messages.map((m) => {
                  const mine = m.sender_id === user?.id;
                  return (
                    <div key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                      <div className={`max-w-[75%] rounded-2xl px-3 py-2 text-sm ${
                        mine ? "bg-amber-500 text-white rounded-br-sm" : "bg-muted rounded-bl-sm"
                      }`}>
                        <p className="whitespace-pre-wrap">{m.body}</p>
                        <p className={`text-[10px] mt-1 ${mine ? "text-white/70" : "text-muted-foreground"}`}>
                          {formatDistanceToNow(new Date(m.created_at), { addSuffix: true })}
                        </p>
                      </div>
                    </div>
                  );
                })}
                {messages.length === 0 && (
                  <p className="text-xs text-muted-foreground text-center py-6">Say hi 👋</p>
                )}
              </div>
              <div className="border-t p-3 flex gap-2">
                <Textarea
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }}
                  placeholder="Write a message…"
                  className="min-h-[44px] max-h-32 resize-none"
                  maxLength={4000}
                />
                <Button onClick={send} disabled={sending || !body.trim()} className="self-end">
                  {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                </Button>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
