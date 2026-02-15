import { motion } from "framer-motion";
import { BookOpen } from "lucide-react";

const events = [
  { year: "2026", title: "Family Reunion Planned", desc: "Organizing the biggest reunion yet with 50+ family members." },
  { year: "2024", title: "New Generation", desc: "Baby Emma joins the family — the 4th generation begins." },
  { year: "2020", title: "Digital Archive Started", desc: "Family photos and stories digitized, preserving 100+ years of history." },
  { year: "2015", title: "Grandparents' Anniversary", desc: "Golden anniversary celebration with the entire extended family." },
  { year: "2005", title: "Family Home Built", desc: "The family homestead was built, becoming the heart of gatherings." },
  { year: "1990", title: "Immigration Story", desc: "Grandparents' journey documented — a story of courage and hope." },
];

const TimelinePage = () => {
  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-3xl font-bold text-foreground">Life Timeline</h1>
        <p className="text-muted-foreground mt-1">Your family's story, told through time.</p>
      </div>

      <div className="relative">
        {/* Vertical line */}
        <div className="absolute left-6 top-0 bottom-0 w-0.5 bg-border" />

        <div className="space-y-8">
          {events.map((event, i) => (
            <motion.div
              key={event.year + event.title}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: i * 0.1 }}
              className="relative flex gap-6"
            >
              <div className="w-12 h-12 rounded-full gradient-warm flex items-center justify-center flex-shrink-0 z-10">
                <BookOpen className="h-5 w-5 text-primary-foreground" />
              </div>
              <div className="flex-1 rounded-xl bg-card border border-border p-5 hover:shadow-elevated transition-shadow">
                <span className="text-xs font-semibold uppercase tracking-wider text-primary">{event.year}</span>
                <h3 className="font-display text-lg font-semibold text-foreground mt-1">{event.title}</h3>
                <p className="text-sm text-muted-foreground mt-1">{event.desc}</p>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default TimelinePage;
