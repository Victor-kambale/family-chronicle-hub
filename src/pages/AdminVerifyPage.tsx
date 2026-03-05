import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { motion, AnimatePresence } from "framer-motion";
import { Shield, CheckCircle, Lock, ArrowRight, Sparkles, Fingerprint } from "lucide-react";
import { Button } from "@/components/ui/button";

const ADMIN_EMAILS = ["kambaleushi@gmail.com", "softwaredevelopper01@gmail.com"];

// Confetti particle
const Particle = ({ delay, x }: { delay: number; x: number }) => (
  <motion.div
    initial={{ y: 0, x, opacity: 1, scale: 1 }}
    animate={{ y: -200, x: x + (Math.random() - 0.5) * 100, opacity: 0, scale: 0 }}
    transition={{ duration: 1.5, delay, ease: "easeOut" }}
    className="absolute bottom-0 w-2 h-2 rounded-full"
    style={{ backgroundColor: `hsl(${Math.random() * 60 + 30}, 90%, 55%)` }}
  />
);

const AdminVerifyPage = () => {
  const { user, loading, isAdmin } = useAuth();
  const navigate = useNavigate();
  const [step, setStep] = useState(0); // 0=detecting, 1=authorized, 2=slide-verify, 3=success
  const [slideX, setSlideX] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [verified, setVerified] = useState(false);
  const [particles, setParticles] = useState<{ id: number; x: number; delay: number }[]>([]);
  const trackRef = useRef<HTMLDivElement>(null);
  const trackWidth = 280;
  const thumbWidth = 56;

  useEffect(() => {
    if (!loading && !user) {
      navigate("/auth", { replace: true });
      return;
    }
    if (!loading && user && !ADMIN_EMAILS.includes(user.email ?? "")) {
      navigate("/dashboard", { replace: true });
      return;
    }
    if (!loading && user) {
      // Start animation sequence
      const t1 = setTimeout(() => setStep(1), 1500);
      return () => clearTimeout(t1);
    }
  }, [loading, user, navigate]);

  const launchParticles = () => {
    const p = Array.from({ length: 30 }, (_, i) => ({
      id: i,
      x: Math.random() * 300 - 150,
      delay: Math.random() * 0.3,
    }));
    setParticles(p);
  };

  const handleSlideMove = (clientX: number) => {
    if (!isDragging || !trackRef.current) return;
    const rect = trackRef.current.getBoundingClientRect();
    const newX = Math.max(0, Math.min(clientX - rect.left - thumbWidth / 2, trackWidth - thumbWidth));
    setSlideX(newX);
    if (newX >= trackWidth - thumbWidth - 5) {
      setIsDragging(false);
      setVerified(true);
      setSlideX(trackWidth - thumbWidth);
      launchParticles();
      setTimeout(() => setStep(3), 800);
      setTimeout(() => navigate("/admin", { replace: true }), 3000);
    }
  };

  const handleSlideEnd = () => {
    if (!verified) {
      setSlideX(0);
      setIsDragging(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <motion.div animate={{ rotate: 360 }} transition={{ duration: 2, repeat: Infinity, ease: "linear" }}>
          <Fingerprint className="h-12 w-12 text-primary" />
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4 overflow-hidden relative">
      {/* Animated background grid */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        {Array.from({ length: 20 }).map((_, i) => (
          <motion.div
            key={i}
            className="absolute w-px bg-primary/5"
            style={{ left: `${(i / 20) * 100}%`, height: "100%" }}
            animate={{ opacity: [0.03, 0.1, 0.03] }}
            transition={{ duration: 3, delay: i * 0.15, repeat: Infinity }}
          />
        ))}
      </div>

      <div className="w-full max-w-md relative z-10">
        <AnimatePresence mode="wait">
          {/* Step 0: Detecting */}
          {step === 0 && (
            <motion.div
              key="detect"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 1.1 }}
              className="text-center space-y-6"
            >
              <motion.div
                animate={{ scale: [1, 1.2, 1], rotate: [0, 10, -10, 0] }}
                transition={{ duration: 1.5, repeat: Infinity }}
                className="w-24 h-24 mx-auto rounded-2xl bg-primary/10 border-2 border-primary/30 flex items-center justify-center"
              >
                <Shield className="h-12 w-12 text-primary" />
              </motion.div>
              <div>
                <h2 className="font-display text-2xl font-bold text-foreground">Verifying Identity</h2>
                <p className="text-muted-foreground mt-2 text-sm">Scanning administrator credentials...</p>
              </div>
              <div className="flex justify-center gap-1">
                {[0, 1, 2].map(i => (
                  <motion.div
                    key={i}
                    className="w-3 h-3 rounded-full bg-primary"
                    animate={{ scale: [1, 1.5, 1], opacity: [0.3, 1, 0.3] }}
                    transition={{ duration: 0.8, delay: i * 0.2, repeat: Infinity }}
                  />
                ))}
              </div>
            </motion.div>
          )}

          {/* Step 1: Authorized Admin Detected */}
          {step === 1 && (
            <motion.div
              key="authorized"
              initial={{ opacity: 0, y: 40 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -40 }}
              transition={{ type: "spring", stiffness: 100 }}
              className="text-center space-y-6"
            >
              <motion.div
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ type: "spring", stiffness: 200, delay: 0.2 }}
                className="w-28 h-28 mx-auto rounded-full bg-gradient-to-br from-primary to-accent flex items-center justify-center shadow-warm relative"
              >
                <Shield className="h-14 w-14 text-primary-foreground" />
                <motion.div
                  className="absolute -top-1 -right-1 w-8 h-8 rounded-full bg-[hsl(142,71%,45%)] flex items-center justify-center"
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ delay: 0.5 }}
                >
                  <CheckCircle className="h-5 w-5 text-white" />
                </motion.div>
              </motion.div>

              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.4 }}>
                <h1 className="font-display text-3xl font-bold text-foreground">Authorized Admin</h1>
                <p className="text-muted-foreground mt-2">
                  Welcome, <span className="text-primary font-semibold">{user?.email?.split("@")[0]}</span>
                </p>
                <motion.div
                  className="flex items-center justify-center gap-1 mt-3"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 0.8 }}
                >
                  <Sparkles className="h-4 w-4 text-primary" />
                  <span className="text-xs text-primary font-medium">Administrator privileges verified</span>
                  <Sparkles className="h-4 w-4 text-primary" />
                </motion.div>
              </motion.div>

              <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1 }}>
                <Button
                  size="lg"
                  className="w-full text-lg font-display font-bold py-6 bg-gradient-to-r from-primary to-accent hover:opacity-90 transition-opacity shadow-warm"
                  onClick={() => setStep(2)}
                >
                  <Lock className="h-5 w-5 mr-2" />
                  Administrator Login
                  <ArrowRight className="h-5 w-5 ml-2" />
                </Button>
              </motion.div>
            </motion.div>
          )}

          {/* Step 2: Slide to Verify */}
          {step === 2 && (
            <motion.div
              key="slide"
              initial={{ opacity: 0, y: 40 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="space-y-8"
            >
              <div className="text-center">
                <motion.div
                  animate={{ rotateY: [0, 360] }}
                  transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
                  className="w-16 h-16 mx-auto mb-4 rounded-xl bg-primary/10 border border-primary/30 flex items-center justify-center"
                >
                  <Fingerprint className="h-8 w-8 text-primary" />
                </motion.div>
                <h2 className="font-display text-2xl font-bold text-foreground">Complete Verification</h2>
                <p className="text-muted-foreground text-sm mt-2">Slide to confirm your identity</p>
              </div>

              {/* Slide track */}
              <div className="flex justify-center relative">
                <div
                  ref={trackRef}
                  className="relative rounded-full border-2 border-primary/30 bg-muted/50 overflow-hidden select-none"
                  style={{ width: trackWidth, height: 56 }}
                  onMouseMove={(e) => handleSlideMove(e.clientX)}
                  onMouseUp={handleSlideEnd}
                  onMouseLeave={handleSlideEnd}
                  onTouchMove={(e) => handleSlideMove(e.touches[0].clientX)}
                  onTouchEnd={handleSlideEnd}
                >
                  {/* Progress fill */}
                  <div
                    className="absolute inset-y-0 left-0 bg-primary/15 rounded-full transition-none"
                    style={{ width: slideX + thumbWidth }}
                  />

                  {/* Label */}
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                    <motion.span
                      className="text-sm font-medium text-muted-foreground"
                      animate={{ opacity: verified ? 0 : [0.5, 1, 0.5] }}
                      transition={{ duration: 2, repeat: Infinity }}
                    >
                      {verified ? "" : "Slide to verify →"}
                    </motion.span>
                  </div>

                  {/* Thumb */}
                  <motion.div
                    className={`absolute top-0 h-14 w-14 rounded-full flex items-center justify-center cursor-grab active:cursor-grabbing transition-colors ${
                      verified
                        ? "bg-[hsl(142,71%,45%)]"
                        : "bg-primary"
                    }`}
                    style={{ left: slideX }}
                    onMouseDown={() => !verified && setIsDragging(true)}
                    onTouchStart={() => !verified && setIsDragging(true)}
                    animate={verified ? { scale: [1, 1.2, 1] } : {}}
                  >
                    {verified ? (
                      <CheckCircle className="h-6 w-6 text-white" />
                    ) : (
                      <ArrowRight className="h-6 w-6 text-primary-foreground" />
                    )}
                  </motion.div>
                </div>

                {/* Particles */}
                {particles.map((p) => (
                  <Particle key={p.id} delay={p.delay} x={p.x} />
                ))}
              </div>

              {verified && (
                <motion.p
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="text-center text-sm text-[hsl(142,71%,45%)] font-medium"
                >
                  ✓ Verification complete
                </motion.p>
              )}
            </motion.div>
          )}

          {/* Step 3: Success / Access Granted */}
          {step === 3 && (
            <motion.div
              key="success"
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ type: "spring", stiffness: 120 }}
              className="text-center space-y-6"
            >
              {/* Applause burst */}
              <div className="relative w-40 h-40 mx-auto">
                {Array.from({ length: 12 }).map((_, i) => (
                  <motion.div
                    key={i}
                    className="absolute w-3 h-3 rounded-full"
                    style={{
                      backgroundColor: `hsl(${i * 30}, 80%, 55%)`,
                      top: "50%",
                      left: "50%",
                    }}
                    initial={{ x: 0, y: 0, scale: 0 }}
                    animate={{
                      x: Math.cos((i * Math.PI * 2) / 12) * 80,
                      y: Math.sin((i * Math.PI * 2) / 12) * 80,
                      scale: [0, 1.5, 0],
                    }}
                    transition={{ duration: 1.2, delay: i * 0.05 }}
                  />
                ))}
                <motion.div
                  className="absolute inset-0 flex items-center justify-center"
                  initial={{ scale: 0, rotate: -180 }}
                  animate={{ scale: 1, rotate: 0 }}
                  transition={{ type: "spring", stiffness: 150 }}
                >
                  <div className="w-24 h-24 rounded-full bg-[hsl(142,71%,45%)] flex items-center justify-center shadow-lg">
                    <CheckCircle className="h-12 w-12 text-white" />
                  </div>
                </motion.div>
              </div>

              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.5 }}
              >
                <h1 className="font-display text-3xl font-bold text-foreground">Access Granted</h1>
                <p className="text-muted-foreground mt-2">Welcome to the FYATU Admin Panel</p>
                <motion.div
                  className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[hsl(142,71%,45%)]/10 border border-[hsl(142,71%,45%)]/30"
                  animate={{ opacity: [0.7, 1, 0.7] }}
                  transition={{ duration: 1.5, repeat: Infinity }}
                >
                  <Shield className="h-4 w-4 text-[hsl(142,71%,45%)]" />
                  <span className="text-sm font-medium text-[hsl(142,71%,45%)]">Redirecting to dashboard...</span>
                </motion.div>
              </motion.div>

              {/* Emoji applause */}
              <div className="flex justify-center gap-2 text-3xl">
                {["👏", "🎉", "🔥", "✨", "👏"].map((e, i) => (
                  <motion.span
                    key={i}
                    initial={{ y: 20, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    transition={{ delay: 0.3 + i * 0.1 }}
                  >
                    {e}
                  </motion.span>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};

export default AdminVerifyPage;
