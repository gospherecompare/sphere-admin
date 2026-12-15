import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  FaLink,
  FaNewspaper,
  FaSave,
  FaSearch,
  FaSpinner,
  FaTimes,
} from "react-icons/fa";
import {
  fetchLinkedNewsForProduct,
  normalizePositiveInteger,
  normalizePositiveIntegerList,
  saveProductNewsLinks,
  searchNewsArticles,
} from "../utils/productNewsLinks";
import "./ProductNewsAssignments.css";
import {
  EditorStatusChip,
  editorGhostButtonClassName,
  editorPrimaryButtonClassName,
} from "./MobileEditorUi";
import { useToast } from "./Ui/ToastProvider";

const FIELD_CLASS =
  "h-11 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-[#345CFF] focus:bg-white focus:ring-0";

const GHOST_BUTTON_CLASS = `${editorGhostButtonClassName} rounded-md border-slate-200 bg-white shadow-none`;
const PRIMARY_BUTTON_CLASS = `${editorPrimaryButtonClassName} rounded-md border-[#4C35F2] bg-[#4C35F2] shadow-none`;

const toArticleRows = (value) => (Array.isArray(value) ? value : []);

const formatDate = (value) => {
  if (!value) return "Not set";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Not set";
  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const getStatusTone = (status) => {
  if (status === "published") return "success";
  return "warning";
};

const ProductNewsAssignments = ({
  productId,
  productLabel = "product",
  selectedArticleIds: controlledSelectedArticleIds,
  onSelectedArticleIdsChange,
}) => {
  const toast = useToast();
  const normalizedProductId = normalizePositiveInteger(productId);
  const isEditMode = Boolean(normalizedProductId);
  const hasControlledSelection = Array.isArray(controlledSelectedArticleIds);
  const normalizedControlledSelection = useMemo(
    () => normalizePositiveIntegerList(controlledSelectedArticleIds),
    [controlledSelectedArticleIds],
  );

  const [linkedArticles, setLinkedArticles] = useState([]);
  const [searchResults, setSearchResults] = useState([]);
  const [internalSelectedArticleIds, setInternalSelectedArticleIds] = useState([]);
  const [articleCache, setArticleCache] = useState({});
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [hasHydratedSelection, setHasHydratedSelection] = useState(false);
  const [isDirty, setIsDirty] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const lastMessageToastRef = useRef("");
  const lastErrorToastRef = useRef("");

  useEffect(() => {
    if (!message) {
      lastMessageToastRef.current = "";
      return;
    }
    if (lastMessageToastRef.current === message) return;
    lastMessageToastRef.current = message;
    toast.success(message, "Articles updated");
  }, [message, toast]);

  useEffect(() => {
    if (!error) {
      lastErrorToastRef.current = "";
      return;
    }
    if (lastErrorToastRef.current === error) return;
    lastErrorToastRef.current = error;
    toast.error(error, "Action failed");
  }, [error, toast]);

  const selectedArticleIds = hasControlledSelection
    ? normalizedControlledSelection
    : internalSelectedArticleIds;

  const mergeArticleCache = (rows = []) => {
    setArticleCache((prev) => {
      const next = { ...prev };
      rows.forEach((row) => {
        const rowId = normalizePositiveInteger(row?.id);
        if (!rowId) return;
        next[rowId] = {
          ...next[rowId],
          ...row,
        };
      });
      return next;
    });
  };

  const updateSelectedArticleIds = (nextValue) => {
    const normalizedIds = normalizePositiveIntegerList(nextValue);
    if (!hasControlledSelection) {
      setInternalSelectedArticleIds(normalizedIds);
    }
    if (typeof onSelectedArticleIdsChange === "function") {
      onSelectedArticleIdsChange(normalizedIds);
    }
  };

  const fetchLinkedNews = async (queryText = "", preserveSelection = false) => {
    setLoading(true);
    setError("");

    try {
      const data = isEditMode
        ? await fetchLinkedNewsForProduct(normalizedProductId, {
            query: queryText,
            limit: 12,
          })
        : await searchNewsArticles({
            query: queryText,
            limit: 12,
            selectedIds: selectedArticleIds,
          });

      const linked = isEditMode ? toArticleRows(data?.linked_articles) : [];
      const results = isEditMode
        ? toArticleRows(data?.search_results)
        : toArticleRows(data?.rows || data?.search_results);

      mergeArticleCache([...linked, ...results]);
      setLinkedArticles(linked);
      setSearchResults(results);

      if (isEditMode && (!preserveSelection || !hasHydratedSelection)) {
        updateSelectedArticleIds(
          linked
            .map((article) => normalizePositiveInteger(article?.id))
            .filter(Boolean),
        );
        setIsDirty(false);
        setHasHydratedSelection(true);
      }

      if (!isEditMode && !hasHydratedSelection) {
        setHasHydratedSelection(true);
      }
    } catch (fetchError) {
      console.error("Fetch linked news error:", fetchError);
      setLinkedArticles([]);
      setSearchResults([]);
      setError(fetchError.message || "Failed to load linked news");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setLinkedArticles([]);
    setSearchResults([]);
    setArticleCache({});
    setHasHydratedSelection(false);
    setIsDirty(false);
    setMessage("");
    setError("");
    if (!hasControlledSelection) {
      setInternalSelectedArticleIds([]);
    }
  }, [hasControlledSelection, normalizedProductId]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      fetchLinkedNews(searchQuery, isEditMode && (isDirty || hasHydratedSelection));
    }, 220);

    return () => window.clearTimeout(timer);
  }, [hasHydratedSelection, isDirty, isEditMode, normalizedProductId, searchQuery]);

  const selectedArticles = useMemo(
    () =>
      selectedArticleIds
        .map((articleId) => articleCache[articleId] || null)
        .filter(Boolean),
    [articleCache, selectedArticleIds],
  );

  const handleSelectToggle = (article) => {
    const articleId = normalizePositiveInteger(article?.id);
    if (!articleId) return;

    mergeArticleCache([article]);
    const nextSelectedIds = selectedArticleIds.includes(articleId)
      ? selectedArticleIds.filter((currentId) => currentId !== articleId)
      : [...selectedArticleIds, articleId];

    updateSelectedArticleIds(nextSelectedIds);
    if (isEditMode) {
      setIsDirty(true);
    }
    setMessage("");
    setError("");
  };

  const handleRemoveArticle = (articleIdToRemove) => {
    const normalizedArticleId = normalizePositiveInteger(articleIdToRemove);
    if (!normalizedArticleId) return;

    updateSelectedArticleIds(
      selectedArticleIds.filter((articleId) => articleId !== normalizedArticleId),
    );
    if (isEditMode) {
      setIsDirty(true);
    }
    setMessage("");
    setError("");
  };

  const handleSave = async () => {
    if (!isEditMode) return;

    setSaving(true);
    setError("");
    setMessage("");

    try {
      const data = await saveProductNewsLinks(
        normalizedProductId,
        selectedArticleIds,
      );

      const nextLinked = toArticleRows(data?.linked_articles);
      mergeArticleCache(nextLinked);
      setLinkedArticles(nextLinked);
      updateSelectedArticleIds(
        nextLinked
          .map((article) => normalizePositiveInteger(article?.id))
          .filter(Boolean),
      );
      setIsDirty(false);
      setMessage(
        data?.message ||
          `Linked news updated for this ${productLabel.toLowerCase()}.`,
      );
    } catch (saveError) {
      console.error("Save linked news error:", saveError);
      setError(saveError.message || "Failed to update linked news");
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="product-news-assignments">
      <div className="product-news-header">
        <div className="product-news-header-copy">
          <div className="product-news-heading">
            <div>
              <FaNewspaper aria-hidden="true" />
              <h2>
                Linked News Articles
              </h2>
            </div>
            <p>
              Search existing news stories and manually align multiple articles
              with this {productLabel.toLowerCase()}.
            </p>
          </div>

          <div className="product-news-actions">
            <span>
              Selected:{" "}
              <span className="product-news-selected-count">
                {selectedArticleIds.length}
              </span>
            </span>
            {isEditMode ? (
              <button
                type="button"
                onClick={handleSave}
                disabled={saving || !isDirty}
                className="product-news-save"
              >
                {saving ? (
                  <FaSpinner aria-hidden="true" />
                ) : (
                  <FaSave aria-hidden="true" />
                )}
                <span>Save Linked News</span>
              </button>
            ) : (
              <span >
                Saved after create
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="product-news-content">
        <div className="product-news-toolbar">
          <div className="product-news-search">
            <FaSearch aria-hidden="true" />
            <input
              type="text"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Search title, slug, primary product, or brand..."
            />
          </div>

          <button
            type="button"
            onClick={() => fetchLinkedNews(searchQuery, isEditMode && isDirty)}
            disabled={loading}
            className="product-news-refresh"
          >
            {loading ? (
              <FaSpinner aria-hidden="true" />
            ) : (
              <FaSearch aria-hidden="true" />
            )}
            <span>Refresh Search</span>
          </button>
        </div>

        {!isEditMode ? (
          <div className="product-news-notice">
            The selected articles will be linked automatically once this{" "}
            {productLabel.toLowerCase()} is created.
          </div>
        ) : null}

        <div className="product-news-columns">
          <div className="product-news-list-panel is-selected">
            <div className="product-news-panel-header">
              <div>
                <FaLink aria-hidden="true" />
                <h3>
                  Selected Articles
                </h3>
              </div>
            </div>
            <div className="product-news-list">
              {selectedArticles.length ? (
                selectedArticles.map((article) => (
                  <article
                    key={`selected-article-${article.id}`}
                    className="product-news-card"
                  >
                    <div className="product-news-card-main">
                      <div className="product-news-card-copy">
                        <p className="product-news-title">
                          {article.title || "Untitled article"}
                        </p>
                        <p className="product-news-slug">
                          {article.slug ? `/${article.slug}` : "No slug"}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveArticle(article.id)}
                        className="product-news-remove"
                        title="Remove from linked news"
                      >
                        <FaTimes aria-hidden="true" />
                      </button>
                    </div>
                    <div className="product-news-badges">
                      <EditorStatusChip
                        label={article.status === "published" ? "Published" : "Draft"}
                        tone={getStatusTone(article.status)}
                      />
                      {article.primary_product_name ? (
                        <EditorStatusChip
                          label={`Primary: ${article.primary_product_name}`}
                          tone="info"

                        />
                      ) : null}
                      {article.linked_product_count ? (
                        <EditorStatusChip
                          label={`${article.linked_product_count} linked products`}
                          tone="neutral"

                        />
                      ) : null}
                    </div>
                    <p className="product-news-updated">
                      Updated {formatDate(article.updated_at || article.published_at)}
                    </p>
                  </article>
                ))
              ) : (
                <div className="product-news-empty">
                  No news articles selected yet. Search on the right and tick the
                  articles you want to align.
                </div>
              )}
            </div>
          </div>

          <div className="product-news-list-panel is-results">
            <div className="product-news-panel-header">
              <h3>
                {searchQuery.trim() ? "Search Results" : "Recent Articles"}
              </h3>
            </div>
            <div className="product-news-list">
              {loading && !searchResults.length ? (
                <div className="product-news-empty">
                  <FaSpinner aria-hidden="true" />
                </div>
              ) : searchResults.length ? (
                searchResults.map((article) => {
                  const articleId = normalizePositiveInteger(article?.id);
                  const isSelected =
                    articleId && selectedArticleIds.includes(articleId);

                  return (
                    <article
                      key={`search-article-${article.id}`}
                      className="product-news-card"
                    >
                      <div className="product-news-card-main">
                        <div className="product-news-card-copy">
                          <p className="product-news-title">
                            {article.title || "Untitled article"}
                          </p>
                          <p className="product-news-slug">
                            {article.slug ? `/${article.slug}` : "No slug"}
                          </p>
                        </div>
                        <label className="product-news-select">
                          <input
                            type="checkbox"
                            checked={Boolean(isSelected)}
                            onChange={() => handleSelectToggle(article)}
                          />
                          <span>{isSelected ? "Selected" : "Select"}</span>
                        </label>
                      </div>
                      <div className="product-news-badges">
                        <EditorStatusChip
                          label={article.status === "published" ? "Published" : "Draft"}
                          tone={getStatusTone(article.status)}
                        />
                        {article.primary_product_name ? (
                          <EditorStatusChip
                            label={`Primary: ${article.primary_product_name}`}
                            tone="neutral"

                          />
                        ) : null}
                        {article.linked_product_count ? (
                          <EditorStatusChip
                            label={`${article.linked_product_count} linked products`}
                            tone="neutral"

                          />
                        ) : null}
                      </div>
                      <p className="product-news-updated">
                        Updated {formatDate(article.updated_at || article.published_at)}
                      </p>
                    </article>
                  );
                })
              ) : (
                <div className="product-news-empty">
                  {searchQuery.trim()
                    ? "No matching news articles were found for this search."
                    : "No recent news articles are available yet."}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default ProductNewsAssignments;
