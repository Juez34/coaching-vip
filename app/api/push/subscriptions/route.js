import { NextResponse } from "next/server";
import { getAuthenticatedUserClient } from "../_lib";

export const runtime = "nodejs";

export async function POST(request) {
  const auth = await getAuthenticatedUserClient(request);
  if (!auth) return NextResponse.json({ error: "Authentification requise." }, { status: 401 });
  const subscription = await request.json().catch(() => null);
  if (!subscription?.endpoint?.startsWith("https://") || !subscription?.keys?.p256dh || !subscription?.keys?.auth) {
    return NextResponse.json({ error: "Abonnement push invalide." }, { status: 400 });
  }
  const { error } = await auth.client.from("push_subscriptions").upsert({
    user_id: auth.user.id,
    endpoint: subscription.endpoint,
    subscription,
    updated_at: new Date().toISOString(),
  }, { onConflict: "endpoint" });
  if (error) {
    console.error("Erreur d’enregistrement de l’abonnement push :", error.message);
    return NextResponse.json({ error: "Impossible d’enregistrer cet appareil." }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}

export async function DELETE(request) {
  const auth = await getAuthenticatedUserClient(request);
  if (!auth) return NextResponse.json({ error: "Authentification requise." }, { status: 401 });
  const body = await request.json().catch(() => null);
  if (!body?.endpoint) return NextResponse.json({ error: "Abonnement manquant." }, { status: 400 });
  const { error } = await auth.client.from("push_subscriptions").delete()
    .eq("user_id", auth.user.id).eq("endpoint", body.endpoint);
  if (error) {
    console.error("Erreur de suppression de l’abonnement push :", error.message);
    return NextResponse.json({ error: "Impossible de désactiver cet appareil." }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
