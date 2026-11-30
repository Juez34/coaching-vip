import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: Record<string, unknown>, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  if (!supabaseUrl || !serviceRoleKey || !anonKey) return json({ error: "Supabase Auth is not configured." }, 500);

  const authorization = req.headers.get("Authorization");
  if (!authorization) return json({ error: "Authentication required." }, 401);
  const callerClient = createClient(supabaseUrl, anonKey, { global: { headers: { Authorization: authorization } }, auth: { autoRefreshToken: false, persistSession: false } });
  const { data: { user: caller }, error: authError } = await callerClient.auth.getUser();
  if (authError || !caller) return json({ error: "Session invalid or expired." }, 401);

  const admin = createClient(supabaseUrl, serviceRoleKey, { auth: { autoRefreshToken: false, persistSession: false } });
  const { data: coach, error: coachError } = await admin.from("profiles").select("id, role").eq("id", caller.id).maybeSingle();
  if (coachError || coach?.role !== "coach") return json({ error: "Only a coach can invite a student." }, 403);

  let body: { client_id?: string };
  try { body = await req.json(); } catch { return json({ error: "Invalid JSON body." }, 400); }
  if (!body.client_id) return json({ error: "Missing client_id." }, 400);

  const { data: client, error: clientError } = await admin.from("coach_clients").select("id, coach_id, full_name, email, linked_user_id").eq("id", body.client_id).eq("coach_id", caller.id).single();
  if (clientError || !client) return json({ error: "Student dossier not found." }, 404);
  if (!client.email) return json({ error: "Add an email address before sending an activation link." }, 400);
  if (client.linked_user_id) return json({ error: "This student already has an app account." }, 409);

  const appUrl = Deno.env.get("APP_URL") || "https://coaching-vip.vercel.app";
  const { data: invited, error: inviteError } = await admin.auth.admin.inviteUserByEmail(client.email, {
    redirectTo: `${appUrl}/reset-password`,
    data: { full_name: client.full_name, requested_role: "client" },
  });
  if (inviteError || !invited.user) return json({ error: inviteError?.message || "The invitation could not be sent." }, 400);

  const newUserId = invited.user.id;
  const { error: profileError } = await admin.from("profiles").update({
    role: "client", requested_role: "client", full_name: client.full_name, coach_id: caller.id,
  }).eq("id", newUserId);
  if (profileError) return json({ error: `The account was invited, but its profile could not be linked: ${profileError.message}` }, 500);

  const { error: clientUpdateError } = await admin.from("coach_clients").update({ linked_user_id: newUserId }).eq("id", client.id).eq("coach_id", caller.id);
  if (clientUpdateError) return json({ error: `The account was invited, but the dossier could not be linked: ${clientUpdateError.message}` }, 500);

  const { error: relationError } = await admin.from("student_coaches").insert({ student_id: newUserId, coach_id: caller.id });
  if (relationError && relationError.code !== "23505") return json({ error: `The account was invited, but the coach relation failed: ${relationError.message}` }, 500);

  const { error: programsError } = await admin.from("programs").update({
    student_id: newUserId,
    user_id: newUserId,
    visible_coach_ids: [caller.id],
  }).eq("coach_client_id", client.id).eq("coach_id", caller.id);
  if (programsError) return json({ error: `The account was invited, but existing sessions could not be linked: ${programsError.message}` }, 500);

  return json({ success: true, user_id: newUserId, message: `Activation link sent to ${client.email}.` });
});
