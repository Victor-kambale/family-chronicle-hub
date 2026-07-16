import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { UserPlus, UserCheck, Loader2 } from "lucide-react";
import { toast } from "sonner";

interface Props {
  targetUserId: string;
  size?: "sm" | "default";
}

export default function FollowButton({ targetUserId, size = "sm" }: Props) {
  const { user } = useAuth();
  const [following, setFollowing] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!user || user.id === targetUserId) return;
    (async () => {
      const { data } = await (supabase as any)
        .from("follows")
        .select("id")
        .eq("follower_id", user.id)
        .eq("following_id", targetUserId)
        .maybeSingle();
      setFollowing(!!data);
    })();
  }, [user, targetUserId]);

  if (!user || user.id === targetUserId) return null;

  const toggle = async () => {
    setBusy(true);
    if (following) {
      const { error } = await (supabase as any)
        .from("follows")
        .delete()
        .eq("follower_id", user.id)
        .eq("following_id", targetUserId);
      if (error) toast.error(error.message);
      else setFollowing(false);
    } else {
      const { error } = await (supabase as any)
        .from("follows")
        .insert({ follower_id: user.id, following_id: targetUserId });
      if (error) toast.error(error.message);
      else {
        setFollowing(true);
        toast.success("Following");
      }
    }
    setBusy(false);
  };

  return (
    <Button
      size={size}
      variant={following ? "secondary" : "default"}
      onClick={toggle}
      disabled={busy || following === null}
    >
      {busy ? (
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
      ) : following ? (
        <><UserCheck className="h-3.5 w-3.5 mr-1" /> Following</>
      ) : (
        <><UserPlus className="h-3.5 w-3.5 mr-1" /> Follow</>
      )}
    </Button>
  );
}
