import { motion } from "framer-motion";
import {
  Users, Calendar, BookOpen, Video, MessageCircle, Shield,
  CreditCard, BarChart3, TreePine, Bell, Globe, Heart
} from "lucide-react";

const features = [
  { icon: Users, title: "Family Profiles", desc: "Create rich profiles with life histories, milestones, and family connections." },
  { icon: BookOpen, title: "Life Timeline", desc: "Document your journey chronologically with media, tags, and rich text." },
  { icon: Calendar, title: "Event Management", desc: "Plan reunions, birthdays, and gatherings with RSVP and calendar sync." },
  { icon: Video, title: "Video & Blogging", desc: "Publish videos and blogs, grow followers, and earn through content." },
  { icon: MessageCircle, title: "Messaging & Forums", desc: "Private messaging and discussion boards for family conversations." },
  { icon: CreditCard, title: "Payments & Donations", desc: "Secure payments for events, premium features, and family donations." },
  { icon: BarChart3, title: "Analytics Dashboard", desc: "Track engagement, revenue, and content performance in real time." },
  { icon: TreePine, title: "Family Tree", desc: "Visual tools to map familial connections and preserve your lineage." },
  { icon: Shield, title: "Security & Privacy", desc: "SSL encryption, two-factor auth, and role-based access control." },
  { icon: Bell, title: "Smart Notifications", desc: "Real-time alerts for events, messages, and community interactions." },
  { icon: Globe, title: "Integrations", desc: "Connect with Google Calendar, Zoom, social media, and more." },
  { icon: Heart, title: "Legacy Archive", desc: "Preserve stories and memories for future generations to cherish." },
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
    <section id="features" className="relative py-24 overflow-hidden bg-aurora-warm">
      <div className="absolute inset-0 bg-grid-soft opacity-30 pointer-events-none" />
      <div className="container relative z-10 mx-auto px-4">

        <div className="text-center mb-16">
          <p className="text-sm font-semibold uppercase tracking-widest text-primary mb-3">Everything You Need</p>
          <h2 className="font-display text-4xl md:text-5xl font-bold text-foreground mb-4">
            A Complete Family Platform
          </h2>
          <p className="text-muted-foreground text-lg max-w-2xl mx-auto">
            From preserving memories to managing events and finances — every tool your family needs, in one place.
          </p>
        </div>

        <motion.div
          variants={container}
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, margin: "-100px" }}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6"
        >
          {features.map((f) => (
            <motion.div
              key={f.title}
              variants={item}
              className="group relative p-6 rounded-xl bg-card/70 backdrop-blur-xl border border-border/60 hover:border-primary/40 hover:shadow-elevated hover:-translate-y-1 transition-all duration-300 tilt-3d"

            >
              <div className="w-12 h-12 rounded-lg gradient-warm flex items-center justify-center mb-4">
                <f.icon className="h-6 w-6 text-primary-foreground" />
              </div>
              <h3 className="font-display text-lg font-semibold text-foreground mb-2">{f.title}</h3>
              <p className="text-sm text-muted-foreground leading-relaxed">{f.desc}</p>
            </motion.div>
          ))}
        </motion.div>
      </div>
    </section>
  );
};

export default FeaturesSection;
