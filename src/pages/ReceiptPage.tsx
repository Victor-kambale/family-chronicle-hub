import { useEffect, useState, useRef } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import QRCode from "react-qr-code";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Loader2, Download, CheckCircle, XCircle, ShieldCheck, FileText } from "lucide-react";
import { motion } from "framer-motion";
import html2canvas from "html2canvas";
import jsPDF from "jspdf";

const ReceiptPage = () => {
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const isVerify = searchParams.get("verify") === "true";
  const [transaction, setTransaction] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [verified, setVerified] = useState<boolean | null>(null);
  const [pdfLoading, setPdfLoading] = useState(false);
  const receiptRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const fetch = async () => {
      const { data, error } = await supabase
        .from("transactions")
        .select("*")
        .eq("id", id!)
        .maybeSingle();
      if (data) {
        setTransaction(data);
        setVerified(data.status === "completed");
      } else {
        setVerified(false);
      }
      setLoading(false);
    };
    if (id) fetch();
  }, [id]);

  const receiptUrl = `${window.location.origin}/receipt/${id}?verify=true`;

  const handleDownloadPDF = async () => {
    if (!receiptRef.current) return;
    setPdfLoading(true);
    try {
      const canvas = await html2canvas(receiptRef.current, {
        scale: 2,
        backgroundColor: "#0a0a1a",
        useCORS: true,
      });
      const imgData = canvas.toDataURL("image/png");
      const pdf = new jsPDF("p", "mm", "a4");
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = (canvas.height * pdfWidth) / canvas.width;
      pdf.addImage(imgData, "PNG", 0, 0, pdfWidth, pdfHeight);
      pdf.save(`FYATU-Receipt-${transaction?.reference || id}.pdf`);
    } catch (e) {
      console.error("PDF generation failed:", e);
    }
    setPdfLoading(false);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!transaction) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-4">
        <div className="text-center">
          <XCircle className="h-16 w-16 text-destructive mx-auto mb-4" />
          <h1 className="text-2xl font-bold text-foreground mb-2">Invalid Receipt</h1>
          <p className="text-muted-foreground">This transaction does not exist or the receipt link is invalid.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center p-4">
      {/* Verification banner */}
      {isVerify && (
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className={`mb-6 w-full max-w-md rounded-xl border p-4 text-center ${
            verified
              ? "border-[hsl(142,71%,45%)]/30 bg-[hsl(142,71%,45%)]/10"
              : "border-destructive/30 bg-destructive/10"
          }`}
        >
          {verified ? (
            <>
              <ShieldCheck className="h-8 w-8 text-[hsl(142,71%,45%)] mx-auto mb-2" />
              <p className="font-bold text-[hsl(142,71%,45%)]">✓ Verified Authentic</p>
              <p className="text-sm text-muted-foreground mt-1">This receipt is genuine and verified on the FYATU platform.</p>
            </>
          ) : (
            <>
              <XCircle className="h-8 w-8 text-destructive mx-auto mb-2" />
              <p className="font-bold text-destructive">✗ Not Verified</p>
              <p className="text-sm text-muted-foreground mt-1">This transaction has not been approved yet or may be invalid.</p>
            </>
          )}
        </motion.div>
      )}

      {/* Receipt card */}
      <div ref={receiptRef} className="w-full max-w-md">
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="rounded-2xl border border-border bg-card overflow-hidden shadow-xl"
        >
          {/* Header */}
          <div className="bg-primary/10 border-b border-border px-6 py-5 text-center">
            <h1 className="font-display text-2xl font-bold text-foreground tracking-tight">FYATU</h1>
            <p className="text-xs text-muted-foreground mt-1">Official Transaction Receipt</p>
          </div>

          {/* Status */}
          <div className="px-6 pt-5 text-center">
            <Badge className={
              transaction.status === "completed"
                ? "bg-[hsl(142,71%,45%)]/15 text-[hsl(142,71%,45%)] border-[hsl(142,71%,45%)]/30 text-sm px-4 py-1"
                : transaction.status === "failed"
                ? "bg-destructive/15 text-destructive border-destructive/30 text-sm px-4 py-1"
                : "bg-primary/15 text-primary border-primary/30 text-sm px-4 py-1"
            }>
              {transaction.status === "completed" ? "✓ Completed" : transaction.status === "failed" ? "✗ Failed" : "⏳ Pending"}
            </Badge>
          </div>

          {/* Amount */}
          <div className="px-6 py-4 text-center">
            <p className="text-4xl font-bold text-foreground font-mono">${Number(transaction.amount).toFixed(2)}</p>
            <p className="text-sm text-muted-foreground">{transaction.currency || "USD"}</p>
          </div>

          {/* Details */}
          <div className="px-6 pb-4 space-y-3">
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Reference</span>
              <span className="text-foreground font-mono text-xs">{transaction.reference || "—"}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Type</span>
              <span className="text-foreground capitalize">{transaction.type}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Description</span>
              <span className="text-foreground text-right max-w-[200px] truncate">{transaction.description || "—"}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Date</span>
              <span className="text-foreground">{new Date(transaction.created_at).toLocaleDateString("en-US", {
                year: "numeric", month: "long", day: "numeric", hour: "2-digit", minute: "2-digit"
              })}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Transaction ID</span>
              <span className="text-foreground font-mono text-[10px]">{transaction.id}</span>
            </div>
          </div>

          {/* Divider */}
          <div className="px-6">
            <div className="border-t border-dashed border-border" />
          </div>

          {/* QR Code */}
          <div className="px-6 py-5 text-center">
            <p className="text-xs text-muted-foreground mb-3">Scan to verify this receipt</p>
            <div className="inline-block p-3 bg-white rounded-xl">
              <QRCode value={receiptUrl} size={120} level="H" />
            </div>
          </div>

          {/* Platform info & rules */}
          <div className="px-6 pb-5">
            <div className="rounded-xl bg-muted/30 border border-border p-4 space-y-2 text-[11px] text-muted-foreground">
              <p className="font-semibold text-foreground text-xs flex items-center gap-1">
                <FileText className="h-3 w-3" /> Platform Rules & Instructions
              </p>
              <ul className="list-disc list-inside space-y-1">
                <li>All transactions are securely processed and recorded on the FYATU platform.</li>
                <li>QR & manual payments require admin verification before completion.</li>
                <li>Receipts with a <span className="text-[hsl(142,71%,45%)] font-medium">✓ Verified</span> badge are authentic and confirmed.</li>
                <li>For disputes, contact support with your Transaction ID within 30 days.</li>
                <li>Refund requests are processed within 5-7 business days after approval.</li>
                <li>FYATU reserves the right to reject suspicious or fraudulent transactions.</li>
              </ul>
            </div>
          </div>

          {/* Footer */}
          <div className="bg-muted/20 border-t border-border px-6 py-3 text-center">
            <p className="text-[10px] text-muted-foreground">
              © {new Date().getFullYear()} FYATU • Secure Payment Platform • This is an official receipt
            </p>
          </div>
        </motion.div>
      </div>

      {/* Download button */}
      <div className="mt-6 flex gap-3">
        <Button onClick={handleDownloadPDF} disabled={pdfLoading} size="lg" className="gap-2">
          {pdfLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
          Download PDF Receipt
        </Button>
      </div>
    </div>
  );
};

export default ReceiptPage;
