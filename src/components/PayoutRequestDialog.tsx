import { useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ArrowUpRight, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import { z } from "zod";

const schema = z.object({
  amount: z.number().positive("Amount must be > 0").max(1_000_000, "Too large"),
  method: z.enum(["bank", "mobile_money", "paypal"]),
  account_name: z.string().trim().min(2).max(120),
  account_number: z.string().trim().min(4).max(64),
  bank_or_provider: z.string().trim().min(2).max(120),
  note: z.string().trim().max(500).optional(),
});

interface Props {
  pendingBalance: number;
  currency?: string;
  onCreated?: () => void;
}

const PayoutRequestDialog = ({ pendingBalance, currency = "USD", onCreated }: Props) => {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [amount, setAmount] = useState<string>(pendingBalance.toFixed(2));
  const [method, setMethod] = useState<"bank" | "mobile_money" | "paypal">("bank");
  const [accountName, setAccountName] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [bankOrProvider, setBankOrProvider] = useState("");
  const [note, setNote] = useState("");

  const disabled = pendingBalance <= 0;

  const submit = async () => {
    if (!user) { toast.error("Sign in required"); return; }
    const parsed = schema.safeParse({
      amount: Number(amount),
      method,
      account_name: accountName,
      account_number: accountNumber,
      bank_or_provider: bankOrProvider,
      note: note || undefined,
    });
    if (!parsed.success) { toast.error(parsed.error.issues[0].message); return; }
    if (parsed.data.amount > pendingBalance + 0.0001) {
      toast.error(`Cannot exceed pending balance (${pendingBalance.toFixed(2)})`);
      return;
    }
    setSubmitting(true);
    try {
      const { error } = await (supabase as any).from("withdrawal_requests").insert({
        user_id: user.id,
        amount: parsed.data.amount,
        bank_details: {
          method: parsed.data.method,
          account_name: parsed.data.account_name,
          account_number: parsed.data.account_number,
          bank_or_provider: parsed.data.bank_or_provider,
          note: parsed.data.note || null,
          currency,
        },
        status: "pending",
      });
      if (error) throw error;
      toast.success("Payout request submitted — admin will review.");
      setOpen(false);
      onCreated?.();
    } catch (e: any) {
      toast.error(e.message || "Request failed");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!submitting) setOpen(o); }}>
      <DialogTrigger asChild>
        <button
          disabled={disabled}
          className="relative mt-5 w-full py-3 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-500 text-black font-bold flex items-center justify-center gap-2 hover:opacity-95 transition-opacity disabled:opacity-40 disabled:cursor-not-allowed"
        >
          Request payout <ArrowUpRight className="h-4 w-4" />
        </button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display">Request payout</DialogTitle>
          <DialogDescription>
            Pending balance: <span className="font-mono font-semibold text-foreground">{pendingBalance.toFixed(2)} {currency}</span>
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <div>
            <Label htmlFor="pr-amt">Amount</Label>
            <Input id="pr-amt" type="number" min={0.01} max={pendingBalance} step={0.01} value={amount} onChange={(e) => setAmount(e.target.value)} />
          </div>
          <div>
            <Label>Method</Label>
            <Select value={method} onValueChange={(v: any) => setMethod(v)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="bank">Bank transfer</SelectItem>
                <SelectItem value="mobile_money">Mobile money</SelectItem>
                <SelectItem value="paypal">PayPal</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label htmlFor="pr-name">Account holder name</Label>
            <Input id="pr-name" maxLength={120} value={accountName} onChange={(e) => setAccountName(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="pr-bank">{method === "paypal" ? "PayPal email" : method === "mobile_money" ? "Provider" : "Bank name"}</Label>
              <Input id="pr-bank" maxLength={120} value={bankOrProvider} onChange={(e) => setBankOrProvider(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="pr-acct">{method === "mobile_money" ? "Phone number" : "Account number"}</Label>
              <Input id="pr-acct" maxLength={64} value={accountNumber} onChange={(e) => setAccountNumber(e.target.value)} />
            </div>
          </div>
          <div>
            <Label htmlFor="pr-note">Note (optional)</Label>
            <Textarea id="pr-note" rows={2} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={() => setOpen(false)} disabled={submitting}>Cancel</Button>
          <Button onClick={submit} disabled={submitting}>
            {submitting ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Submitting…</> : "Submit request"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default PayoutRequestDialog;
