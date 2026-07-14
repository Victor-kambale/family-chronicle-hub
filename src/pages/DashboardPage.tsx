import { motion } from "framer-motion";
import { Users, Calendar, BookOpen, Video, TrendingUp, ArrowUpRight, Shield } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import CreatorWallet from "@/components/CreatorWallet";
import AdSlot from "@/components/ads/AdSlot";

const stats = [
  { label: "Family Members", value: "24", change: "+3 this month", icon: Users },
  { label: "Upcoming Events", value: "5", change: "Next: Feb 28", icon: Calendar },
  { label: "Stories Shared", value: "142", change: "+12 this week", icon: BookOpen },
  { label: "Video Views", value: "2.4K", change: "+18% growth", icon: Video },
];

const recentActivity = [
  { user: "Sarah", action: "shared a new story", time: "2 hours ago", initials: "SA" },
  { user: "Michael", action: "created event: Spring Reunion", time: "5 hours ago", initials: "MI" },
  { user: "Emma", action: "uploaded 12 photos", time: "Yesterday", initials: "EM" },
  { user: "Robert", action: "joined the family group", time: "2 days ago", initials: "RO" },
  { user: "Lisa", action: "commented on Family Tree", time: "3 days ago", initials: "LI" },
];

const DashboardPage = () => {
  const { user, isAdmin } = useAuth();
  const navigate = useNavigate();
  const displayName = user?.user_metadata?.full_name?.split(" ")[0] || user?.email?.split("@")[0] || "User";

  return (
    <div className="space-y-6 md:space-y-8">
      <AdSlot slug="dashboard-top" />
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="min-w-0">
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-foreground truncate">Welcome back, {displayName}</h1>
          <p className="text-sm sm:text-base text-muted-foreground mt-1">Here's what's happening in your family today.</p>
        </div>
        {isAdmin && (
          <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }}>
            <Button
              size="lg"
              className="font-display font-bold bg-gradient-to-r from-primary to-accent hover:opacity-90 shadow-warm"
              onClick={() => navigate("/admin-verify")}
            >
              <Shield className="h-5 w-5 mr-2" />
              Administrator
            </Button>
          </motion.div>
        )}
      </div>

      {/* Wallet + Stats */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-1">
          <CreatorWallet />
        </div>
        <div className="lg:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-4">
          {stats.map((stat, i) => (
            <motion.div
              key={stat.label}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.08 }}
              className="p-5 rounded-xl bg-card border border-border hover:shadow-elevated transition-shadow tilt-3d"
            >
              <div className="flex items-center justify-between mb-3">
                <div className="w-10 h-10 rounded-lg gradient-warm flex items-center justify-center">
                  <stat.icon className="h-5 w-5 text-primary-foreground" />
                </div>
                <ArrowUpRight className="h-4 w-4 text-primary" />
              </div>
              <p className="text-2xl font-bold text-foreground">{stat.value}</p>
              <p className="text-sm text-muted-foreground">{stat.label}</p>
              <p className="text-xs text-primary mt-1 flex items-center gap-1">
                <TrendingUp className="h-3 w-3" /> {stat.change}
              </p>
            </motion.div>
          ))}
        </div>
      </div>

      {/* Recent Activity */}
      <div className="rounded-xl bg-card border border-border p-6">
        <h2 className="font-display text-xl font-semibold text-foreground mb-4">Recent Activity</h2>
        <div className="space-y-4">
          {recentActivity.map((item, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.3 + i * 0.06 }}
              className="flex items-center gap-4 py-3 border-b border-border last:border-0"
            >
              <div className="w-10 h-10 rounded-full bg-secondary flex items-center justify-center text-xs font-bold text-secondary-foreground flex-shrink-0">
                {item.initials}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm text-foreground">
                  <span className="font-semibold">{item.user}</span>{" "}
                  <span className="text-muted-foreground">{item.action}</span>
                </p>
                <p className="text-xs text-muted-foreground">{item.time}</p>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default DashboardPage;
