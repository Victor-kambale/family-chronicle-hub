import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Search, ShieldCheck, ShieldOff, Trash2, RotateCcw, Users, Archive } from "lucide-react";
import { Input } from "@/components/ui/input";
import { motion } from "framer-motion";
import { playNotificationSound, playSuccessSound } from "@/lib/sounds";

interface UserProfile {
  id: string;
  user_id: string;
  email: string;
  full_name: string | null;
  created_at: string;
  roles: string[];
}

interface DeletedAdmin {
  user_id: string;
  email: string;
  full_name: string | null;
  removed_at: string;
}

const AdminUsers = () => {
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"all" | "admin" | "moderator" | "user">("all");
  const [deletedAdmins, setDeletedAdmins] = useState<DeletedAdmin[]>([]);
  const [deletedLoading, setDeletedLoading] = useState(false);
  const { toast } = useToast();

  const DELETED_ADMINS_KEY = "fyatu_deleted_admins";

  const fetchUsers = async () => {
    setLoading(true);
    const { data: profiles } = await supabase.from("profiles").select("*");
    const { data: roles } = await supabase.from("user_roles").select("*");
    if (profiles) {
      const usersWithRoles = profiles.map((p) => ({
        ...p,
        roles: roles?.filter((r) => r.user_id === p.user_id).map((r) => r.role) ?? [],
      }));
      setUsers(usersWithRoles);
    }
    setLoading(false);
  };

  const loadDeletedAdmins = () => {
    const stored = localStorage.getItem(DELETED_ADMINS_KEY);
    if (stored) setDeletedAdmins(JSON.parse(stored));
  };

  const saveDeletedAdmin = (admin: DeletedAdmin) => {
    const updated = [...deletedAdmins, admin];
    setDeletedAdmins(updated);
    localStorage.setItem(DELETED_ADMINS_KEY, JSON.stringify(updated));
  };

  const removeFromDeleted = (userId: string) => {
    const updated = deletedAdmins.filter((a) => a.user_id !== userId);
    setDeletedAdmins(updated);
    localStorage.setItem(DELETED_ADMINS_KEY, JSON.stringify(updated));
  };

  useEffect(() => {
    fetchUsers();
    loadDeletedAdmins();
  }, []);

  const updateRole = async (userId: string, newRole: string) => {
    const user = users.find((u) => u.user_id === userId);
    await supabase.from("user_roles").delete().eq("user_id", userId).neq("role", "user");
    if (newRole !== "user") {
      await supabase.from("user_roles").insert({ user_id: userId, role: newRole as any });
    }
    playNotificationSound();
    // Send notification email
    try {
      await supabase.functions.invoke("send-notification-email", {
        body: { type: "role_change", email: user?.email, details: { newRole } },
      });
    } catch {}
    toast({ title: "Role updated", description: `User role changed to ${newRole}` });
    fetchUsers();
  };

  const removeAdminRole = async (userId: string) => {
    const user = users.find((u) => u.user_id === userId);
    await supabase.from("user_roles").delete().eq("user_id", userId).eq("role", "admin");
    if (user) {
      saveDeletedAdmin({
        user_id: userId,
        email: user.email,
        full_name: user.full_name,
        removed_at: new Date().toISOString(),
      });
    }
    playNotificationSound();
    toast({ title: "Admin role removed" });
    fetchUsers();
  };

  const grantAdminRole = async (userId: string) => {
    await supabase.from("user_roles").insert({ user_id: userId, role: "admin" as any });
    toast({ title: "Admin role granted" });
    fetchUsers();
  };

  const restoreAdmin = async (userId: string) => {
    setDeletedLoading(true);
    await supabase.from("user_roles").insert({ user_id: userId, role: "admin" as any });
    removeFromDeleted(userId);
    playSuccessSound();
    toast({ title: "Admin restored!", description: "Admin role has been re-granted." });
    fetchUsers();
    setDeletedLoading(false);
  };

  const permanentlyRemove = (userId: string) => {
    removeFromDeleted(userId);
    toast({ title: "Removed from trash" });
  };

  const filtered = users.filter((u) => {
    const matchesSearch =
      u.email.toLowerCase().includes(search.toLowerCase()) ||
      (u.full_name ?? "").toLowerCase().includes(search.toLowerCase());
    const matchesFilter = filter === "all" || u.roles.includes(filter);
    return matchesSearch && matchesFilter;
  });

  const adminCount = users.filter((u) => u.roles.includes("admin")).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-foreground">User Management</h1>
          <p className="text-muted-foreground text-sm mt-1">Manage platform users, roles, and permissions.</p>
        </div>
        <div className="flex gap-2">
          <Badge className="bg-primary/15 text-primary border-primary/30 px-3 py-1">
            <ShieldCheck className="h-3 w-3 mr-1" /> {adminCount} Admins
          </Badge>
          <Badge className="bg-muted text-muted-foreground border-border px-3 py-1">
            {users.length} Total
          </Badge>
        </div>
      </div>

      <Tabs defaultValue="active" className="space-y-4">
        <TabsList className="bg-muted/50 border border-border">
          <TabsTrigger value="active" className="data-[state=active]:bg-card gap-1.5">
            <Users className="h-3.5 w-3.5" /> Active Users
          </TabsTrigger>
          <TabsTrigger value="trash" className="data-[state=active]:bg-card gap-1.5">
            <Archive className="h-3.5 w-3.5" /> Deleted Admins
            {deletedAdmins.length > 0 && (
              <Badge className="ml-1 bg-destructive/15 text-destructive border-destructive/30 text-[10px] px-1.5 py-0">
                {deletedAdmins.length}
              </Badge>
            )}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="active" className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input placeholder="Search users..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-10 bg-muted/50 border-border" />
            </div>
            <Select value={filter} onValueChange={(v: any) => setFilter(v)}>
              <SelectTrigger className="w-40 bg-muted/50 border-border">
                <SelectValue placeholder="Filter by role" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Users</SelectItem>
                <SelectItem value="admin">Admins</SelectItem>
                <SelectItem value="moderator">Moderators</SelectItem>
                <SelectItem value="user">Users Only</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {loading ? (
            <div className="flex justify-center py-12"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>
          ) : (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="rounded-xl border border-border bg-card overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow className="border-border bg-muted/30">
                    <TableHead className="text-muted-foreground">Name</TableHead>
                    <TableHead className="text-muted-foreground">Email</TableHead>
                    <TableHead className="text-muted-foreground">Roles</TableHead>
                    <TableHead className="text-muted-foreground">Joined</TableHead>
                    <TableHead className="text-muted-foreground">Change Role</TableHead>
                    <TableHead className="text-muted-foreground">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((user) => {
                    const isAdmin = user.roles.includes("admin");
                    return (
                      <TableRow key={user.id} className="border-border hover:bg-muted/20">
                        <TableCell className="font-medium text-foreground">
                          <div className="flex items-center gap-2">
                            <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center text-xs font-bold text-primary-foreground">
                              {(user.full_name || user.email).charAt(0).toUpperCase()}
                            </div>
                            {user.full_name || "—"}
                          </div>
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">{user.email}</TableCell>
                        <TableCell>
                          <div className="flex gap-1 flex-wrap">
                            {user.roles.map((r) => (
                              <Badge key={r} className={r === "admin" ? "bg-primary/15 text-primary border-primary/30" : "bg-muted text-muted-foreground border-border"}>
                                {r === "admin" && <ShieldCheck className="h-3 w-3 mr-1" />}
                                {r}
                              </Badge>
                            ))}
                          </div>
                        </TableCell>
                        <TableCell className="text-muted-foreground text-sm">
                          {new Date(user.created_at).toLocaleDateString()}
                        </TableCell>
                        <TableCell>
                          <Select
                            defaultValue={isAdmin ? "admin" : user.roles.includes("moderator") ? "moderator" : "user"}
                            onValueChange={(val) => updateRole(user.user_id, val)}
                          >
                            <SelectTrigger className="w-32 bg-muted/50 border-border">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="user">User</SelectItem>
                              <SelectItem value="moderator">Moderator</SelectItem>
                              <SelectItem value="admin">Admin</SelectItem>
                            </SelectContent>
                          </Select>
                        </TableCell>
                        <TableCell>
                          <div className="flex gap-1">
                            {isAdmin ? (
                              <Button size="sm" variant="ghost" onClick={() => removeAdminRole(user.user_id)} className="hover:bg-destructive/15 hover:text-destructive">
                                <ShieldOff className="h-4 w-4" />
                              </Button>
                            ) : (
                              <Button size="sm" variant="ghost" onClick={() => grantAdminRole(user.user_id)} className="hover:bg-primary/15 hover:text-primary">
                                <ShieldCheck className="h-4 w-4" />
                              </Button>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                  {filtered.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center text-muted-foreground py-8">No users found</TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </motion.div>
          )}
        </TabsContent>

        <TabsContent value="trash" className="space-y-4">
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="rounded-xl border border-border bg-card overflow-hidden">
            {deletedAdmins.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">
                <Archive className="h-10 w-10 mx-auto mb-3 opacity-30" />
                <p className="text-sm">No deleted admins. Removed admin roles will appear here for recovery.</p>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow className="border-border bg-muted/30">
                    <TableHead className="text-muted-foreground">Name</TableHead>
                    <TableHead className="text-muted-foreground">Email</TableHead>
                    <TableHead className="text-muted-foreground">Removed At</TableHead>
                    <TableHead className="text-muted-foreground">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {deletedAdmins.map((admin) => (
                    <TableRow key={admin.user_id} className="border-border hover:bg-muted/20">
                      <TableCell className="font-medium text-foreground">
                        <div className="flex items-center gap-2">
                          <div className="w-8 h-8 rounded-full bg-destructive/20 flex items-center justify-center text-xs font-bold text-destructive">
                            {(admin.full_name || admin.email).charAt(0).toUpperCase()}
                          </div>
                          {admin.full_name || "—"}
                        </div>
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">{admin.email}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {new Date(admin.removed_at).toLocaleString()}
                      </TableCell>
                      <TableCell>
                        <div className="flex gap-1">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => restoreAdmin(admin.user_id)}
                            disabled={deletedLoading}
                            className="hover:bg-[hsl(142,71%,45%)]/15 hover:text-[hsl(142,71%,45%)] gap-1"
                          >
                            <RotateCcw className="h-4 w-4" /> Restore
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => permanentlyRemove(admin.user_id)}
                            className="hover:bg-destructive/15 hover:text-destructive gap-1"
                          >
                            <Trash2 className="h-4 w-4" /> Remove
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </motion.div>
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default AdminUsers;
