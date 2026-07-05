"use client";

import { Employee } from "@/types/employee";
import { ArrowLeft, Upload, UserCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import type {
  FieldPath,
  UseFormRegister,
} from "react-hook-form";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  employeeSchema,
  EmployeeSchemaValues,
} from "@/components/employee/validation/employee.schema";

export type FormType = "add" | "edit";

export interface EmployeeFormProps {
  formType: FormType;
  employee?: Employee;
}


interface FieldProps {
  label: string;
  name: FieldPath<EmployeeSchemaValues>;
  register: UseFormRegister<EmployeeSchemaValues>;
  error?: string;
  placeholder?: string;
  readOnly?: boolean;
}

const departments = [
  "Phòng dịch vụ",
  "Phòng nghiên cứu",
  "Phòng xe tự hành",
];

const statuses = [
  "Đang làm việc",
  "Đã nghỉ việc",
];

function emptyValues(): EmployeeSchemaValues {
  return {
    firstName: "",
    lastName: "",
    dateOfBirth: "",
    gender: "",
    startDate: "",
    employeeCode: "",
    phone: "",
    address: "",
    department: "",
    email: "",
    status: "",
  };
}

function buildDefaultValues(
  employee?: Employee
): EmployeeSchemaValues {
  if (!employee) {
    return emptyValues();
  }

  return {
    firstName: employee.firstName,
    lastName: employee.lastName,
    dateOfBirth: employee.birthDate,
    gender: employee.gender,
    startDate: employee.startDate,
    employeeCode: employee.employeeCode,
    phone: employee.phone,
    address: employee.address,
    department: employee.department,
    email: employee.email,
    status: employee.status,
  };
}

function TextField({
  label,
  name,
  register,
  error,
  placeholder,
  readOnly,
}: FieldProps) {
  return (
    <label className="space-y-1 text-xs font-medium text-slate-800 ">
      <span>{label}</span>
      <input
        {...register(name)}
        readOnly={readOnly}
        placeholder={placeholder}
        className={`h-10 w-full rounded-lg border border-slate-400 px-3 text-sm outline-none transition focus:border-slate-700 ${
          readOnly
            ? "bg-slate-100 text-slate-500"
            : "bg-white text-slate-900"
        }`}
      />
       {error && (
        <p className="mt-1 text-xs text-red-500">
          {error}
        </p>
      )}
    </label>
  );
}

function SelectField({
  label,
  name,
  register,
  error,
  children,
}: FieldProps & {
  children: ReactNode;
}) {
  return (
    <label className="space-y-1 text-xs font-medium text-slate-600">
      <span>{label}</span>
      <select
        {...register(name)}
        className="h-10 w-full rounded-lg border border-slate-400 bg-white px-3 text-sm text-slate-700 outline-none transition focus:border-slate-700"
      >
        {children}
      </select>
      {error && (
        <p className="mt-1 text-xs text-red-500">
          {error}
        </p>
      )}
    </label>
  );
}

function FormSection({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <h2 className="mb-4 text-sm font-semibold text-slate-900">
        {title}
      </h2>
      {children}
    </section>
  );
}

export default function EmployeeForm({
  formType,
  employee,
}: EmployeeFormProps) {
  const router = useRouter();
  const isEdit = formType === "edit";

  const {
    register,
    handleSubmit,
    control,
    formState: { errors },
  } = useForm<EmployeeSchemaValues>({
     resolver: zodResolver(employeeSchema),
    defaultValues: buildDefaultValues(employee),
  });

  const onSubmit = (
    data: EmployeeSchemaValues
  ) => {
    console.info(
      isEdit
        ? "Update employee"
        : "Create employee",
      data
    );
    router.push("/employees");
  };

  const handleCancel = () => {
    router.push("/employees");
  };

  return (
    <main className="min-h-screen bg-[#eeeeee] px-4 py-3 text-slate-900">
      <form
        onSubmit={handleSubmit(onSubmit)}
        className="mx-auto flex min-h-[calc(100vh-1.5rem)] max-w-6xl flex-col"
      >
        <header className="mb-4 flex items-center gap-3">
          <button
            type="button"
            onClick={handleCancel}
            className="rounded-full p-1 text-slate-600 transition hover:bg-gray-300"
            aria-label="Quay lại danh sách nhân viên"
          >
            <ArrowLeft size={20} />
          </button>
          <h1 className="text-lg font-semibold">
            {isEdit
              ? "Cập nhật nhân viên"
              : "Thêm mới nhân viên"}
          </h1>
        </header>

        <div className="grid flex-1 gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(280px,1fr)]">
          <div className="space-y-4">
            <FormSection title="Hồ sơ nhân viên">
              <div className="mb-5 flex items-center gap-4">
                <UserCircle
                  size={56}
                  className="text-slate-500"
                />
                <button
                  type="button"
                  className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium shadow-sm transition hover:bg-slate-50 cursor-pointer"
                >
                  Tải ảnh lên
                </button>
              </div>

              <div className="grid gap-4 md:grid-cols-2 ">
                <TextField
                  label="Họ và tên đệm"
                  name="lastName"
                  register={register}
                  error={errors.lastName?.message}
                />
                <TextField
                  label="Tên"
                  name="firstName"
                  register={register}
                  error={errors.firstName?.message}
                />
                <TextField
                  label="Ngày sinh"
                  name="dateOfBirth"
                  register={register}
                  placeholder="dd-mm-yyyy"
                  error={errors.dateOfBirth?.message}
                />
                <SelectField
                  label="Giới tính"
                  name="gender"
                  register={register}
                  error={errors.gender?.message}
                >
                  <option value="">Vui lòng chọn</option>
                  <option value="Nam">Nam</option>
                  <option value="Nữ">Nữ</option>
                </SelectField>
                <TextField
                  label="Ngày bắt đầu làm việc"
                  name="startDate"
                  register={register}
                  placeholder="dd-mm-yyyy"
                />
                <TextField
                  label="Mã nhân viên"
                  name="employeeCode"
                  register={register}
                  error={errors.employeeCode?.message}
                  readOnly={isEdit}
                />
                <label className="space-y-1 text-xs font-medium text-slate-600">
                  <span>Thuộc cấp</span>
                  <select className="h-10 w-full rounded-lg border border-slate-400 bg-white px-3 text-sm text-slate-700 outline-none transition focus:border-slate-700">
                    <option>Vui lòng chọn</option>
                    <option>Tiểu học</option>
                    <option>Trung học</option>
                    <option>Văn phòng</option>
                  </select>
                </label>
                <TextField
                  label="Số điện thoại"
                  name="phone"
                  register={register}
                  error={errors.phone?.message}
                />
                <div className="md:col-span-2">
                  <TextField
                    label="Địa chỉ"
                    name="address"
                    register={register}
                    
                  />
                </div>
                <div className="md:col-span-2">
                  <SelectField
                    label="Phòng ban"
                    name="department"
                    register={register}
                    error={errors.department?.message}
                  >
                    <option value="">Lựa chọn</option>
                    {departments.map((department) => (
                      <option
                        key={department}
                        value={department}
                      >
                        {department}
                      </option>
                    ))}
                  </SelectField>
                </div>
              </div>
            </FormSection>

            <FormSection title="Giấy tờ đính kèm">
              <p className="mb-2 text-xs font-medium text-slate-600">
                Tải bản scan giấy tờ
              </p>
              <div className="flex h-28 flex-col items-center justify-center rounded-lg border border-dashed border-slate-300 text-center">
                <button
                  type="button"
                  className="mb-2 inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium shadow-sm transition hover:bg-slate-50 cursor-pointer"
                >
                  <Upload size={14} />
                  Tải lên
                </button>
                <p className="text-xs font-medium text-slate-400">
                  PDF, JPG, JPEG, PNG
                </p>
              </div>
            </FormSection>
          </div>

          <aside className="space-y-4">
            <FormSection title="Trạng thái làm việc">
              <SelectField
                label="Trạng thái"
                name="status"
                register={register}
                error={errors.status?.message}
              >
                <option value="">Vui lòng chọn</option>
                {statuses.map((status) => (
                  <option
                    key={status}
                    value={status}
                  >
                    {status}
                  </option>
                ))}
              </SelectField>
            </FormSection>

            <FormSection title="Tài khoản đăng nhập SSO">
              <TextField
                label="Email"
                name="email"
                register={register}
                error={errors.email?.message}
              />
            </FormSection>

            <FormSection title="Vai trò khác">
              <label className="space-y-1 text-xs font-medium text-slate-600">
                <span>Vai trò</span>
                <select className="h-10 w-full rounded-lg border border-slate-400 bg-white px-3 text-sm text-slate-700 outline-none transition focus:border-slate-700">
                  <option>Vui lòng chọn</option>
                  <option>Quản lý</option>
                  <option>Nhân sự</option>
                  <option>Kế toán</option>
                </select>
              </label>
            </FormSection>
          </aside>
        </div>

        <footer className="mt-8 flex items-center justify-between">
          <div>
            {isEdit && (
              <button
                type="button"
                className="rounded-lg bg-red-500 px-4 py-2 text-sm font-semibold text-white transition hover:bg-red-700 cursor-pointer"
              >
                Xóa bản ghi
              </button>
            )}
          </div>

          <div className="flex gap-3">
            <button
              type="button"
              onClick={handleCancel}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium transition hover:bg-slate-200 cursor-pointer"
            >
              Hủy thay đổi
            </button>
            <button
              type="submit"
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-500 cursor-pointer"
            >
              {isEdit ? "Cập nhật" : "Thêm mới"}
            </button>
          </div>
        </footer>
      </form>
    </main>
  );
}
