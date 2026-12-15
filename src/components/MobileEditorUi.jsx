import React, { useEffect, useRef } from "react";
import "./MobileEditorUi.css";

export const editorFieldClassName =
  "h-11 w-full border border-slate-200 bg-[linear-gradient(180deg,#ffffff_0%,#f8fafc_100%)] px-3 text-sm text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-[#345CFF] focus:bg-white focus:ring-0";

export const editorTextareaClassName =
  "w-full border border-slate-200 bg-[linear-gradient(180deg,#ffffff_0%,#f8fafc_100%)] px-3 py-2.5 text-sm text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-[#345CFF] focus:bg-white focus:ring-0";

export const editorSelectClassName = editorFieldClassName;

export const editorGhostButtonClassName =
  "inline-flex h-11 items-center justify-center gap-2 border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60";

export const editorPrimaryButtonClassName =
  "inline-flex h-11 items-center justify-center gap-2 border border-[#345CFF] bg-[#345CFF] px-4 text-sm font-semibold text-white transition hover:bg-[#274eef] disabled:cursor-not-allowed disabled:opacity-60";

export const editorDangerButtonClassName =
  "inline-flex h-11 items-center justify-center gap-2 border border-rose-200 bg-white px-4 text-sm font-semibold text-rose-600 transition hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-60";

export const editorCardClassName = "border border-slate-200 bg-white";
export const editorSectionBodyClassName =
  "px-2 py-3 sm:px-3 sm:py-4 lg:px-4";
export const editorSectionButtonClassName =
  "w-full border-b border-slate-200 px-2 py-3 text-left transition hover:bg-slate-50 sm:px-3 lg:px-4";

export const normalizeScoreValue = (value) => {
  if (value === null || value === undefined || value === "") return null;
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return null;
  return Math.max(0, Math.min(100, Math.round(parsed)));
};

export const formatEditorDate = (value, includeTime = false) => {
  if (!value) return "Not set";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);

  return new Intl.DateTimeFormat("en-IN", includeTime
    ? {
        year: "numeric",
        month: "short",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
      }
    : {
        year: "numeric",
        month: "short",
        day: "2-digit",
      }).format(date);
};

export const resolvePreviewImage = (images = []) => {
  const list = Array.isArray(images) ? images : [];
  for (const image of list) {
    if (!image) continue;
    if (typeof image === "string" && image.trim()) return image;
    if (typeof image === "object") {
      if (image.secure_url) return image.secure_url;
      if (image.url) return image.url;
      if (image.src) return image.src;
    }
  }
  return "";
};

export const summarizeVariants = (variants = []) => {
  const list = Array.isArray(variants) ? variants : [];
  const first = list[0] || {};
  const primaryBits = [first.ram, first.storage].filter(Boolean);
  const storeCount = list.reduce((count, variant) => {
    const stores = Array.isArray(variant?.stores)
      ? variant.stores
      : Array.isArray(variant?.store_prices)
        ? variant.store_prices
        : [];
    return count + stores.length;
  }, 0);

  return {
    primary: primaryBits.length ? primaryBits.join(" / ") : "No variant added",
    variantCount: list.length,
    storeCount,
  };
};

export function EditorStatusChip({ label, tone = "neutral", className = "" }) {
  return (
    <span
      className={`mobile-editor-status-chip ${className}`.trim()}
      data-tone={tone}
    >
      {label}
    </span>
  );
}

export function EditorTabBar({ tabs, activeTab, onSelect }) {
  return (
    <nav className="mobile-editor-tabbar" aria-label="Product editor sections">
      <div className="mobile-editor-tablist" role="tablist">
        {tabs.map((tab) => {
          const active = activeTab === tab.id;
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelect(tab.id)}
              className={`mobile-editor-tab${active ? " is-active" : ""}`}
              role="tab"
              aria-selected={active}
            >
              {Icon ? <Icon aria-hidden="true" /> : null}
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}

export function EditorSpecTabs({ tabs, activeTab, onSelect }) {
  return (
    <div className="mobile-editor-spec-tabs">
      <div className="mobile-editor-spec-tablist" role="tablist">
        {tabs.map((tab) => {
          const active = activeTab === tab.id;
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelect(tab.id)}
              className={`mobile-editor-spec-tab${active ? " is-active" : ""}`}
              role="tab"
              aria-selected={active}
            >
              {Icon ? <Icon aria-hidden="true" /> : null}
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function MobileEditorHeader({
  title,
  description,
  actions,
  className = "",
}) {
  return (
    <header className={`mobile-editor-header ${className}`.trim()}>
      <div className="mobile-editor-heading-copy">
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      <div className="mobile-editor-header-actions">{actions}</div>
    </header>
  );
}

const SMARTPHONE_TOOLS = [
  ["inventory", "Inventory", "/products/smartphones/inventory"],
  ["create", "Create Product", "/products/smartphones/create"],
  ["upcoming", "Upcoming", "/products/smartphones/upcoming"],
  ["import", "Import / Export", "/products/smartphones/inventory"],
  ["merchant", "Merchant Sync", "/merchant-product-sync"],
  ["ratings", "Ratings", "/smartphonesrating"],
  ["publish", "Publish Status", "/reports/productpublishstatus"],
];

export function MobileEditorToolsNav({ navigate, activeTab = "" }) {
  return (
    <nav className="mobile-editor-tools-nav" aria-label="Smartphone tools">
      {SMARTPHONE_TOOLS.map(([id, label, path]) => {
        const active = activeTab === id;
        return (
          <button
            key={id}
            type="button"
            className={active ? "is-active" : ""}
            aria-current={active ? "page" : undefined}
            onClick={() => {
              if (!active) navigate(path);
            }}
          >
            {label}
          </button>
        );
      })}
    </nav>
  );
}

export function EditorStepper({
  steps,
  activeStep,
  onSelect,
  ariaLabel = "Product editing steps",
}) {
  const stepperRef = useRef(null);
  const activeIndex = steps.findIndex((step) => step.id === activeStep);

  useEffect(() => {
    if (!window.matchMedia("(max-width: 680px)").matches) return;

    const activeTab = stepperRef.current?.querySelector(
      ".mobile-editor-step.is-active",
    );
    activeTab?.scrollIntoView({
      behavior: "smooth",
      block: "nearest",
      inline: "nearest",
    });
  }, [activeStep]);

  return (
    <nav
      className="mobile-editor-stepper"
      aria-label={ariaLabel}
      ref={stepperRef}
    >
      {steps.map((step, index) => {
        const complete = index < activeIndex;
        const active = step.id === activeStep;
        return (
          <button
            key={step.id}
            type="button"
            className={`mobile-editor-step${active ? " is-active" : ""}${complete ? " is-complete" : ""}`}
            onClick={() => onSelect(step.id)}
            aria-current={active ? "step" : undefined}
          >
            <span className="mobile-editor-step-marker">
              {complete ? "✓" : index + 1}
            </span>
            <span>{step.label}</span>
          </button>
        );
      })}
    </nav>
  );
}

export function EditorSidebarCard({
  title,
  description,
  actionLabel,
  onAction,
  actionDisabled = false,
  children,
  footer,
  className = "",
}) {
  return (
    <section className={`mobile-editor-sidebar-card ${className}`.trim()}>
      <div className="mobile-editor-sidebar-heading">
        <div>
          <h2>{title}</h2>
          {description ? <p>{description}</p> : null}
        </div>
        {actionLabel ? (
          <button
            type="button"
            onClick={onAction}
            disabled={actionDisabled}
            className="mobile-editor-sidebar-heading-action"
          >
            {actionLabel}
          </button>
        ) : null}
      </div>
      <div className="mobile-editor-sidebar-body">{children}</div>
      {footer ? (
        <div className="mobile-editor-sidebar-footer">{footer}</div>
      ) : null}
    </section>
  );
}

export function EditorSidebarRow({ label, value, valueClassName = "" }) {
  return (
    <div className="mobile-editor-sidebar-row">
      <p>{label}</p>
      <div className={`mobile-editor-sidebar-value ${valueClassName}`.trim()}>
        {value}
      </div>
    </div>
  );
}

export function EditorScorePill({ label, value, tone = "slate" }) {
  return (
    <div className="mobile-editor-score-pill" data-tone={tone}>
      <p>{label}</p>
      <span>
        {value}
      </span>
    </div>
  );
}
