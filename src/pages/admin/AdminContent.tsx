import { Shield, Flag, Eye, AlertTriangle } from "lucide-react";
import { motion } from "framer-motion";

const AdminContent = () => {
  const tools = [
    { icon: Flag, label: "Flagged Content", description: "Review content flagged by users or automated systems", count: 0 },
    { icon: AlertTriangle, label: "Suspicious Activity", description: "Monitor unusual patterns and potential threats", count: 0 },
    { icon: Eye, label: "Content Review Queue", description: "Pending content awaiting moderation approval", count: 0 },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold text-foreground">Content Moderation</h1>
        <p className="text-muted-foreground mt-1">Review and moderate user-generated content.</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {tools.map((tool, i) => (
          <motion.div
            key={tool.label}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.08 }}
            className="p-6 rounded-xl border border-border bg-card hover:shadow-elevated hover:border-primary/20 transition-all duration-300 text-center"
          >
            <div className="w-12 h-12 rounded-xl gradient-warm flex items-center justify-center mx-auto mb-4 shadow-warm">
              <tool.icon className="h-6 w-6 text-primary-foreground" />
            </div>
            <h3 className="font-display text-lg font-semibold text-foreground mb-1">{tool.label}</h3>
            <p className="text-sm text-muted-foreground mb-3">{tool.description}</p>
            <span className="text-2xl font-bold text-foreground">{tool.count}</span>
            <p className="text-xs text-muted-foreground">items pending</p>
          </motion.div>
        ))}
      </div>

      <div className="rounded-xl border border-border bg-card p-8 text-center">
        <Shield className="h-12 w-12 text-muted-foreground/30 mx-auto mb-4" />
        <h3 className="font-display text-lg font-semibold text-foreground mb-2">All clear</h3>
        <p className="text-muted-foreground text-sm">No content requires moderation at this time.</p>
      </div>
    </div>
  );
};

export default AdminContent;
