import { supabase } from "./supabase";

export async function sendPushNotificationSignal(event, programId) {
  try {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.access_token || !programId) return;
    const response = await fetch("/api/push/notify", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + session.access_token,
      },
      body: JSON.stringify({ event, programId }),
    });
    if (!response.ok) console.warn("La notification push n’a pas pu être envoyée.");
  } catch (error) {
    console.warn("Erreur lors de l’envoi de la notification push :", error);
  }
}
