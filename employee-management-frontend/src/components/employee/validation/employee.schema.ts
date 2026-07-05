import { z } from "zod";

const PHONE_REGEX = /^(0|\+84)(3|5|7|8|9)\d{8}$/;

const EMPLOYEE_CODE_REGEX = /^[A-Za-z0-9-]+$/;

const MAX_FILE_SIZE = 10 * 1024 * 1024;

const ACCEPTED_IMAGE_TYPES = [
  "image/jpeg",
  "image/jpg",
  "image/png",
];

const ACCEPTED_DOCUMENT_TYPES = [
  "application/pdf",
  "image/jpeg",
  "image/jpg",
  "image/png",
];

export const employeeSchema = z
  .object({
    firstName: z
      .string()
      .trim()
      .min(1, "Họ và tên đệm là bắt buộc.")
      .max(50, "Họ và tên đệm tối đa 50 ký tự."),

    lastName: z
      .string()
      .trim()
      .min(1, "Tên là bắt buộc.")
      .max(30, "Tên tối đa 30 ký tự."),

    dateOfBirth: z
      .string()
      .min(1, "Ngày sinh là bắt buộc."),

    gender: z
      .string()
      .min(1, "Vui lòng chọn giới tính."),

    startDate: z
      .string()
      .min(1, "Ngày bắt đầu làm việc là bắt buộc."),

    employeeCode: z
      .string()
      .trim()
      .min(1, "Mã nhân viên là bắt buộc.")
      .max(20, "Mã nhân viên tối đa 20 ký tự.")
      .regex(
        EMPLOYEE_CODE_REGEX,
        "Mã nhân viên chỉ được chứa chữ, số và dấu -."
      ),


    phone: z
      .string()
      .trim()
      .regex(
        PHONE_REGEX,
        "Số điện thoại không hợp lệ."
      ),

    address: z
      .string()
      .trim()
      .max(
        255,
        "Địa chỉ tối đa 255 ký tự."
      )
      .optional(),

    department: z
      .string()
      .min(1, "Vui lòng chọn phòng ban."),

    email: z
      .string()
      .trim()
      .min(1, "Email là bắt buộc.")
      .email("Email không hợp lệ."),

    /*avatar: z
      .any()
      .optional()
      .refine(
        (file) => {
          if (!file) return true;
          return file.size <= MAX_FILE_SIZE;
        },
        {
          message:
            "Ảnh đại diện không được vượt quá 10MB.",
        }
      )
      .refine(
        (file) => {
          if (!file) return true;
          return ACCEPTED_IMAGE_TYPES.includes(
            file.type
          );
        },
        {
          message:
            "Ảnh chỉ hỗ trợ JPG, JPEG hoặc PNG.",
        }
      ),

    attachment: z
      .any()
      .optional()
      .refine(
        (file) => {
          if (!file) return true;
          return file.size <= MAX_FILE_SIZE;
        },
        {
          message:
            "Tệp đính kèm không được vượt quá 10MB.",
        }
      )
      .refine(
        (file) => {
          if (!file) return true;
          return ACCEPTED_DOCUMENT_TYPES.includes(
            file.type
          );
        },
        {
          message:
            "Chỉ hỗ trợ PDF, JPG, JPEG hoặc PNG.",
        }
      ),
      level: z
      .string()
      .min(1, "Vui lòng chọn thuộc cấp."),

      role: z
      .string()
      .min(1, "Vui lòng chọn vai trò."),
      */
    status: z.string().min(1, "Vui lòng chọn trạng thái."),
  })
  .superRefine((data, ctx) => {
    const today = new Date();

    const dob = new Date(data.dateOfBirth);

    if (dob > today) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["dateOfBirth"],
        message:
          "Ngày sinh không được lớn hơn ngày hiện tại.",
      });
    }

    const age = new Date(
      today.getFullYear() - 18,
      today.getMonth(),
      today.getDate()
    );

    if (dob > age) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["dateOfBirth"],
        message:
          "Nhân viên phải từ 18 tuổi trở lên.",
      });
    }

    const start = new Date(data.startDate);

    if (start > today) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["startDate"],
        message:
          "Ngày bắt đầu làm việc không được lớn hơn ngày hiện tại.",
      });
    }

    if (start < dob) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["startDate"],
        message:
          "Ngày bắt đầu làm việc không hợp lệ.",
      });
    }
  });

export type EmployeeSchemaValues = z.infer<
  typeof employeeSchema
>;