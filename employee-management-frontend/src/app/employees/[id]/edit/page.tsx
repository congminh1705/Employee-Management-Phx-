import EmployeeForm from "@/components/employee/Form";
import { employeesData } from "@/data/employees";
import { notFound } from "next/navigation";

interface EditEmployeePageProps {
  params: Promise<{
    id: string;
  }>;
}

export default async function EditEmployeePage({
  params,
}: EditEmployeePageProps) {
  const { id } = await params;
  const employeeId = Number(id);

  const employee = employeesData.find(
    (item) => item.id === employeeId
  );

  if (!employee) {
    notFound();
  }

  return (
    <EmployeeForm
      formType="edit"
      employee={employee}
    />
  );
}
