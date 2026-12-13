import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface BootstrapRequest {
  action?: "status" | "bootstrap";
  currentPassword?: string;
  email?: string;
  password?: string;
}

const jsonResponse = (body: Record<string, unknown>, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...corsHeaders },
  });

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const adminClient = createClient(supabaseUrl, supabaseServiceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const body: BootstrapRequest = await req.json().catch(() => ({}));
    const action = body.action ?? "status";

    const { count, error: countError } = await adminClient
      .from("user_roles")
      .select("id", { count: "exact", head: true })
      .eq("role", "admin");

    if (countError) {
      console.error("Failed to check admin roles:", countError);
      return jsonResponse({ success: false, error: "שגיאה בבדיקת מצב המערכת" }, 500);
    }

    const needsSetup = (count ?? 0) === 0;

    if (action === "status") {
      return jsonResponse({ needsSetup });
    }

    if (!needsSetup) {
      return jsonResponse({ success: false, error: "חשבון מנהל כבר הוגדר במערכת" }, 403);
    }

    const currentPassword = body.currentPassword?.trim() ?? "";
    const email = body.email?.trim().toLowerCase() ?? "";
    const password = body.password ?? "";

    if (!currentPassword || !email || !password) {
      return jsonResponse({ success: false, error: "אנא מלאי את כל השדות" }, 400);
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return jsonResponse({ success: false, error: "כתובת אימייל לא תקינה" }, 400);
    }

    if (password.length < 6) {
      return jsonResponse({ success: false, error: "הסיסמה חייבת להכיל לפחות 6 תווים" }, 400);
    }

    const { data: settings, error: settingsError } = await adminClient
      .from("admin_settings")
      .select("password")
      .eq("id", 1)
      .single();

    if (settingsError || !settings) {
      console.error("Failed to read admin_settings:", settingsError);
      return jsonResponse({ success: false, error: "שגיאה באימות סיסמת הפאנל" }, 500);
    }

    if (currentPassword !== settings.password) {
      return jsonResponse({ success: false, error: "סיסמת הפאנל הנוכחית שגויה" }, 401);
    }

    const { data: created, error: createError } = await adminClient.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });

    if (createError || !created?.user) {
      console.error("Failed to create admin user:", createError);
      return jsonResponse(
        { success: false, error: createError?.message || "שגיאה ביצירת חשבון המנהל" },
        400,
      );
    }

    const { error: roleError } = await adminClient
      .from("user_roles")
      .insert({ user_id: created.user.id, role: "admin" });

    if (roleError) {
      console.error("Failed to assign admin role:", roleError);
      await adminClient.auth.admin.deleteUser(created.user.id);
      return jsonResponse({ success: false, error: "שגיאה בהגדרת הרשאות המנהל" }, 500);
    }

    return jsonResponse({ success: true });
  } catch (error) {
    console.error("Error in bootstrap-admin:", error);
    return jsonResponse({ success: false, error: "אירעה שגיאה בלתי צפויה" }, 500);
  }
});