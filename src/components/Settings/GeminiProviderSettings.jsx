import React, { useEffect, useState } from "react";
import { FaSave } from "react-icons/fa";
import { buildUrl, getAuthToken } from "../../api";
import AdminWorkspaceTabs from "../Ui/AdminWorkspaceTabs";

const authHeaders = () => {
  const token = getAuthToken();
  return {
    Authorization: token ? `Bearer ${token}` : "",
    "Content-Type": "application/json",
  };
};

export default function GeminiProviderSettings() {
  const [configured, setConfigured] = useState(false);
  const [apiKey, setApiKey] = useState("");
  const [preview, setPreview] = useState("••••••••••••••••••");
  const [model, setModel] = useState("gemini-3.6-flash");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const loadConfig = async () => {
      try {
        const response = await fetch(buildUrl("/api/admin/ai/gemini-config"), {
          headers: authHeaders(),
        });
        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.message || "Failed to load provider settings");
        }

        setConfigured(Boolean(data.configured));
        setModel(data.model || "gemini-3.6-flash");
        setPreview(data.apiKeyPreview || "••••••••••••••••••");
      } catch (error) {
        console.error("Failed to load provider config", error);
      } finally {
        setLoading(false);
      }
    };

    loadConfig();
  }, []);

  const saveSettings = async (event) => {
    event.preventDefault();
    setSaving(true);

    try {
      const response = await fetch(buildUrl("/api/admin/ai/gemini-config"), {
        method: "PUT",
        headers: authHeaders(),
        body: JSON.stringify({
          apiKey,
          model,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || "Failed to save provider settings");
      }
      setConfigured(true);
      setApiKey("");
      setPreview(data.apiKeyPreview || "••••••••••••••••••");
      window.alert("Provider configuration saved.");
    } catch (error) {
      window.alert(error.message || "Failed to save provider settings");
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="admin-gemini-page admin-gemini-provider">
      <div className="admin-gemini-layout">
        {loading ? (
          <>
            <header className="admin-gemini-header">
              <div className="admin-gemini-title-copy">
                <h1>Gemini provider configuration</h1>
                <p className="admin-gemini-description">
                  Manage the provider connection, model defaults and request parameters.
                </p>
              </div>
            </header>
            <AdminWorkspaceTabs group="gemini" />
            <div className="admin-gemini-loading">Loading provider configuration...</div>
          </>
        ) : (
          <form onSubmit={saveSettings} className="admin-gemini-provider__form">
            <header className="admin-gemini-header">
              <div className="admin-gemini-header__inner">
                <div className="admin-gemini-title-copy">
                  <h1>Gemini provider configuration</h1>
                  <p className="admin-gemini-description">
                    Manage the provider connection, model defaults and request parameters.
                  </p>
                </div>
                <button
                  type="submit"
                  disabled={saving}
                  className="admin-gemini-button admin-gemini-button--primary"
                >
                  <FaSave aria-hidden="true" />
                  {saving ? "Saving..." : "Save configuration"}
                </button>
              </div>
            </header>

            <AdminWorkspaceTabs group="gemini" />

            <div className="admin-gemini-provider__settings-layout">
              <nav className="admin-gemini-provider__section-nav" aria-label="Gemini settings">
                <a className="is-active" href="#provider-connection">Provider</a>
                <a href="#model-settings">Models</a>
                <a href="#request-defaults">Limits</a>
                <a href="#security">Security</a>
              </nav>

              <div className="admin-gemini-provider__sections">
                <section
                  className="admin-gemini-provider__card"
                  id="provider-connection"
                  aria-labelledby="provider-connection-title"
                >
                  <div className="admin-gemini-provider__section-heading">
                    <h2
                      className="admin-gemini-provider__section-title"
                      id="provider-connection-title"
                    >
                      Provider connection
                    </h2>
                    <p>Manage these settings.</p>
                  </div>
                  <div className="admin-gemini-provider__fields">
                    <label className="admin-gemini-field">
                      <span>Provider</span>
                      <input
                        className="admin-gemini-input"
                        value="Google Gemini"
                        readOnly
                      />
                    </label>

                    <label
                      className="admin-gemini-field"
                      id="model-settings"
                    >
                      <span>Default model</span>
                      <select
                        value={model}
                        onChange={(event) => setModel(event.target.value)}
                        className="admin-gemini-input"
                      >
                        <option value="gemini-3.6-flash">gemini-3.6-flash</option>
                        <option value="gemini-2.5-flash">gemini-2.5-flash</option>
                        <option value="gemini-2.5-pro">gemini-2.5-pro</option>
                      </select>
                    </label>

                    <label
                      className="admin-gemini-field"
                      id="security"
                    >
                      <span>API key</span>
                      <input
                        type="password"
                        value={apiKey}
                        onChange={(event) => setApiKey(event.target.value)}
                        placeholder={configured ? preview : "Enter Gemini API key"}
                        className="admin-gemini-input"
                        autoComplete="new-password"
                      />
                    </label>

                    <div className="admin-gemini-field">
                      <span>Connection status</span>
                      <span
                        className={`admin-gemini-connection-status ${
                          configured ? "is-connected" : "is-disconnected"
                        }`}
                      >
                        <span className="admin-gemini-connection-status__dot" />
                        {configured ? "Connected" : "Not connected"}
                      </span>
                    </div>
                  </div>
                </section>

                <section
                  className="admin-gemini-provider__card"
                  id="request-defaults"
                  aria-labelledby="request-defaults-title"
                >
                  <div className="admin-gemini-provider__section-heading">
                    <h2
                      className="admin-gemini-provider__section-title"
                      id="request-defaults-title"
                    >
                      Request defaults
                    </h2>
                    <p>Manage these settings.</p>
                  </div>
                  <div className="admin-gemini-provider__fields admin-gemini-provider__defaults">
                    <div className="admin-gemini-field">
                      <span>Temperature</span>
                      <output className="admin-gemini-input" aria-label="Temperature, fixed service default">0.2</output>
                    </div>
                    <div className="admin-gemini-field">
                      <span>Max output tokens</span>
                      <output className="admin-gemini-input" aria-label="Maximum output tokens, provider default">Provider default</output>
                    </div>
                    <div className="admin-gemini-field">
                      <span>Timeout</span>
                      <output className="admin-gemini-input" aria-label="Request timeout">55 seconds</output>
                    </div>
                    <div className="admin-gemini-field">
                      <span>Retry policy</span>
                      <output className="admin-gemini-input" aria-label="Retry policy">No automatic retries</output>
                    </div>
                  </div>
                </section>
              </div>
            </div>
          </form>
        )}
      </div>
    </section>
  );
}
