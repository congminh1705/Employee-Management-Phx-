"use client";

import { ArrowLeft, Upload, UserCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import type {
  FieldPath,
  UseFormRegister,
} from "react-hook-form";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  employeeSchema,
  EmployeeSchemaValues,
} from "@/components/employee/validation/employee.schema";
import { useDepartments } from "@/hooks/useDepartments";
import { useEmployee, EmployeeDetail } from "@/hooks/useEmployee";
import { useEmployeeMutation } from "@/hooks/useEmployeeMutation";
import { genderCodeToLabel, genderLabelToCode } from "@/utils/employee";

export type FormType = "add" | "edit";

export interface EmployeeFormProps {
  formType: FormType;
  employeeId?: string;
}

interface FieldProps {
  label: string;
  name: FieldPath<EmployeeSchemaValues>;
  register: UseFormRegister<EmployeeSchemaValues>;
  error?: string;
  placeholder?: string;
  readOnly?: boolean;
}

const statuses = [
  "Đang làm việc",
  "Đã nghỉ việc",
];

const apiFieldToForm: Record<string, FieldPath<EmployeeSchemaValues>> = {
  employee_code: "employeeCode",
  first_name: "firstName",
  last_name: "lastName",
  gender: "gender",
  date_of_birth: "dateOfBirth",
  start_date: "startDate",
  phone: "phone",
  email: "email",
  address: "address",
  status: "status",
  department_id: "department",
};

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


function toDisplayDate(iso: string | null): string {
  if (!iso) return "";
  const match = iso.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return match ? `${match[3]}-${match[2]}-${match[1]}` : iso;
}


function toApiDate(display: string): string | undefined {
  if (!display) return undefined;
  const match = display.match(/^(\d{2})-(\d{2})-(\d{4})$/);
  return match ? `${match[3]}-${match[2]}-${match[1]}` : display;
}

function statusToNumber(value: string): number | undefined {
  if (value === "Đang làm việc") return 1;
  if (value === "Đã nghỉ việc") return 2;
  return undefined;
}

function detailToValues(detail: EmployeeDetail): EmployeeSchemaValues {
  return {
    firstName: detail.first_name ?? "",
    lastName: detail.last_name ?? "",
    dateOfBirth: toDisplayDate(detail.date_of_birth),
    gender: genderCodeToLabel(detail.gender),
    startDate: toDisplayDate(detail.start_date),
    employeeCode: detail.employee_code ?? "",
    phone: detail.phone ?? "",
    address: detail.address ?? "",
    department: detail.department_id ?? "",
    email: detail.email ?? "",
    status:
      detail.status === 1 ? "Đang làm việc" : "Đã nghỉ việc",
  };
}

function valuesToPayload(
  values: EmployeeSchemaValues
): Record<string, unknown> {
  return {
    employee_code: values.employeeCode,
    first_name: values.firstName,
    last_name: values.lastName,
    gender: genderLabelToCode(values.gender),
    date_of_birth: toApiDate(values.dateOfBirth),
    start_date: toApiDate(values.startDate),
    phone: values.phone || undefined,
    email: values.email,
    address: values.address?.trim() ? values.address : undefined,
    status: statusToNumber(values.status),
    department_id: values.department || undefined,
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
        className={`h-9 w-full rounded-lg border border-slate-400 px-3 text-sm outline-none transition focus:border-slate-700 ${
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
    <label className="space-y-2 text-xs font-medium text-slate-600">
      <span>{label}</span>
      <select
        {...register(name)}
        className="h-9  w-full rounded-lg border border-slate-400 bg-white px-3 text-sm text-slate-700 outline-none transition focus:border-slate-700"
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
  employeeId,
}: EmployeeFormProps) {
  const router = useRouter();
  const isEdit = formType === "edit";

  const {
    departments,
    loading: departmentsLoading,
    error: departmentsError,
  } = useDepartments();

  const {
    data: detail,
    loading: detailLoading,
    error: detailError,
  } = useEmployee(isEdit ? employeeId : undefined);

  const {
    create,
    update,
    remove,
    saving,
    error: saveError,
    fieldErrors,
  } = useEmployeeMutation();

  const {
    register,
    handleSubmit,
    reset,
    setError,
    control,
    formState: { errors },
  } = useForm<EmployeeSchemaValues>({
    resolver: zodResolver(employeeSchema),
    defaultValues: emptyValues(),
  });

  useEffect(() => {
    if (detail) {
      reset(detailToValues(detail));
    }
  }, [detail, reset]);

  useEffect(() => {
    fieldErrors.forEach((item) => {
      const formField = apiFieldToForm[item.field];
      if (formField) {
        setError(formField, { message: item.message });
      }
    });
  }, [fieldErrors, setError]);

  const onSubmit = async (data: EmployeeSchemaValues) => {
    const payload = valuesToPayload(data);

    const result =
      isEdit && employeeId
        ? await update(employeeId, payload)
        : await create(payload);

    if (result.ok) {
      router.push("/employees");
      router.refresh();
    }
  };

  const handleDelete = async () => {
    if (!employeeId) return;

    const confirmed = window.confirm(
      "Bạn có chắc chắn muốn xóa nhân viên này?"
    );
    if (!confirmed) return;

    const result = await remove(employeeId);

    if (result.ok) {
      router.push("/employees");
      router.refresh();
    }
  };

  const handleCancel = () => {
    router.push("/employees");
  };

  if (isEdit && detailLoading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#eeeeee] text-sm text-slate-500">
        Đang tải dữ liệu...
      </main>
    );
  }

  if (isEdit && detailError) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-3 bg-[#eeeeee] text-sm text-red-600">
        <p>{detailError}</p>
        <button
          type="button"
          onClick={handleCancel}
          className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium transition hover:bg-slate-200 cursor-pointer"
        >
          Quay lại danh sách
        </button>
      </main>
    );
  }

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

        {saveError && (
          <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-600">
            {saveError}
          </div>
        )}

        <div className="grid fle  x-1 gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(280px,1fr)]">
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
                  error={errors.startDate?.message}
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
                  <select className="h-9 w-full rounded-lg border border-slate-400 bg-white px-3 text-sm text-slate-700 outline-none transition focus:border-slate-700">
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
                    error={errors.address?.message}
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="space-y-2 text-xs font-medium text-slate-600">
                    <span>Phòng ban</span>
                    <Controller
                      name="department"
                      control={control}
                      render={({ field }) => (
                        <select
                          {...field}
                          className="h-9  w-full rounded-lg border border-slate-400 bg-white px-3 text-sm text-slate-700 outline-none transition focus:border-slate-700"
                        >
                          <option value="">Lựa chọn</option>
                          {departmentsLoading && (
                            <option disabled>Đang tải...</option>
                          )}
                          {departments.map((item) => (
                            <option key={item.id} value={item.id}>
                              {item.name}
                            </option>
                          ))}
                        </select>
                      )}
                    />
                    {(errors.department?.message ?? departmentsError) && (
                      <p className="mt-1 text-xs text-red-500">
                        {errors.department?.message ?? departmentsError}
                      </p>
                    )}
                  </label>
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
                <select className="h-9 w-full rounded-lg border border-slate-400 bg-white px-3 text-sm text-slate-700 outline-none transition focus:border-slate-700">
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
                onClick={handleDelete}
                disabled={saving}
                className="rounded-lg bg-red-500 px-4 py-2 text-sm font-semibold text-white transition hover:bg-red-700 cursor-pointer disabled:cursor-not-allowed disabled:opacity-60"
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
              disabled={saving}
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-500 cursor-pointer disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saving
                ? "Đang lưu..."
                : isEdit
                ? "Cập nhật"
                : "Thêm mới"}
            </button>
          </div>
        </footer>
      </form>
    </main>
  );
}
