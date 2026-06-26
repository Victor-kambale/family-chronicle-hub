import { useEffect, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Heart, Loader2, Shield, RefreshCw, AlertTriangle, ArrowLeft } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/hooks/useAuth";

const ADMIN_EMAILS = ["kambaleushi@gmail.com", "softwaredevelopper01@gmail.com"];

const AdminOtpDebugPanel = () => {
  const [debugEmail, setDebugEmail] = useState("");
  const [otpStatus, setOtpStatus] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  const checkOtp = async () => {
    setChecking(true);
    // Check if user exists in profiles
    const { data } = await supabase
      .from("profiles")
      .select("email, created_at")
      .eq("email", debugEmail.trim())
      .maybeSingle();
    
    if (data) {
      setOtpStatus(`User found: ${data.email} (joined ${new Date(data.created_at).toLocaleDateString()})`);
    } else {
      setOtpStatus("No OTP records found for this email");
    }
    setChecking(false);
  };

  return (
    <div className="mt-6 p-5 rounded-xl border border-border bg-card/80 backdrop-blur">
      <div className="flex items-center gap-2 mb-4">
        <Shield className="h-5 w-5 text-primary" />
        <span className="font-display font-bold text-foreground">Admin OTP Debug Panel</span>
        <Badge variant="default" className="text-xs">Admin Only</Badge>
      </div>
      <div className="space-y-3">
        <div>
          <Label className="text-xs text-muted-foreground">Email</Label>
          <Input
            value={debugEmail}
            onChange={(e) => setDebugEmail(e.target.value)}
            placeholder="kambaleushi@gmail.com"
            className="mt-1"
          />
        </div>
        {otpStatus && (
          <div className={`p-3 rounded-lg border text-sm ${
            otpStatus.includes("No OTP") 
              ? "border-destructive/30 bg-destructive/10 text-destructive" 
              : "border-primary/30 bg-primary/10 text-foreground"
          }`}>
            {otpStatus.includes("No OTP") && <AlertTriangle className="h-4 w-4 inline mr-2" />}
            {otpStatus}
          </div>
        )}
        <Button
          variant="outline"
          className="w-full"
          onClick={checkOtp}
          disabled={!debugEmail.trim() || checking}
        >
          {checking ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <RefreshCw className="h-4 w-4 mr-2" />}
          Refresh Status
        </Button>
      </div>
    </div>
  );
};

const AuthPage = () => {
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const { toast } = useToast();
  const { user, isAdmin, loading: authLoading } = useAuth();

  // If already signed in, bounce to the right home — but do NOT force it; let user use back arrow
  useEffect(() => {
    if (!authLoading && user) {
      navigate(isAdmin ? "/admin" : "/dashboard", { replace: true });
    }
  }, [authLoading, user, isAdmin, navigate]);

  const isAdminEmail = ADMIN_EMAILS.includes(email.trim().toLowerCase());

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    if (isLogin) {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) {
        toast({ title: "Login failed", description: error.message, variant: "destructive" });
      } else {
        // Check if admin to redirect
        const { data: roles } = await supabase
          .from("user_roles")
          .select("role")
          .eq("user_id", (await supabase.auth.getUser()).data.user?.id ?? "");
        
        const isAdmin = roles?.some((r) => r.role === "admin");
        navigate(isAdmin ? "/admin-verify" : "/dashboard");
      }
    } else {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { full_name: fullName },
          emailRedirectTo: `${window.location.origin}/dashboard`,
        },
      });
      if (error) {
        toast({ title: "Signup failed", description: error.message, variant: "destructive" });
      } else if (data.session) {
        // Auto-confirm is enabled — session is live, route to user dashboard
        toast({ title: "Welcome!", description: "Your account is ready." });
        navigate("/dashboard", { replace: true });
      } else {
        toast({ title: "Check your email", description: "Confirm your address to finish signing up." });
        setIsLogin(true);
      }
    }
    setLoading(false);
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-4 relative">
      {/* Back arrow */}
      <Link
        to="/"
        aria-label="Back to home"
        className="absolute top-5 left-5 inline-flex items-center gap-2 px-3 py-2 rounded-full border border-border bg-card/80 backdrop-blur hover:bg-accent hover:text-accent-foreground transition-colors text-sm"
      >
        <ArrowLeft className="h-4 w-4" />
        <span className="hidden sm:inline">Back</span>
      </Link>

      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="inline-flex items-center gap-2 mb-4">
            <Heart className="h-8 w-8 text-primary" fill="hsl(var(--primary))" />
            <span className="font-display text-2xl font-bold text-foreground">FamilyApp</span>
          </div>
          <h1 className="font-display text-3xl font-bold text-foreground">
            {isLogin ? "Welcome back" : "Create your account"}
          </h1>
          <p className="text-muted-foreground mt-2">
            {isLogin ? "Sign in to access your family dashboard" : "Join your family community today"}
          </p>
        </div>



        <form onSubmit={handleSubmit} className="space-y-4 bg-card border border-border rounded-xl p-6">
          {!isLogin && (
            <div className="space-y-2">
              <Label htmlFor="fullName">Full Name</Label>
              <Input id="fullName" value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="John Doe" required />
            </div>
          )}
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" required />
          </div>
          <div className="space-y-2">
            <Label htmlFor="password">Password</Label>
            <Input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" required minLength={6} />
          </div>
          <Button type="submit" className="w-full" disabled={loading}>
            {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {isLogin ? "Sign In" : "Create Account"}
          </Button>
        </form>

        <p className="text-center text-sm text-muted-foreground mt-4">
          {isLogin ? "Don't have an account?" : "Already have an account?"}{" "}
          <button onClick={() => setIsLogin(!isLogin)} className="text-primary font-medium hover:underline">
            {isLogin ? "Sign up" : "Sign in"}
          </button>
        </p>

        {/* Admin OTP Debug Panel - only visible when admin email is entered */}
        {isAdminEmail && <AdminOtpDebugPanel />}
      </div>
    </div>
  );
};

export default AuthPage;
