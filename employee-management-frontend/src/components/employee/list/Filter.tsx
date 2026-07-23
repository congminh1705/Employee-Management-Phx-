"use client";

import { useDepartments } from "@/hooks/useDepartments";

interface EmployeeFilterProps {
  department: string;

  onDepartmentChange: (
    value: string
  ) => void;
}

export default function EmployeeFilter({
  department,
  onDepartmentChange,
}: EmployeeFilterProps) {
  const { departments, loading, error } = useDepartments();

  return (
    <div className="space-y-3 p-3">
      <div className="flex items-center gap-2">
        <div className="flex items-center gap-1 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-sm text-gray-700 shadow-md">
          <span>Phòng ban:</span>

          <select
            value={department}
            onChange={(event) =>
              onDepartmentChange(
                event.target.value
              )
            }
            className="cursor-pointer border-none bg-transparent outline-none focus:outline-none"
          >
            <option value="all">
              Tất cả
            </option>

            {loading && (
              <option disabled>
                Đang tải...
              </option>
            )}

            {departments.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </div>

        {error && (
          <span className="text-sm text-red-600">
            {error}
          </span>
        )}
      </div>
    </div>
  );
}
