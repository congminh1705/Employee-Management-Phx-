"use client";

import { useState } from "react";

const API_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5001";

export interface ApiFieldError {
  field: string;
  message: string;
}

interface MutationResult {
  ok: boolean;
  data: unknown;
}


export function useEmployeeMutation() {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<ApiFieldError[]>([]);

  async function send(
    url: string,
    method: "POST" | "PUT" | "DELETE",
    payload?: Record<string, unknown>
  ): Promise<MutationResult> {
    setSaving(true);
    setError(null);
    setFieldErrors([]);

    try {
      const response = await fetch(url, {
        method,
        headers: payload
          ? { "Content-Type": "application/json" }
          : undefined,
        body: payload ? JSON.stringify(payload) : undefined,
      });

      const body = await response.json().catch(() => null);

      if (!response.ok || !body?.success) {
        if (Array.isArray(body?.errors) && body.errors.length) {
          setFieldErrors(body.errors as ApiFieldError[]);
        }
        setError(body?.message || "Không thể lưu nhân viên");
        return { ok: false, data: null };
      }

      return { ok: true, data: body.data };
    } catch {
      setError("Không thể kết nối tới máy chủ");
      return { ok: false, data: null };
    } finally {
      setSaving(false);
    }
  }

  const create = (payload: Record<string, unknown>) =>
    send(`${API_URL}/employees`, "POST", payload);

  const update = (id: string, payload: Record<string, unknown>) =>
    send(`${API_URL}/employees/${id}`, "PUT", payload);

  const remove = (id: string) =>
    send(`${API_URL}/employees/${id}`, "DELETE");

  return { create, update, remove, saving, error, fieldErrors };
}
