import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@18.5.0";
import { createClient } from "npm:@supabase/supabase-js@2.57.2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY") || "", {
    apiVersion: "2025-08-27.basil",
  });

  const supabaseAdmin = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
  );

  try {
    const body = await req.text();
    const sig = req.headers.get("stripe-signature");

    // If webhook secret is set, verify signature; otherwise accept raw
    const webhookSecret = Deno.env.get("STRIPE_WEBHOOK_SECRET");
    let event: Stripe.Event;

    if (webhookSecret && sig) {
      event = stripe.webhooks.constructEvent(body, sig, webhookSecret);
    } else {
      event = JSON.parse(body) as Stripe.Event;
    }

    console.log(`Received Stripe event: ${event.type}`);

    if (event.type === "checkout.session.completed") {
      const session = event.data.object as Stripe.Checkout.Session;

      const email = session.customer_email || session.customer_details?.email;
      const amountTotal = (session.amount_total || 0) / 100;
      const currency = session.currency?.toUpperCase() || "USD";

      // Find user by email
      let userId: string | null = null;
      if (email) {
        const { data: profile } = await supabaseAdmin
          .from("profiles")
          .select("user_id")
          .eq("email", email)
          .maybeSingle();
        userId = profile?.user_id ?? null;
      }

      if (userId) {
        // Record transaction
        await supabaseAdmin.from("transactions").insert({
          user_id: userId,
          amount: amountTotal,
          currency,
          type: "payment",
          status: "completed",
          reference: session.id,
          description: `Stripe payment - ${session.payment_intent || session.id}`,
        });

        // Log activity
        await supabaseAdmin.from("activity_logs").insert({
          user_id: userId,
          action: "payment_completed",
          target_type: "transaction",
          target_id: session.id,
          details: {
            amount: amountTotal,
            currency,
            payment_intent: session.payment_intent,
            email,
          },
        });

        console.log(`Recorded payment of ${amountTotal} ${currency} for user ${userId}`);
      } else {
        console.log(`No user found for email ${email}, skipping transaction record`);
      }
    }

    return new Response(JSON.stringify({ received: true }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    });
  } catch (error) {
    console.error("Webhook error:", error.message);
    return new Response(JSON.stringify({ error: error.message }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 400,
    });
  }
});
