import { Employee } from "@/types/employee";

interface Props {
  employees: Employee[];
}

export default function EmployeeStats({
  employees,
}: Props) {
  const total = employees.length;

  const active = employees.filter(
    (employee) =>
      employee.status ===
      "Đang làm việc"
  ).length;

  const inactive =
    employees.filter(
      (employee) =>
        employee.status ===
        "Đã nghỉ việc"
    ).length;

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-md">
      <div className="grid grid-cols-3">
        <div className="border-r border-gray-200 p-4">
          <div className="rounded-lg bg-blue-100 p-3 transition-all duration-300 hover:-translate-y-2 hover:scale-[1.02] hover:shadow-xl">
            <p className="text-xs text-gray-600">
              Tất cả
            </p>

            <h3 className="mt-2 text-2xl font-semibold text-gray-900">
              {total}
            </h3>
          </div>
        </div>

        <div className="border-r border-gray-200 p-4">
          <div className="rounded-lg bg-green-100 p-3 transition-all duration-300 hover:-translate-y-2 hover:scale-[1.02] hover:shadow-xl">
            <p className="text-xs text-green-700">
              Đang làm việc
            </p>

            <h3 className="mt-2 text-2xl font-semibold text-green-800">
              {active}
            </h3>
          </div>
        </div>

        <div className="p-4">
          <div className="rounded-lg bg-red-100 p-3 transition-all duration-300 hover:-translate-y-2 hover:scale-[1.02] hover:shadow-xl">
            <p className="text-xs text-red-700">
              Đã nghỉ việc
            </p>

            <h3 className="mt-2 text-2xl font-semibold text-red-800">
              {inactive}
            </h3>
          </div>
        </div>
      </div>
    </div>
  );
}
