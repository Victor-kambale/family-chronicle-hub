import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Plus, MapPin, Clock, Users } from "lucide-react";

const events = [
  { title: "Spring Family Reunion", date: "Mar 15, 2026", location: "Grandma's Garden", attendees: 18, color: "bg-primary" },
  { title: "Dad's 60th Birthday", date: "Apr 2, 2026", location: "Riverside Restaurant", attendees: 32, color: "bg-accent" },
  { title: "Easter Gathering", date: "Apr 5, 2026", location: "Community Hall", attendees: 24, color: "bg-primary" },
  { title: "Cousin's Wedding", date: "May 20, 2026", location: "St. Mary's Church", attendees: 85, color: "bg-accent" },
];

const EventsPage = () => {
  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-3xl font-bold text-foreground">Events</h1>
          <p className="text-muted-foreground mt-1">Plan and manage family gatherings.</p>
        </div>
        <Button><Plus className="h-4 w-4 mr-2" /> Create Event</Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {events.map((event, i) => (
          <motion.div
            key={event.title}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.08 }}
            className="rounded-xl bg-card border border-border overflow-hidden hover:shadow-elevated transition-shadow"
          >
            <div className={`h-2 ${event.color}`} />
            <div className="p-6">
              <h3 className="font-display text-lg font-semibold text-foreground mb-3">{event.title}</h3>
              <div className="space-y-2 text-sm text-muted-foreground">
                <div className="flex items-center gap-2"><Clock className="h-4 w-4" /> {event.date}</div>
                <div className="flex items-center gap-2"><MapPin className="h-4 w-4" /> {event.location}</div>
                <div className="flex items-center gap-2"><Users className="h-4 w-4" /> {event.attendees} attending</div>
              </div>
              <div className="mt-4 flex gap-2">
                <Button variant="outline" size="sm">Details</Button>
                <Button size="sm">RSVP</Button>
              </div>
            </div>
          </motion.div>
        ))}
      </div>
    </div>
  );
};

export default EventsPage;
