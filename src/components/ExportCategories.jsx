import React, { useState } from "react";
import Cookies from "js-cookie";
import { buildUrl } from "../api";
import { FaFileExport, FaSpinner } from "react-icons/fa";

const ExportCategories = ({ filename = "brand_data.xlsx", className = "" }) => {
  const [isExporting, setIsExporting] = useState(false);
  const [error, setError] = useState(null);

  const handleExport = async () => {
    setIsExporting(true);
    setError(null);
    try {
      const token = Cookies.get("authToken");
      const resp = await fetch(buildUrl("/api/categories/export"), {
        method: "GET",
        headers: {
          Authorization: token ? `Bearer ${token}` : undefined,
        },
      });

      if (!resp.ok) {
        const body = await resp.json().catch(() => ({}));
        throw new Error(body.message || `Export failed: HTTP ${resp.status}`);
      }

      const blob = await resp.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Export error:", err);
      setError(err.message || "Failed to export categories");
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div >
      <button
        type="button"
        onClick={handleExport}
        disabled={isExporting}

      >
        {isExporting ? (
          <FaSpinner  />
        ) : (
          <FaFileExport />
        )}
        <span>{isExporting ? "Exporting..." : "Export"}</span>
      </button>
      {error && (
        <div >Export error: {error}</div>
      )}
    </div>
  );
};

export default ExportCategories;
