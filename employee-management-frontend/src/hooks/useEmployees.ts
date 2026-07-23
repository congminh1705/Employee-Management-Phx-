"use client";

import { useCallback, useEffect, useState } from "react";
import { Employee } from "@/types/employee";
import { genderCodeToLabel } from "@/utils/employee";

const API_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5001";


interface EmployeeApiRow {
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


function mapEmployee(row: EmployeeApiRow): Employee {
  return {
    id: row.id,
    firstName: row.first_name,
    lastName: row.last_name,
    birthDate: row.date_of_birth ?? "",
    gender: genderCodeToLabel(row.gender),
    startDate: row.start_date ?? "",
    employeeCode: row.employee_code,
    phone: row.phone ?? "",
    address: row.address ?? "",
    department: row.department_name ?? "",
    email: row.email ?? "",
    status: row.status === 1 ? "Đang làm việc" : "Đã nghỉ việc",
  };
}

export function useEmployees() {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [keyword, setKeywordState] = useState("");
  const [department, setDepartmentState] = useState("all");
  const [sortBy, setSortByState] = useState("newest");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSizeState] = useState(10);


  const setKeyword = useCallback((value: string) => {
    setKeywordState(value);
    setCurrentPage(1);
  }, []);

  const setDepartment = useCallback((value: string) => {
    setDepartmentState(value);
    setCurrentPage(1);
  }, []);

  const setSortBy = useCallback((value: string) => {
    setSortByState(value);
    setCurrentPage(1);
  }, []);

  const setPageSize = useCallback((value: number) => {
    setPageSizeState(value);
    setCurrentPage(1);
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    async function load() {
      setLoading(true);
      setError(null);

      const params = new URLSearchParams();
      if (keyword.trim()) params.set("keyword", keyword.trim());
      if (department !== "all") params.set("department", department);
      
      params.set("sortBy", "employee_code");
      params.set("sortDirection", sortBy === "oldest" ? "ASC" : "DESC");
      params.set("page", String(currentPage));
      params.set("pageSize", String(pageSize));

      try {
        const response = await fetch(
          `${API_URL}/employees?${params.toString()}`,
          { signal: controller.signal }
        );

        const body = await response.json();

        if (!response.ok || !body?.success) {
          throw new Error(
            body?.message || "Không thể tải danh sách nhân viên"
          );
        }

        const rows: EmployeeApiRow[] = body.data ?? [];
        setEmployees(rows.map(mapEmployee));
        setTotal(body.pagination?.total ?? 0);
      } catch (err) {
        if ((err as { name?: string })?.name === "AbortError") return;
        setError(
          err instanceof Error
            ? err.message
            : "Không thể tải danh sách nhân viên"
        );
        setEmployees([]);
        setTotal(0);
      } finally {
        setLoading(false);
      }
    }

    load();

    return () => controller.abort();
  }, [keyword, department, sortBy, currentPage, pageSize]);

  return {
    employees,
    total,

    keyword,
    department,
    sortBy,
    currentPage,
    pageSize,

    setKeyword,
    setDepartment,
    setSortBy,
    setCurrentPage,
    setPageSize,

    loading,
    error,
  };
}
