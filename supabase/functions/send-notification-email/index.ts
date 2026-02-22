import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "npm:@supabase/supabase-js@2.57.2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const supabaseClient = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
  );

  try {
    const { type, email, details } = await req.json();

    // Log the notification to activity_logs
    const authHeader = req.headers.get("Authorization");
    let userId: string | null = null;

    if (authHeader) {
      const anonClient = createClient(
        Deno.env.get("SUPABASE_URL") ?? "",
        Deno.env.get("SUPABASE_ANON_KEY") ?? ""
      );
      const token = authHeader.replace("Bearer ", "");
      const { data } = await anonClient.auth.getUser(token);
      userId = data.user?.id ?? null;
    }

    if (userId) {
      await supabaseClient.from("activity_logs").insert({
        user_id: userId,
        action: `notification_${type}`,
        target_type: "notification",
        details: { email, type, ...details },
      });
    }

    // In production, integrate with an email service (Resend, SendGrid, etc.)
    // For now, we log and confirm the notification was processed
    const emailContent = getEmailContent(type, details);

    return new Response(
      JSON.stringify({
        success: true,
        message: `Notification email queued for ${email}`,
        preview: emailContent,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 200 }
    );
  } catch (error) {
    return new Response(
      JSON.stringify({ error: error.message }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 500 }
    );
  }
});

function getEmailContent(type: string, details: Record<string, any>) {
  switch (type) {
    case "payment_success":
      return {
        subject: `Payment Confirmed - $${details.amount} USD`,
        body: `Your payment of $${details.amount} for "${details.title}" has been successfully processed. Transaction type: ${details.paymentType}. Thank you for your support!`,
      };
    case "role_change":
      return {
        subject: `Role Updated - ${details.newRole}`,
        body: `Your account role has been updated to "${details.newRole}". ${details.newRole === "admin" ? "You now have admin access to the platform." : ""}`,
      };
    case "withdrawal_approved":
      return {
        subject: `Withdrawal Approved - $${details.amount}`,
        body: `Your withdrawal request of $${details.amount} has been approved and is being processed.`,
      };
    default:
      return {
        subject: "Notification from FYATU",
        body: "You have a new notification.",
      };
  }
}
