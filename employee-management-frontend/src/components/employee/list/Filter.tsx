"use client";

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
  return (
    <div className="space-y-3 p-3">
      <div className="flex items-center">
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

            <option value="Phòng dịch vụ">
              Phòng dịch vụ
            </option>

            <option value="Phòng nghiên cứu">
              Phòng nghiên cứu
            </option>

            <option value="Phòng xe tự hành">
              Phòng xe tự hành
            </option>
          </select>
        </div>
      </div>
    </div>
  );
}
