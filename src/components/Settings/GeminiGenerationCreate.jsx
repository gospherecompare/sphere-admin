import React, { useState } from "react";
import { FaMagic } from "react-icons/fa";
import { buildUrl, getAuthToken } from "../../api";
import AdminWorkspaceTabs from "../Ui/AdminWorkspaceTabs";

const DEFAULT_MODEL = "gemini-3.6-flash";
const DRAFT_KEY = "admin:gemini-generation:create:draft";

const readDraft = () => {
  try {
    const raw = window.sessionStorage.getItem(DRAFT_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? parsed
      : {};
  } catch (error) {
    console.error("Failed to restore Gemini generation draft:", error);
    return {};
  }
};

export default function GeminiGenerationCreate() {
  const [initialDraft] = useState(readDraft);
  const [generationName, setGenerationName] = useState(initialDraft.generationName || "");
  const [contentType, setContentType] = useState(initialDraft.contentType || "product");
  const [source, setSource] = useState(
    initialDraft.source ||
      (initialDraft.contentType === "news" ? "news_articles" : "product_catalogue"),
  );
  const [selectedProduct, setSelectedProduct] = useState(initialDraft.selectedProduct || "");
  const [model, setModel] = useState(initialDraft.model || DEFAULT_MODEL);
  const [temperature, setTemperature] = useState(initialDraft.temperature || "0.4");
  const [maxOutputTokens, setMaxOutputTokens] = useState(
    initialDraft.maxOutputTokens || "1200",
  );
  const [outputLanguage, setOutputLanguage] = useState(
    initialDraft.outputLanguage || "English",
  );
  const [sourceContent, setSourceContent] = useState(initialDraft.sourceContent || "");
  const [promptTemplate, setPromptTemplate] = useState(
    initialDraft.promptTemplate ||
      (initialDraft.contentType === "news"
        ? "News article summary"
        : "Product editorial summary"),
  );
  const [prompt, setPrompt] = useState(
    initialDraft.prompt || "Summarise key features using verified source data",
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [draftMessage, setDraftMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  const saveDraft = () => {
    try {
      window.sessionStorage.setItem(
        DRAFT_KEY,
        JSON.stringify({
          generationName,
          contentType,
          source,
          selectedProduct,
          model,
          temperature,
          maxOutputTokens,
          outputLanguage,
          sourceContent,
          promptTemplate,
          prompt,
        }),
      );
      setErrorMessage("");
      setDraftMessage("Draft saved for this browser session.");
    } catch (error) {
      console.error("Failed to save Gemini generation draft:", error);
      setDraftMessage("");
      setErrorMessage("Unable to save this draft in the current browser session.");
    }
  };

  const submit = async (event) => {
    event.preventDefault();
    setIsSubmitting(true);
    setErrorMessage("");
    setDraftMessage("");

    try {
      const token = getAuthToken();
      const response = await fetch(buildUrl("/api/admin/ai/generate"), {
        method: "POST",
        headers: {
          Authorization: token ? `Bearer ${token}` : "",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          generationName,
          contentType,
          selectedProduct,
          source,
          model,
          temperature,
          maxOutputTokens,
          outputLanguage,
          sourceContent,
          promptTemplate,
          prompt,
        }),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.message || "Failed to generate summary");
      }

      window.alert("Summary generated successfully.");
      try {
        window.sessionStorage.removeItem(DRAFT_KEY);
      } catch (draftError) {
        console.error("Failed to clear Gemini generation draft:", draftError);
        window.alert("The summary was generated, but the saved draft could not be cleared.");
      }
      window.location.assign("/settings/gemini");
    } catch (error) {
      setErrorMessage(error.message || "Failed to generate summary");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section className="admin-gemini-page admin-gemini-create">
      <div className="admin-gemini-layout">
        <header className="admin-gemini-header">
          <div className="admin-gemini-header__inner">
            <div className="admin-gemini-title-copy">
              <h1>Create Gemini generation</h1>
              <p className="admin-gemini-description">
                Configure a new AI-assisted content generation job.
              </p>
            </div>
            <div className="admin-gemini-header__actions">
              <button
                type="button"
                onClick={saveDraft}
                disabled={isSubmitting}
                className="admin-gemini-button"
              >
                Save as draft
              </button>
              <button
                type="submit"
                form="gemini-generation-create-form"
                disabled={isSubmitting}
                className="admin-gemini-button admin-gemini-button--primary"
              >
                <FaMagic aria-hidden="true" />
                {isSubmitting ? "Creating..." : "Create generation"}
              </button>
            </div>
          </div>
        </header>

        <AdminWorkspaceTabs group="gemini" />

        {draftMessage && (
          <p className="admin-gemini-create__message" role="status">
            {draftMessage}
          </p>
        )}
        {errorMessage && (
          <p className="admin-gemini-create__message is-error" role="alert">
            {errorMessage}
          </p>
        )}

        <form
          id="gemini-generation-create-form"
          className="admin-gemini-create__form"
          onSubmit={submit}
        >
          <section className="admin-gemini-create__card">
            <header className="admin-gemini-create__card-heading">
              <h2>Generation setup</h2>
              <p>Enter the information for this section.</p>
            </header>
            <div className="admin-gemini-create__fields">
              <label className="admin-gemini-field">
                <span>Generation name *</span>
                <input
                  className="admin-gemini-input"
                  value={generationName}
                  onChange={(event) => setGenerationName(event.target.value)}
                  placeholder="Smartphone launch summary"
                  required
                />
              </label>

              <label className="admin-gemini-field">
                <span>Content type</span>
                <select
                  className="admin-gemini-input"
                  value={contentType}
                  onChange={(event) => {
                    const nextType = event.target.value;
                    setContentType(nextType);
                    setSource(
                      nextType === "product" ? "product_catalogue" : "news_articles",
                    );
                    setPromptTemplate(
                      nextType === "product"
                        ? "Product editorial summary"
                        : "News article summary",
                    );
                  }}
                >
                  <option value="product">Product summary</option>
                  <option value="news">News summary</option>
                </select>
              </label>

              <label className="admin-gemini-field">
                <span>Model</span>
                <select
                  className="admin-gemini-input"
                  value={model}
                  onChange={(event) => setModel(event.target.value)}
                >
                  <option value="gemini-3.6-flash">Gemini model</option>
                  <option value="gemini-2.5-flash">gemini-2.5-flash</option>
                  <option value="gemini-2.5-pro">gemini-2.5-pro</option>
                </select>
              </label>

              <label className="admin-gemini-field">
                <span>Source</span>
                <select
                  className="admin-gemini-input"
                  value={source}
                  onChange={(event) => setSource(event.target.value)}
                >
                  {contentType === "product" ? (
                    <>
                      <option value="product_catalogue">Product catalogue</option>
                      <option value="specific_product">Specific product</option>
                      <option value="manual_content">Manual content</option>
                    </>
                  ) : (
                    <>
                      <option value="news_articles">News articles</option>
                      <option value="specific_article">Specific article</option>
                      <option value="manual_content">Manual content</option>
                    </>
                  )}
                </select>
              </label>

              {source === "specific_product" || source === "specific_article" ? (
                <label className="admin-gemini-field">
                  <span>{contentType === "product" ? "Product" : "Article"}</span>
                  <input
                    className="admin-gemini-input"
                    value={selectedProduct}
                    onChange={(event) => setSelectedProduct(event.target.value)}
                    placeholder={
                      contentType === "product" ? "Search product..." : "Search article..."
                    }
                    required
                  />
                </label>
              ) : null}

              {source === "manual_content" ? (
                <label className="admin-gemini-field admin-gemini-field--wide">
                  <span>Source content</span>
                  <textarea
                    className="admin-gemini-textarea"
                    value={sourceContent}
                    onChange={(event) => setSourceContent(event.target.value)}
                    rows={3}
                    placeholder="Paste the source content to summarize"
                    required
                  />
                </label>
              ) : null}

              <label className="admin-gemini-field">
                <span>Prompt template</span>
                <select
                  className="admin-gemini-input"
                  value={promptTemplate}
                  onChange={(event) => setPromptTemplate(event.target.value)}
                >
                  <option value="Product editorial summary">Product editorial summary</option>
                  <option value="News article summary">News article summary</option>
                </select>
              </label>

              <label className="admin-gemini-field">
                <span>Output language</span>
                <select
                  className="admin-gemini-input"
                  value={outputLanguage}
                  onChange={(event) => setOutputLanguage(event.target.value)}
                >
                  <option>English</option>
                  <option>Hindi</option>
                  <option>French</option>
                  <option>Spanish</option>
                </select>
              </label>

              <label className="admin-gemini-field admin-gemini-field--wide">
                <span>Instructions</span>
                <textarea
                  className="admin-gemini-textarea"
                  value={prompt}
                  onChange={(event) => setPrompt(event.target.value)}
                  rows={3}
                  placeholder="Summarise key features using verified source data"
                />
              </label>
            </div>
          </section>

          <section className="admin-gemini-create__card">
            <header className="admin-gemini-create__card-heading">
              <h2>Generation controls</h2>
              <p>Review settings before running.</p>
            </header>
            <div className="admin-gemini-create__controls">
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
                <span>Maximum output tokens</span>
                <input
                  className="admin-gemini-input"
                  type="number"
                  min="1"
                  value={maxOutputTokens}
                  onChange={(event) => setMaxOutputTokens(event.target.value)}
                />
              </label>
            </div>
          </section>
        </form>
      </div>
    </section>
  );
}
