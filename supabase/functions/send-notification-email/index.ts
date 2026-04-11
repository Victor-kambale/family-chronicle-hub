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

    // For pending transactions, also notify admin emails
    const adminEmails = ["kambaleushi@gmail.com", "softwaredevelopper01@gmail.com"];
    const resendApiKey = Deno.env.get("RESEND_API_KEY");
    let emailSent = false;

    if (type === "pending_transaction" && resendApiKey) {
      // Send notification to all admins
      const adminContent = getEmailContent("pending_transaction", details);
      for (const adminEmail of adminEmails) {
        try {
          await fetch("https://api.resend.com/emails", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${resendApiKey}`,
            },
            body: JSON.stringify({
              from: "FYATU <notifications@fyatu.com>",
              to: [adminEmail],
              subject: adminContent.subject,
              html: `
                <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
                  <div style="background: #fef3c7; border: 1px solid #fbbf24; border-radius: 8px; padding: 16px; margin-bottom: 20px;">
                    <h2 style="color: #92400e; margin: 0 0 8px;">⚠️ ${adminContent.subject}</h2>
                    <p style="color: #78350f; margin: 0; line-height: 1.6;">${adminContent.body}</p>
                  </div>
                  <p style="color: #666; font-size: 13px;">Log in to the admin panel to review and approve/reject this transaction.</p>
                  <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;" />
                  <p style="color: #999; font-size: 12px;">FYATU Admin Notification</p>
                </div>
              `,
            }),
          });
        } catch (e) {
          console.error(`Failed to notify ${adminEmail}:`, e.message);
        }
      }
      emailSent = true;
    }

    // Send to user email
    const emailContent = getEmailContent(type, details);

    if (resendApiKey && email && type !== "pending_transaction") {
      try {
        const res = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${resendApiKey}`,
          },
          body: JSON.stringify({
            from: "FYATU <notifications@fyatu.com>",
            to: [email],
            subject: emailContent.subject,
            html: `
              <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
                <h2 style="color: #1a1a2e;">${emailContent.subject}</h2>
                <p style="color: #333; line-height: 1.6;">${emailContent.body}</p>
                <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;" />
                <p style="color: #999; font-size: 12px;">This email was sent from FYATU. Please do not reply to this email.</p>
              </div>
            `,
          }),
        });
        emailSent = res.ok;
        if (!res.ok) {
          const errBody = await res.text();
          console.error("Resend error:", errBody);
        }
      } catch (e) {
        console.error("Email send error:", e.message);
      }
    } else if (!resendApiKey) {
      console.log("RESEND_API_KEY not set, skipping email delivery. Preview:", emailContent);
    }

    return new Response(
      JSON.stringify({
        success: true,
        emailSent,
        message: emailSent ? `Email sent to ${email}` : `Notification logged (email delivery requires RESEND_API_KEY)`,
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
        body: `Your payment of $${details.amount} for "${details.title}" has been successfully processed via ${details.paymentType}. Thank you for your support!`,
      };
    case "pending_transaction":
      return {
        subject: `🔔 New Pending Transaction - $${details.amount} USD`,
        body: `A new ${details.paymentType} payment of $${details.amount} for "${details.title}" requires your review. Reference: ${details.reference || "N/A"}. Please log in to the admin panel to approve or reject this transaction.`,
      };
    case "transaction_refunded":
      return {
        subject: `Refund Processed - $${details.amount} USD`,
        body: `Your transaction of $${details.amount} for "${details.title}" has been refunded. Reason: ${details.reason}. The refund will be reflected in your account shortly.`,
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
