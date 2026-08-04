import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import {
  Users, Calendar, BookOpen, Video, MessageCircle, Shield,
  CreditCard, BarChart3, TreePine, Bell, Megaphone, Heart, MessagesSquare
} from "lucide-react";

type Feature = {
  icon: typeof Users;
  title: string;
  desc: string;
  to?: string;
  soon?: boolean;
};

const features: Feature[] = [
  { icon: Users, title: "Family Profiles", desc: "Member profiles with names, bios, avatars and contact details.", to: "/dashboard/members" },
  { icon: BookOpen, title: "Life Timeline", desc: "Post milestones and stories chronologically with rich text.", to: "/dashboard/timeline" },
  { icon: Calendar, title: "Event Management", desc: "Create reunions and gatherings with RSVP tracking and capacity limits.", to: "/dashboard/events" },
  { icon: MessagesSquare, title: "Discussion Boards", desc: "Five family boards with threads, replies, pinning and moderation.", to: "/dashboard/forum" },
  { icon: Video, title: "Video Publishing", desc: "Upload videos, gather views, likes and comments, and earn per view.", to: "/dashboard/videos" },
  { icon: MessageCircle, title: "Private Messaging", desc: "Direct messages between members with read receipts in real time.", to: "/dashboard/messages" },
  { icon: CreditCard, title: "Payments & Donations", desc: "Card, PayPal, mobile money, bank and QR checkout with receipts.", to: "/checkout" },
  { icon: BarChart3, title: "Analytics Dashboard", desc: "Real visitor, view and revenue analytics — no sample data.", to: "/dashboard/analytics" },
  { icon: TreePine, title: "Family Directory", desc: "Browse and follow relatives. Visual tree mapping is in progress.", to: "/dashboard/family", soon: true },
  { icon: Shield, title: "Security & Roles", desc: "Row-level security, protected routes and admin/moderator roles." },
  { icon: Bell, title: "Smart Notifications", desc: "Live alerts for follows, likes, comments, replies and new messages.", to: "/dashboard/activity" },
  { icon: Megaphone, title: "Creator Earnings", desc: "Per-view earnings ledger with withdrawal requests and admin payouts.", to: "/dashboard/payments" },
  { icon: Heart, title: "Legacy Archive", desc: "Media vault with private storage so memories outlive the moment.", to: "/dashboard/videos" },
];


const container = {
  hidden: {},
  show: { transition: { staggerChildren: 0.06 } },
};

const item = {
  hidden: { opacity: 0, y: 24 },
  show: { opacity: 1, y: 0, transition: { duration: 0.45 } },
};

const FeaturesSection = () => {
  return (
    <section id="features" className="relative py-16 sm:py-24 overflow-hidden bg-aurora-warm">
      <div className="absolute inset-0 bg-grid-soft opacity-30 pointer-events-none" />
      <div className="container relative z-10 mx-auto px-4">

        <div className="text-center mb-10 sm:mb-16">
          <p className="text-xs sm:text-sm font-semibold uppercase tracking-widest text-primary mb-3">Everything You Need</p>
          <h2 className="font-display text-3xl sm:text-4xl md:text-5xl font-bold text-foreground mb-4">
            A Complete Family Platform
          </h2>
          <p className="text-muted-foreground text-base sm:text-lg max-w-2xl mx-auto">
            Every card below links to a feature that is already live in the app. Anything still being built is clearly marked.
          </p>
        </div>

        <motion.div
          variants={container}
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, margin: "-100px" }}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-6"
        >
          {features.map((f) => {
            const card = (
              <div className="group relative h-full p-5 sm:p-6 rounded-xl bg-card/70 backdrop-blur-xl border border-border/60 hover:border-primary/40 hover:shadow-elevated hover:-translate-y-1 transition-all duration-300">
                {f.soon && (
                  <span className="absolute top-3 right-3 text-[10px] font-semibold uppercase tracking-wide px-2 py-0.5 rounded-full bg-muted text-muted-foreground">
                    In progress
                  </span>
                )}
                <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-lg gradient-warm flex items-center justify-center mb-4">
                  <f.icon className="h-5 w-5 sm:h-6 sm:w-6 text-primary-foreground" />
                </div>
                <h3 className="font-display text-base sm:text-lg font-semibold text-foreground mb-2">{f.title}</h3>
                <p className="text-[13px] sm:text-sm text-muted-foreground leading-relaxed">{f.desc}</p>
              </div>
            );

            return (
              <motion.div key={f.title} variants={item}>
                {f.to ? (
                  <Link to={f.to} className="block h-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-xl">
                    {card}
                  </Link>
                ) : (
                  card
                )}
              </motion.div>
            );
          })}
        </motion.div>
      </div>
    </section>
  );
};

export default FeaturesSection;
