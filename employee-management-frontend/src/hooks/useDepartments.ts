"use client";

import { useEffect, useState } from "react";

const API_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5001";

export interface Department {
  id: string;
  name: string;
}


export function useDepartments() {
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();

    async function load() {
      setLoading(true);
      setError(null);

      try {
        const response = await fetch(`${API_URL}/departments`, {
          signal: controller.signal,
        });

        const body = await response.json();

        if (!response.ok || !body?.success) {
          throw new Error(body?.message || "Không thể tải phòng ban");
        }

        setDepartments(body.data ?? []);
      } catch (err) {
        if ((err as { name?: string })?.name === "AbortError") return;
        setError(
          err instanceof Error ? err.message : "Không thể tải phòng ban"
        );
      } finally {
        setLoading(false);
      }
    }

    load();

    return () => controller.abort();
  }, []);

  return { departments, loading, error };
}
