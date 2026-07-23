import * as path from 'path';

export const DEFAULT_MAX_FILE_SIZE_MB = 10;

export function getImportMaxFileSizeMb(): number {
  const parsed = Number(process.env.IMPORT_MAX_FILE_SIZE_MB);
  return Number.isFinite(parsed) && parsed > 0
    ? parsed
    : DEFAULT_MAX_FILE_SIZE_MB;
}

export function getImportMaxFileSizeBytes(): number {
  return getImportMaxFileSizeMb() * 1024 * 1024;
}

export function getImportUploadDir(): string {
  return process.env.IMPORT_UPLOAD_DIR
    ? path.resolve(process.env.IMPORT_UPLOAD_DIR)
    : path.join(process.cwd(), 'uploads', 'imports');
}
