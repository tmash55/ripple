"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { findPlace } from "@/lib/places";
import { StoreError, getStore, hashSession } from "@/lib/store";

export type MakeState =
  | { status: "idle" }
  | { status: "setting_up" }
  | { status: "invalid"; message: string }
  | { status: "error" };

const TOWN = /^\p{L}[\p{L} .'’-]{0,39}$/u;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export async function makeCards(_prev: MakeState, formData: FormData): Promise<MakeState> {
  // Honeypot: people never see or fill this field.
  if (String(formData.get("website") ?? "").trim() !== "") return { status: "error" };

  const place = String(formData.get("place") ?? "");
  const town = String(formData.get("town") ?? "").trim();
  const message = String(formData.get("message") ?? "surprise");
  const count = Number(formData.get("count") ?? 0);
  const art = formData.get("art") === "place" ? "place" : "general";

  if (!findPlace(place)) return { status: "invalid", message: "Choose where your Ripple starts." };
  if (town && !TOWN.test(town)) {
    return { status: "invalid", message: "Just the town’s name, in letters, is plenty." };
  }
  if (!Number.isInteger(count) || count < 1 || count > 24) {
    return { status: "invalid", message: "You can make 1 to 24 cards at a time." };
  }
  if (message !== "surprise" && !UUID.test(message)) {
    return { status: "invalid", message: "Choose a message, or let us surprise you." };
  }

  const store = getStore();
  if (!store) return { status: "setting_up" };

  let batchId: string;
  try {
    const h = await headers();
    const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null;
    batchId = await store.makeRipples({
      place,
      town: town || null,
      messageId: message === "surprise" ? null : message,
      count,
      art,
      sessionHash: hashSession(ip, h.get("user-agent")),
    });
  } catch (e) {
    if (e instanceof StoreError && e.forPeople) return { status: "invalid", message: e.message };
    return { status: "error" };
  }
  redirect(`/make/${batchId}`);
}
