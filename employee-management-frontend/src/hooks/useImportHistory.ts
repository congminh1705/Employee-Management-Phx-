"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ImportHistoryType } from "@/types/importHistory";

const API_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5001";

// Recommended range is 5-10s; 7s balances "feels live" against request volume.
const POLL_INTERVAL_MS = 7000;

const ACTIVE_STATUSES = ["UPLOADED", "QUEUED", "PROCESSING", "VALIDATING"];

interface ImportHistorySummary {
  importId: string;
  fileName: string | null;
  status: string;
  progress: number;
  totalRecords: number;
  successRecords: number;
  failedRecords: number;
}

function summaryToStats(summary: ImportHistorySummary | null) {
  if (!summary) {
    return { total: 0, valid: 0, invalid: 0, pending: 0 };
  }

  return {
    total: summary.totalRecords,
    valid: summary.successRecords,
    invalid: summary.failedRecords,
    pending: Math.max(
      summary.totalRecords - summary.successRecords - summary.failedRecords,
      0
    ),
  };
}

export function useImportHistory() {
  const [records, setRecords] = useState<ImportHistoryType[]>([]);
  const [summary, setSummary] = useState<ImportHistorySummary | null>(null);
  const [totalItems, setTotalItems] = useState(0);

  const [keyword, setKeywordState] = useState("");

  const [year, setYear] = useState("2025-2026");
  const [month, setMonth] = useState("Tất cả");
  const [period, setPeriod] = useState("90 ngày qua");

  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSizeState] = useState(10);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Latest filter/pagination state, read by the polling tick so the timer
  // itself never needs to be torn down and recreated while the user types
  // or changes page — polling must not reset keyword/page/pageSize.
  const keywordRef = useRef(keyword);
  const currentPageRef = useRef(currentPage);
  const pageSizeRef = useRef(pageSize);
  const mountedRef = useRef(true);
  const pollRequestInFlightRef = useRef(false);

  useEffect(() => {
    keywordRef.current = keyword;
  }, [keyword]);

  useEffect(() => {
    currentPageRef.current = currentPage;
  }, [currentPage]);

  useEffect(() => {
    pageSizeRef.current = pageSize;
  }, [pageSize]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const setKeyword = useCallback((value: string) => {
    setKeywordState(value);
    setCurrentPage(1);
  }, []);

  const setPageSize = useCallback((value: number) => {
    setPageSizeState(value);
    setCurrentPage(1);
  }, []);

  const fetchSummary = useCallback(async (signal?: AbortSignal) => {
    const response = await fetch(`${API_URL}/imports/history/latest`, {
      signal,
    });
    const body = await response.json().catch(() => null);

    if (!response.ok || !body?.success) {
      throw new Error(body?.message || "Không thể tải trạng thái nhập liệu");
    }

    return (body.data ?? null) as ImportHistorySummary | null;
  }, []);

  // Loads the permanent, cross-upload employee history table (every ImportRaw
  // row ever staged, newest first) — no longer scoped to a single importId.
  const fetchRecords = useCallback(
    async (
      params: { keyword: string; page: number; pageSize: number },
      signal?: AbortSignal
    ) => {
      const searchParams = new URLSearchParams();
      if (params.keyword.trim()) {
        searchParams.set("keyword", params.keyword.trim());
      }
      searchParams.set("page", String(params.page));
      searchParams.set("pageSize", String(params.pageSize));

      const response = await fetch(
        `${API_URL}/imports/history/records?${searchParams.toString()}`,
        { signal }
      );

      const body = await response.json().catch(() => null);

      if (!response.ok || !body?.success) {
        throw new Error(
          body?.message || "Không thể tải dữ liệu bản ghi nhập"
        );
      }

      return {
        data: (body.data ?? []) as ImportHistoryType[],
        total: body.pagination?.total ?? 0,
      };
    },
    []
  );

  // Initial summary load (page has no import id in its route, so it always
  // shows the most recently uploaded import).
  useEffect(() => {
    const controller = new AbortController();

    fetchSummary(controller.signal)
      .then((data) => {
        if (mountedRef.current) setSummary(data);
      })
      .catch((err) => {
        if ((err as { name?: string })?.name === "AbortError") return;
      });

    return () => controller.abort();
  }, [fetchSummary]);

  // Foreground load: reruns (with a visible loading state) whenever the user
  // changes keyword/page/pageSize. No longer tied to summary.importId — the
  // table is the permanent history across all uploads, not just the latest.
  useEffect(() => {
    const controller = new AbortController();

    setLoading(true);
    setError(null);

    fetchRecords(
      { keyword, page: currentPage, pageSize },
      controller.signal
    )
      .then(({ data, total }) => {
        if (!mountedRef.current) return;
        setRecords(data);
        setTotalItems(total);
      })
      .catch((err) => {
        if ((err as { name?: string })?.name === "AbortError") return;
        if (!mountedRef.current) return;
        setError(
          err instanceof Error ? err.message : "Không thể tải dữ liệu bản ghi nhập"
        );
        setRecords([]);
        setTotalItems(0);
      })
      .finally(() => {
        if (mountedRef.current) setLoading(false);
      });

    return () => controller.abort();
  }, [keyword, currentPage, pageSize, fetchRecords]);

  // Background polling: while the import is still active, silently re-fetch
  // the summary and (if unchanged in shape) the current page of records, so
  // progress/status/badges update live without a manual refresh. No loading
  // spinner, no page/keyword reset, no overlapping requests, and the timer
  // is torn down as soon as a terminal status is reached or on unmount.
  useEffect(() => {
    if (!summary || !ACTIVE_STATUSES.includes(summary.status)) {
      return;
    }

    const intervalId = setInterval(() => {
      if (pollRequestInFlightRef.current) {
        return;
      }
      pollRequestInFlightRef.current = true;

      (async () => {
        try {
          const latest = await fetchSummary();
          if (!mountedRef.current) return;

          setSummary(latest);

          // Always refresh records once more here, even if this tick is the
          // one that discovered a terminal status — otherwise the last
          // batch Cron validated right before finishing would never appear.
          // The interval itself still stops after this tick, since the
          // effect re-runs (and tears it down) once `summary.status` changes.
          const { data, total } = await fetchRecords({
            keyword: keywordRef.current,
            page: currentPageRef.current,
            pageSize: pageSizeRef.current,
          });

          if (mountedRef.current) {
            setRecords(data);
            setTotalItems(total);
          }
        } catch {
          // Silent by design: a transient polling failure should not
          // surface an error banner or interrupt the current view.
        } finally {
          pollRequestInFlightRef.current = false;
        }
      })();
    }, POLL_INTERVAL_MS);

    return () => clearInterval(intervalId);
  }, [summary?.status, fetchSummary, fetchRecords]);

  const jobStatus: "processing" | "completed" =
    summary?.status === "SUCCESS" || summary?.status === "FAILED"
      ? "completed"
      : "processing";

  return {
    // data
    records,

    jobStatus,
    progress: summary?.progress ?? 0,

    // stats — derived entirely from ImportHistory (Task 22), never from the
    // current page of records
    stats: summaryToStats(summary),

    // filter
    keyword,
    year,
    month,
    period,

    // pagination
    currentPage,
    pageSize,
    totalPages: Math.max(Math.ceil(totalItems / pageSize), 1),
    totalItems,

    loading,
    error,

    // actions
    setKeyword,
    setYear,
    setMonth,
    setPeriod,
    setCurrentPage,
    setPageSize,
  };
}
