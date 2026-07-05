"use client";

import { useEffect, useMemo, useState } from "react";

import { ImportHistoryType } from "@/types/importHistory";
import { importHistoryData } from "@/data/importHistory";

export function useImportHistory() {
  const [records, setRecords] = useState<ImportHistoryType[]>([]);

  const [keyword, setKeyword] = useState("");

  const [year, setYear] = useState("2025-2026");

  const [month, setMonth] = useState("Tất cả");

  const [period, setPeriod] = useState("90 ngày qua");

  const [currentPage, setCurrentPage] = useState(1);

  const [pageSize, setPageSize] = useState(10);

  const [jobStatus, setJobStatus] = useState<
    "processing" | "completed"
  >("processing"); 

  useEffect(() => {
    setRecords(importHistoryData);
  }, []);

  const filteredRecords = useMemo(() => {
    let result = [...records];

    // Search
    if (keyword.trim()) {
      result = result.filter(
        (item) =>
          item.code
            .toLowerCase()
            .includes(keyword.toLowerCase()) ||
          item.description
            .toLowerCase()
            .includes(keyword.toLowerCase()) ||
          item.voucher
            .toLowerCase()
            .includes(keyword.toLowerCase())
      );
    }

    // Filter theo tháng
    if (month !== "Tất cả") {
      result = result.filter(
        (item) => item.month === month
      );
    }

    return result;
  }, [
    records,
    keyword,
    month,
    year,
    period,
  ]);

  const totalItems = filteredRecords.length;

  const totalPages = Math.ceil(
    totalItems / pageSize
  );

  const paginatedRecords = useMemo(() => {
    const start =
      (currentPage - 1) * pageSize;

    return filteredRecords.slice(
      start,
      start + pageSize
    );
  }, [
    filteredRecords,
    currentPage,
    pageSize,
  ]);

  const stats = useMemo(() => {
    return {
      total: records.length,

      valid: records.filter(
        (x) => x.status === "valid"
      ).length,

      invalid: records.filter(
        (x) => x.status === "invalid"
      ).length,

      pending: records.filter(
        (x) => x.status === "pending"
      ).length,
    };
  }, [records]);
  

  return {
    // data
    records: paginatedRecords,

    jobStatus,
    // stats
    stats,

    // filter
    keyword,
    year,
    month,
    period,

    // pagination
    currentPage,
    pageSize,
    totalPages,
    totalItems,

    // actions
    setKeyword,
    setYear,
    setMonth,
    setPeriod,
    setCurrentPage,
    setPageSize,
  };
}