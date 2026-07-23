"use client";

import { Employee } from "@/types/employee";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  Check,
  X,
  ChevronLeft,
  ChevronRight,
  Search,
} from "lucide-react";

interface Props {
  employees: Employee[];

  sortBy: string;
  keyword: string;

  currentPage: number;
  totalItems: number;
  pageSize: number;

  onSortChange: (
    value: string
  ) => void;

  onKeywordChange: (
    value: string
  ) => void;

  onPageChange: (
    page: number
  ) => void;

  onPageSizeChange: (
    size: number
  ) => void;
}

export default function EmployeeTable({
  employees,

  sortBy,
  keyword,

  currentPage,
  totalItems,
  pageSize,

  onSortChange,
  onKeywordChange,

  onPageChange,
  onPageSizeChange,
}: Props) {
  const router = useRouter();

  const [expanded, setExpanded] =
    useState(false);

  const totalPages = Math.ceil(
    totalItems / pageSize
  );

  const start =
    totalItems === 0
      ? 0
      : (currentPage - 1) *
          pageSize +
        1;

  const end = Math.min(
    currentPage * pageSize,
    totalItems
  );

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-md">
      <div className="flex items-center justify-between border-b border-gray-200 px-5 py-2">
        <div className="flex items-center gap-2">
          <button
            onClick={() =>
              onSortChange("newest")
            }
            className={`cursor-pointer rounded-md px-3 py-1 text-sm transition-colors ${
              sortBy === "newest"
                ? "bg-gray-300 text-gray-900"
                : "text-gray-600 hover:text-gray-700"
            }`}
          >
            Mới nhất
          </button>

          <button
            onClick={() =>
              onSortChange("oldest")
            }
            className={`cursor-pointer rounded-md px-3 py-1 text-sm transition-colors ${
              sortBy === "oldest"
                ? "bg-gray-300 text-gray-900"
                : "text-gray-600 hover:text-gray-700"
            }`}
          >
            Cũ nhất
          </button>
        </div>

        <div
          className={`
            flex items-center overflow-hidden rounded-md border border-gray-300 bg-white py-1
            transition-all duration-300
            ${
              expanded
                ? "w-64 px-3"
                : "w-8 justify-center"
            }
          `}
        >
          <Search
            size={17}
            className="cursor-pointer text-gray-900"
            onClick={() =>
              setExpanded(true)
            }
          />

          {expanded && (
            <input
              autoFocus
              type="text"
              value={keyword}
              onChange={(event) =>
                onKeywordChange(
                  event.target.value
                )
              }
              onBlur={() => {
                if (!keyword) {
                  setExpanded(false);
                }
              }}
              placeholder="Tìm kiếm..."
              className="ml-2 w-full bg-transparent text-sm outline-none  text-gray-900"
            />
          )}
        </div>
      </div>

      <table className="w-full text-sm">
        <thead className="bg-blue-50">
          <tr className="text-left text-xs font-medium tracking-wide text-gray-600">
            <th className="px-5 py-3">
              STT
            </th>

            <th className="px-5 py-3">
              Họ tên
            </th>

            <th className="px-5 py-3">
              Mã nhân viên
            </th>

            <th className="px-5 py-3">
              Email
            </th>

            <th className="px-5 py-3">
              Số điện thoại
            </th>

            <th className="px-5 py-3">
              Giới tính
            </th>

            <th className="px-5 py-3">
              Phòng ban
            </th>

            <th className="px-5 py-3">
              Trạng thái
            </th>
          </tr>
        </thead>

        <tbody>
          {employees.map(
            (employee, index) => {
              const isWorking =
                employee.status ===
                "Đang làm việc";

              const rowNumber =
                (currentPage - 1) * pageSize +
                index +
                1;

              const fullName = `${employee.lastName} ${employee.firstName}`;

              return (
                <tr
                  key={employee.id}
                  onClick={() =>
                    router.push(
                      `/employees/${employee.id}/edit`
                    )
                  }
                  className="cursor-pointer border-t border-blue-100 text-sm text-gray-700 transition-colors hover:bg-blue-50"
                >
                  <td className="px-5 py-3">
                    {rowNumber}
                  </td>

                  <td className="px-5 py-3 font-medium text-gray-900">
                    {fullName}
                  </td>

                  <td className="px-5 py-3">
                    {employee.employeeCode}
                  </td>

                  <td className="px-5 py-3">
                    {employee.email}
                  </td>

                  <td className="px-5 py-3">
                    {employee.phone}
                  </td>

                  <td className="px-5 py-3">
                    {employee.gender}
                  </td>

                  <td className="px-5 py-3">
                    {employee.department}
                  </td>

                  <td className="px-5 py-3">
                    {isWorking ? (
                      <span className="inline-flex items-center gap-2 rounded-full bg-green-100 px-3 py-1 text-xs font-medium text-green-700">
                        <span className="flex h-4 w-4 items-center justify-center rounded-full bg-green-500 text-white">
                          <Check
                            size={10}
                          />
                        </span>
                        Đang làm việc
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-2 rounded-full bg-red-100 px-3 py-1 text-xs font-medium text-red-700">
                        <span className="flex h-4 w-4 items-center justify-center rounded-full bg-red-500 text-white">
                          <X
                            size={10}
                          />
                        </span>
                        Đã nghỉ việc
                      </span>
                    )}
                  </td>
                </tr>
              );
            }
          )}

          {employees.length ===
            0 && (
            <tr>
              <td
                colSpan={8}
                className="py-8 text-center text-gray-500"
              >
                Không có dữ liệu
              </td>
            </tr>
          )}
        </tbody>
      </table>

      <div className="flex items-center justify-between border-t border-gray-200 bg-white px-4 py-3">
        <div className="flex items-center gap-2 text-sm text-gray-600">
          <select
            value={pageSize}
            onChange={(event) =>
              onPageSizeChange(
                Number(
                  event.target.value
                )
              )
            }
            className="rounded-md border border-gray-300 bg-white px-2 py-1 text-sm outline-none"
          >
            <option value={10}>
              10
            </option>

            <option value={20}>
              20
            </option>

            <option value={50}>
              50
            </option>

            <option value={100}>
              100
            </option>
          </select>

          <span>
            bản ghi/trang
          </span>
        </div>

        <div className="flex items-center gap-4">
          <span className="text-sm text-gray-600">
            Hiển thị {start} -{" "}
            {end} trên{" "}
            {totalItems} bản ghi
          </span>

          <div className="flex items-center rounded-md border border-gray-200">
            <button
              onClick={() =>
                onPageChange(
                  currentPage -
                    1
                )
              }
              disabled={
                currentPage ===
                1
              }
              className="border-r border-gray-200 p-2 text-gray-500 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronLeft
                size={16}
              />
            </button>

            <button
              onClick={() =>
                onPageChange(
                  currentPage +
                    1
                )
              }
              disabled={
                currentPage ===
                totalPages
              }
              className="p-2 text-gray-500 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronRight
                size={16}
              />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
