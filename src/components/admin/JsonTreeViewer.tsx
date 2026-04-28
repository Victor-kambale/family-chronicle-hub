import { useState, useMemo } from "react";
import { ChevronRight, ChevronDown, Copy, Check } from "lucide-react";
import { cn } from "@/lib/utils";

type JsonValue = string | number | boolean | null | JsonValue[] | { [k: string]: JsonValue };

interface NodeProps {
  name?: string;
  value: JsonValue;
  depth: number;
  defaultOpen: boolean;
  isLast?: boolean;
}

const TokenString = ({ v }: { v: string }) => (
  <span className="text-emerald-600 dark:text-emerald-400">"{v}"</span>
);
const TokenNumber = ({ v }: { v: number }) => (
  <span className="text-amber-600 dark:text-amber-400">{v}</span>
);
const TokenBool = ({ v }: { v: boolean }) => (
  <span className="text-purple-600 dark:text-purple-400">{String(v)}</span>
);
const TokenNull = () => (
  <span className="text-muted-foreground italic">null</span>
);

const renderPrimitive = (v: JsonValue) => {
  if (v === null) return <TokenNull />;
  if (typeof v === "string") return <TokenString v={v} />;
  if (typeof v === "number") return <TokenNumber v={v} />;
  if (typeof v === "boolean") return <TokenBool v={v} />;
  return null;
};

const Node = ({ name, value, depth, defaultOpen, isLast }: NodeProps) => {
  const [open, setOpen] = useState(defaultOpen);
  const isObject = value !== null && typeof value === "object";
  const isArray = Array.isArray(value);
  const entries: [string, JsonValue][] = isObject
    ? isArray
      ? (value as JsonValue[]).map((v, i) => [String(i), v])
      : Object.entries(value as Record<string, JsonValue>)
    : [];

  const indent = { paddingLeft: `${depth * 12}px` };
  const bracketOpen = isArray ? "[" : "{";
  const bracketClose = isArray ? "]" : "}";
  const summary = isArray
    ? `${entries.length} item${entries.length === 1 ? "" : "s"}`
    : `${entries.length} key${entries.length === 1 ? "" : "s"}`;

  if (!isObject) {
    return (
      <div className="leading-6 font-mono text-xs" style={indent}>
        {name !== undefined && (
          <>
            <span className="text-sky-700 dark:text-sky-400">"{name}"</span>
            <span className="text-muted-foreground">: </span>
          </>
        )}
        {renderPrimitive(value)}
        {!isLast && <span className="text-muted-foreground">,</span>}
      </div>
    );
  }

  return (
    <div className="font-mono text-xs">
      <div
        className="flex items-start leading-6 cursor-pointer hover:bg-muted/40 rounded"
        style={indent}
        onClick={() => setOpen((o) => !o)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            setOpen((o) => !o);
          }
        }}
        aria-expanded={open}
      >
        <span className="text-muted-foreground mr-1 mt-0.5">
          {open ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
        </span>
        {name !== undefined && (
          <>
            <span className="text-sky-700 dark:text-sky-400">"{name}"</span>
            <span className="text-muted-foreground">: </span>
          </>
        )}
        <span className="text-muted-foreground">{bracketOpen}</span>
        {!open && (
          <span className="text-muted-foreground/70 ml-1">
            {summary} {bracketClose}
            {!isLast && ","}
          </span>
        )}
      </div>
      {open && (
        <>
          {entries.map(([k, v], i) => (
            <Node
              key={k}
              name={isArray ? undefined : k}
              value={v}
              depth={depth + 1}
              defaultOpen={depth < 1}
              isLast={i === entries.length - 1}
            />
          ))}
          <div className="leading-6 text-muted-foreground" style={indent}>
            {bracketClose}
            {!isLast && ","}
          </div>
        </>
      )}
    </div>
  );
};

interface JsonTreeViewerProps {
  data: unknown;
  className?: string;
  defaultOpenDepth?: number;
}

export const JsonTreeViewer = ({ data, className, defaultOpenDepth = 1 }: JsonTreeViewerProps) => {
  const [copied, setCopied] = useState(false);
  const [allOpen, setAllOpen] = useState<boolean | null>(null);
  // We use a key to force remount when expand-all / collapse-all toggles
  const [resetKey, setResetKey] = useState(0);

  const pretty = useMemo(() => JSON.stringify(data, null, 2), [data]);

  const onCopy = async () => {
    try {
      await navigator.clipboard.writeText(pretty);
      setCopied(true);
      setTimeout(() => setCopied(false), 1200);
    } catch {
      /* ignore */
    }
  };

  const expandAll = () => {
    setAllOpen(true);
    setResetKey((k) => k + 1);
  };
  const collapseAll = () => {
    setAllOpen(false);
    setResetKey((k) => k + 1);
  };

  return (
    <div className={cn("rounded-md border bg-muted/30", className)}>
      <div className="flex items-center justify-between border-b px-2 py-1.5 bg-muted/40">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={expandAll}
            className="text-xs px-2 py-0.5 rounded hover:bg-muted-foreground/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            aria-label="Expand all JSON nodes"
          >
            Expand all
          </button>
          <button
            type="button"
            onClick={collapseAll}
            className="text-xs px-2 py-0.5 rounded hover:bg-muted-foreground/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            aria-label="Collapse all JSON nodes"
          >
            Collapse all
          </button>
        </div>
        <button
          type="button"
          onClick={onCopy}
          className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded hover:bg-muted-foreground/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          aria-label="Copy raw JSON"
        >
          {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <div className="p-2 overflow-x-auto max-h-[420px] overflow-y-auto">
        <Node
          key={resetKey}
          value={data as JsonValue}
          depth={0}
          defaultOpen={allOpen ?? defaultOpenDepth > 0}
        />
      </div>
    </div>
  );
};

export default JsonTreeViewer;
