import CommonTable from "../Ui/CommonTable";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  FaChevronLeft,
  FaChevronRight,
  FaDownload,
  FaEye,
  FaEyeSlash,
  FaFileExcel,
  FaPlus,
  FaSearch,
  FaShieldAlt,
  FaSpinner,
  FaSyncAlt,
  FaUpload,
} from "react-icons/fa";
import { buildUrl, getAuthToken } from "../../api";

const PAGE_SIZE = 50;

const maskEmail = (email) => {
  const value = String(email || "");
  const at = value.indexOf("@");
  if (at < 1) return "••••••••";
  const local = value.slice(0, at);
  const domain = value.slice(at + 1);
  return `${local.slice(0, 1)}${"•".repeat(Math.min(6, Math.max(3, local.length - 1)))}@${domain}`;
};

const getResponseBody = async (response) =>
  response.json().catch(() => ({}));

const EmailSubscribers = () => {
  const fileInputRef = useRef(null);
  const [subscribers, setSubscribers] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [showEmails, setShowEmails] = useState(false);
  const [loading, setLoading] = useState(true);
  const [importing, setImporting] = useState(false);
  const [manualEmail, setManualEmail] = useState("");
  const [manualConsentConfirmed, setManualConsentConfirmed] = useState(false);
  const [addingManual, setAddingManual] = useState(false);
  const [downloadingTemplate, setDownloadingTemplate] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);
  const [consentConfirmed, setConsentConfirmed] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [importReport, setImportReport] = useState(null);
  const requestIdRef = useRef(0);

  const fetchSubscribers = useCallback(async (requestedPage, requestedSearch) => {
    const requestId = ++requestIdRef.current;
    setLoading(true);
    setError("");

    try {
      const token = getAuthToken();
      if (!token) throw new Error("Your admin session has expired. Please sign in again.");

      const params = new URLSearchParams({
        page: String(requestedPage),
        search: requestedSearch,
      });
      const response = await fetch(
        buildUrl(`/api/admin/email-updates/subscribers?${params.toString()}`),
        {
          headers: { Authorization: `Bearer ${token}` },
          cache: "no-store",
        },
      );
      const body = await getResponseBody(response);
      if (!response.ok) {
        throw new Error(
          body.message ||
            (response.status === 404
              ? "Subscriber management is not available on this backend yet."
              : `Could not load subscribers (${response.status}).`),
        );
      }

      if (requestId !== requestIdRef.current) return;
      setSubscribers(Array.isArray(body.subscribers) ? body.subscribers : []);
      setTotal(Number(body.total) || 0);
    } catch (fetchError) {
      if (requestId !== requestIdRef.current) return;
      setError(fetchError.message || "Could not load subscribers.");
      setSubscribers([]);
      setTotal(0);
    } finally {
      if (requestId === requestIdRef.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    setShowEmails(false);
    fetchSubscribers(page, search);
  }, [fetchSubscribers, page, search]);

  const handleSearch = (event) => {
    event.preventDefault();
    const nextSearch = searchInput.trim();
    setPage(1);
    setShowEmails(false);
    if (nextSearch === search) {
      if (page === 1) fetchSubscribers(1, nextSearch);
    } else {
      setSearch(nextSearch);
    }
  };

  const handleTemplateDownload = async () => {
    setDownloadingTemplate(true);
    setError("");
    try {
      const token = getAuthToken();
      if (!token) throw new Error("Your admin session has expired. Please sign in again.");

      const response = await fetch(
        buildUrl("/api/admin/email-updates/import-template"),
        { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" },
      );
      if (!response.ok) {
        const body = await getResponseBody(response);
        throw new Error(body.message || "Could not download the Excel template.");
      }

      const downloadUrl = URL.createObjectURL(await response.blob());
      const link = document.createElement("a");
      link.href = downloadUrl;
      link.download = "mobilesx-email-subscribers-template.xlsx";
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000);
    } catch (downloadError) {
      setError(downloadError.message || "Could not download the Excel template.");
    } finally {
      setDownloadingTemplate(false);
    }
  };

  const handleImport = async (event) => {
    event.preventDefault();
    if (!selectedFile || !consentConfirmed || importing) return;

    setImporting(true);
    setError("");
    setNotice("");
    setImportReport(null);
    setShowEmails(false);
    try {
      const token = getAuthToken();
      if (!token) throw new Error("Your admin session has expired. Please sign in again.");

      const formData = new FormData();
      formData.append("file", selectedFile);
      formData.append("consentConfirmed", "true");

      const response = await fetch(buildUrl("/api/admin/email-updates/import"), {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });
      const body = await getResponseBody(response);
      if (!response.ok) {
        setImportReport(body.invalidRows ? body : null);
        throw new Error(body.message || `Import failed (${response.status}).`);
      }

      setNotice(
        `Imported ${body.inserted || 0} new address${body.inserted === 1 ? "" : "es"}; ${body.duplicates || 0} duplicate${body.duplicates === 1 ? "" : "s"} skipped; ${body.invalidCount || 0} invalid row${body.invalidCount === 1 ? "" : "s"}.`,
      );
      setImportReport(body.invalidRows?.length ? body : null);
      setSelectedFile(null);
      setConsentConfirmed(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
      setPage(1);
      if (page === 1) fetchSubscribers(1, search);
    } catch (importError) {
      setError(importError.message || "Could not import the email workbook.");
    } finally {
      setImporting(false);
    }
  };

  const handleManualAdd = async (event) => {
    event.preventDefault();
    if (!manualEmail.trim() || !manualConsentConfirmed || addingManual) return;

    setAddingManual(true);
    setError("");
    setNotice("");
    setImportReport(null);
    setShowEmails(false);
    try {
      const token = getAuthToken();
      if (!token) throw new Error("Your admin session has expired. Please sign in again.");

      const response = await fetch(buildUrl("/api/admin/email-updates/subscribers"), {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: manualEmail.trim(),
          consentConfirmed: true,
        }),
      });
      const body = await getResponseBody(response);
      if (!response.ok) {
        throw new Error(body.message || `Could not add the email address (${response.status}).`);
      }

      setNotice(body.message || "Email address added to MobilesX updates.");
      setManualEmail("");
      setManualConsentConfirmed(false);
      setPage(1);
      if (page === 1) fetchSubscribers(1, search);
    } catch (addError) {
      setError(addError.message || "Could not add the email address.");
    } finally {
      setAddingManual(false);
    }
  };

  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const firstVisible = total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const lastVisible = Math.min(page * PAGE_SIZE, total);

  return (
    <main >
      <section >
        <div >
          <div >
            <div >
              <FaShieldAlt aria-hidden="true" />
              Admin only
            </div>
            <h1 >
              Email subscribers
            </h1>
            <p >
              View MobilesX newsletter addresses and import opted-in subscribers
              from an Excel workbook. Addresses are hidden until you reveal them.
            </p>
          </div>
          <div >
            <button
              type="button"
              onClick={() => {
                setShowEmails(false);
                fetchSubscribers(page, search);
              }}
              disabled={loading}

            >
              <FaSyncAlt  />
              Refresh
            </button>
          </div>
        </div>
      </section>

      <section >
        <div >
          <div >
            <div>
              <h2 >Subscriber list</h2>
              <p >
                {search ? `${total.toLocaleString()} matching addresses` : `${total.toLocaleString()} total addresses`}
              </p>
            </div>
            <div >
              <button
                type="button"
                onClick={() => setShowEmails((visible) => !visible)}

                aria-pressed={showEmails}
              >
                {showEmails ? <FaEyeSlash /> : <FaEye />}
                {showEmails ? "Hide addresses" : "Reveal addresses"}
              </button>
              <form onSubmit={handleSearch} >
                <label  htmlFor="subscriber-search">
                  Search email addresses
                </label>
                <input
                  id="subscriber-search"
                  type="search"
                  value={searchInput}
                  onChange={(event) => setSearchInput(event.target.value)}
                  placeholder="Search email"
                  maxLength={254}

                />
                <button
                  type="submit"

                  aria-label="Search subscribers"
                >
                  <FaSearch />
                </button>
              </form>
            </div>
          </div>

          {error && (
            <div  role="alert">
              {error}
            </div>
          )}
          {notice && (
            <div  role="status">
              {notice}
            </div>
          )}

          {importReport?.invalidRows?.length > 0 && (
            <div >
              <p >Invalid spreadsheet rows</p>
              <ul >
                {importReport.invalidRows.map((row) => (
                  <li key={row.row}>Row {row.row}: {row.reason}</li>
                ))}
              </ul>
              {importReport.invalidCount > importReport.invalidRows.length && (
                <p >
                  Showing the first {importReport.invalidRows.length} invalid rows.
                </p>
              )}
            </div>
          )}

          <div >
            <CommonTable >
              <thead>
                <tr>
                  <th scope="col">#</th>
                  <th scope="col">Email address</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={2}>
                      <FaSpinner  />
                      Loading subscriber addresses…
                    </td>
                  </tr>
                ) : subscribers.length ? (
                  subscribers.map((subscriber, index) => (
                    <tr key={subscriber.email}>
                      <td>
                        {(page - 1) * PAGE_SIZE + index + 1}
                      </td>
                      <td>
                        {showEmails ? subscriber.email : maskEmail(subscriber.email)}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={2}>
                      {search ? "No email addresses match this search." : "No email subscribers yet."}
                    </td>
                  </tr>
                )}
              </tbody>
            </CommonTable>
          </div>

          <div >
            <p >
              Showing {firstVisible}–{lastVisible} of {total.toLocaleString()}
            </p>
            <div >
              <button
                type="button"
                onClick={() => setPage((current) => Math.max(1, current - 1))}
                disabled={loading || page <= 1}

              >
                <FaChevronLeft /> Previous
              </button>
              <span >{page} / {pageCount}</span>
              <button
                type="button"
                onClick={() => setPage((current) => Math.min(pageCount, current + 1))}
                disabled={loading || page >= pageCount}

              >
                Next <FaChevronRight />
              </button>
            </div>
          </div>
        </div>

        <aside >
          <div >
            <span >
              <FaFileExcel aria-hidden="true" />
            </span>
            <div>
              <h2 >Import email addresses</h2>
              <p >Excel workbook (.xlsx)</p>
            </div>
          </div>

          <p >
            Use the first worksheet and include an <code >email</code> column. Up to 10,000 rows per import.
          </p>

          <form onSubmit={handleImport} >
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              onChange={(event) => setSelectedFile(event.target.files?.[0] || null)}

              aria-label="Select Excel workbook"
            />
            {selectedFile && (
              <p >Selected: {selectedFile.name}</p>
            )}

            <label >
              <input
                type="checkbox"
                checked={consentConfirmed}
                onChange={(event) => setConsentConfirmed(event.target.checked)}

                required
              />
              <span>I confirm every address in this file opted in to MobilesX email updates.</span>
            </label>

            <button
              type="submit"
              disabled={!selectedFile || !consentConfirmed || importing}

            >
              {importing ? <FaSpinner  /> : <FaUpload />}
              {importing ? "Importing addresses…" : "Import Excel list"}
            </button>
          </form>

          <button
            type="button"
            onClick={handleTemplateDownload}
            disabled={downloadingTemplate}

          >
            {downloadingTemplate ? <FaSpinner  /> : <FaDownload />}
            Download blank template
          </button>

          <div >
            <h3 >Add one email address</h3>
            <p >
              Add an individual who has agreed to receive MobilesX email updates.
            </p>
            <form onSubmit={handleManualAdd} >
              <label  htmlFor="manual-subscriber-email">
                Email address
              </label>
              <input
                id="manual-subscriber-email"
                type="email"
                value={manualEmail}
                onChange={(event) => setManualEmail(event.target.value)}
                placeholder="name@example.com"
                maxLength={254}
                autoComplete="email"
                required

              />

              <label >
                <input
                  type="checkbox"
                  checked={manualConsentConfirmed}
                  onChange={(event) => setManualConsentConfirmed(event.target.checked)}

                  required
                />
                <span>I confirm this person opted in to MobilesX email updates.</span>
              </label>

              <button
                type="submit"
                disabled={!manualEmail.trim() || !manualConsentConfirmed || addingManual}

              >
                {addingManual ? <FaSpinner  /> : <FaPlus />}
                {addingManual ? "Adding address…" : "Add email address"}
              </button>
            </form>
          </div>
        </aside>
      </section>
    </main>
  );
};

export default EmailSubscribers;
