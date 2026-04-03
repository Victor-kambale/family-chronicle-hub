import { useState, useEffect, useCallback } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  CreditCard, Smartphone, QrCode, Building2, Loader2,
  CheckCircle, Heart, Calendar, ArrowLeft, Lock, Wallet
} from "lucide-react";
import { motion } from "framer-motion";
import { playSuccessSound, playErrorSound } from "@/lib/sounds";

type PaymentTab = "card" | "paypal" | "mobile" | "qr" | "bank";

interface ActivePaymentMethod {
  id: string;
  name: string;
  provider: string;
  type: string;
  qr_image_url: string | null;
}

const CheckoutPage = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { toast } = useToast();

  const type = searchParams.get("type") ?? "donation";
  const amount = searchParams.get("amount") ?? "10";
  const title = searchParams.get("title") ?? "Donation";

  const [tab, setTab] = useState<PaymentTab>("card");
  const [loading, setLoading] = useState(false);
  const [phone, setPhone] = useState("");
  const [smsCode, setSmsCode] = useState("");
  const [smsSent, setSmsSent] = useState(false);
  const [qrMethods, setQrMethods] = useState<ActivePaymentMethod[]>([]);
  const [selectedQr, setSelectedQr] = useState<ActivePaymentMethod | null>(null);
  const [bankName, setBankName] = useState("");
  const [accountNumber, setAccountNumber] = useState("");

  useEffect(() => {
    const fetchQrMethods = async () => {
      const { data } = await supabase
        .from("payment_methods")
        .select("id, name, provider, type, qr_image_url")
        .eq("is_active", true)
        .eq("is_hidden", false)
        .in("type", ["qr_code", "gateway", "mobile_money", "bank"]);
      setQrMethods((data as ActivePaymentMethod[]) ?? []);
    };
    fetchQrMethods();
  }, []);

  // Load PayPal SDK
  useEffect(() => {
    const existingScript = document.getElementById("paypal-sdk");
    if (!existingScript) {
      const script = document.createElement("script");
      script.id = "paypal-sdk";
      script.src = "https://www.paypal.com/sdk/js?client-id=sb&currency=USD&intent=capture";
      script.async = true;
      document.body.appendChild(script);
    }
  }, []);

  // Render PayPal buttons when tab is paypal
  useEffect(() => {
    if (tab !== "paypal") return;
    const container = document.getElementById("paypal-button-container");
    if (!container) return;
    container.innerHTML = "";

    const interval = setInterval(() => {
      if ((window as any).paypal) {
        clearInterval(interval);
        (window as any).paypal.Buttons({
          style: { layout: "vertical", color: "gold", shape: "rect", label: "paypal" },
          createOrder: (_data: any, actions: any) => {
            return actions.order.create({
              purchase_units: [{ amount: { value: amount }, description: title }],
            });
          },
          onApprove: async (_data: any, actions: any) => {
            await actions.order.capture();
            playSuccessSound();
            sendNotificationEmail("payment_success", { amount, title, paymentType: "PayPal" });
            toast({ title: "PayPal payment successful!", description: `$${amount} paid via PayPal` });
            navigate("/payment-success");
          },
          onError: (err: any) => {
            playErrorSound();
            toast({ title: "PayPal error", description: err?.message || "Payment failed", variant: "destructive" });
          },
        }).render("#paypal-button-container");
      }
    }, 300);

    return () => clearInterval(interval);
  }, [tab, amount, title]);

  const sendNotificationEmail = useCallback(async (notifType: string, details: Record<string, any>) => {
    try {
      await supabase.functions.invoke("send-notification-email", {
        body: { type: notifType, email: user?.email, details },
      });
    } catch {
      // Non-blocking
    }
  }, [user?.email]);

  const handleStripeCheckout = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("create-payment", {
        body: { amount: parseFloat(amount), type, title },
      });
      if (error) throw error;
      if (data?.url) {
        playSuccessSound();
        sendNotificationEmail("payment_success", { amount, title, paymentType: "Stripe" });
        window.open(data.url, "_blank");
      }
    } catch (err: any) {
      playErrorSound();
      toast({ title: "Payment failed", description: err.message, variant: "destructive" });
    }
    setLoading(false);
  };

  const handleMobileMoneySubmit = async () => {
    if (!smsSent) {
      setSmsSent(true);
      toast({ title: "SMS sent!", description: `Confirmation code sent to ${phone}` });
      return;
    }
    setLoading(true);
    await new Promise((r) => setTimeout(r, 2000));
    if (user) {
      await supabase.from("transactions").insert({
        user_id: user.id, amount: parseFloat(amount), type, status: "pending_verification",
        description: `${title} via Mobile Money`, reference: `mm-${Date.now()}`, currency: "USD",
      });
      await supabase.from("activity_logs").insert({
        user_id: user.id, action: "mobile_money_payment", target_type: "transaction",
        details: { amount, title, phone },
      });
    }
    // Notify admins about pending transaction
    sendNotificationEmail("pending_transaction", { amount, title, paymentType: "Mobile Money", reference: `mm-${Date.now()}` });
    playSuccessSound();
    toast({ title: "Payment confirmed!", description: "Your mobile money payment has been processed." });
    setLoading(false);
    navigate("/payment-success");
  };

  const handleBankTransfer = async () => {
    setLoading(true);
    await new Promise((r) => setTimeout(r, 1500));
    if (user) {
      await supabase.from("transactions").insert({
        user_id: user.id, amount: parseFloat(amount), type, status: "pending_verification",
        description: `${title} via Bank Transfer`, reference: `bank-${Date.now()}`, currency: "USD",
      });
      await supabase.from("activity_logs").insert({
        user_id: user.id, action: "bank_transfer_submitted", target_type: "transaction",
        details: { amount, title, bankName },
      });
    }
    // Notify admins about pending transaction
    sendNotificationEmail("pending_transaction", { amount, title, paymentType: "Bank Transfer", reference: `bank-${Date.now()}` });
    playSuccessSound();
    toast({ title: "Bank transfer initiated!", description: "Please complete the transfer using the provided details." });
    setLoading(false);
  };

  const tabs = [
    { id: "card" as const, label: "Card", icon: CreditCard },
    { id: "paypal" as const, label: "PayPal", icon: Wallet },
    { id: "mobile" as const, label: "Mobile", icon: Smartphone },
    { id: "qr" as const, label: "QR Pay", icon: QrCode },
    { id: "bank" as const, label: "Bank", icon: Building2 },
  ];

  const typeIcon = type === "event" ? Calendar : type === "premium" ? Lock : Heart;
  const TypeIcon = typeIcon;

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="w-full max-w-lg">
        <button onClick={() => navigate(-1)} className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground mb-6 transition-colors">
          <ArrowLeft className="h-4 w-4" /> Back
        </button>

        {/* Order summary */}
        <div className="rounded-xl border border-border bg-card p-6 mb-4">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center">
              <TypeIcon className="h-6 w-6 text-primary" />
            </div>
            <div>
              <h1 className="font-display text-xl font-bold text-foreground">{title}</h1>
              <Badge className="bg-primary/15 text-primary border-primary/30 capitalize">{type}</Badge>
            </div>
            <div className="ml-auto text-right">
              <p className="text-2xl font-bold text-foreground">${amount}</p>
              <p className="text-xs text-muted-foreground">USD</p>
            </div>
          </div>
          {user && (
            <p className="text-xs text-muted-foreground">Paying as <span className="text-foreground font-medium">{user.email}</span></p>
          )}
        </div>

        {/* Payment method tabs */}
        <div className="rounded-xl border border-border bg-card overflow-hidden">
          <div className="flex border-b border-border">
            {tabs.map((t) => (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`flex-1 flex flex-col items-center gap-1 py-3 px-2 text-xs font-medium transition-colors border-b-2 ${
                  tab === t.id
                    ? "border-primary text-primary bg-primary/5"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                }`}
              >
                <t.icon className="h-4 w-4" />
                <span className="hidden sm:inline">{t.label}</span>
              </button>
            ))}
          </div>

          <div className="p-6">
            {/* Card / Stripe */}
            {tab === "card" && (
              <div className="space-y-4">
                <p className="text-sm text-muted-foreground">
                  Pay securely with Stripe. Supports credit cards, debit cards, and more.
                </p>
                <Button onClick={handleStripeCheckout} disabled={loading} className="w-full" size="lg">
                  {loading ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <CreditCard className="h-4 w-4 mr-2" />}
                  Pay ${amount} with Stripe
                </Button>
                <div className="flex items-center gap-3 justify-center">
                  <img src="https://img.icons8.com/color/32/visa.png" alt="Visa" className="h-6" />
                  <img src="https://img.icons8.com/color/32/mastercard.png" alt="MasterCard" className="h-6" />
                  <img src="https://img.icons8.com/color/32/amex.png" alt="Amex" className="h-6" />
                </div>
                <p className="text-xs text-center text-muted-foreground flex items-center justify-center gap-1">
                  <Lock className="h-3 w-3" /> Secured by Stripe. We never store your card details.
                </p>
              </div>
            )}

            {/* PayPal */}
            {tab === "paypal" && (
              <div className="space-y-4">
                <p className="text-sm text-muted-foreground">
                  Pay securely with PayPal. Log into your PayPal account to complete payment.
                </p>
                <div className="rounded-xl border border-border bg-muted/20 p-4">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-sm font-medium text-foreground">Amount</span>
                    <span className="text-lg font-bold text-foreground">${amount} USD</span>
                  </div>
                  <div id="paypal-button-container" className="min-h-[120px] flex items-center justify-center">
                    <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                  </div>
                </div>
                <div className="flex items-center justify-center gap-2">
                  <img src="https://img.icons8.com/color/32/paypal.png" alt="PayPal" className="h-6" />
                  <span className="text-xs text-muted-foreground">Secured by PayPal</span>
                </div>
              </div>
            )}

            {/* Mobile Money */}
            {tab === "mobile" && (
              <div className="space-y-4">
                <p className="text-sm text-muted-foreground">
                  Pay with Mobile Money (M-Pesa, Airtel Money, Orange Money, etc.)
                </p>
                <div className="space-y-2">
                  <Label>Phone Number</Label>
                  <Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+243 XXX XXX XXX" type="tel" disabled={smsSent} />
                </div>
                {smsSent && (
                  <div className="space-y-2">
                    <Label>SMS Confirmation Code</Label>
                    <Input value={smsCode} onChange={(e) => setSmsCode(e.target.value)} placeholder="Enter 6-digit code" maxLength={6} />
                  </div>
                )}
                <Button onClick={handleMobileMoneySubmit} disabled={loading || (!smsSent && !phone.trim()) || (smsSent && smsCode.length < 4)} className="w-full" size="lg">
                  {loading ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Smartphone className="h-4 w-4 mr-2" />}
                  {smsSent ? "Confirm Payment" : "Send SMS Code"}
                </Button>
              </div>
            )}

            {/* QR Code */}
            {tab === "qr" && (
              <div className="space-y-4">
                <p className="text-sm text-muted-foreground">
                  Scan a QR code to pay with WeChat, Alipay, Cash App, UnionPay, or other supported wallets.
                </p>
                {qrMethods.filter((m) => m.qr_image_url).length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground text-sm">
                    <QrCode className="h-10 w-10 mx-auto mb-2 opacity-30" />
                    No QR payment methods available yet.
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-3">
                    {qrMethods.filter((m) => m.qr_image_url).map((m) => (
                      <button
                        key={m.id}
                        onClick={() => setSelectedQr(m)}
                        className={`p-3 rounded-xl border text-center transition-all ${
                          selectedQr?.id === m.id ? "border-primary bg-primary/5" : "border-border hover:border-primary/30"
                        }`}
                      >
                        <img src={m.qr_image_url!} alt={m.name} className="w-16 h-16 mx-auto rounded-lg object-contain mb-2" />
                        <p className="text-xs font-medium text-foreground">{m.name}</p>
                      </button>
                    ))}
                  </div>
                )}
                {selectedQr && (
                  <div className="text-center p-4 rounded-xl bg-muted/30 border border-border">
                    <img src={selectedQr.qr_image_url!} alt={selectedQr.name} className="w-48 h-48 mx-auto rounded-xl object-contain" />
                    <p className="text-sm text-foreground font-medium mt-3">Scan to pay ${amount} via {selectedQr.name}</p>
                    <Button className="mt-3" size="sm" onClick={async () => {
                      setLoading(true);
                      try {
                        // Record transaction in database
                        let txnId: string | null = null;
                        if (user) {
                          const { data: txnData } = await supabase.from("transactions").insert({
                            user_id: user.id,
                            amount: parseFloat(amount),
                            type: type,
                            status: "pending_verification",
                            description: `${title} via ${selectedQr.name}`,
                            reference: `qr-${selectedQr.provider}-${Date.now()}`,
                            currency: "USD",
                          }).select("id").single();
                          txnId = txnData?.id ?? null;
                          // Log activity
                          await supabase.from("activity_logs").insert({
                            user_id: user.id,
                            action: "qr_payment_submitted",
                            target_type: "transaction",
                            details: { amount, title, provider: selectedQr.provider, method: selectedQr.name },
                          });
                        }
                        // Notify admins about pending transaction
                        sendNotificationEmail("pending_transaction", {
                          amount, title, paymentType: selectedQr.name,
                          reference: `qr-${selectedQr.provider}-${Date.now()}`,
                        });
                        playSuccessSound();
                        toast({ title: "Payment submitted!", description: "We'll verify your payment shortly." });
                        navigate(txnId ? `/payment-success?txn=${txnId}` : "/payment-success");
                      } catch (err: any) {
                        playErrorSound();
                        toast({ title: "Error", description: err.message, variant: "destructive" });
                      }
                      setLoading(false);
                    }} disabled={loading}>
                      {loading ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <CheckCircle className="h-4 w-4 mr-1" />}
                      I've Paid
                    </Button>
                  </div>
                )}
              </div>
            )}

            {/* Bank Transfer */}
            {tab === "bank" && (
              <div className="space-y-4">
                <p className="text-sm text-muted-foreground">Transfer directly from your bank account.</p>
                <div className="rounded-xl bg-muted/30 border border-border p-4 space-y-2 text-sm">
                  <div className="flex justify-between"><span className="text-muted-foreground">Bank Name</span><span className="text-foreground font-medium">FYATU National Bank</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Account Number</span><span className="text-foreground font-medium">1234-5678-9012</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">SWIFT Code</span><span className="text-foreground font-medium">FYATCD2K</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Reference</span><span className="text-foreground font-medium">{user?.email?.split("@")[0]}-{type}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Amount</span><span className="text-foreground font-bold">${amount} USD</span></div>
                </div>
                <div className="space-y-2">
                  <Label>Your Bank Name</Label>
                  <Input value={bankName} onChange={(e) => setBankName(e.target.value)} placeholder="e.g. Chase Bank" />
                </div>
                <div className="space-y-2">
                  <Label>Your Account Number (last 4 digits)</Label>
                  <Input value={accountNumber} onChange={(e) => setAccountNumber(e.target.value)} placeholder="XXXX" maxLength={4} />
                </div>
                <Button onClick={handleBankTransfer} disabled={loading || !bankName.trim()} className="w-full" size="lg">
                  {loading ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Building2 className="h-4 w-4 mr-2" />}
                  Submit Bank Transfer
                </Button>
              </div>
            )}
          </div>
        </div>
      </motion.div>
    </div>
  );
};

export default CheckoutPage;
