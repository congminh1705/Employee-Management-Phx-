"use client";

import { useEffect, useState } from "react";

const API_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5001";

interface EmployeeStats {
  total: number;
  active: number;
  inactive: number;
}

export function useEmployeeStats() {
  const [stats, setStats] = useState<EmployeeStats>({
    total: 0,
    active: 0,
    inactive: 0,
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();

    async function load() {
      setLoading(true);
      setError(null);

      try {
        const response = await fetch(`${API_URL}/employees/stats`, {
          signal: controller.signal,
        });

        const body = await response.json();

        if (!response.ok || !body?.success) {
          throw new Error(body?.message || "Không thể tải thống kê");
        }

        setStats({
          total: body.data?.total ?? 0,
          active: body.data?.active ?? 0,
          inactive: body.data?.inactive ?? 0,
        });
      } catch (err) {
        if ((err as { name?: string })?.name === "AbortError") return;
        setError(
          err instanceof Error ? err.message : "Không thể tải thống kê"
        );
      } finally {
        setLoading(false);
      }
    }

    load();

    return () => controller.abort();
  }, []);

  return { stats, loading, error };
}
