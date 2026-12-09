import React, { useCallback, useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import {
  FaArrowLeft,
  FaCheckCircle,
  FaEdit,
  FaExclamationCircle,
  FaSave,
  FaSpinner,
} from "react-icons/fa";
import { buildUrl, getAuthToken } from "../../api";
import AdminWorkspaceTabs from "../Ui/AdminWorkspaceTabs";
import "./GeminiGenerationDetail.css";

const authHeaders = () => {
  const token = getAuthToken();
  return {
    Authorization: token ? `Bearer ${token}` : "",
    "Content-Type": "application/json",
  };
};

const getDraftKey = (id) => `admin:gemini-generation:edit:${id}`;

const formatGenerationType = (value, entityType) => {
  const type = String(value || "").trim().toLowerCase();
  const knownTypes = {
    key_highlights: "Key highlights",
    news_draft: "News draft",
    product_summary: "Product summary",
    blog_summary: "News summary",
  };
  if (type === "summary") {
    return entityType === "blog" ? "News summary" : "Product summary";
  }
  if (knownTypes[type]) return knownTypes[type];
  return type
    ? type.replace(/[_-]+/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase())
    : "—";
};

const formatDateTime = (value) => {
  if (!value) return "Not recorded";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
};

const formatProvider = (provider) => {
  const value = String(provider || "").trim();
  if (!value) return "Not recorded";
  if (value.toLowerCase().includes("gemini")) return "Google Gemini";
  return value.replace(/\b\w/g, (letter) => letter.toUpperCase());
};

const getStatusLabel = (status) => {
  const normalized = String(status || "").trim().toLowerCase();
  if (["generated", "completed", "success"].includes(normalized)) {
    return "Completed";
  }
  if (["failed", "error", "failure"].includes(normalized)) return "Failed";
  if (["pending", "processing"].includes(normalized)) return "Pending";
  return normalized
    ? normalized.replace(/[_-]+/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase())
    : "Unknown";
};

const DetailRow = ({ label, value }) => (
  <div className="admin-gemini-detail-row">
    <dt>{label}</dt>
    <dd>{value || "—"}</dd>
  </div>
);

const GenerationDetailPage = ({ entry, id, loading, error, onRetry }) => {
  const isComplete = ["generated", "completed", "success"].includes(
    String(entry?.status || "").toLowerCase(),
  );
  const isFailed = ["failed", "error", "failure"].includes(
    String(entry?.status || "").toLowerCase(),
  );
  const tokensUsed =
    Number(entry?.input_tokens || 0) + Number(entry?.output_tokens || 0);
  const sourceRecord =
    entry?.entity_name ||
    (entry?.entity_type && entry?.entity_id
      ? `${entry.entity_type} #${entry.entity_id}`
      : "—");
  const history = [];

  if (entry?.created_at || entry?.generated_at) {
    history.push({
      label: "Generation record created",
      time: formatDateTime(entry.created_at || entry.generated_at),
    });
  }
  if (isComplete && entry?.generated_at) {
    history.push({
      label: "Provider request completed",
      time: formatDateTime(entry.generated_at),
    });
  }
  if (isComplete && entry?.content) {
    history.push({
      label: "Output stored successfully",
      time: formatDateTime(entry.generated_at),
    });
  } else if (entry?.error_message) {
    history.push({
      label: "Generation failed",
      time: formatDateTime(entry.updated_at || entry.created_at),
      detail: entry.error_message,
    });
  }

  return (
    <section className="admin-gemini-page admin-gemini-layout admin-gemini-generation-detail">
      <header className="admin-gemini-header">
        <div className="admin-gemini-header__inner">
          <div className="admin-gemini-title-copy">
            <h1>Generation details</h1>
            <p className="admin-gemini-description">
              Inspect a completed generation, its prompt, output and execution
              metadata.
            </p>
          </div>
          <div className="admin-gemini-header__actions">
            <Link
              to="/settings/gemini"
              className="admin-gemini-button"
            >
              <FaArrowLeft aria-hidden="true" />
              Back to list
            </Link>
            {entry ? (
              <Link
                to={`/settings/gemini/generations/${id}/edit`}
                className="admin-gemini-button admin-gemini-button--primary"
              >
                <FaEdit aria-hidden="true" />
                Edit generation
              </Link>
            ) : null}
          </div>
        </div>
      </header>

      <AdminWorkspaceTabs group="gemini" />

      {loading ? (
        <div className="admin-gemini-detail-state" role="status">
          <FaSpinner aria-hidden="true" />
          <span>Loading generation details...</span>
        </div>
      ) : null}

      {!loading && error ? (
        <div className="admin-gemini-detail-state is-error" role="alert">
          <FaExclamationCircle aria-hidden="true" />
          <span>{error}</span>
          <button type="button" onClick={onRetry}>Try again</button>
        </div>
      ) : null}

      {!loading && !error && entry ? (
        <div className="admin-gemini-detail-grid">
          <section className="admin-gemini-detail-card">
            <div className="admin-gemini-detail-card__heading">
              <h2>Generation output</h2>
              <span
                className={`admin-gemini-detail-status${isComplete ? " is-complete" : isFailed ? " is-failed" : ""}`}
              >
                {getStatusLabel(entry.status)}
              </span>
            </div>
            <dl className="admin-gemini-detail-rows">
              <DetailRow
                label="Generation"
                value={formatGenerationType(entry.content_type, entry.entity_type)}
              />
              <DetailRow label="Provider" value={formatProvider(entry.provider)} />
              <DetailRow label="Model" value={entry.model || "Not recorded"} />
              <DetailRow label="Status" value={getStatusLabel(entry.status)} />
              <DetailRow
                label="Created"
                value={formatDateTime(entry.created_at || entry.generated_at)}
              />
              <DetailRow
                label="Duration"
                value="Not tracked by the current API"
              />
              <DetailRow
                label="Tokens used"
                value={tokensUsed > 0 ? tokensUsed.toLocaleString() : "Not recorded"}
              />
              <DetailRow label="Source record" value={sourceRecord} />
            </dl>
          </section>

          <section className="admin-gemini-detail-card">
            <div className="admin-gemini-detail-card__heading">
              <h2>Execution history</h2>
            </div>
            {history.length ? (
              <ol className="admin-gemini-detail-history">
                {history.map((event, index) => (
                  <li key={`${event.label}-${index}`}>
                    <span className="admin-gemini-detail-history__marker">
                      <FaCheckCircle aria-hidden="true" />
                    </span>
                    <div>
                      <div className="admin-gemini-detail-history__row">
                        <strong>{event.label}</strong>
                        <time>{event.time}</time>
                      </div>
                      {event.detail ? <span>{event.detail}</span> : null}
                    </div>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="admin-gemini-detail-empty">
                No execution events are available for this record.
              </p>
            )}
          </section>
        </div>
      ) : null}
    </section>
  );
};

export default function GeminiGenerationEdit() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const isEditMode = pathname.endsWith("/edit");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [entry, setEntry] = useState(null);
  const [error, setError] = useState("");
  const [draftMessage, setDraftMessage] = useState("");
  const [model, setModel] = useState("gemini-3.6-flash");
  const [temperature, setTemperature] = useState("0.20");
  const [sourceContent, setSourceContent] = useState("");
  const [promptSetup, setPromptSetup] = useState("");
  const [storedGeneratedContent, setStoredGeneratedContent] = useState("");
  const [revisionNotes, setRevisionNotes] = useState("");

  const loadEntry = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch(buildUrl(`/api/admin/ai/history/${id}`), {
        headers: authHeaders(),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || "Failed to load generation");
      }

      const item = data.item || data;
      let savedDraft = null;
      try {
        const rawDraft = window.sessionStorage.getItem(getDraftKey(id));
        savedDraft = rawDraft ? JSON.parse(rawDraft) : null;
      } catch (draftError) {
        console.error("Failed to restore Gemini generation draft", draftError);
        setError("The saved local draft could not be restored.");
      }
      setEntry(item);
      setModel(savedDraft?.model || item.model || "gemini-3.6-flash");
      setTemperature(
        String(savedDraft?.temperature ?? item.temperature ?? "0.20"),
      );
      setSourceContent(item.input_text || "");
      setPromptSetup(savedDraft?.promptSetup ?? item.prompt_text ?? "");
      setStoredGeneratedContent(item.content || "");
      setRevisionNotes(item.revision_notes || "");
    } catch (loadError) {
      console.error("Failed to load generation entry", loadError);
      setError(loadError.message || "Failed to load generation details.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    if (!id) {
      setError("Generation ID is missing.");
      setLoading(false);
      return;
    }
    loadEntry();
  }, [id, loadEntry]);

  if (!isEditMode) {
    return (
      <GenerationDetailPage
        entry={entry}
        id={id}
        loading={loading}
        error={error}
        onRetry={loadEntry}
      />
    );
  }

  const saveDraft = () => {
    try {
      window.sessionStorage.setItem(
        getDraftKey(id),
        JSON.stringify({ model, temperature, promptSetup }),
      );
      setError("");
      setDraftMessage("Draft saved for this browser session.");
    } catch (draftError) {
      console.error("Failed to save Gemini generation draft", draftError);
      setDraftMessage("");
      setError("Unable to save this draft in the current browser session.");
    }
  };

  const saveChanges = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    setDraftMessage("");
    try {
      const response = await fetch(buildUrl(`/api/admin/ai/history/${id}`), {
        method: "PUT",
        headers: authHeaders(),
        body: JSON.stringify({
          model,
          temperature,
          input_text: sourceContent,
          prompt_text: promptSetup,
          content: storedGeneratedContent,
          revision_notes: revisionNotes,
        }),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.message || "Failed to update generation");
      }

      try {
        window.sessionStorage.removeItem(getDraftKey(id));
      } catch (draftError) {
        console.error("Failed to clear Gemini generation draft", draftError);
        setError("Generation saved, but its local draft could not be cleared.");
        return;
      }

      navigate("/settings/gemini");
    } catch (error) {
      setError(error.message || "Failed to update generation.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="admin-gemini-page admin-gemini-layout admin-gemini-create admin-gemini-edit">
      <header className="admin-gemini-header">
        <div className="admin-gemini-header__inner">
          <div className="admin-gemini-title-copy">
            <h1>Edit Gemini generation</h1>
            <p className="admin-gemini-description">
              Update prompt, model parameters and output settings.
            </p>
          </div>
          <div className="admin-gemini-header__actions">
            <button
              type="button"
              className="admin-gemini-button"
              onClick={saveDraft}
              disabled={loading || saving || !entry}
            >
              Save as draft
            </button>
            <button
              type="submit"
              form="gemini-generation-edit-form"
              className="admin-gemini-button admin-gemini-button--primary"
              disabled={loading || saving || !entry || !storedGeneratedContent.trim()}
            >
              <FaSave aria-hidden="true" />
              {saving ? "Saving..." : "Save generation"}
            </button>
          </div>
        </div>
      </header>

      <AdminWorkspaceTabs group="gemini" />

      {draftMessage ? (
        <p className="admin-gemini-create__message" role="status">{draftMessage}</p>
      ) : null}
      {error ? (
        <p className="admin-gemini-create__message is-error" role="alert">
          <FaExclamationCircle aria-hidden="true" /> {error}
        </p>
      ) : null}

      {loading ? (
        <div className="admin-gemini-detail-state" role="status">
          <FaSpinner aria-hidden="true" />
          <span>Loading generation...</span>
        </div>
      ) : null}

      {!loading && entry ? (
        <form id="gemini-generation-edit-form" className="admin-gemini-create__form" onSubmit={saveChanges}>
          <section className="admin-gemini-create__card">
            <header className="admin-gemini-create__card-heading">
              <h2>Generation configuration</h2>
              <p>Enter the information for this section.</p>
            </header>
            <div className="admin-gemini-create__fields">
              <label className="admin-gemini-field">
                <span>Generation name</span>
                <input
                  className="admin-gemini-input"
                  value={entry.entity_name || `${entry.entity_type || "Generation"} #${entry.entity_id || id}`}
                  readOnly
                  aria-describedby="generation-name-help"
                />
                <small className="admin-gemini-field__hint" id="generation-name-help">
                  The source record name cannot be changed here.
                </small>
              </label>

              <label className="admin-gemini-field">
                <span>Model</span>
                <select className="admin-gemini-input" value={model} onChange={(event) => setModel(event.target.value)}>
                  {![
                    "gemini-3.6-flash",
                    "gemini-2.5-flash",
                    "gemini-2.5-pro",
                    "gemini-2.0-flash",
                  ].includes(model) ? <option value={model}>{model}</option> : null}
                  <option value="gemini-3.6-flash">Gemini model</option>
                  <option value="gemini-2.5-flash">gemini-2.5-flash</option>
                  <option value="gemini-2.5-pro">gemini-2.5-pro</option>
                  <option value="gemini-2.0-flash">gemini-2.0-flash</option>
                </select>
              </label>

              <label className="admin-gemini-field">
                <span>Prompt template</span>
                <select className="admin-gemini-input" value={entry.content_type || ""} disabled>
                  <option value={entry.content_type || ""}>
                    {formatGenerationType(entry.content_type, entry.entity_type)}
                  </option>
                </select>
              </label>

              <label className="admin-gemini-field">
                <span>Temperature</span>
                <input
                  className="admin-gemini-input"
                  type="number"
                  min="0"
                  max="2"
                  step="0.1"
                  value={temperature}
                  onChange={(event) => setTemperature(event.target.value)}
                />
              </label>

              <label className="admin-gemini-field">
                <span>Max output tokens</span>
                <input
                  className="admin-gemini-input"
                  value={entry.max_output_tokens ?? ""}
                  placeholder="Not recorded"
                  disabled
                />
                <small className="admin-gemini-field__hint">Not stored for this generation record.</small>
              </label>

              <label className="admin-gemini-field">
                <span>Language</span>
                <input
                  className="admin-gemini-input"
                  value={entry.output_language || ""}
                  placeholder="Not recorded"
                  disabled
                />
                <small className="admin-gemini-field__hint">Not stored for this generation record.</small>
              </label>

              <label className="admin-gemini-field admin-gemini-field--wide">
                <span>Prompt instructions</span>
                <textarea
                  className="admin-gemini-textarea"
                  value={promptSetup}
                  onChange={(event) => setPromptSetup(event.target.value)}
                  rows={4}
                />
              </label>
            </div>
          </section>

          <aside className="admin-gemini-create__card admin-gemini-edit__status-card">
            <header className="admin-gemini-create__card-heading">
              <h2>Generation status</h2>
              <p>Current run state.</p>
            </header>
            <div className="admin-gemini-edit__status-body">
              <span className={`admin-gemini-edit__status${["generated", "completed", "success"].includes(String(entry.status || "").toLowerCase()) ? " is-complete" : ""}`}>
                {getStatusLabel(entry.status)}
              </span>
              <p className="admin-gemini-edit__notice">
                Editing the configuration does not rewrite previously generated output.
              </p>
            </div>
          </aside>
        </form>
      ) : null}

      {!loading && !entry && !error ? (
        <div className="admin-gemini-detail-state" role="alert">
          <FaExclamationCircle aria-hidden="true" />
          <span>Generation record could not be loaded.</span>
          <button type="button" onClick={loadEntry}>Try again</button>
        </div>
      ) : null}
    </section>
  );
}
