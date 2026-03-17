import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger
} from "@/components/ui/dialog";
import {
  Plus, Trash2, Edit, Eye, EyeOff, QrCode, CreditCard,
  Smartphone, Upload, Loader2, Search, Image as ImageIcon
} from "lucide-react";

interface PaymentMethod {
  id: string;
  name: string;
  type: string;
  provider: string;
  qr_image_url: string | null;
  config: any;
  is_active: boolean;
  is_hidden: boolean;
  display_order: number;
  created_at: string;
}

const providers = [
  { value: "stripe", label: "Stripe", icon: CreditCard },
  { value: "paypal", label: "PayPal", icon: CreditCard },
  { value: "bank", label: "Bank Transfer", icon: CreditCard },
  { value: "wechat", label: "WeChat Pay", icon: QrCode },
  { value: "alipay", label: "Alipay", icon: QrCode },
  { value: "unionpay", label: "UnionPay", icon: QrCode },
  { value: "cashapp", label: "Cash App", icon: QrCode },
  { value: "googlepay", label: "Google Pay", icon: QrCode },
  { value: "venmo", label: "Venmo", icon: QrCode },
  { value: "zelle", label: "Zelle", icon: QrCode },
  { value: "mobile_money", label: "Mobile Money", icon: Smartphone },
];

const types = [
  { value: "gateway", label: "Payment Gateway" },
  { value: "qr_code", label: "QR Code" },
  { value: "mobile_money", label: "Mobile Money" },
  { value: "bank", label: "Bank Transfer" },
];

const AdminPaymentMethods = () => {
  const [methods, setMethods] = useState<PaymentMethod[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingMethod, setEditingMethod] = useState<PaymentMethod | null>(null);
  const [uploading, setUploading] = useState(false);
  const { user } = useAuth();
  const { toast } = useToast();

  // Form state
  const [formName, setFormName] = useState("");
  const [formType, setFormType] = useState("gateway");
  const [formProvider, setFormProvider] = useState("stripe");
  const [formQrFile, setFormQrFile] = useState<File | null>(null);
  const [formQrPreview, setFormQrPreview] = useState<string | null>(null);

  const fetchMethods = async () => {
    setLoading(true);
    const { data } = await supabase
      .from("payment_methods")
      .select("*")
      .order("display_order", { ascending: true });
    setMethods((data as PaymentMethod[]) ?? []);
    setLoading(false);
  };

  useEffect(() => { fetchMethods(); }, []);

  const resetForm = () => {
    setFormName("");
    setFormType("gateway");
    setFormProvider("stripe");
    setFormQrFile(null);
    setFormQrPreview(null);
    setEditingMethod(null);
  };

  const openEditDialog = (method: PaymentMethod) => {
    setEditingMethod(method);
    setFormName(method.name);
    setFormType(method.type);
    setFormProvider(method.provider);
    setFormQrPreview(method.qr_image_url);
    setDialogOpen(true);
  };

  const handleQrFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setFormQrFile(file);
      setFormQrPreview(URL.createObjectURL(file));
    }
  };

  const uploadQrImage = async (file: File): Promise<string | null> => {
    const ext = file.name.split(".").pop();
    const fileName = `${crypto.randomUUID()}.${ext}`;
    const { error } = await supabase.storage
      .from("payment-qrcodes")
      .upload(fileName, file, { upsert: true });
    if (error) {
      toast({ title: "Upload failed", description: error.message, variant: "destructive" });
      return null;
    }
    const { data } = supabase.storage.from("payment-qrcodes").getPublicUrl(fileName);
    return data.publicUrl;
  };

  const handleSubmit = async () => {
    if (!formName.trim()) return;
    setUploading(true);

    let qrUrl = editingMethod?.qr_image_url ?? null;
    if (formQrFile) {
      qrUrl = await uploadQrImage(formQrFile);
    }

    if (editingMethod) {
      await supabase
        .from("payment_methods")
        .update({
          name: formName,
          type: formType,
          provider: formProvider,
          qr_image_url: qrUrl,
        })
        .eq("id", editingMethod.id);
      toast({ title: "✅ Payment method updated", description: `${formName} has been updated successfully.` });
    } else {
      await supabase.from("payment_methods").insert({
        name: formName,
        type: formType,
        provider: formProvider,
        qr_image_url: qrUrl,
        created_by: user?.id ?? "",
      });
      toast({ title: "🎉 Payment method added!", description: `${formName} is now live and available for payments.` });
    }

    setUploading(false);
    setDialogOpen(false);
    resetForm();
    await fetchMethods();

    // Smooth scroll to the newly added method at the bottom
    setTimeout(() => {
      const tableContainer = document.querySelector('.payment-methods-table');
      if (tableContainer) {
        tableContainer.scrollIntoView({ behavior: 'smooth', block: 'end' });
      }
      // Also scroll the last row into view
      const rows = document.querySelectorAll('.payment-method-row');
      const lastRow = rows[rows.length - 1];
      if (lastRow) {
        lastRow.scrollIntoView({ behavior: 'smooth', block: 'center' });
        lastRow.classList.add('highlight-new');
        setTimeout(() => lastRow.classList.remove('highlight-new'), 2000);
      }
    }, 300);
  };

  const toggleActive = async (id: string, current: boolean) => {
    await supabase.from("payment_methods").update({ is_active: !current }).eq("id", id);
    toast({ title: current ? "Payment method disabled" : "Payment method enabled" });
    fetchMethods();
  };

  const toggleHidden = async (id: string, current: boolean) => {
    await supabase.from("payment_methods").update({ is_hidden: !current }).eq("id", id);
    toast({ title: current ? "Payment method shown" : "Payment method hidden" });
    fetchMethods();
  };

  const deleteMethod = async (id: string) => {
    await supabase.from("payment_methods").delete().eq("id", id);
    toast({ title: "Payment method deleted" });
    fetchMethods();
  };

  const filtered = methods.filter((m) =>
    m.name.toLowerCase().includes(search.toLowerCase()) ||
    m.provider.toLowerCase().includes(search.toLowerCase())
  );

  const getProviderIcon = (provider: string) => {
    const p = providers.find((pr) => pr.value === provider);
    return p ? p.icon : CreditCard;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-foreground">Payment Methods</h1>
          <p className="text-muted-foreground text-sm mt-1">
            Manage payment gateways, QR codes, and mobile money configurations.
          </p>
        </div>
        <div className="flex gap-2">
          <Badge className="bg-muted text-foreground border-border px-3 py-1">
            {methods.filter((m) => m.is_active).length} Active
          </Badge>
          <Dialog open={dialogOpen} onOpenChange={(o) => { setDialogOpen(o); if (!o) resetForm(); }}>
            <DialogTrigger asChild>
              <Button size="sm">
                <Plus className="h-4 w-4 mr-1" /> Add Method
              </Button>
            </DialogTrigger>
            <DialogContent className="bg-card border-border text-foreground">
              <DialogHeader>
                <DialogTitle className="font-display">
                  {editingMethod ? "Edit Payment Method" : "Add Payment Method"}
                </DialogTitle>
              </DialogHeader>
              <div className="space-y-4 mt-2">
                <div className="space-y-2">
                  <Label>Name</Label>
                  <Input
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    placeholder="e.g. WeChat Pay QR"
                    className="bg-muted/50 border-border"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <Label>Type</Label>
                    <Select value={formType} onValueChange={setFormType}>
                      <SelectTrigger className="bg-muted/50 border-border">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {types.map((t) => (
                          <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>Provider</Label>
                    <Select value={formProvider} onValueChange={setFormProvider}>
                      <SelectTrigger className="bg-muted/50 border-border">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {providers.map((p) => (
                          <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {/* QR Code Upload */}
                {(formType === "qr_code" || formType === "mobile_money") && (
                  <div className="space-y-2">
                    <Label>QR Code Image</Label>
                    <div className="border-2 border-dashed border-border rounded-xl p-6 text-center hover:border-primary/30 transition-colors">
                      {formQrPreview ? (
                        <div className="space-y-3">
                          <img
                            src={formQrPreview}
                            alt="QR Preview"
                            className="w-32 h-32 object-contain mx-auto rounded-lg"
                          />
                          <Button variant="ghost" size="sm" onClick={() => { setFormQrFile(null); setFormQrPreview(null); }}>
                            Remove
                          </Button>
                        </div>
                      ) : (
                        <label className="cursor-pointer">
                          <Upload className="h-8 w-8 text-muted-foreground mx-auto mb-2" />
                          <p className="text-sm text-muted-foreground">Click to upload QR code</p>
                          <p className="text-xs text-muted-foreground/60 mt-1">PNG, JPG up to 5MB</p>
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={handleQrFileChange}
                          />
                        </label>
                      )}
                    </div>
                  </div>
                )}

                <Button onClick={handleSubmit} disabled={!formName.trim() || uploading} className="w-full">
                  {uploading && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                  {editingMethod ? "Update Method" : "Add Method"}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* Search */}
      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Search payment methods..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-10 bg-muted/50 border-border"
        />
      </div>

      {loading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      ) : (
        <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ type: "spring", stiffness: 200, damping: 20 }} className="payment-methods-table rounded-xl border border-border bg-card overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="border-border bg-muted/30">
                <TableHead className="text-muted-foreground">Method</TableHead>
                <TableHead className="text-muted-foreground">Provider</TableHead>
                <TableHead className="text-muted-foreground">Type</TableHead>
                <TableHead className="text-muted-foreground">QR</TableHead>
                <TableHead className="text-muted-foreground">Active</TableHead>
                <TableHead className="text-muted-foreground">Visible</TableHead>
                <TableHead className="text-muted-foreground">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <AnimatePresence mode="popLayout">
                {filtered.map((method, index) => {
                  const ProviderIcon = getProviderIcon(method.provider);
                  return (
                    <motion.tr
                      key={method.id}
                      initial={{ opacity: 0, y: 20, scale: 0.97 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, x: -100, scale: 0.95 }}
                      transition={{ delay: index * 0.05, type: "spring", stiffness: 300, damping: 25 }}
                      className="payment-method-row border-b border-border hover:bg-muted/20 transition-colors duration-300"
                    >
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
                            <ProviderIcon className="h-4 w-4 text-primary" />
                          </div>
                          <span className="font-medium text-foreground">{method.name}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge className="bg-muted text-muted-foreground border-border capitalize">
                          {method.provider.replace(/_/g, " ")}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge className="bg-primary/15 text-primary border-primary/30 capitalize">
                          {method.type.replace(/_/g, " ")}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {method.qr_image_url ? (
                          <img
                            src={method.qr_image_url}
                            alt="QR"
                            className="w-10 h-10 rounded-lg object-contain border border-border"
                          />
                        ) : (
                          <span className="text-muted-foreground text-xs">—</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <Switch
                          checked={method.is_active}
                          onCheckedChange={() => toggleActive(method.id, method.is_active)}
                        />
                      </TableCell>
                      <TableCell>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => toggleHidden(method.id, method.is_hidden)}
                          className="hover:bg-muted"
                        >
                          {method.is_hidden ? <EyeOff className="h-4 w-4 text-muted-foreground" /> : <Eye className="h-4 w-4 text-primary" />}
                        </Button>
                      </TableCell>
                      <TableCell>
                        <div className="flex gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => openEditDialog(method)}
                            className="hover:bg-primary/15 hover:text-primary"
                          >
                            <Edit className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => deleteMethod(method.id)}
                            className="hover:bg-destructive/15 hover:text-destructive"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </motion.tr>
                  );
                })}
              </AnimatePresence>
              {filtered.length === 0 && (
                <TableRow>
                  <TableCell colSpan={7} className="text-center text-muted-foreground py-8">
                    <ImageIcon className="h-8 w-8 mx-auto mb-2 opacity-30" />
                    No payment methods configured yet. Click "Add Method" to get started.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </motion.div>
      )}
    </div>
  );
};

export default AdminPaymentMethods;
