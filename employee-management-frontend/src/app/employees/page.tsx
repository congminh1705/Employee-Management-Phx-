"use client";

import EmployeeFilter from "@/components/employee/list/Filter";
import EmployeeHeader from "@/components/employee/list/Header";
import EmployeeStats from "@/components/employee/list/Stats";
import EmployeeTable from "@/components/employee/list/Table";
import { useEmployees } from "@/hooks/useEmployees";
import { useRouter } from "next/navigation";
import { useState } from "react";
import ImportModal from "@/components/employee/ImportModal";

export default function EmployeesPage() {
  const router = useRouter();

  const {
    employees,
    filteredEmployees,
    paginatedEmployees,

    keyword,
    department,
    sortBy,

    currentPage,

    pageSize,
    setPageSize,

    setKeyword,
    setDepartment,
    setSortBy,
    setCurrentPage,
  } = useEmployees();

  const [openImport, setOpenImport] =
  useState(false);

  return (
    <main className="min-h-screen bg-[#edf3f8] p-3">
      <div className="mx-auto max-w-full space-y-3">
        <EmployeeHeader
          onAdd={() =>
            router.push("/employees/add")
          }
          onImport={() =>
            setOpenImport(true)
          }
          onHistory={() =>
            router.push("/employees/import-history")
          }
        />

        <EmployeeFilter
          department={department}
          onDepartmentChange={setDepartment}
        />

        <EmployeeStats
          employees={employees}
        />

        <EmployeeTable
          employees={paginatedEmployees}
          sortBy={sortBy}
          keyword={keyword}
          currentPage={currentPage}
          totalItems={filteredEmployees.length}
          pageSize={pageSize}
          onSortChange={setSortBy}
          onKeywordChange={setKeyword}
          onPageChange={setCurrentPage}
          onPageSizeChange={setPageSize}
        />

        <ImportModal
          open={openImport}
          onClose={() =>
            setOpenImport(false)
          }
        />
      </div>
    </main>
  );
}
