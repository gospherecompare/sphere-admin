import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  FaExclamationCircle,
  FaInfoCircle,
  FaSave,
  FaSpinner,
  FaSyncAlt,
} from "react-icons/fa";
import { buildUrl, getAuthToken } from "../../api";
import AdminWorkspaceTabs from "../Ui/AdminWorkspaceTabs";
import "./SpecScoreAlgorithms.css";

const SECTIONS = [
  { id: "overview", label: "Overview" },
  { id: "weights", label: "Weights" },
  { id: "normalisation", label: "Normalisation" },
  { id: "preview", label: "Preview" },
];

const WEIGHT_LABELS = {
  ram: "RAM",
  cpu: "CPU",
  gpu: "GPU",
  storage: "Storage",
  mandatory_coverage: "Mandatory coverage",
  display_coverage: "Display coverage",
};

const toRows = (rows) => (Array.isArray(rows) ? rows : []);

const formatLabel = (value) =>
  WEIGHT_LABELS[value] ||
  String(value || "")
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase()) ||
  "Other";

const formatDateTime = (value) => {
  if (!value) return "Not tracked";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
};

const getLearningLabel = (category) =>
  toRows(category?.learning).some(
    (row) =>
      String(row?.key || "") === "runtime_learning" &&
      String(row?.value || "").toLowerCase().includes("not enabled"),
  )
    ? "Server score"
    : toRows(category?.learning).length
      ? "Learning"
      : "Server score";

const DataTable = ({ title, rows }) => (
  <section className="admin-reference-score-card">
    <div className="admin-reference-score-card-heading">
      <div>
        <h2>{title}</h2>
        <p>Live details returned by the scoring service.</p>
      </div>
    </div>
    <div className="admin-reference-table-scroll">
      <table className="hooks-common-table hooks-table-compact">
        <thead>
          <tr>
            <th>Key</th>
            <th>Value</th>
            <th>Note / purpose</th>
          </tr>
        </thead>
        <tbody>
          {toRows(rows).map((row, index) => (
            <tr key={`${title}-${row?.key || index}`}>
              <td>{formatLabel(row?.key)}</td>
              <td>{row?.value || "—"}</td>
              <td>{row?.note || "—"}</td>
            </tr>
          ))}
          {!toRows(rows).length ? (
            <tr>
              <td colSpan={3}>No details are available for this profile.</td>
            </tr>
          ) : null}
        </tbody>
      </table>
    </div>
  </section>
);

const SettingValue = ({ label, value }) => (
  <div className="admin-reference-spec-score-setting">
    <span>{label}</span>
    <div>{value || "Not provided by server"}</div>
  </div>
);

const SummaryTable = ({ categories, activeCategoryId, onSelectCategory }) => (
  <section className="admin-reference-score-card">
    <div className="admin-reference-score-card-heading">
      <div>
        <h2>Algorithm preview</h2>
        <p>Select a profile to inspect its current scoring metadata.</p>
      </div>
    </div>
    <div className="admin-reference-table-scroll">
      <table className="hooks-common-table hooks-table-compact">
        <thead>
          <tr>
            <th>Category</th>
            <th>Model</th>
            <th>Score range</th>
            <th>Status</th>
            <th>Updated</th>
          </tr>
        </thead>
        <tbody>
          {categories.map((category) => (
            <tr
              key={category.id}
              className={
                category.id === activeCategoryId
                  ? "admin-reference-spec-score-selected-row"
                  : ""
              }
            >
              <td>
                <button
                  type="button"
                  className="admin-reference-spec-score-row-action"
                  onClick={() => onSelectCategory(category.id)}
                >
                  {category.label || "Category"}
                </button>
              </td>
              <td>{category.model || "Server-managed"}</td>
              <td>{category.public_display_band || "Not specified"}</td>
              <td>{category.status || getLearningLabel(category)}</td>
              <td>{formatDateTime(category.updated_at)}</td>
            </tr>
          ))}
          {!categories.length ? (
            <tr>
              <td colSpan={5}>No algorithm profiles are available.</td>
            </tr>
          ) : null}
        </tbody>
      </table>
    </div>
  </section>
);

export default function SpecScoreAlgorithms() {
  const [payload, setPayload] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedCategoryId, setSelectedCategoryId] = useState("");
  const [activeSection, setActiveSection] = useState("overview");

  const categories = useMemo(() => toRows(payload?.categories), [payload]);
  const activeCategory = useMemo(
    () =>
      categories.find((category) => category?.id === selectedCategoryId) ||
      categories[0] ||
      null,
    [categories, selectedCategoryId],
  );

  const authHeaders = useCallback(() => {
    const token = getAuthToken();
    return {
      Authorization: token ? `Bearer ${token}` : "",
      "Content-Type": "application/json",
    };
  }, []);

  const loadAlgorithms = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch(buildUrl("/api/admin/spec-score-algorithms"), {
        method: "GET",
        headers: authHeaders(),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();
      setPayload(data || {});
    } catch (err) {
      setError(
        err?.message
          ? `Failed to load algorithm details: ${err.message}`
          : "Failed to load algorithm details.",
      );
    } finally {
      setLoading(false);
    }
  }, [authHeaders]);

  useEffect(() => {
    loadAlgorithms();
  }, [loadAlgorithms]);

  useEffect(() => {
    if (!categories.length) return;
    if (!categories.some((category) => category?.id === selectedCategoryId)) {
      setSelectedCategoryId(categories[0]?.id || "");
    }
  }, [categories, selectedCategoryId]);

  const weights = toRows(activeCategory?.weights);
  const totalWeight = weights.reduce((sum, weight) => {
    const value = Number.parseFloat(String(weight?.value || ""));
    return Number.isFinite(value) ? sum + value : sum;
  }, 0);

  return (
    <main className="admin-reference-screen admin-reference-scoring admin-reference-spec-score">
      <section className="admin-reference-heading">
        <div className="admin-reference-heading-copy">
          <h1>Specification score algorithms</h1>
          <p>
            Review live scoring weights and server-side behavior for product
            specification comparisons.
          </p>
        </div>
        <div className="admin-reference-heading-actions">
          <button
            type="button"
            onClick={loadAlgorithms}
            disabled={loading}
            className="admin-action-button"
            aria-label="Refresh algorithm metadata"
          >
            {loading ? <FaSpinner aria-hidden="true" /> : <FaSyncAlt aria-hidden="true" />}
            Refresh
          </button>
          <button
            type="button"
            disabled
            title="The current algorithm endpoint is read-only."
            className="admin-action-button is-primary"
          >
            <FaSave aria-hidden="true" />
            Save algorithm
          </button>
        </div>
      </section>

      <AdminWorkspaceTabs group="compare" />

      {error ? (
        <div className="admin-reference-spec-score-state is-error" role="alert">
          <FaExclamationCircle aria-hidden="true" />
          <div>
            <strong>Unable to load algorithm details</strong>
            <span>{error}</span>
          </div>
          <button type="button" onClick={loadAlgorithms}>
            Try again
          </button>
        </div>
      ) : null}

      {loading && !payload ? (
        <div className="admin-reference-spec-score-state">
          <FaSpinner aria-hidden="true" />
          <div>
            <strong>Loading algorithm settings</strong>
            <span>Fetching the latest server-side scoring metadata.</span>
          </div>
        </div>
      ) : null}

      <div className="admin-reference-spec-score-layout">
        <nav
          className="admin-workspace-tabs admin-reference-spec-score-nav"
          aria-label="Algorithm sections"
        >
          {SECTIONS.map((section) => (
            <button
              key={section.id}
              type="button"
              className={`admin-workspace-tab${activeSection === section.id ? " is-active" : ""}`}
              aria-current={activeSection === section.id ? "page" : undefined}
              onClick={() => setActiveSection(section.id)}
            >
              {section.label}
            </button>
          ))}
        </nav>

        <div className="admin-reference-scoring-panels">
          {activeSection === "overview" && activeCategory ? (
            <>
              <section className="admin-reference-score-card">
                <div className="admin-reference-score-card-heading">
                  <div>
                    <h2>Scoring weights</h2>
                    <p>
                      Current contribution for each specification group in the
                      selected server profile.
                    </p>
                  </div>
                  <label className="admin-reference-spec-score-profile">
                    <span>Profile</span>
                    <select
                      value={activeCategory.id}
                      onChange={(event) =>
                        setSelectedCategoryId(event.target.value)
                      }
                      aria-label="Algorithm profile"
                    >
                      {categories.map((category) => (
                        <option key={category.id} value={category.id}>
                          {category.label || category.id}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <div className="admin-reference-score-grid">
                  {weights.map((weight) => (
                    <label key={weight.key}>
                      <span>{formatLabel(weight.key)}</span>
                      <input
                        type="text"
                        value={weight.value || "Not specified"}
                        readOnly
                        aria-label={`${formatLabel(weight.key)} weight`}
                      />
                    </label>
                  ))}
                </div>
                <p className="admin-reference-spec-score-total">
                  {weights.length
                    ? `Profile weight total: ${totalWeight.toFixed(1)}%`
                    : "No weight values are exposed for this profile."}
                </p>
              </section>

              <section className="admin-reference-score-card">
                <div className="admin-reference-score-card-heading">
                  <div>
                    <h2>Algorithm settings</h2>
                    <p>Scoring behavior and output for this profile.</p>
                  </div>
                </div>
                <div className="admin-reference-spec-score-settings">
                  <SettingValue
                    label="Algorithm version"
                    value={activeCategory.model}
                  />
                  <SettingValue
                    label="Score range"
                    value={activeCategory.public_display_band}
                  />
                  <SettingValue
                    label="Rounding"
                    value="Server-defined"
                  />
                  <SettingValue
                    label="Status"
                    value={activeCategory.status || getLearningLabel(activeCategory)}
                  />
                </div>
              </section>
              <div className="admin-reference-spec-score-readonly">
                <FaInfoCircle aria-hidden="true" />
                <span>
                  This screen reflects live server configuration. Editing and
                  saving are not available through the current API.
                </span>
              </div>
            </>
          ) : null}

          {activeSection === "weights" && activeCategory ? (
            <DataTable
              title={`${activeCategory.label || "Profile"} weights`}
              rows={activeCategory.weights}
            />
          ) : null}

          {activeSection === "normalisation" && activeCategory ? (
            <>
              <DataTable
                title="Score outputs"
                rows={activeCategory.score_outputs}
              />
              <DataTable
                title="Learning and update rules"
                rows={activeCategory.learning}
              />
              {activeCategory.mandatory_fields?.length ? (
                <DataTable
                  title="Mandatory field profile"
                  rows={activeCategory.mandatory_fields}
                />
              ) : null}
              {activeCategory.display_fields?.length ? (
                <DataTable
                  title="Display field profile"
                  rows={activeCategory.display_fields}
                />
              ) : null}
            </>
          ) : null}

          {activeSection === "preview" ? (
            <SummaryTable
              categories={categories}
              activeCategoryId={activeCategory?.id}
              onSelectCategory={(categoryId) => {
                setSelectedCategoryId(categoryId);
                setActiveSection("overview");
              }}
            />
          ) : null}

          {!loading && !error && !activeCategory ? (
            <div className="admin-reference-spec-score-state">
              <FaInfoCircle aria-hidden="true" />
              <div>
                <strong>No algorithm profiles found</strong>
                <span>The server returned no category metadata.</span>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </main>
  );
}
