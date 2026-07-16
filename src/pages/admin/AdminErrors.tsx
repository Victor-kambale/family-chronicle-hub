import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { AlertTriangle, RefreshCw } from "lucide-react";
import { formatDistanceToNow } from "date-fns";

type Row = {
  id: string; user_id: string | null; session_id: string | null;
  scope: string | null; message: string; stack: string | null;
  path: string | null; user_agent: string | null; created_at: string;
};

const AdminErrors = () => {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [active, setActive] = useState<Row | null>(null);

  const load = async () => {
    setLoading(true);
    const { data } = await (supabase as any)
      .from("client_errors").select("*")
      .order("created_at", { ascending: false })
      .limit(200);
    setRows(data ?? []);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl md:text-3xl font-bold flex items-center gap-2">
            <AlertTriangle className="h-6 w-6 text-destructive" /> Client Errors
          </h1>
          <p className="text-sm text-muted-foreground">Last 200 errors caught by ErrorBoundary across the app.</p>
        </div>
        <Button variant="outline" size="sm" onClick={load} disabled={loading}>
          <RefreshCw className={`h-4 w-4 mr-2 ${loading ? "animate-spin" : ""}`} /> Refresh
        </Button>
      </div>

      <div className="rounded-xl border border-border bg-card/60 backdrop-blur overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>When</TableHead>
              <TableHead>Scope</TableHead>
              <TableHead>Message</TableHead>
              <TableHead>Path</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 && !loading && (
              <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground py-8">No errors reported. 🎉</TableCell></TableRow>
            )}
            {rows.map((r) => (
              <TableRow key={r.id}>
                <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                  {formatDistanceToNow(new Date(r.created_at), { addSuffix: true })}
                </TableCell>
                <TableCell><Badge variant="outline">{r.scope ?? "app"}</Badge></TableCell>
                <TableCell className="font-mono text-xs max-w-[280px] truncate" title={r.message}>{r.message}</TableCell>
                <TableCell className="text-xs text-muted-foreground">{r.path ?? "—"}</TableCell>
                <TableCell><Button size="sm" variant="ghost" onClick={() => setActive(r)}>Details</Button></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <Sheet open={!!active} onOpenChange={(o) => !o && setActive(null)}>
        <SheetContent className="w-full sm:max-w-xl overflow-y-auto">
          <SheetHeader><SheetTitle>Error details</SheetTitle></SheetHeader>
          {active && (
            <div className="mt-4 space-y-3 text-sm">
              <div><span className="text-muted-foreground">Message: </span><span className="font-mono">{active.message}</span></div>
              <div><span className="text-muted-foreground">Scope: </span>{active.scope ?? "—"}</div>
              <div><span className="text-muted-foreground">Path: </span>{active.path ?? "—"}</div>
              <div><span className="text-muted-foreground">User: </span>{active.user_id ?? "guest"}</div>
              <div><span className="text-muted-foreground">Session: </span>{active.session_id ?? "—"}</div>
              <div><span className="text-muted-foreground">UA: </span><span className="text-xs">{active.user_agent ?? "—"}</span></div>
              <div>
                <p className="text-muted-foreground mb-1">Stack</p>
                <pre className="bg-muted/50 rounded-lg p-3 text-[11px] overflow-auto max-h-[50vh] whitespace-pre-wrap break-all">{active.stack ?? "—"}</pre>
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
};

export default AdminErrors;
