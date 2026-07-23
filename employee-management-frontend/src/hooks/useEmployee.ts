"use client";

import { useEffect, useState } from "react";

const API_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5001";


export interface EmployeeDetail {
  id: string;
  employee_code: string;
  first_name: string;
  last_name: string;
  gender: number | null;
  date_of_birth: string | null;
  start_date: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  status: number;
  department_id: string | null;
  department_name: string | null;
}


export function useEmployee(id?: string) {
  const [data, setData] = useState<EmployeeDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;

    const controller = new AbortController();

    async function load() {
      setLoading(true);
      setError(null);

      try {
        const response = await fetch(`${API_URL}/employees/${id}`, {
          signal: controller.signal,
        });

        const body = await response.json().catch(() => null);

        if (response.status === 404) {
          throw new Error(body?.message || "Không tìm thấy nhân viên");
        }

        if (!response.ok || !body?.success) {
          throw new Error(body?.message || "Không thể tải nhân viên");
        }

        if (controller.signal.aborted) return;
        setData(body.data as EmployeeDetail);
      } catch (err) {
        if (controller.signal.aborted) return;
        setError(
          err instanceof Error ? err.message : "Không thể tải nhân viên"
        );
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    load();

    return () => controller.abort();
  }, [id]);

  return { data, loading, error };
}
