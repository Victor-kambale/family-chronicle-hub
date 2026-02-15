import { Shield } from "lucide-react";

const AdminContent = () => {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold text-foreground">Content Moderation</h1>
        <p className="text-muted-foreground mt-1">Review and moderate user-generated content.</p>
      </div>

      <div className="rounded-xl border border-border bg-card p-12 text-center">
        <Shield className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
        <h3 className="font-display text-lg font-semibold text-foreground mb-2">No content to moderate</h3>
        <p className="text-muted-foreground text-sm">Content moderation tools will appear here once users begin creating content.</p>
      </div>
    </div>
  );
};

export default AdminContent;
