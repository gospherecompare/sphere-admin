import React from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import {
  FaBoxOpen,
  FaCamera,
  FaCheckCircle,
  FaChevronRight,
  FaExclamationCircle,
  FaEye,
  FaImage,
  FaInfoCircle,
  FaLink,
  FaMobile,
  FaPercent,
  FaTag,
} from "react-icons/fa";
import {
  getSmartphonePreviewLaunchStatus,
  readSmartphonePreviewState,
} from "../utils/smartphonePreview";
import "./SmartphonePreview.css";

const SPEC_SECTIONS = [
  ["build_design", "Build & Design", FaMobile],
  ["display", "Display", FaEye],
  ["performance", "Performance", FaBoxOpen],
  ["camera", "Camera", FaCamera],
  ["battery", "Battery", FaBoxOpen],
  ["connectivity", "Connectivity", FaLink],
  ["network", "Network", FaTag],
  ["ports", "Ports", FaLink],
  ["audio", "Audio", FaBoxOpen],
  ["multimedia", "Multimedia", FaImage],
];

const STATUS_STYLES = {
  upcoming: "is-upcoming",
  available: "is-available",
  released: "is-released",
  rumored: "is-rumored",
  announced: "is-announced",
};

const isFilled = (value) => {
  if (value === null || value === undefined) return false;
  if (typeof value === "string") return value.trim() !== "";
  if (typeof value === "number") return Number.isFinite(value);
  if (typeof value === "boolean") return true;
  if (Array.isArray(value)) return value.some(isFilled);
  if (typeof value === "object") return Object.values(value).some(isFilled);
  return String(value).trim() !== "";
};

const toTitle = (value) =>
  String(value || "")
    .replace(/[_-]+/g, " ")
    .replace(/\b5g\b/gi, "5G")
    .replace(/\besim\b/gi, "eSIM")
    .replace(/\bwifi\b/gi, "Wi-Fi")
    .replace(/\b\w/g, (c) => c.toUpperCase());

const formatDate = (value) => {
  if (!value) return "";
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime())
    ? String(value)
    : new Intl.DateTimeFormat("en-IN", { dateStyle: "medium" }).format(date);
};

const formatCurrency = (value) => {
  const num = Number(value);
  return Number.isFinite(num) ? `INR ${num.toLocaleString("en-IN")}` : String(value || "");
};

const getImageSrc = (image) => {
  if (!image) return "";
  if (typeof image === "string") return image;
  if (typeof image === "object") return image.secure_url || image.url || image.src || "";
  return String(image);
};

const Field = ({ label, value }) => (
  <div className="admin-smartphone-preview-field">
    <div className="admin-smartphone-preview-field-label">
      {label}
    </div>
    <div className="admin-smartphone-preview-field-value">
      {isFilled(value) ? value : "No data"}
    </div>
  </div>
);

const Section = ({ title, icon: IconComponent, children, subtitle }) => (
  <section className="admin-smartphone-preview-section">
    <div className="admin-smartphone-preview-section-header">
      <div className="admin-smartphone-preview-section-title">
        <div className="admin-smartphone-preview-section-icon">
          {React.createElement(IconComponent, { "aria-hidden": true })}
        </div>
        <div>
          <h2>{title}</h2>
          {subtitle ? <p>{subtitle}</p> : null}
        </div>
      </div>
    </div>
    <div className="admin-smartphone-preview-section-body">{children}</div>
  </section>
);

function SmartphonePreview() {
  const location = useLocation();
  const params = useParams();
  const routeState =
    location.state && typeof location.state === "object"
      ? location.state.previewState
      : null;
  const storedState = readSmartphonePreviewState();
  const previewState = routeState || storedState;

  if (!previewState) {
    return (
      <div className="admin-smartphone-preview admin-smartphone-preview-empty">
        <div className="admin-smartphone-preview-empty-card">
          <div className="admin-smartphone-preview-empty-icon">
            <FaExclamationCircle aria-hidden="true" />
          </div>
          <h1>
            Smartphone preview not found
          </h1>
          <p>
            The preview snapshot is missing or expired. Go back to the create
            form and open Preview again to generate a fresh snapshot.
          </p>
          <div className="admin-smartphone-preview-empty-actions">
            <Link
              to="/products/smartphones/create"
              className="admin-smartphone-preview-action is-primary"
            >
              <FaChevronRight aria-hidden="true" />
              Back to editor
            </Link>
            <Link
              to="/products/smartphones/inventory"
              className="admin-smartphone-preview-action"
            >
              Inventory
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const formData = previewState.formData || {};
  const product = formData.product || {};
  const smartphone = formData.smartphone || {};
  const images = (Array.isArray(formData.images) ? formData.images : [])
    .map(getImageSrc)
    .filter(Boolean);
  const variants = Array.isArray(formData.variants) ? formData.variants : [];
  const colors = Array.isArray(smartphone.colors) ? smartphone.colors : [];
  const launchStatus =
    previewState.launchStatus || getSmartphonePreviewLaunchStatus(formData) || "released";
  const statusStyle = STATUS_STYLES[launchStatus] || STATUS_STYLES.released;
  const title =
    previewState.title ||
    product.name ||
    smartphone.model ||
    smartphone.brand ||
    "Smartphone preview";
  const storeCount = variants.reduce(
    (count, variant) => count + (Array.isArray(variant.stores) ? variant.stores.length : 0),
    0,
  );
  const heroImage = images[0];
  const quickFacts = [
    ["Product name", product.name || "No name set"],
    ["Brand", smartphone.brand || "No brand set"],
    ["Model", smartphone.model || "No model set"],
    ["Launch date", smartphone.launch_date ? formatDate(smartphone.launch_date) : "Not set"],
    ["Publish mode", previewState.publishEnabled ? "Will publish on save" : "Saved as draft"],
    ["Preview slug", previewState.slug || params.slug || "smartphone-preview"],
  ];

  return (
    <div className="admin-smartphone-preview">
      <header className="admin-smartphone-preview-header">
        <div className="admin-smartphone-preview-header-inner">
          <div className="admin-smartphone-preview-heading">
            <div className="admin-smartphone-preview-heading-copy">
              <div className="admin-smartphone-preview-eyebrow">
                <FaMobile aria-hidden="true" />
                Smartphone Preview
              </div>
              <h1>
                {title}
              </h1>
              <p>
                Review the draft before publishing. This page reflects the saved
                snapshot from the create form.
              </p>
              <div className="admin-smartphone-preview-statuses">
                <span className={`admin-smartphone-preview-status ${statusStyle}`}>
                  {toTitle(launchStatus)}
                </span>
                <span className="admin-smartphone-preview-status is-neutral">
                  {previewState.publishEnabled ? "Publish enabled" : "Draft preview"}
                </span>
                {previewState.savedAt ? (
                  <span className="admin-smartphone-preview-status is-neutral">
                    Saved {formatDate(previewState.savedAt)}
                  </span>
                ) : null}
              </div>
            </div>
            <div className="admin-smartphone-preview-header-actions">
              <Link
                to="/products/smartphones/create"
                className="admin-smartphone-preview-action"
              >
                <FaChevronRight aria-hidden="true" />
                Back to editor
              </Link>
              <Link
                to="/products/smartphones/inventory"
                className="admin-smartphone-preview-action is-primary"
              >
                Inventory
              </Link>
            </div>
          </div>
        </div>
      </header>

      <main className="admin-smartphone-preview-main">
        <div className="admin-smartphone-preview-layout">
          <div className="admin-smartphone-preview-content">
            <div className="admin-smartphone-preview-metrics">
              <Field label="Images" value={`${images.length} uploaded`} />
              <Field label="Variants" value={`${variants.length} configured`} />
              <Field label="Colors" value={`${colors.filter((color) => isFilled(color?.name) || isFilled(color?.code)).length} added`} />
              <Field label="Stores" value={`${storeCount} mapped`} />
            </div>

            <Section
              title="Hero preview"
              icon={FaEye}
              subtitle="The primary product card for this smartphone."
            >
              <div className="admin-smartphone-preview-hero-layout">
                <div className="admin-smartphone-preview-media-column">
                  <div className="admin-smartphone-preview-hero-image">
                    {heroImage ? (
                      <img src={heroImage} alt={title} />
                    ) : (
                      <div className="admin-smartphone-preview-image-empty">
                        <div>
                          <FaImage aria-hidden="true" />
                          <p>No hero image available</p>
                        </div>
                      </div>
                    )}
                  </div>
                  {images.length > 1 ? (
                    <div className="admin-smartphone-preview-thumbnails">
                      {images.slice(0, 8).map((src, index) => (
                        <div key={`${src}-${index}`}>
                          <img src={src} alt={`${title} thumbnail ${index + 1}`} />
                        </div>
                      ))}
                    </div>
                  ) : null}
                </div>

                <div className="admin-smartphone-preview-hero-details">
                  <div className="admin-smartphone-preview-subpanel">
                    <div className="admin-smartphone-preview-subpanel-heading">
                      Key facts
                    </div>
                    <div className="admin-smartphone-preview-facts">
                      {quickFacts.map(([label, value]) => (
                        <div key={label} className="admin-smartphone-preview-fact">
                          <div className="admin-smartphone-preview-fact-label">{label}</div>
                          <div className="admin-smartphone-preview-fact-value">
                            {value}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="admin-smartphone-preview-subpanel">
                    <div className="admin-smartphone-preview-subpanel-heading">
                      Colors
                    </div>
                    <div className="admin-smartphone-preview-colors">
                      {colors.length > 0 ? (
                        colors.map((color, index) => {
                          const name = color?.name || `Color ${index + 1}`;
                          const code = color?.code || "#cbd5e1";
                          return (
                            <div key={`${name}-${index}`} className="admin-smartphone-preview-color">
                              <span
                                className="admin-smartphone-preview-color-swatch"
                                style={{ backgroundColor: code }}
                                aria-hidden="true"
                              />
                              <div>
                                <div>{name}</div>
                                <div>{code}</div>
                              </div>
                            </div>
                          );
                        })
                      ) : (
                        <div className="admin-smartphone-preview-muted">
                          No colors were added.
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </Section>

            <Section
              title="Variants and stores"
              icon={FaBoxOpen}
              subtitle="Storage combinations, prices, and store-level offers."
            >
              <div className="admin-smartphone-preview-variants">
                {variants.length > 0 ? (
                  variants.map((variant, index) => {
                    const stores = Array.isArray(variant.stores) ? variant.stores : [];
                    return (
                      <div key={`${variant.ram || "variant"}-${variant.storage || "storage"}-${index}`} className="admin-smartphone-preview-variant">
                        <div className="admin-smartphone-preview-variant-header">
                          <div className="admin-smartphone-preview-variant-heading">
                            <div className="admin-smartphone-preview-overline">
                              Variant #{index + 1}
                            </div>
                            <div className="admin-smartphone-preview-variant-name">
                              {variant.ram || "RAM not set"}
                              {variant.storage ? ` / ${variant.storage}` : ""}
                            </div>
                          </div>
                          <div className="admin-smartphone-preview-variant-badges">
                            <span>
                              RAM {variant.ram || "N/A"}
                            </span>
                            <span>
                              Storage {variant.storage || "N/A"}
                            </span>
                            <span>
                              {variant.base_price ? formatCurrency(variant.base_price) : "No base price"}
                            </span>
                          </div>
                        </div>

                        <div className="admin-smartphone-preview-stores">
                          {stores.length > 0 ? (
                            stores.map((store, storeIndex) => (
                              <div key={`${store.store_name || "store"}-${storeIndex}`} className="admin-smartphone-preview-store">
                                <div className="admin-smartphone-preview-store-header">
                                  <div>
                                    <div className="admin-smartphone-preview-store-name">
                                      {store.store_name || `Store ${storeIndex + 1}`}
                                    </div>
                                    <div className="admin-smartphone-preview-muted">
                                      {store.sale_start_date ? `Sale starts ${formatDate(store.sale_start_date)}` : "No sale start date set"}
                                    </div>
                                  </div>
                                  <div className="admin-smartphone-preview-store-prices">
                                    {isFilled(store.price) ? (
                                      <span>
                                        {formatCurrency(store.price)}
                                      </span>
                                    ) : null}
                                    {isFilled(store.discount) ? (
                                      <span>
                                        <FaPercent aria-hidden="true" />
                                        {store.discount}%
                                      </span>
                                    ) : null}
                                  </div>
                                </div>

                                <div className="admin-smartphone-preview-offers">
                                  {isFilled(store.offers) ? (
                                    <div className="admin-smartphone-preview-offer">
                                      <div className="admin-smartphone-preview-overline">Offers</div>
                                      <div>{store.offers}</div>
                                    </div>
                                  ) : null}
                                  {isFilled(store.offer_text) ? (
                                    <div className="admin-smartphone-preview-offer">
                                      <div className="admin-smartphone-preview-overline">Offer text</div>
                                      <div>{store.offer_text}</div>
                                    </div>
                                  ) : null}
                                  {isFilled(store.url) ? (
                                    <div className="admin-smartphone-preview-offer">
                                      <div className="admin-smartphone-preview-overline">Affiliate URL</div>
                                      <a href={store.url} target="_blank" rel="noreferrer">
                                        {store.url}
                                      </a>
                                    </div>
                                  ) : null}
                                </div>
                              </div>
                            ))
                          ) : (
                            <div className="admin-smartphone-preview-muted">
                              No stores are attached to this variant yet.
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <div className="admin-smartphone-preview-muted">
                    No variants have been configured yet.
                  </div>
                )}
              </div>
            </Section>

            <Section
              title="Technical specifications"
              icon={FaInfoCircle}
              subtitle="Raw section snapshots from the form."
            >
              <div className="admin-smartphone-preview-specifications">
                {SPEC_SECTIONS.map(([key, label, IconComponent]) => {
                  const value = smartphone[key];
                  if (!isFilled(value)) return null;
                  return (
                    <div key={key} className="admin-smartphone-preview-specification">
                      <div className="admin-smartphone-preview-specification-title">
                        <div className="admin-smartphone-preview-specification-icon">
                          {React.createElement(IconComponent, { "aria-hidden": true })}
                        </div>
                        <div>{label}</div>
                      </div>
                      <pre>
                        {JSON.stringify(value, null, 2)}
                      </pre>
                    </div>
                  );
                })}

                {!SPEC_SECTIONS.some(([key]) => isFilled(smartphone[key])) ? (
                  <div className="admin-smartphone-preview-muted">
                    No technical specifications were entered yet.
                  </div>
                ) : null}
              </div>
            </Section>
          </div>

          <aside className="admin-smartphone-preview-sidebar">
            <Section title="Snapshot details" icon={FaInfoCircle} subtitle="Metadata that describes this preview state.">
              <div className="admin-smartphone-preview-sidebar-fields">
                <Field label="Preview title" value={title} />
                <Field label="Preview slug" value={previewState.slug || params.slug || "smartphone-preview"} />
                <Field label="Publish mode" value={previewState.publishEnabled ? "Publish enabled" : "Draft preview"} />
              </div>
            </Section>

            <Section title="Product overview" icon={FaMobile} subtitle="The headline fields from the create form.">
              <div className="admin-smartphone-preview-sidebar-fields">
                {quickFacts.map(([label, value]) => (
                  <Field key={label} label={label} value={value} />
                ))}
              </div>
            </Section>

            <Section title="Next step" icon={FaCheckCircle} subtitle="Use this preview to confirm the draft before submitting.">
              <p className="admin-smartphone-preview-next-step">
                {previewState.publishEnabled
                  ? "This snapshot indicates the product will be published when saved."
                  : "This snapshot is currently marked as a draft and can still be edited before publishing."}
              </p>
              <div className="admin-smartphone-preview-next-actions">
                <Link to="/products/smartphones/create" className="admin-smartphone-preview-action is-primary">
                  <FaChevronRight aria-hidden="true" />
                  Edit again
                </Link>
                <Link to="/products/smartphones/inventory" className="admin-smartphone-preview-action">
                  Inventory
                </Link>
              </div>
            </Section>
          </aside>
        </div>
      </main>
    </div>
  );
}

export default SmartphonePreview;

