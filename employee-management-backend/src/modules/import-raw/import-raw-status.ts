
export const IMPORT_RAW_STATUS = {
  RAW: 0,
  PARSE_ERROR: 1,
  READY: 2,
} as const;

export const IMPORT_RAW_STATUS_LABELS: Record<number, string> = {
  [IMPORT_RAW_STATUS.RAW]: 'RAW',
  [IMPORT_RAW_STATUS.PARSE_ERROR]: 'PARSE_ERROR',
  [IMPORT_RAW_STATUS.READY]: 'READY',
};
