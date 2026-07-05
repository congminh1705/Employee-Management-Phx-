"use client";

import { useMemo, useState } from "react";
import { Employee } from "@/types/employee";
import { useQuery } from "@apollo/client/react";
import { GET_EMPLOYEES } from "@/graphql/employee/queries";

export function useEmployees() {
const {
  data,
  loading,
  error,
  refetch,
} = useQuery(GET_EMPLOYEES);

const employees =
  (data as any)?.allEmployees?.nodes ?? [];
  
 /* interface GetEmployeesResponse {
  allEmployees: {
    nodes: Employee[];
  };
}

const { data, loading, error, refetch } =
  useQuery<GetEmployeesResponse>(
    GET_EMPLOYEES
  );

const employees =
  data?.allEmployees?.nodes ?? [];*/
  
  const [keyword, setKeyword] =
    useState("");

  const [department, setDepartment] =
    useState("all");

  const [sortBy, setSortBy] =
    useState("newest");

  const [currentPage, setCurrentPage] =
    useState(1);

  const [pageSize, setPageSize] =
    useState(10);

  const filteredEmployees = useMemo(() => {
    let result = [...employees];

    if (department !== "all") {
      result = result.filter(
        (employee) =>
          employee.department?.name ===
          department
      );
    } 

    if (keyword.trim()) {
      const search =
        keyword.toLowerCase();

      result = result.filter(
        (employee) => {
          const fullName = `${employee.lastName} ${employee.firstName}`;

          return (
            fullName
              .toLowerCase()
              .includes(search) ||
            employee.employeeCode
              .toLowerCase()
              .includes(search) ||
            employee.email
              .toLowerCase()
              .includes(search)
          );
        }
      );
    }

    result.sort((a, b) => {
      if (sortBy === "newest") {
        return b.employeeCode.localeCompare(a.employeeCode);
      }

      return a.employeeCode.localeCompare(b.employeeCode);
    });

    return result;
  }, [
    employees,
    keyword,
    department,
    sortBy,
  ]);

  const totalPages = Math.ceil(
    filteredEmployees.length /
      pageSize
  );

  const paginatedEmployees =
    useMemo(() => {
      const start =
        (currentPage - 1) *
        pageSize;

      return filteredEmployees.slice(
        start,
        start + pageSize
      );
    }, [
      filteredEmployees,
      currentPage,
      pageSize,
    ]);

  return {
    employees,
    filteredEmployees,
    paginatedEmployees,

    keyword,
    department,
    sortBy,

    setKeyword,
    setDepartment,
    setSortBy,

    currentPage,
    setCurrentPage,

    pageSize,
    setPageSize,

    totalPages,

    loading,
    error,
    refetch,
  };
}
