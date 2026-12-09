import React, { useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  FaCheckCircle,
  FaChevronDown,
  FaCloudUploadAlt,
  FaExclamationTriangle,
  FaFileExcel,
  FaHistory,
  FaSpinner,
  FaTimes,
} from "react-icons/fa";
import { buildUrl, getAuthToken } from "../api";
import CommonTable from "./Ui/CommonTable";
import { useToast } from "./Ui/ToastProvider";
import "./ImportTvExcel.css";

const ACCEPTED_EXTENSIONS = [".xlsx", ".xls"];

const getStatusMeta = (status) => {
  const value = String(status || "").toUpperCase();
  if (["NEW", "READY"].includes(value)) {
    return { className: "is-ready", label: value };
  }
  if (value === "INVALID") {
    return { className: "is-invalid", label: value };
  }
  if (
    value === "DUPLICATE" ||
    value === "MODEL_MATCH_DATE_CONFLICT" ||
    value === "POSSIBLE_DUPLICATE"
  ) {
    return { className: "is-warning", label: value.replaceAll("_", " ") };
  }
  return { className: "", label: value || "UNKNOWN" };
};

const formatSummaryValue = (value) =>
  Number.isFinite(Number(value)) ? Number(value).toLocaleString() : "0";

const ImportTvExcel = () => {
  const fileRef = useRef(null);
  const toast = useToast();
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [loading, setLoading] = useState(false);
  const [importing, setImporting] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [importHistory, setImportHistory] = useState([]);

  const hasPreviewErrors = useMemo(
    () =>
      Boolean(
        preview?.rows?.some(
          (row) => String(row.status).toUpperCase() === "INVALID",
        ),
      ),
    [preview],
  );

  const readyCount = useMemo(
    () =>
      (preview?.rows || []).filter((row) =>
        ["NEW", "READY"].includes(String(row.status).toUpperCase()),
      ).length,
    [preview],
  );

  const chooseFile = () => fileRef.current?.click();

  const acceptFile = (selected) => {
    if (!selected) return;

    const lowerName = selected.name.toLowerCase();
    if (!ACCEPTED_EXTENSIONS.some((extension) => lowerName.endsWith(extension))) {
      toast.warning("Please select an .xlsx or .xls workbook.", "Unsupported file");
      if (fileRef.current) fileRef.current.value = "";
      return;
    }

    if (selected.size > 20 * 1024 * 1024) {
      toast.warning("Choose a workbook smaller than 20 MB.", "File too large");
      if (fileRef.current) fileRef.current.value = "";
      return;
    }

    setFile(selected);
    setPreview(null);
  };

  const addHistoryEntry = (action, status) => {
    setImportHistory((current) =>
      [
        {
          id: `${Date.now()}-${Math.random()}`,
          action,
          status,
          fileName: file?.name || "Workbook",
          time: new Date().toLocaleString(),
        },
        ...current,
      ].slice(0, 10),
    );
  };

  const requestImport = async ({ isPreview }) => {
    if (!file) {
      toast.warning("Select an Excel workbook first.", "No file selected");
      return null;
    }

    const token = getAuthToken();
    const form = new FormData();
    form.append("file", file);

    const url = buildUrl(`/api/import/tvs${isPreview ? "?preview=true" : ""}`);
    const response = await fetch(url, {
      method: "POST",
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: form,
    });

    let body = null;
    try {
      body = await response.json();
    } catch {
      body = null;
    }

    if (!response.ok) {
      throw new Error(
        body?.message || body?.error || `TV import failed (${response.status})`,
      );
    }

    return body;
  };

  const handlePreview = async () => {
    if (!file) {
      toast.warning("Select an Excel workbook first.", "No file selected");
      return;
    }

    setLoading(true);
    try {
      const result = await requestImport({ isPreview: true });
      setPreview(result);
      const invalidCount = (result?.rows || []).filter(
        (row) => String(row.status).toUpperCase() === "INVALID",
      ).length;
      addHistoryEntry("Validation", invalidCount ? "Needs attention" : "Complete");
      if (invalidCount) {
        toast.warning(
          `${invalidCount} row(s) need attention before import.`,
          "Validation complete",
        );
      } else {
        toast.success(
          "Workbook validation completed successfully.",
          "Ready to import",
        );
      }
    } catch (error) {
      console.error("TV workbook preview failed:", error);
      setPreview(null);
      toast.error(error.message || "Unable to validate workbook", "Validation failed");
    } finally {
      setLoading(false);
    }
  };

  const handleImport = async () => {
    if (!file) {
      toast.warning("Select an Excel workbook first.", "No file selected");
      return;
    }
    if (!preview) {
      toast.warning("Validate the workbook before importing it.", "Preview required");
      return;
    }
    if (hasPreviewErrors) {
      toast.warning(
        "Fix the invalid rows and run validation again before importing.",
        "Import blocked",
      );
      return;
    }

    setImporting(true);
    try {
      const result = await requestImport({ isPreview: false });
      setPreview(result);
      const summary = result?.summary || {};
      addHistoryEntry("Import", "Complete");
      toast.success(
        `${formatSummaryValue(summary.ready)} TV row(s) imported successfully.`,
        "TV import complete",
      );
      setFile(null);
      if (fileRef.current) fileRef.current.value = "";
    } catch (error) {
      console.error("TV workbook import failed:", error);
      toast.error(error.message || "Unable to import workbook", "Import failed");
    } finally {
      setImporting(false);
    }
  };

  const downloadTemplate = async () => {
    const token = getAuthToken();
    try {
      const response = await fetch(buildUrl("/api/import/tvs/template"), {
        method: "GET",
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!response.ok) {
        throw new Error(`Template download failed (${response.status})`);
      }
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = "MobilesX_TV_Import_Template.xlsx";
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error("TV template download failed:", error);
      toast.error(error.message || "Unable to download the template", "Download failed");
    }
  };

  const rows = Array.isArray(preview?.rows) ? preview.rows : [];
  const summary = preview?.summary || {};
  const requirements = [
    "Accepted formats: .xlsx, .xls",
    "Required: Brand, Model, Category",
    "Optional: Price, launch date, image URL",
    "Duplicate SKUs are flagged",
    "Validation report available after upload",
  ];

  return (
    <div className="tv-import-page">
      <header className="tv-import-heading">
        <div>
          <h1>Import TV catalogue</h1>
          <p>
            Upload and validate bulk TV catalogue data using the approved spreadsheet template.
          </p>
        </div>
        <button
          className="admin-inventory-secondary-button"
          type="button"
          onClick={() => setHistoryOpen(true)}
        >
          <FaHistory aria-hidden="true" /> Import history
        </button>
      </header>

      <nav className="admin-inventory-tools-nav tv-import-tools-nav" aria-label="TV catalogue tools">
        <Link to="/products/tvs/inventory">Inventory</Link>
        <Link to="/products/tvs/create">Create Product</Link>
        <Link to="/products/tvs/inventory" state={{ statusFilter: "upcoming" }}>Upcoming</Link>
        <Link className="is-active" to="/products/tvs/import" aria-current="page">Import / Export</Link>
        <Link to="/merchant-product-sync">Merchant Sync</Link>
        <button type="button" disabled>Ratings</button>
        <Link to="/products/tvs/inventory">Bulk Update</Link>
        <button type="button" disabled>Price Tracking</button>
        <Link to="/reports/productpublishstatus">Publish Status</Link>
        <button type="button" disabled>Recycle Bin</button>
      </nav>

      <div className="tv-import-grid">
        <section className="tv-import-card tv-import-upload-card" aria-labelledby="tv-import-upload-title">
          <div className="tv-import-card-heading">
            <h2 id="tv-import-upload-title">Upload spreadsheet</h2>
          </div>
          <div className="tv-import-card-body">
            <input
              ref={fileRef}
              className="tv-import-file-input"
              type="file"
              accept=".xlsx,.xls"
              onChange={(event) => acceptFile(event.target.files?.[0])}
            />
            <button
              type="button"
              className={`tv-import-dropzone${isDragging ? " is-dragging" : ""}`}
              onClick={chooseFile}
              onDragOver={(event) => {
                event.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(event) => {
                event.preventDefault();
                setIsDragging(false);
                acceptFile(event.dataTransfer.files?.[0]);
              }}
              disabled={loading || importing}
            >
              <span className="tv-import-upload-icon"><FaCloudUploadAlt aria-hidden="true" /></span>
              <strong>{file ? file.name : "Drop your Excel file here"}</strong>
              <span>
                {file ? "Workbook selected · click to change" : <>or <b>browse files</b> · XLS, XLSX · Max 20 MB</>}
              </span>
            </button>

            <div className="tv-import-template-field">
              <label htmlFor="tv-import-template">Choose import template</label>
              <button id="tv-import-template" type="button" onClick={downloadTemplate} disabled={loading || importing}>
                <span>TV product import template</span><FaChevronDown aria-hidden="true" />
              </button>
            </div>

            <p className="tv-import-note">
              Use the approved template. Product IDs and required fields are validated before import.
            </p>

            <div className="tv-import-actions">
              <button className="admin-inventory-secondary-button" type="button" onClick={handlePreview} disabled={!file || loading || importing}>
                {loading ? <FaSpinner className="tv-import-spinner" aria-hidden="true" /> : null}
                {loading ? "Validating file..." : "Validate file"}
              </button>
              <button className="admin-inventory-primary-button" type="button" onClick={handleImport} disabled={!file || !preview || hasPreviewErrors || loading || importing}>
                {importing ? <FaSpinner className="tv-import-spinner" aria-hidden="true" /> : <FaCheckCircle aria-hidden="true" />}
                {importing ? "Starting import..." : "Start import"}
              </button>
            </div>
          </div>
        </section>

        <section className="tv-import-card tv-import-requirements-card" aria-labelledby="tv-import-requirements-title">
          <div className="tv-import-card-heading">
            <h2 id="tv-import-requirements-title">Import requirements</h2>
          </div>
          <ul className="tv-import-requirements">
            {requirements.map((requirement) => (
              <li key={requirement}><FaCheckCircle aria-hidden="true" /><span>{requirement}</span></li>
            ))}
          </ul>
        </section>
      </div>

      {preview ? (
        <section className="tv-import-preview-card" aria-labelledby="tv-import-preview-title">
          <div className="tv-import-preview-heading">
            <div>
              <h2 id="tv-import-preview-title">Validation summary</h2>
              <p>{preview.preview ? "No database changes were made." : "Import response from the server."}</p>
            </div>
            <span className={`tv-import-result ${hasPreviewErrors ? "is-error" : "is-ready"}`}>
              {hasPreviewErrors ? <FaExclamationTriangle aria-hidden="true" /> : <FaCheckCircle aria-hidden="true" />}
              {hasPreviewErrors ? "Fix invalid rows" : "Ready"}
            </span>
          </div>
          <div className="tv-import-summary-grid">
            {[
              ["TV rows", summary.tv_rows],
              ["Variants", summary.variant_rows],
              ["Store rows", summary.store_price_rows],
              ["Known prices", summary.known_prices],
              ["Unknown prices", summary.unknown_prices],
              ["Ready", readyCount],
            ].map(([label, value]) => (
              <div key={label}><span>{label}</span><strong>{formatSummaryValue(value)}</strong></div>
            ))}
          </div>
          <div className="tv-import-table-scroll">
            <CommonTable className="hooks-table-compact">
              <thead>
                <tr><th>Row</th><th>Brand</th><th>Product</th><th>Model</th><th>Status</th><th>Reason</th></tr>
              </thead>
              <tbody>
                {rows.map((row, index) => {
                  const status = getStatusMeta(row.status);
                  return (
                    <tr key={`${row.row || index}-${row.product_name || "tv"}`}>
                      <td>{row.row || index + 2}</td>
                      <td>{row.brand_name || "—"}</td>
                      <td>{row.product_name || "—"}</td>
                      <td>{row.manufacturer_model || row.model || "—"}</td>
                      <td><span className={`tv-import-status ${status.className}`}>{status.label}</span></td>
                      <td>{row.reason || "Validated"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </CommonTable>
          </div>
        </section>
      ) : null}

      {historyOpen ? (
        <div
          className="tv-import-history-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setHistoryOpen(false);
          }}
        >
          <section className="tv-import-history-dialog" role="dialog" aria-modal="true" aria-labelledby="tv-import-history-title">
            <header>
              <div><h2 id="tv-import-history-title">Import history</h2><p>Recent validation and import activity in this session.</p></div>
              <button type="button" aria-label="Close import history" onClick={() => setHistoryOpen(false)}><FaTimes /></button>
            </header>
            {importHistory.length ? (
              <ul>
                {importHistory.map((entry) => (
                  <li key={entry.id}>
                    <span className="tv-import-history-icon"><FaFileExcel /></span>
                    <span className="tv-import-history-copy"><strong>{entry.fileName}</strong><small>{entry.action} · {entry.time}</small></span>
                    <span className="tv-import-history-status">{entry.status}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="tv-import-history-empty">
                <FaHistory aria-hidden="true" /><strong>No import activity yet</strong>
                <span>Validated and imported files will appear here during this session.</span>
              </div>
            )}
          </section>
        </div>
      ) : null}
    </div>
  );
};

export default ImportTvExcel;
