import { serve } from "https://deno.land/std@0.190.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-cron-secret",
};

const escapeHtml = (value: unknown): string =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const handler = async (req: Request): Promise<Response> => {
  console.log("Starting maintenance order function...");

  // Handle CORS preflight requests
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const resendApiKey = Deno.env.get("RESEND_API_KEY");
    if (!supabaseUrl || !supabaseServiceKey || !resendApiKey) {
      throw new Error("Missing environment variables");
    }

    // Only the scheduler may trigger this email: it sends a secret kept in the
    // database vault, checked here through a service-role-only function.
    const cronSecret = req.headers.get("x-cron-secret") ?? "";
    const verifyRes = cronSecret
      ? await fetch(`${supabaseUrl}/rest/v1/rpc/verify_maintenance_cron_secret`, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${supabaseServiceKey}`,
            apikey: supabaseServiceKey,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ _secret: cronSecret }),
        })
      : null;
    const authorized = verifyRes?.ok ? (await verifyRes.json()) === true : false;
    if (!authorized) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }

    const fetchWithAuth = (url: string) =>
      fetch(url, {
        headers: {
          Authorization: `Bearer ${supabaseServiceKey}`,
          apikey: supabaseServiceKey,
          "Content-Type": "application/json",
        },
      });

    // Get all categories from the database
    const categoriesRes = await fetchWithAuth(
      `${supabaseUrl}/rest/v1/categories?select=*&order=name.asc`
    );
    if (!categoriesRes.ok) {
      throw new Error(`Failed fetching categories: ${categoriesRes.status} ${await categoriesRes.text()}`);
    }
    const categories = await categoriesRes.json();

    console.log(`Found ${categories?.length || 0} categories`);

    // Create maintenance items for each category with the word "תפעול"
    const maintenanceItems = (categories || []).map((category: any) => ({
      id: `maintenance-${category.id}`,
      title: `תפעול - ${category.name}`,
      image_url: "/lovable-uploads/a426acbf-1250-4310-96a5-a86f391bac0f.png",
      price: "תפעול",
      category_id: category.id,
      quantity: 1,
    }));

    // Build email HTML
    const html = `
      <div dir="rtl" style="font-family: Heebo, Arial, sans-serif;">
        <h1 style="color: #d946ef; text-align: center;">הזמנת תפעול אוטומטית</h1>
        <div style="background: #fdf2f8; padding: 20px; border-radius: 10px; margin: 20px 0;">
          <h2>פרטי ההזמנה:</h2>
          <p><strong>סוג הזמנה:</strong> תפעול אוטומטי</p>
          <p><strong>תאריך:</strong> ${new Date().toLocaleDateString('he-IL')}</p>
          <p><strong>שעה:</strong> ${new Date().toLocaleTimeString('he-IL')}</p>
          <p><strong>הערות:</strong> הזמנה זו נשלחת אוטומטית פעם בחמישה ימים</p>
        </div>
        <div style="background: white; padding: 20px; border: 1px solid #e5e7eb; border-radius: 10px;">
          <h2>פריטים בהזמנה:</h2>
          ${(maintenanceItems || []).map((item: any) => `
            <div style="border-bottom: 1px solid #f3f4f6; padding: 10px 0;">
              <h3 style="color: #374151; margin: 5px 0;">${escapeHtml(item.title)}</h3>
              <p style="color: #6b7280; margin: 5px 0;">כמות: ${escapeHtml(item.quantity)}</p>
            </div>
          `).join('')}
        </div>
        <div style="text-align: center; margin-top: 30px;">
          <p style="color: #6b7280;">הזמנה זו נוצרה אוטומטית על ידי המערכת</p>
        </div>
      </div>
    `;

    // Send email via Resend API with fetch
    const emailRes = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${resendApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: "Bouquet <onboarding@resend.dev>",
        to: ["rocimotion1@gmail.com"],
        subject: "הזמנת תפעול אוטומטית - כל הקטגוריות",
        html,
      })
    });

    if (!emailRes.ok) {
      const text = await emailRes.text();
      throw new Error(`Resend error: ${emailRes.status} ${text}`);
    }

    const emailResponse = await emailRes.json();
    console.log("Maintenance order email sent successfully:", emailResponse);

    return new Response(
      JSON.stringify({
        success: true,
        message: "Maintenance order sent successfully",
        itemCount: maintenanceItems.length,
      }),
      {
        status: 200,
        headers: {
          "Content-Type": "application/json",
          ...corsHeaders,
        },
      }
    );
  } catch (error: any) {
    console.error("Error in send-maintenance-order function:", error);
    return new Response(
      JSON.stringify({
        error: "Internal error",
        details: "Failed to send maintenance order",
      }),
      {
        status: 500,
        headers: {
          "Content-Type": "application/json",
          ...corsHeaders,
        },
      }
    );
  }
};

serve(handler);
