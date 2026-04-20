import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

interface TableSkeletonProps {
  columns: number;
  rows?: number;
  headers?: string[];
}

/**
 * Renders a table-shaped skeleton matching the dimensions of the real table,
 * so the layout doesn't jump while data is loading.
 */
const TableSkeleton = ({ columns, rows = 8, headers }: TableSkeletonProps) => {
  return (
    <div className="rounded-xl border border-border bg-card overflow-hidden">
      <Table>
        <TableHeader>
          <TableRow className="border-border bg-muted/30">
            {Array.from({ length: columns }).map((_, i) => (
              <TableHead key={i} className="text-muted-foreground">
                {headers?.[i] ?? <Skeleton className="h-4 w-16" />}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {Array.from({ length: rows }).map((_, rIdx) => (
            <TableRow key={rIdx} className="border-border">
              {Array.from({ length: columns }).map((_, cIdx) => (
                <TableCell key={cIdx}>
                  <Skeleton className="h-4 w-full max-w-[140px]" />
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
};

export default TableSkeleton;
