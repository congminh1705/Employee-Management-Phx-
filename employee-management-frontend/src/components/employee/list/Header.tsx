interface EmployeeHeaderProps {
  onAdd: () => void;
  onImport: () => void;
  onHistory: () => void;
}

export default function EmployeeHeader({
  onAdd,
  onImport,
  onHistory
}: EmployeeHeaderProps) {
  return (
    <div className="flex items-center justify-between py-2">
      <div>
        <h1 className="text-3xl font-bold text-black">
          Danh sách nhân viên
        </h1>
      </div>
      
      <div className="flex gap-2">
        <button 
          onClick={onImport}
          className="cursor-pointer rounded-xl bg-gray-300 text-black px-6 py-2 hover:bg-blue-200 ">
          Tải lên
        </button>

        <button
          onClick={onAdd}
          className="cursor-pointer rounded-xl bg-black px-4 py-2 text-white hover:bg-gray-400"
        >
          Thêm mới
        </button>
        <button
          onClick={onHistory}
          className="rounded-md border border-gray-300 bg-white px-4 py-2 text-sm text-black cursor-pointer hover:bg-gray-400"
        >
          Lịch sử tải lên
        </button>
      </div>
    </div>
  );
}
