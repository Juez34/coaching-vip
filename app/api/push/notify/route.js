import { NextResponse } from "next/server";
import webpush from "web-push";
import { getAuthenticatedUserClient } from "../_lib";

export const runtime = "nodejs";

export async function POST(request) {
  const auth = await getAuthenticatedUserClient(request);
  if (!auth) return NextResponse.json({ error: "Authentification requise." }, { status: 401 });
  const body = await request.json().catch(() => null);
  const event = body?.event;
  const requestId = body?.requestId;
  const programId = body?.programId;
  if (event === "request_created" ? !requestId : !["session_created", "session_completed"].includes(event) || !programId) {
    return NextResponse.json({ error: "Événement invalide." }, { status: 400 });
  }

  let recipientIds = [];
  let title = "";
  let message = "";
  let url = "";
  let resourceId = programId;

  if (event === "request_created") {
    const { data: requests, error: requestError } = await auth.client.rpc("list_coaching_requests");
    const coachingRequest = (requests || []).find((item) => item.id === requestId);
    if (requestError || !coachingRequest || coachingRequest.sender_id !== auth.user.id || coachingRequest.status !== "pending") {
      return NextResponse.json({ error: "Demande introuvable ou non autorisée." }, { status: 403 });
    }
    resourceId = coachingRequest.id;
    recipientIds = [coachingRequest.receiver_id];
    title = "Nouvelle demande de mise en relation";
    message = (coachingRequest.sender_name || "Un profil") + " souhaite être accompagné.";
    url = coachingRequest.receiver_role === "coach" ? "/coach/requests" : "/client/requests";
  } else {
    const { data: program, error: programError } = await auth.client.from("programs")
      .select("id,title,coach_id,student_id,client_id,user_id,coach_client_id")
      .eq("id", programId).maybeSingle();
    if (programError || !program) return NextResponse.json({ error: "Séance introuvable." }, { status: 404 });

    if (event === "session_created") {
      if (program.coach_id !== auth.user.id) return NextResponse.json({ error: "Action non autorisée." }, { status: 403 });
      let studentId = program.student_id || program.client_id || program.user_id || null;
      if (!studentId && program.coach_client_id) {
        const { data: client } = await auth.client.from("coach_clients")
          .select("linked_user_id").eq("id", program.coach_client_id).eq("coach_id", auth.user.id).maybeSingle();
        studentId = client?.linked_user_id || null;
      }
      if (studentId) {
        recipientIds = [studentId];
        title = "Nouvelle séance à faire";
        message = program.title || "Une nouvelle séance a été ajoutée à ton programme.";
        url = "/client/workout/" + encodeURIComponent(program.id);
      }
    } else {
      const { data: log } = await auth.client.from("workout_logs").select("id")
        .eq("program_id", program.id).eq("user_id", auth.user.id).eq("status", "completed").limit(1).maybeSingle();
      if (!log) return NextResponse.json({ error: "Séance réalisée introuvable." }, { status: 403 });

      const { data: profile } = await auth.client.from("profiles").select("full_name,coach_id")
        .eq("id", auth.user.id).maybeSingle();
      const coachIds = new Set([program.coach_id, profile?.coach_id].filter(Boolean));
      const { data: links } = await auth.client.from("student_coaches").select("coach_id")
        .eq("student_id", auth.user.id);
      (links || []).forEach((link) => { if (link.coach_id) coachIds.add(link.coach_id); });
      recipientIds = [...coachIds];
      title = "Séance terminée";
      message = (profile?.full_name || "Un élève") + " a terminé " + (program.title || "une séance") + ".";
      url = "/coach/history/program/" + encodeURIComponent(program.id);
    }
  }

  if (!recipientIds.length) return NextResponse.json({ ok: true, sent: 0 });
  if (!process.env.WEB_PUSH_VAPID_PRIVATE_KEY || !process.env.NEXT_PUBLIC_WEB_PUSH_VAPID_PUBLIC_KEY) {
    return NextResponse.json({ error: "Les notifications push ne sont pas configurées sur le serveur." }, { status: 503 });
  }

  const category = event === "request_created" ? "requests" : "sessions";
  const allowedRecipients = [];
  for (const recipientId of recipientIds) {
    const { data: preferences, error: preferenceError } = await auth.client.rpc("get_notification_push_preferences", {
      p_recipient_id: recipientId,
      p_event: event,
      p_resource_id: resourceId,
    });
    if (!preferenceError && preferences && preferences[category]?.push !== false) allowedRecipients.push(recipientId);
  }
  if (!allowedRecipients.length) return NextResponse.json({ ok: true, sent: 0 });

  const { data: subscriptions, error: subscriptionError } = await auth.client.from("push_subscriptions")
    .select("endpoint,subscription").in("user_id", allowedRecipients);
  if (subscriptionError) {
    console.error("Erreur de lecture des abonnements push :", subscriptionError.message);
    return NextResponse.json({ error: "Impossible de charger les appareils destinataires." }, { status: 500 });
  }
  if (!subscriptions?.length) return NextResponse.json({ ok: true, sent: 0 });

  webpush.setVapidDetails(
    process.env.WEB_PUSH_VAPID_SUBJECT || "https://coaching-vip.vercel.app",
    process.env.NEXT_PUBLIC_WEB_PUSH_VAPID_PUBLIC_KEY,
    process.env.WEB_PUSH_VAPID_PRIVATE_KEY
  );
  const payload = JSON.stringify({
    title,
    body: message,
    icon: "/icons/coaching-vip-192.png",
    badge: "/icons/coaching-vip-192.png",
    data: { url },
  });
  const results = await Promise.allSettled(subscriptions.map((item) => webpush.sendNotification(item.subscription, payload)));
  const sent = results.filter((result) => result.status === "fulfilled").length;
  results.filter((result) => result.status === "rejected").forEach((result) => {
    const statusCode = result.reason?.statusCode;
    if (statusCode !== 404 && statusCode !== 410) console.warn("Échec d’envoi d’une notification push :", statusCode || result.reason?.message);
  });
  return NextResponse.json({ ok: true, sent });
}
