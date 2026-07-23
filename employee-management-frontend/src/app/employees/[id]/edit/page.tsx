import EmployeeForm from "@/components/employee/Form";

interface EditEmployeePageProps {
  params: Promise<{
    id: string;
  }>;
}

export default async function EditEmployeePage({
  params,
}: EditEmployeePageProps) {
  const { id } = await params;

  return (
    <EmployeeForm
      formType="edit"
      employeeId={id}
    />
  );
}
