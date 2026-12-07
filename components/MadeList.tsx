"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { readMade, type MadeItem } from "@/lib/made";

/** Sets this browser has made, so a person can reprint them without an account. */
export default function MadeList() {
  const [items, setItems] = useState<MadeItem[]>([]);
  useEffect(() => setItems(readMade()), []);
  if (items.length === 0) return null;
  return (
    <div className="rp-block">
      <h2 className="rp-h2">Cards you’ve made</h2>
      <p className="rp-sub">Kept in this browser only. Open a set to print it again or see where its cards have been.</p>
      <ul className="mk-made">
        {items.map((m) => (
          <li key={m.batchId}>
            <Link href={`/make/${m.batchId}`}>
              {m.count === 1 ? "1 card" : `${m.count} cards`} · {m.place}
            </Link>
            <span>{new Date(m.at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function RememberMade({ item }: { item: Omit<MadeItem, "at"> }) {
  useEffect(() => {
    import("@/lib/made").then(({ rememberMade }) => rememberMade(item));
  }, [item]);
  return null;
}
