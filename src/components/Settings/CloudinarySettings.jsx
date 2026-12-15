import React, { useCallback, useEffect, useState } from "react";
import { FaKey, FaSave, FaSpinner } from "react-icons/fa";
import { buildUrl, getAuthToken } from "../../api";
import AdminWorkspaceTabs from "../Ui/AdminWorkspaceTabs";

const initialConfig = {
  cloud_name: "",
  upload_preset: "",
  laptop_preset: "sphere_laptop",
  appliance_preset: "sphere_appliance",
  brands_preset: "sphere_brands",
  networking_preset: "sphere_networking",
  banners_preset: "sphere_banners",
};

const CLOUDINARY_SECTIONS = [
  ["cloudinary-account", "Account"],
  ["cloudinary-presets", "Upload presets"],
  ["cloudinary-credentials", "API credentials"],
];

const authHeaders = () => {
  const token = getAuthToken();
  return {
    Authorization: token ? `Bearer ${token}` : "",
    "Content-Type": "application/json",
  };
};

export default function CloudinarySettings() {
  const [config, setConfig] = useState(initialConfig);
  const [apiKey, setApiKey] = useState("");
  const [apiSecret, setApiSecret] = useState("");
  const [apiKeyConfigured, setApiKeyConfigured] = useState(false);
  const [apiSecretConfigured, setApiSecretConfigured] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [activeSection, setActiveSection] = useState("cloudinary-account");

  const loadSettings = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch(
        buildUrl("/api/admin/cloudinary/config"),
        { headers: authHeaders() },
      );
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.message || "Failed to load Cloudinary settings.");
      }

      setConfig({
        cloud_name: data.cloud_name || "",
        upload_preset: data.upload_preset || "",
        laptop_preset: data.laptop_preset || initialConfig.laptop_preset,
        appliance_preset:
          data.appliance_preset || initialConfig.appliance_preset,
        brands_preset: data.brands_preset || initialConfig.brands_preset,
        networking_preset:
          data.networking_preset || initialConfig.networking_preset,
        banners_preset: data.banners_preset || initialConfig.banners_preset,
      });
      setApiKeyConfigured(Boolean(data.api_key_preview));
      setApiSecretConfigured(Boolean(data.api_secret_configured));
    } catch (loadError) {
      console.error("Failed to load Cloudinary settings:", loadError);
      setError(loadError.message || "Failed to load Cloudinary settings.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  const updateConfig = (field) => (event) => {
    setConfig((previous) => ({
      ...previous,
      [field]: event.target.value,
    }));
  };

  const handleTabKeyDown = (event) => {
    const tabs = Array.from(
      event.currentTarget.parentElement.querySelectorAll('[role="tab"]'),
    );
    const currentIndex = tabs.indexOf(event.currentTarget);
    let nextIndex = currentIndex;

    if (event.key === "ArrowRight") {
      nextIndex = (currentIndex + 1) % tabs.length;
    } else if (event.key === "ArrowLeft") {
      nextIndex = (currentIndex - 1 + tabs.length) % tabs.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = tabs.length - 1;
    } else {
      return;
    }

    event.preventDefault();
    tabs[nextIndex].focus();
    tabs[nextIndex].click();
  };

  const saveSettings = async (event) => {
    event.preventDefault();
    if (!config.cloud_name.trim() || !config.upload_preset.trim()) {
      setActiveSection("cloudinary-account");
      setError("Cloud name and default upload preset are required.");
      return;
    }

    setSaving(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch(
        buildUrl("/api/admin/cloudinary/config"),
        {
          method: "PUT",
          headers: authHeaders(),
          body: JSON.stringify({
            ...config,
            api_key: apiKey,
            api_secret: apiSecret,
          }),
        },
      );
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.message || "Failed to save Cloudinary settings.");
      }

      setApiKey("");
      setApiSecret("");
      setMessage(data.message || "Cloudinary settings saved.");
      await loadSettings();
    } catch (saveError) {
      console.error("Failed to save Cloudinary settings:", saveError);
      setError(saveError.message || "Failed to save Cloudinary settings.");
    } finally {
      setSaving(false);
    }
  };

  const configured = Boolean(config.cloud_name && config.upload_preset);

  return (
    <section className="admin-gemini-page admin-gemini-provider admin-cloudinary-settings">
      <div className="admin-gemini-layout">
        <form onSubmit={saveSettings} className="admin-gemini-provider__form">
          <header className="admin-gemini-header admin-gemini-header__inner">
            <div className="admin-gemini-title-copy">
              <h1>Cloudinary configuration</h1>
              <p className="admin-gemini-description">
                Manage the Cloudinary account, upload presets, and server-side
                credentials.
              </p>
            </div>
            <button
              type="submit"
              disabled={loading || saving}
              className="admin-gemini-button admin-gemini-button--primary"
            >
              {saving ? <FaSpinner className="spin" aria-hidden="true" /> : <FaSave aria-hidden="true" />}
              {saving ? "Saving..." : "Save configuration"}
            </button>
          </header>

          <AdminWorkspaceTabs group="gemini" />

          {error && (
            <div className="admin-cloudinary-settings__notice is-error" role="alert">
              <p>{error}</p>
              {!loading && (
                <button
                  type="button"
                  className="admin-gemini-button"
                  onClick={loadSettings}
                >
                  Retry
                </button>
              )}
            </div>
          )}
          {message && (
            <div
              className="admin-cloudinary-settings__notice is-success"
              role="status"
            >
              {message}
            </div>
          )}

          {loading ? (
            <div className="admin-gemini-loading" role="status">
              <FaSpinner className="spin" aria-hidden="true" />
              Loading Cloudinary settings...
            </div>
          ) : (
            <div className="admin-gemini-provider__settings-layout">
              <nav
                className="admin-cloudinary-settings__section-tabs"
                role="tablist"
                aria-orientation="horizontal"
                aria-label="Cloudinary settings sections"
              >
                {CLOUDINARY_SECTIONS.map(([section, label]) => (
                  <button
                    key={section}
                    type="button"
                    role="tab"
                    id={`cloudinary-tab-${section}`}
                    aria-controls={section}
                    aria-selected={activeSection === section}
                    tabIndex={activeSection === section ? 0 : -1}
                    className={`admin-cloudinary-settings__section-tab${
                      activeSection === section ? " is-active" : ""
                    }`}
                    onClick={() => setActiveSection(section)}
                    onKeyDown={handleTabKeyDown}
                  >
                    {label}
                  </button>
                ))}
              </nav>

              <div className="admin-gemini-provider__sections">
                <section
                  className="admin-gemini-provider__card"
                  id="cloudinary-account"
                  role="tabpanel"
                  tabIndex={0}
                  aria-labelledby="cloudinary-tab-cloudinary-account"
                  hidden={activeSection !== "cloudinary-account"}
                >
                  <div className="admin-gemini-provider__section-heading">
                    <h2
                      className="admin-gemini-provider__section-title"
                      id="cloudinary-account-title"
                    >
                      Cloudinary account
                    </h2>
                    <p>
                      These settings are stored on the server and used by image
                      uploads.
                    </p>
                  </div>
                  <div className="admin-gemini-provider__fields">
                    <label className="admin-gemini-field">
                      <span>Cloud name</span>
                      <input
                        className="admin-gemini-input"
                        value={config.cloud_name}
                        onChange={updateConfig("cloud_name")}
                        autoComplete="off"
                      />
                    </label>
                    <label className="admin-gemini-field">
                      <span>Smartphone and default upload preset</span>
                      <input
                        className="admin-gemini-input"
                        value={config.upload_preset}
                        onChange={updateConfig("upload_preset")}
                        autoComplete="off"
                      />
                    </label>
                    <div className="admin-gemini-field">
                      <span>Configuration status</span>
                      <span
                        className={`admin-gemini-connection-status ${
                          configured ? "is-connected" : "is-disconnected"
                        }`}
                      >
                        <span className="admin-gemini-connection-status__dot" />
                        {configured ? "Required settings present" : "Incomplete"}
                      </span>
                    </div>
                  </div>
                </section>

                <section
                  className="admin-gemini-provider__card"
                  id="cloudinary-presets"
                  role="tabpanel"
                  tabIndex={0}
                  aria-labelledby="cloudinary-tab-cloudinary-presets"
                  hidden={activeSection !== "cloudinary-presets"}
                >
                  <div className="admin-gemini-provider__section-heading">
                    <h2
                      className="admin-gemini-provider__section-title"
                      id="cloudinary-presets-title"
                    >
                      Upload presets
                    </h2>
                    <p>
                      Set the unsigned upload preset used by each admin image
                      workflow.
                    </p>
                  </div>
                  <div className="admin-gemini-provider__fields">
                    {[
                      ["laptop_preset", "Laptops"],
                      ["appliance_preset", "TVs and appliances"],
                      ["brands_preset", "Brands"],
                      ["networking_preset", "Networking"],
                      ["banners_preset", "Banners"],
                    ].map(([field, label]) => (
                      <label className="admin-gemini-field" key={field}>
                        <span>{label}</span>
                        <input
                          className="admin-gemini-input"
                          value={config[field]}
                          onChange={updateConfig(field)}
                          autoComplete="off"
                        />
                      </label>
                    ))}
                  </div>
                </section>

                <section
                  className="admin-gemini-provider__card"
                  id="cloudinary-credentials"
                  role="tabpanel"
                  tabIndex={0}
                  aria-labelledby="cloudinary-tab-cloudinary-credentials"
                  hidden={activeSection !== "cloudinary-credentials"}
                >
                  <div className="admin-gemini-provider__section-heading">
                    <h2
                      className="admin-gemini-provider__section-title"
                      id="cloudinary-credentials-title"
                    >
                      API credentials
                    </h2>
                    <p>
                      Credentials are write-only here. Leave a field blank to
                      keep its saved value; the full secret is never returned
                      to the browser.
                    </p>
                  </div>
                  <div className="admin-gemini-provider__fields">
                    <label className="admin-gemini-field">
                      <span>API key</span>
                      <input
                        className="admin-gemini-input"
                        type="password"
                        value={apiKey}
                        onChange={(event) => setApiKey(event.target.value)}
                        placeholder={
                          apiKeyConfigured
                            ? "Saved; leave blank to keep current key"
                            : "Enter API key"
                        }
                        autoComplete="new-password"
                      />
                    </label>
                    <label className="admin-gemini-field">
                      <span>API secret</span>
                      <input
                        className="admin-gemini-input"
                        type="password"
                        value={apiSecret}
                        onChange={(event) => setApiSecret(event.target.value)}
                        placeholder={
                          apiSecretConfigured
                            ? "Saved; leave blank to keep current secret"
                            : "Enter API secret"
                        }
                        autoComplete="new-password"
                      />
                    </label>
                    <div className="admin-gemini-field">
                      <span>API secret status</span>
                      <span
                        className={`admin-gemini-connection-status ${
                          apiSecretConfigured
                            ? "is-connected"
                            : "is-disconnected"
                        }`}
                      >
                        <span className="admin-gemini-connection-status__dot" />
                        {apiSecretConfigured ? "Configured" : "Not configured"}
                      </span>
                    </div>
                    <div className="admin-gemini-field">
                      <span>API key status</span>
                      <span
                        className={`admin-gemini-connection-status ${
                          apiKeyConfigured
                            ? "is-connected"
                            : "is-disconnected"
                        }`}
                      >
                        <span className="admin-gemini-connection-status__dot" />
                        {apiKeyConfigured ? "Configured" : "Not configured"}
                      </span>
                    </div>
                    <div className="admin-gemini-field admin-cloudinary-settings__credential-note">
                      <span>
                        <FaKey aria-hidden="true" /> Used by server-side image
                        deletion.
                      </span>
                    </div>
                  </div>
                </section>
              </div>
            </div>
          )}
        </form>
      </div>
    </section>
  );
}
