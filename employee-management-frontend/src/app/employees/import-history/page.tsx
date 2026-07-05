"use client";

import ImportHistory from "@/components/employee/ImportHistory";
import { useImportHistory } from "@/hooks/useImportHistory";

export default function ImportHistoryPage() {
  const history = useImportHistory();

  return (
    <main className="min-h-screen bg-[#edf3f8] p-3">
      <ImportHistory {...history} />
    </main>
  );
}