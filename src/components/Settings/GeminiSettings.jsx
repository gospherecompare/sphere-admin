import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  FaCheckCircle,
  FaExclamationCircle,
  FaEdit,
  FaKey,
  FaList,
  FaSave,
  FaSpinner,
  FaTrash,
} from "react-icons/fa";
import { buildUrl, getAuthToken } from "../../api";

const DEFAULT_MODEL = "gemini-3.6-flash";
const GEMINI_MODEL_OPTIONS = [
  "gemini-3.6-flash",
  "gemini-2.5-flash",
  "gemini-2.5-pro",
  "gemini-2.0-flash",
];
const CUSTOM_MODEL_VALUE = "__custom__";

export default function GeminiSettings() {
  const [model, setModel] = useState(DEFAULT_MODEL);
  const [customModel, setCustomModel] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [apiKeyPreview, setApiKeyPreview] = useState("");
  const [configured, setConfigured] = useState(false);
  const [updatedAt, setUpdatedAt] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [historyItems, setHistoryItems] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [selectedHistoryIds, setSelectedHistoryIds] = useState([]);
  const [editorItemId, setEditorItemId] = useState(null);
  const [editorModel, setEditorModel] = useState(DEFAULT_MODEL);
  const [editorTemperature, setEditorTemperature] = useState("0.2");
  const [editorInputText, setEditorInputText] = useState("");
  const [editorPromptText, setEditorPromptText] = useState("");
  const [editorOutputText, setEditorOutputText] = useState("");
  const [editorRevisionNotes, setEditorRevisionNotes] = useState("");
  const [updatingHistory, setUpdatingHistory] = useState(false);
  const [activeTab, setActiveTab] = useState("library");
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [entityFilter, setEntityFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(8);
  const [draftType, setDraftType] = useState("product");
  const [draftTitle, setDraftTitle] = useState("");
  const [draftSourceText, setDraftSourceText] = useState("");
  const [draftPromptText, setDraftPromptText] = useState("");
  const [draftOutputText, setDraftOutputText] = useState("");

  const authHeaders = () => {
    const token = getAuthToken();
    return {
      Authorization: token ? `Bearer ${token}` : "",
      "Content-Type": "application/json",
    };
  };

  const loadSettings = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch(buildUrl("/api/admin/ai/gemini-config"), {
        headers: authHeaders(),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Failed to load Gemini settings");
      const loadedModel = data.model || DEFAULT_MODEL;
      const isCustomModel = !GEMINI_MODEL_OPTIONS.includes(loadedModel);
      setConfigured(Boolean(data.configured));
      setApiKeyPreview(data.apiKeyPreview || "");
      setModel(isCustomModel ? CUSTOM_MODEL_VALUE : loadedModel);
      setCustomModel(isCustomModel ? loadedModel : "");
      setUpdatedAt(data.updated_at || null);
    } catch (loadError) {
      setError(loadError.message || "Failed to load Gemini settings");
    } finally {
      setLoading(false);
    }
  }, []);

  const loadHistory = useCallback(async () => {
    setHistoryLoading(true);
    try {
      const response = await fetch(buildUrl("/api/admin/ai/history?limit=100"), {
        headers: authHeaders(),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Failed to load AI history");
      const items = Array.isArray(data.items) ? data.items : [];
      setHistoryItems(items);
      if (items.length && !selectedHistoryIds.length) {
        setSelectedHistoryIds([items[0].id]);
        setEditorItemId(items[0].id);
        setEditorModel(items[0].model || DEFAULT_MODEL);
        setEditorTemperature(String(items[0].temperature ?? "0.2"));
        setEditorInputText(items[0].input_text || "");
        setEditorPromptText(items[0].prompt_text || "");
        setEditorOutputText(items[0].content || "");
      }
    } catch (historyError) {
      console.error("Failed to load Gemini AI history", historyError);
    } finally {
      setHistoryLoading(false);
    }
  }, [selectedHistoryIds.length]);

  const selectedModel =
    (model === CUSTOM_MODEL_VALUE ? customModel : model).trim() || "No model selected";

  const visibleSelectedIds = useMemo(
    () => new Set(selectedHistoryIds.map((id) => Number(id))),
    [selectedHistoryIds],
  );

  const activeHistoryItem = useMemo(
    () =>
      historyItems.find((item) => Number(item.id) === Number(editorItemId)) ||
      historyItems[0] ||
      null,
    [editorItemId, historyItems],
  );

  const filteredHistoryItems = useMemo(() => {
    const normalizedSearch = searchTerm.trim().toLowerCase();

    return historyItems.filter((item) => {
      const name = (item.entity_name || `${item.entity_type || "entry"} #${item.entity_id}` || "").toLowerCase();
      const matchesSearch =
        !normalizedSearch ||
        name.includes(normalizedSearch) ||
        String(item.model || "").toLowerCase().includes(normalizedSearch) ||
        String(item.status || "").toLowerCase().includes(normalizedSearch);

      const matchesStatus = statusFilter === "all" || item.status === statusFilter;
      const matchesEntity =
        entityFilter === "all" ||
        String(item.entity_type || "").toLowerCase() === entityFilter;

      return matchesSearch && matchesStatus && matchesEntity;
    });
  }, [entityFilter, historyItems, searchTerm, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredHistoryItems.length / pageSize));
  const pageItems = useMemo(() => {
    const safePage = Math.min(page, totalPages);
    const start = (safePage - 1) * pageSize;
    return filteredHistoryItems.slice(start, start + pageSize);
  }, [filteredHistoryItems, page, pageSize, totalPages]);

  useEffect(() => {
    setPage(1);
  }, [searchTerm, statusFilter, entityFilter, pageSize]);

  const toggleHistorySelection = (historyId) => {
    setSelectedHistoryIds((previous) => {
      const next = previous.includes(historyId)
        ? previous.filter((item) => item !== historyId)
        : [...previous, historyId];
      if (next.length === 0) {
        setEditorItemId(historyId);
      }
      return next;
    });
  };

  const selectHistoryItem = (item) => {
    const id = Number(item.id);
    setEditorItemId(id);
    setSelectedHistoryIds([id]);
    setEditorModel(item.model || DEFAULT_MODEL);
    setEditorTemperature(String(item.temperature ?? "0.2"));
    setEditorInputText(item.input_text || "");
    setEditorPromptText(item.prompt_text || "");
    setEditorOutputText(item.content || "");
    setEditorRevisionNotes(item.revision_notes || "");
  };

  const updateSelectedHistory = async () => {
    const targets = selectedHistoryIds.length
      ? selectedHistoryIds
      : editorItemId !== null
        ? [editorItemId]
        : [];

    if (!targets.length) {
      setError("Select at least one AI generation to edit.");
      return;
    }

    setUpdatingHistory(true);
    setError("");
    setMessage("");

    try {
      const updates = await Promise.all(
        targets.map(async (historyId) => {
          const response = await fetch(buildUrl(`/api/admin/ai/history/${historyId}`), {
            method: "PUT",
            headers: authHeaders(),
            body: JSON.stringify({
              model: editorModel,
              temperature: editorTemperature,
              input_text: editorInputText,
              prompt_text: editorPromptText,
              content: editorOutputText,
              revision_notes: editorRevisionNotes,
            }),
          });
          const data = await response.json().catch(() => ({}));
          if (!response.ok) {
            throw new Error(data.message || "Failed to update AI entry");
          }
          return data.item || null;
        }),
      );

      setMessage(
        updates.length > 1
          ? `Updated ${updates.length} Gemini entries.`
          : "Gemini AI entry updated.",
      );
      setSelectedHistoryIds([targets[0]]);
      setEditorItemId(targets[0]);
      await loadHistory();
    } catch (updateError) {
      setError(updateError.message || "Failed to update Gemini AI entry");
    } finally {
      setUpdatingHistory(false);
    }
  };

  useEffect(() => {
    loadSettings();
    loadHistory();
  }, [loadSettings, loadHistory]);

  const saveSettings = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch(buildUrl("/api/admin/ai/gemini-config"), {
        method: "PUT",
        headers: authHeaders(),
        body: JSON.stringify({
          apiKey,
          model: (model === CUSTOM_MODEL_VALUE ? customModel : model).trim(),
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Failed to save Gemini settings");
      setApiKey("");
      setMessage("Gemini settings saved.");
      await loadSettings();
    } catch (saveError) {
      setError(saveError.message || "Failed to save Gemini settings");
    } finally {
      setSaving(false);
    }
  };

  const deleteApiKey = async () => {
    if (!window.confirm("Delete the stored Gemini API key? AI summaries will stop until a new key is saved.")) return;

    setDeleting(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch(buildUrl("/api/admin/ai/gemini-config"), {
        method: "DELETE",
        headers: authHeaders(),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Failed to delete Gemini API key");
      setConfigured(false);
      setApiKeyPreview("");
      setApiKey("");
      setMessage("Gemini API key deleted. AI generation is disabled until a new key is saved.");
      await loadSettings();
    } catch (deleteError) {
      setError(deleteError.message || "Failed to delete Gemini API key");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <section >
      <div >
        <header >
          <div >
            <div >
              <div >
                <FaKey />
              </div>
              <div>
                <div >
                  AI content desk
                </div>
                <h1 >
                  Gemini AI Studio
                </h1>
                <p >
                  Manage AI summaries, review generation history, and keep provider settings separate from editorial content workflows.
                </p>
              </div>
            </div>

            <div >
              <div >
                <div >
                  Provider
                </div>
                <div >
                  {configured ? "Connected" : "Not ready"}
                </div>
              </div>
              <div >
                <div >
                  Active model
                </div>
                <div >
                  {selectedModel}
                </div>
              </div>
            </div>
          </div>
        </header>

        <div >
          {[
            { id: "library", label: "Generations" },
            { id: "create", label: "Create" },
            { id: "config", label: "Provider Configuration" },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}

            >
              {tab.label}
            </button>
          ))}
        </div>

        {loading ? (
          <div >
            <FaSpinner  /> Loading AI settings...
          </div>
        ) : activeTab === "library" ? (
          <div >
            <div >
              <div >
                <div>
                  <p >
                    Generation library
                  </p>
                  <h2 >AI-generated content</h2>
                </div>
                <div >
                  <span >{historyItems.length} total</span>
                  <span >{historyItems.filter((item) => item.status === "generated").length} completed</span>
                  <span >{historyItems.filter((item) => item.status === "failed").length} failed</span>
                </div>
              </div>

              <div >
                <div >
                  <input
                    value={searchTerm}
                    onChange={(event) => setSearchTerm(event.target.value)}
                    placeholder="Search generations, entities, or models..."

                  />
                  <span >⌕</span>
                </div>
                <select
                  value={statusFilter}
                  onChange={(event) => setStatusFilter(event.target.value)}

                >
                  <option value="all">All statuses</option>
                  <option value="generated">Completed</option>
                  <option value="pending">Pending</option>
                  <option value="processing">Processing</option>
                  <option value="failed">Failed</option>
                </select>
                <select
                  value={entityFilter}
                  onChange={(event) => setEntityFilter(event.target.value)}

                >
                  <option value="all">All entities</option>
                  <option value="smartphone">Smartphone</option>
                  <option value="blog">News</option>
                  <option value="product">Product</option>
                </select>
              </div>
            </div>

            <div >
              <aside >
                <div >
                  <h3 >Entries</h3>
                  <span >
                    {filteredHistoryItems.length}
                  </span>
                </div>

                {historyLoading ? (
                  <div >
                    <FaSpinner  /> Loading...
                  </div>
                ) : pageItems.length === 0 ? (
                  <div >
                    No generation matches the current filters.
                  </div>
                ) : (
                  <div >
                    {pageItems.map((item) => {
                      const isSelected = visibleSelectedIds.has(Number(item.id));

                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => selectHistoryItem(item)}

                        >
                          <div >
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => toggleHistorySelection(Number(item.id))}
                              onClick={(event) => event.stopPropagation()}

                            />
                            <div >
                              <div >
                                <span >
                                  {item.entity_name || `${item.entity_type || "entry"} #${item.entity_id}`}
                                </span>
                                <span >
                                  {item.status}
                                </span>
                              </div>
                              <div >
                                <span >{item.entity_type || "entry"}</span>
                                {item.model ? ` • ${item.model}` : ""}
                                {item.temperature !== null && item.temperature !== undefined ? ` • temp ${item.temperature}` : ""}
                              </div>
                              <div >
                                {item.generated_at ? new Date(item.generated_at).toLocaleString() : "No generation time"}
                              </div>
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}

                <div >
                  <button
                    type="button"
                    onClick={() => setPage((current) => Math.max(1, current - 1))}
                    disabled={page <= 1}

                  >
                    Prev
                  </button>
                  <span>
                    Page {page} / {totalPages}
                  </span>
                  <button
                    type="button"
                    onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
                    disabled={page >= totalPages}

                  >
                    Next
                  </button>
                </div>
              </aside>

              <div >
                {activeHistoryItem ? (
                  <>
                    <div >
                      <div>
                        <p >
                          Edit generation
                        </p>
                        <h3 >
                          {activeHistoryItem.entity_name || `${activeHistoryItem.entity_type || "entry"} #${activeHistoryItem.entity_id}`}
                        </h3>
                      </div>
                      <span >
                        {selectedHistoryIds.length || 1} selected
                      </span>
                    </div>

                    <div >
                      <label >
                        <span >
                          AI model
                        </span>
                        <input
                          value={editorModel}
                          onChange={(event) => setEditorModel(event.target.value)}

                        />
                      </label>

                      <label >
                        <span >
                          Temperature
                        </span>
                        <input
                          value={editorTemperature}
                          onChange={(event) => setEditorTemperature(event.target.value)}

                        />
                      </label>
                    </div>

                    <div >
                      <label >
                        <span >
                          Source content
                        </span>
                        <textarea
                          value={editorInputText}
                          onChange={(event) => setEditorInputText(event.target.value)}
                          rows={7}

                        />
                      </label>

                      <label >
                        <span >
                          Prompt setup
                        </span>
                        <textarea
                          value={editorPromptText}
                          onChange={(event) => setEditorPromptText(event.target.value)}
                          rows={7}

                        />
                      </label>

                      <label >
                        <span >
                          Draft content
                        </span>
                        <textarea
                          value={editorOutputText}
                          onChange={(event) => setEditorOutputText(event.target.value)}
                          rows={9}

                        />
                      </label>

                      <label >
                        <span >
                          Revision notes
                        </span>
                        <textarea
                          value={editorRevisionNotes}
                          onChange={(event) => setEditorRevisionNotes(event.target.value)}
                          rows={3}
                          placeholder="Add notes for final review"

                        />
                      </label>
                    </div>

                    <div >
                      <div >
                        <div >
                          Input tokens
                        </div>
                        <div >
                          {activeHistoryItem.input_tokens ?? "n/a"}
                        </div>
                      </div>
                      <div >
                        <div >
                          Output tokens
                        </div>
                        <div >
                          {activeHistoryItem.output_tokens ?? "n/a"}
                        </div>
                      </div>
                    </div>

                    <div >
                      <button
                        type="button"
                        onClick={updateSelectedHistory}
                        disabled={updatingHistory}

                      >
                        {updatingHistory ? <FaSpinner  /> : <FaEdit />}
                        {updatingHistory
                          ? "Updating..."
                          : selectedHistoryIds.length > 1
                            ? "Update selected"
                            : "Save edited content"}
                      </button>
                    </div>
                  </>
                ) : null}
              </div>
            </div>
          </div>
        ) : activeTab === "create" ? (
          <div >
            <div >
              <p >
                Create generation
              </p>
              <h2 >Generate new AI summary</h2>
            </div>

            <div >
              <label >
                <span >Generation type</span>
                <select
                  value={draftType}
                  onChange={(event) => setDraftType(event.target.value)}

                >
                  <option value="product">Product summary</option>
                  <option value="news">News summary</option>
                </select>
              </label>

              <label >
                <span >{draftType === "product" ? "Product" : "Article"}</span>
                <input
                  value={draftTitle}
                  onChange={(event) => setDraftTitle(event.target.value)}
                  placeholder={draftType === "product" ? "Search product name..." : "Search article title..."}

                />
              </label>
            </div>

            <div >
              <label >
                <span >Source content</span>
                <textarea
                  value={draftSourceText}
                  onChange={(event) => setDraftSourceText(event.target.value)}
                  rows={7}
                  placeholder="Paste the source article, product notes, or raw data to summarize..."

                />
              </label>

              <label >
                <span >Prompt</span>
                <textarea
                  value={draftPromptText}
                  onChange={(event) => setDraftPromptText(event.target.value)}
                  rows={5}
                  placeholder="Write the content instruction for Gemini..."

                />
              </label>

              <div >
                <label >
                  <span >Model</span>
                  <select
                    value={model}
                    onChange={(event) => setModel(event.target.value)}

                  >
                    {GEMINI_MODEL_OPTIONS.map((option) => (
                      <option key={option} value={option}>{option}</option>
                    ))}
                  </select>
                </label>

                <label >
                  <span >Temperature</span>
                  <input
                    value={editorTemperature}
                    onChange={(event) => setEditorTemperature(event.target.value)}

                  />
                </label>
              </div>
            </div>

            <div >
              <button
                type="button"

              >
                Cancel
              </button>
              <button
                type="button"

              >
                Generate summary
              </button>
            </div>
          </div>
        ) : (
          <div >
            <div >
              <p >
                Provider configuration
              </p>
              <h2 >Gemini provider</h2>
            </div>

            <form  onSubmit={saveSettings}>
              <div >
                <div >
                  {configured ? <FaCheckCircle  /> : <FaExclamationCircle  />}
                  {configured ? `Connection active: ${apiKeyPreview}` : "API key not configured"}
                </div>
                <p >
                  Secret settings stay isolated from the generation library and are only managed in the provider section.
                </p>
              </div>

              <label >
                <span >API key</span>
                <input
                  type="password"
                  value={apiKey}
                  onChange={(event) => setApiKey(event.target.value)}
                  autoComplete="new-password"
                  placeholder={configured ? "Enter a replacement key" : "Paste Gemini API key"}

                />
              </label>

              <label >
                <span >Model</span>
                <select
                  value={model}
                  onChange={(event) => {
                    const nextModel = event.target.value;
                    setModel(nextModel);
                    if (nextModel !== CUSTOM_MODEL_VALUE) setCustomModel("");
                  }}
                  required

                >
                  {GEMINI_MODEL_OPTIONS.map((modelOption) => (
                    <option key={modelOption} value={modelOption}>{modelOption}</option>
                  ))}
                  <option value={CUSTOM_MODEL_VALUE}>Other model...</option>
                </select>
              </label>

              {model === CUSTOM_MODEL_VALUE ? (
                <label >
                  <span >Custom model</span>
                  <input
                    type="text"
                    value={customModel}
                    onChange={(event) => setCustomModel(event.target.value)}
                    placeholder="Enter custom model name"

                  />
                </label>
              ) : null}

              {updatedAt ? (
                <p >Last updated: {new Date(updatedAt).toLocaleString()}</p>
              ) : null}

              {error ? <p >{error}</p> : null}
              {message ? <p >{message}</p> : null}

              <div >
                <button
                  type="submit"
                  disabled={saving || !(model === CUSTOM_MODEL_VALUE ? customModel : model).trim()}

                >
                  {saving ? <FaSpinner  /> : <FaSave />}
                  {saving ? "Saving..." : "Save configuration"}
                </button>
                <button
                  type="button"
                  onClick={deleteApiKey}
                  disabled={deleting || saving || !configured}

                >
                  {deleting ? <FaSpinner  /> : <FaTrash />}
                  {deleting ? "Deleting..." : "Remove key"}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </section>
  );
}
