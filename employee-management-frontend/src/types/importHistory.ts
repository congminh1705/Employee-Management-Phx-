export type ImportStatus =
  | "valid"
  | "invalid"
  | "pending";

export interface ImportHistoryType {
  id: number;

  code: string;

  description: string;

  month: string;

  accountingDate: string;

  voucher: string;

  status: ImportStatus;

  amountIn: number;

  amountOut: number;

  note?: string;
}