export type ImportStatus =
  | "valid"
  | "invalid"
  | "pending";

export interface ImportHistoryType {
  id: string;

  employeeCode: string;

  lastName: string;

  firstName: string;

  department: string;

  email: string;

  phone: string;

  address: string;

  status: ImportStatus;

  note?: string | null;
}
