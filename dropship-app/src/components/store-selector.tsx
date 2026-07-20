"use client";

import { useState, useEffect } from "react";

interface Store {
  id: string;
  name: string;
  niche: string;
  shopDomain: string | null;
  status: string;
}

export function StoreSelector({
  value,
  onChange,
}: {
  value: string | null;
  onChange: (storeId: string) => void;
}) {
  const [stores, setStores] = useState<Store[]>([]);

  useEffect(() => {
    fetch("/dropshipping/api/stores")
      .then((r) => r.json())
      .then((data) => {
        setStores(data);
        if (!value && data.length > 0) {
          onChange(data[0].id);
        }
      });
  }, []);

  return (
    <select
      value={value || ""}
      onChange={(e) => onChange(e.target.value)}
      className="bg-neutral-800 border border-neutral-700 rounded-md px-3 py-1.5 text-sm text-white focus:outline-none focus:border-neutral-500"
    >
      {stores.map((store) => (
        <option key={store.id} value={store.id}>
          {store.name} — {store.niche}
        </option>
      ))}
    </select>
  );
}
