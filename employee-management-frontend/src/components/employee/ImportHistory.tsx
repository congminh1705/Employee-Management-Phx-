"use client";
import { useState } from "react";
import {
  Search,
  Check,
  Clock3,
  X,
  ChevronLeft,
  ChevronRight,
  ArrowLeft,
  CalendarDays,
  CircleAlert,
  CircleCheck
} from "lucide-react";
import { useRouter } from "next/navigation";
import { ImportHistoryType } from "@/types/importHistory";

interface ImportHistoryProps {
  records: ImportHistoryType[];

  year: string;
  month: string;
  period: string;
  keyword: string;

  currentPage: number;
  pageSize: number;
  totalItems: number;

  setYear: (value: string) => void;
  setMonth: (value: string) => void;
  setPeriod: (value: string) => void;
  setKeyword: (value: string) => void;

  setCurrentPage: (page: number) => void;
  setPageSize: (size: number) => void;

  jobStatus: "processing" | "completed";
  progress: number;
}

export default function ImportHistory({
  records,

  jobStatus,
  progress,

  year,
  month,
  period,
  keyword,

  currentPage,
  pageSize,
  totalItems,

  setYear,
  setMonth,
  setPeriod,
  setKeyword,

  setCurrentPage,
  setPageSize,
}: ImportHistoryProps) {
  const totalPages = Math.ceil(
    totalItems / pageSize
  );

  const start =
    totalItems === 0
      ? 0
      : (currentPage - 1) * pageSize + 1;

  const end = Math.min(
    currentPage * pageSize,
    totalItems
  );

  const total = records.length;
  
  const valid = records.filter(
    (x) => x.status === "valid"
  ).length;

  const pending = records.filter(
    (x) => x.status === "pending"
  ).length;

  const invalid = records.filter(
    (x) => x.status === "invalid"
  ).length;

  const router = useRouter();

  const [expanded, setExpanded] = useState(false);
    
  const handleCancel = () => {
    router.push("/employees");
  };

  return (
    <div className="space-y-4 text-black">

      {/* ================= HEADER ================= */}

      <div className="flex items-center justify-between">
        
        <div className="flex items-center gap-3">
            <button
            type="button"
            onClick={handleCancel}
            className="rounded-full p-1 text-slate-600 transition hover:bg-gray-300"
            aria-label="Quay lại danh sách nhân viên"
          >
            <ArrowLeft size={20} />
          </button>
          <h1 className="text-xl font-semibold">
            Lịch sử tải lên
          </h1>
        <div className="flex items-center gap-2">
          {jobStatus === "processing" ? (
            <>
              <CircleAlert
                size={16}
                className="animate-spin text-orange-500"
              />

              <span className="text-sm font-medium text-orange-500">
                Đang thẩm định {progress}%
              </span>
            </>
          ) : (
            <>
              <CircleCheck
                size={16}
                className="text-green-600"
              />

              <span className="text-sm font-medium text-green-600">
                Hoàn thành thẩm định
              </span>
            </>
          )}
        </div>
        </div>

      </div>

      {/* ================= FILTER ================= */}

      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-md">

        <div className="flex items-center justify-between">

          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
                <span className="text-sm font-medium text-slate-600">
                Năm học:
                </span>

                <select
                value={year}
                onChange={(e) => setYear(e.target.value)}
                className="rounded-md border border-gray-300 px-2 py-1 text-sm shadow-md"
                >
                <option>2025-2026</option>
                <option>2026-2027</option>
                </select>
            </div>

            <div className="flex items-center gap-2 ">
                <span className="text-sm font-medium text-slate-600">
                Tháng nộp:
                </span>

                <select
                value={month}
                onChange={(e) => setMonth(e.target.value)}
                className="rounded-md border border-gray-300 px-2 py-1 text-sm shadow-md"
                >
                <option>Tất cả</option>
                <option>Tháng 1</option>
                <option>Tháng 2</option>
                </select>
            </div>

           <div className="relative shadow-md">
            <CalendarDays
                size={16}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500"
            />

            <select
                value={period}
                onChange={(e) => setPeriod(e.target.value)}
                className="rounded-md border border-gray-300 py-1 pl-7 pr-3 text-sm"
            >
                <option>90 ngày qua</option>
                <option>30 ngày qua</option>
                <option>7 ngày qua</option>
            </select>
</div>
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
            className="cursor-pointer text-gray-500"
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
                setKeyword(
                  event.target.value
                )
              }
              onBlur={() => {
                if (!keyword) {
                  setExpanded(false);
                }
              }}
              placeholder="Tìm kiếm..."
              className="ml-2 w-full bg-transparent text-sm outline-none"
            />
          )}
        </div>

        </div>

      </div>

      {/* ================= STATS ================= */}

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-md">

        <div className="grid grid-cols-4">

          <div className="border-r p-4">
            <div className="rounded-lg bg-blue-100 p-3">
              <p className="text-xs text-gray-500">
                Tổng bản ghi
              </p>

              <h2 className="mt-2 text-2xl font-semibold">
                {total}
              </h2>
            </div>
          </div>

          <div className="border-r p-4">
            <div className="rounded-lg bg-green-100 p-3">
              <p className="text-xs text-green-700">
                Bản ghi hợp lệ
              </p>

              <h2 className="mt-2 text-2xl font-semibold text-green-700">
                {valid}
              </h2>
            </div>
          </div>

          <div className="border-r p-4">
            <div className="rounded-lg bg-red-100 p-3">
              <p className="text-xs text-red-700">
                Bản ghi không hợp lệ
              </p>

              <h2 className="mt-2 text-2xl font-semibold text-red-700">
                {invalid}
              </h2>
            </div>
          </div>

          <div className="p-4">
            <div className="rounded-lg bg-yellow-100 p-3">
              <p className="text-xs text-yellow-700">
                Bản ghi chờ xử lý
              </p>

              <h2 className="mt-2 text-2xl font-semibold text-yellow-700">
                {pending}
              </h2>
            </div>
          </div>

        </div>

      </div>

      {/* ================= TABLE ================= */}

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-md">

        <table className="w-full">

          <thead className="bg-blue-50">

            <tr className="text-left text-xs text-gray-600">

              <th className="px-5 py-3">
                STT
              </th>

              <th className="px-5 py-3">
                Mã đối tượng
              </th>

              <th className="px-5 py-3">
                Diễn giải
              </th>

              <th className="px-5 py-3">
                Nộp phí tháng
              </th>

              <th className="px-5 py-3">
                Ngày hạch toán
              </th>

              <th className="px-5 py-3">
                Số chứng từ
              </th>

              <th className="px-5 py-3">
                Trạng thái
              </th>

              <th className="px-5 py-3">
                Số thu
              </th>

              <th className="px-5 py-3">
                Số chi
              </th>

            </tr>

          </thead>

          <tbody>

            {records.map((item, index) => (

              <tr
                key={item.id}
                className="border-t border-blue-100 hover:bg-blue-50 text-xs"
              >

                <td className="px-5 py-3">
                  {index + 1}
                </td>

                <td className="px-5 py-3">
                  {item.code}
                </td>

                <td className="px-5 py-3">
                  {item.description}
                </td>

                <td className="px-5 py-3">
                  {item.month}
                </td>

                <td className="px-5 py-3">
                  {item.accountingDate}
                </td>

                <td className="px-5 py-3">
                  {item.voucher}
                </td>

                <td className="px-5 py-3 align-top">
                    {item.status === "valid" && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-green-200 px-3 py-1 text-xs font-medium text-green-700">
                        <Check                  
                        size={12}
                        />
                            Hợp lệ
                        </span>
                    )}

                    {item.status === "pending" && (
                        <span 
                        className="inline-flex items-center gap-1 rounded-full bg-yellow-200 px-3 py-1 text-xs font-medium text-yellow-700">
                        <Clock3

                        size={12}

                        />
                            Chờ xử lý
                        </span>
                    )}

                    {item.status === "invalid" && (
                        <div className="space-y-1">
                        <span className="inline-flex items-center gap-1 rounded-full bg-red-200 px-3 py-1 text-xs font-medium text-red-700">
                        <X

                        size={12}

                      />
                            Không hợp lệ
                        </span>

                        {item.note && (
                            <p className="max-w-[260px] text-xs leading-5 text-gray-500">
                            {item.note}
                            </p>
                        )}
                        </div>
                    )}
                    </td>

                <td className="px-5 py-3">
                  {item.amountIn}
                </td>

                <td className="px-5 py-3">
                  {item.amountOut}
                </td>

              </tr>

            ))}

          </tbody>

        </table>

      </div>

      {/* ================= PAGINATION ================= */}

      <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-md">

        <div className="flex items-center gap-2">

          <select
            value={pageSize}
            onChange={(e) =>
              setPageSize(
                Number(
                  e.target.value
                )
              )
            }
            className="rounded-md border border-gray-300 px-2 py-1"
          >
            <option>
              10
            </option>

            <option>
              20
            </option>

            <option>
              50
            </option>

          </select>

          <span className="text-sm">
            bản ghi/trang
          </span>

        </div>

        <div className="flex items-center gap-4">

          <span className="text-sm">

            Hiển thị {start}-{end} trên{" "}
            {totalItems} bản ghi

          </span>

          <div className="flex rounded-md border">

            <button
              onClick={() =>
                setCurrentPage(
                  currentPage - 1
                )
              }
              disabled={
                currentPage === 1
              }
              className="border-r p-2"
            >
              <ChevronLeft
                size={16}
              />
            </button>

            <button
              onClick={() =>
                setCurrentPage(
                  currentPage + 1
                )
              }
              disabled={
                currentPage ===
                totalPages
              }
              className="p-2"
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