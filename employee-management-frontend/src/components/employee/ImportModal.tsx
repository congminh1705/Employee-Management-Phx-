"use client";

import { useRef, useState } from "react";
import { Upload, X, FileSpreadsheet } from "lucide-react";

const API_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5001";

interface ImportModalProps {
  open: boolean;
  onClose: () => void;
}

export default function ImportModal({
  open,
  onClose,
}: ImportModalProps) {
  const inputRef =
    useRef<HTMLInputElement>(null);

  const [schoolYear, setSchoolYear] =
    useState("2025-2026");

  const [identityName, setIdentityName] =
    useState("");

  const [identityCode, setIdentityCode] =
    useState("");

  const [selectedFile, setSelectedFile] =
    useState<File | null>(null);

  const [uploading, setUploading] =
    useState(false);

  const [uploadError, setUploadError] =
    useState<string | null>(null);

  const [uploadSuccess, setUploadSuccess] =
    useState(false);

  async function handleUpload(file: File) {
    setUploading(true);
    setUploadError(null);
    setUploadSuccess(false);

    try {
      const formData = new FormData();
      formData.append("file", file);

      const response = await fetch(`${API_URL}/imports/upload`, {
        method: "POST",
        body: formData,
      });

      const body = await response.json().catch(() => null);

      if (!response.ok || !body?.success) {
        const message =
          Array.isArray(body?.errors) && body.errors.length
            ? body.errors[0].message
            : body?.message || "Tải lên thất bại";
        setUploadError(message);
        return;
      }

      setUploadSuccess(true);
      setTimeout(() => {
        onClose();
      }, 800);
    } catch {
      setUploadError("Không thể kết nối tới máy chủ");
    } finally {
      setUploading(false);
    }
  }

  async function handleDownloadTemplate() {
    const response = await fetch(`${API_URL}/imports/template`);
    const blob = await response.blob();

    const url = window.URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "employee_import_template_v1.xlsx";
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  }

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">


      <div className="w-[560px] rounded-xl bg-white shadow-2xl">


        <div className="flex items-center justify-between border-b px-5 py-4">

          <h2 className="text-sm font-semibold text-gray-800">
            Tải lên tuyển sinh
          </h2>

          <button
            onClick={onClose}
            className="text-gray-400 transition hover:text-gray-600"
          >
            <X size={18} />
          </button>

        </div>


        <div className="space-y-4 p-5">


          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">
              Năm học
            </label>

            <select
              value={schoolYear}
              onChange={(e) =>
                setSchoolYear(e.target.value)
              }
              className="h-10 w-full text-gray-600 rounded-md border border-gray-300 px-3 text-sm outline-none focus:border-blue-500"
            >
              <option>
                2024-2025
              </option>

              <option>
                2025-2026
              </option>

              <option>
                2026-2027
              </option>

            </select>
          </div>



          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">
              Định danh
            </label>

            <input
              value={identityName}
              onChange={(e) =>
                setIdentityName(
                  e.target.value
                )
              }
              placeholder="12312312"
              className="h-10 w-full text-gray-600 rounded-md border border-gray-300 px-3 text-sm outline-none focus:border-blue-500"
            />

            <p className="mt-1 text-xs text-gray-500">
              Sử dụng tên nhận diện theo ngày,
              theo quý, theo khối hoặc theo lớp.
            </p>

          </div>


          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">
              Mã định danh
            </label>

            <input
              value={identityCode}
              onChange={(e) =>
                setIdentityCode(
                  e.target.value
                )
              }
              placeholder="321321"
              className="h-10 w-full text-gray-600 rounded-md border border-gray-300 px-3 text-sm outline-none focus:border-blue-500"
            />

            <p className="mt-1 text-xs text-gray-500">
              Mã định danh giúp tránh trùng
              lặp các tệp học sinh.
            </p>

          </div>


          <div
            onClick={() =>
              inputRef.current?.click()
            }
            className="flex h-40 text-gray-600 cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed border-gray-300 bg-gray-50 transition hover:border-blue-400 hover:bg-blue-50"
          >
            <input
              ref={inputRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              hidden
              onChange={(e) => {
                if (
                  e.target.files &&
                  e.target.files[0]
                ) {
                  const file = e.target.files[0];
                  setSelectedFile(file);
                  handleUpload(file);
                }
              }}
            />

            <button
              type="button"
              className="rounded-md border bg-white px-4 py-2 text-sm shadow-sm transition hover:bg-gray-100"
            >
              Tải lên
            </button>

            {selectedFile ? (
              <div className="mt-4 flex flex-col items-center gap-1">
                <div className="flex items-center gap-2 text-sm font-medium text-gray-700">
                  <FileSpreadsheet
                    size={18}
                    className="text-green-600"
                  />

                  {selectedFile.name}
                </div>

                {uploading ? (
                  <p className="text-xs text-gray-500">
                    Đang tải lên...
                  </p>
                ) : uploadSuccess ? (
                  <p className="text-xs text-green-600">
                    Tải lên thành công.
                  </p>
                ) : uploadError ? (
                  <p className="text-xs text-red-600">
                    {uploadError}
                  </p>
                ) : null}
              </div>
            ) : (
              <p className="mt-4 text-xs text-gray-400">
                Hỗ trợ .xlsx, .xls, .csv
                (tối đa 100MB)
              </p>
            )}

          </div>

        </div>



        <div className="flex items-center justify-between border-t px-5 py-4">

          <button
            type="button"
            onClick={handleDownloadTemplate}
            className="text-sm font-medium text-violet-600 transition hover:text-red-900 cursor-pointer "
          >
            Tải xuống file mẫu
          </button>

          <button
            onClick={onClose}
            className="rounded-md border border-gray-300 px-5 py-2 text-sm transition hover:bg-gray-100 text-gray-800 cursor-pointer"
          >
            Đóng
          </button>

        </div>

      </div>

    </div>
  );
}