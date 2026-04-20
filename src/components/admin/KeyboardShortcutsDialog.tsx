import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Keyboard } from "lucide-react";

interface Shortcut {
  keys: string[];
  description: string;
}

const SHORTCUTS: { group: string; items: Shortcut[] }[] = [
  {
    group: "Global",
    items: [
      { keys: ["?"], description: "Show this keyboard shortcuts help" },
      { keys: ["/"], description: "Focus the search input on the current page" },
    ],
  },
  {
    group: "Tables",
    items: [
      { keys: ["j"], description: "Move focus to the next row" },
      { keys: ["k"], description: "Move focus to the previous row" },
      { keys: ["Enter"], description: "Open the focused row's detail/receipt" },
    ],
  },
  {
    group: "Saved views",
    items: [
      { keys: ["Click", "Views"], description: "Open the saved-views popover to apply or save filter combos" },
    ],
  },
];

const KeyboardShortcutsDialog = () => {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      const inField = t?.tagName === "INPUT" || t?.tagName === "TEXTAREA" || t?.isContentEditable;
      if (e.key === "?" && !inField) {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Keyboard className="h-5 w-5 text-primary" />
            Keyboard shortcuts
          </DialogTitle>
          <DialogDescription>
            Speed up admin work — these shortcuts are available on every admin page.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-5 mt-2">
          {SHORTCUTS.map((g) => (
            <div key={g.group}>
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-2">{g.group}</p>
              <ul className="space-y-2">
                {g.items.map((s) => (
                  <li key={s.description} className="flex items-center justify-between gap-3">
                    <span className="text-sm text-foreground">{s.description}</span>
                    <div className="flex gap-1 shrink-0">
                      {s.keys.map((k) => (
                        <Badge
                          key={k}
                          variant="outline"
                          className="font-mono text-xs px-2 py-0.5 bg-muted/50 border-border"
                        >
                          {k}
                        </Badge>
                      ))}
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default KeyboardShortcutsDialog;
