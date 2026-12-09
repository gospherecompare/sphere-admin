import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  FaCheckCircle,
  FaExclamationCircle,
  FaPlus,
  FaSave,
  FaSpinner,
  FaTimes,
  FaTrash,
} from "react-icons/fa";
import AdminWorkspaceTabs from "../Ui/AdminWorkspaceTabs";
import { buildUrl, getAuthToken } from "../../api";

const DEFAULT_WEIGHTS = {
  performance: 25,
  display: 20,
  camera: 20,
  battery: 15,
  software: 10,
  priceValue: 10,
};

const CATEGORIES = [
  { key: "smartphones", label: "Smartphones" },
  { key: "laptops", label: "Laptops" },
  { key: "tvs", label: "TVs" },
  { key: "audio", label: "Audio" },
];

const DEFAULT_CATEGORY_WEIGHTS = Object.fromEntries(
  CATEGORIES.map(({ key }) => [key, { ...DEFAULT_WEIGHTS }]),
);

const DEFAULT_BEHAVIOR = {
  missingSpecificationHandling: "exclude",
  tieBreakRule: "overall",
};

const WEIGHT_FIELDS = [
  { key: "performance", label: "Performance" },
  { key: "display", label: "Display" },
  { key: "camera", label: "Camera" },
  { key: "battery", label: "Battery" },
  { key: "software", label: "Software" },
  { key: "priceValue", label: "Value for Money" },
];

const toNumber = (value, fallback = 0) => {
  const num = Number(value);
  return Number.isFinite(num) ? num : fallback;
};

const normalizeWeights = (weights) => {
  const source = weights && typeof weights === "object" ? weights : {};
  const hasWeights = WEIGHT_FIELDS.some((field) => source[field.key] != null);
  if (!hasWeights) return { ...DEFAULT_WEIGHTS };

  const normalized = {
    performance: toNumber(source.performance, DEFAULT_WEIGHTS.performance),
    display: toNumber(source.display, DEFAULT_WEIGHTS.display),
    camera: toNumber(source.camera, DEFAULT_WEIGHTS.camera),
    battery: toNumber(source.battery, DEFAULT_WEIGHTS.battery),
    software: toNumber(source.software, DEFAULT_WEIGHTS.software),
    priceValue: toNumber(
      source.priceValue ?? source.price_value,
      DEFAULT_WEIGHTS.priceValue,
    ),
  };
  if (source.software == null) {
    const legacyTotal =
      normalized.performance +
      normalized.display +
      normalized.camera +
      normalized.battery +
      normalized.priceValue;
    if (legacyTotal > 0) {
      const scale = 90 / legacyTotal;
      normalized.performance *= scale;
      normalized.display *= scale;
      normalized.camera *= scale;
      normalized.battery *= scale;
      normalized.priceValue *= scale;
      normalized.software = 10;
    }
  }
  return normalized;
};

const normalizeCategoryWeights = (categoryWeights, fallbackWeights) => {
  const source =
    categoryWeights && typeof categoryWeights === "object"
      ? categoryWeights
      : {};
  return Object.fromEntries(
    CATEGORIES.map(({ key }) => [
      key,
      normalizeWeights(source[key] || fallbackWeights),
    ]),
  );
};

const normalizeBehavior = (behavior) => {
  const source = behavior && typeof behavior === "object" ? behavior : {};
  return {
    missingSpecificationHandling: [
      "exclude",
      "average",
      "zero",
    ].includes(source.missingSpecificationHandling)
      ? source.missingSpecificationHandling
      : DEFAULT_BEHAVIOR.missingSpecificationHandling,
    tieBreakRule: ["overall", "lower_price", "higher_performance"].includes(
      source.tieBreakRule,
    )
      ? source.tieBreakRule
      : DEFAULT_BEHAVIOR.tieBreakRule,
  };
};
const normalizeRules = (rules) => {
  if (!Array.isArray(rules)) return [];
  return rules.map((rule) => ({
    keyword: String(rule?.keyword ?? rule?.match ?? "").trim(),
    score: toNumber(rule?.score, 60),
  }));
};

export default function CompareScoring() {
  const [categoryWeights, setCategoryWeights] = useState(DEFAULT_CATEGORY_WEIGHTS);
  const [selectedCategory, setSelectedCategory] = useState("smartphones");
  const [behavior, setBehavior] = useState(DEFAULT_BEHAVIOR);
  const [chipsetRules, setChipsetRules] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [toasts, setToasts] = useState([]);

  const showToast = useCallback((title, message, type = "success") => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, title, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((toast) => toast.id !== id));
    }, 4000);
  }, []);

  const authHeaders = useCallback(() => {
    const token = getAuthToken();
    return {
      Authorization: token ? `Bearer ${token}` : "",
      "Content-Type": "application/json",
    };
  }, []);

  const loadConfig = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch(buildUrl("/api/admin/compare-scoring"), {
        method: "GET",
        headers: authHeaders(),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();
      const fallbackWeights = normalizeWeights(data?.weights);
      setCategoryWeights(
        normalizeCategoryWeights(data?.category_weights, fallbackWeights),
      );
      setBehavior(normalizeBehavior(data?.behavior));
      setChipsetRules(normalizeRules(data?.chipset_rules));
    } catch (err) {
      setError(
        err?.message
          ? `Failed to load compare scoring settings: ${err.message}`
          : "Failed to load compare scoring settings",
      );
    } finally {
      setLoading(false);
    }
  }, [authHeaders]);

  useEffect(() => {
    loadConfig();
  }, [loadConfig]);

  const weights = categoryWeights[selectedCategory] || DEFAULT_WEIGHTS;
  const totalWeight = useMemo(
    () =>
      WEIGHT_FIELDS.reduce(
        (sum, field) => sum + toNumber(weights[field.key], 0),
        0,
      ),
    [weights],
  );

  const setWeight = (key, value) => {
    setCategoryWeights((prev) => ({
      ...prev,
      [selectedCategory]: {
        ...(prev[selectedCategory] || DEFAULT_WEIGHTS),
        [key]: value,
      },
    }));
  };

  const setRule = (index, patch) => {
    setChipsetRules((prev) =>
      prev.map((rule, ruleIndex) =>
        ruleIndex === index ? { ...rule, ...patch } : rule,
      ),
    );
  };

  const addRule = () => {
    setChipsetRules((prev) => [...prev, { keyword: "", score: 60 }]);
  };

  const deleteRule = (index) => {
    setChipsetRules((prev) => prev.filter((_, ruleIndex) => ruleIndex !== index));
  };

  const saveConfig = async () => {
    if (Math.abs(totalWeight - 100) > 0.11) {
      const message = "Category weights must total 100%.";
      setError(message);
      showToast("Check weights", message, "error");
      return;
    }

    setSaving(true);
    setError("");
    try {
      const payload = {
        weights: categoryWeights.smartphones,
        category_weights: Object.fromEntries(
          CATEGORIES.map(({ key }) => [
            key,
            Object.fromEntries(
              WEIGHT_FIELDS.map(({ key: weightKey }) => [
                weightKey,
                toNumber(
                  categoryWeights[key]?.[weightKey],
                  DEFAULT_WEIGHTS[weightKey],
                ),
              ]),
            ),
          ]),
        ),
        behavior,
        chipset_rules: chipsetRules
          .map((rule) => ({
            keyword: String(rule.keyword || "").trim(),
            score: toNumber(rule.score, 60),
          }))
          .filter((rule) => rule.keyword),
      };

      const response = await fetch(buildUrl("/api/admin/compare-scoring"), {
        method: "PUT",
        headers: authHeaders(),
        body: JSON.stringify(payload),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();
      const fallbackWeights = normalizeWeights(data?.weights);
      setCategoryWeights(
        normalizeCategoryWeights(data?.category_weights, fallbackWeights),
      );
      setBehavior(normalizeBehavior(data?.behavior));
      setChipsetRules(normalizeRules(data?.chipset_rules));
      showToast("Saved", "Compare scoring settings updated", "success");
    } catch (err) {
      const message =
        err?.message || "Unable to save compare scoring settings";
      setError(message);
      showToast("Error", message, "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="admin-reference-screen admin-reference-scoring">
      <div className="admin-reference-toasts">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`admin-reference-toast is-${toast.type}`}
            role="status"
          >
            {toast.type === "success" ? (
              <FaCheckCircle aria-hidden="true" />
            ) : (
              <FaExclamationCircle aria-hidden="true" />
            )}
            <div>
              <p>{toast.title}</p>
              <p>{toast.message}</p>
            </div>
            <button
              type="button"
              onClick={() =>
                setToasts((prev) =>
                  prev.filter((item) => item.id !== toast.id),
                )
              }
              aria-label={`Dismiss ${toast.title.toLowerCase()} notice`}
            >
              <FaTimes aria-hidden="true" />
            </button>
          </div>
        ))}
      </div>

      <section className="admin-reference-heading">
        <div className="admin-reference-heading-copy">
          <h1>Compare scoring rules</h1>
          <p>Configure scoring weights and comparison logic by product category.</p>
        </div>
        <div className="admin-reference-heading-actions">
          <button
            type="button"
            onClick={saveConfig}
            disabled={loading || saving}
            className="admin-action-button is-primary"
          >
            {saving ? <FaSpinner /> : <FaSave />}
            Save scoring rules
          </button>
        </div>
      </section>

      <AdminWorkspaceTabs group="compare" />

      {error ? (
        <div className="admin-reference-scoring-error" role="alert">
          {error}
        </div>
      ) : null}

      <div className="admin-reference-scoring-layout">
        <aside
          className="admin-reference-scoring-categories"
          aria-label="Product categories"
        >
          {CATEGORIES.map((category) => (
            <button
              key={category.key}
              type="button"
              className={
                selectedCategory === category.key ? "is-active" : ""
              }
              aria-pressed={selectedCategory === category.key}
              onClick={() => setSelectedCategory(category.key)}
            >
              {category.label}
            </button>
          ))}
        </aside>

        <div className="admin-reference-scoring-panels">
          <section className="admin-reference-score-card">
            <div className="admin-reference-score-card-heading">
              <div>
                <h2>
                  {CATEGORIES.find(({ key }) => key === selectedCategory)?.label}{" "}
                  score weights
                </h2>
                <p>The total weight must equal 100%.</p>
              </div>
              {Math.abs(totalWeight - 100) > 0.11 ? (
                <span className="admin-reference-score-total is-invalid">
                  Total: {totalWeight.toFixed(1)}%
                </span>
              ) : null}
            </div>
            <div className="admin-reference-score-grid">
              {WEIGHT_FIELDS.map((field) => (
                <label key={field.key}>
                  <span>{field.label}</span>
                  <div className="admin-reference-score-input">
                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="0.1"
                      value={weights[field.key]}
                      onChange={(event) =>
                        setWeight(field.key, event.target.value)
                      }
                      aria-label={`${field.label} weight`}
                    />
                    <span aria-hidden="true">%</span>
                  </div>
                </label>
              ))}
            </div>
          </section>

          <section className="admin-reference-score-card">
            <div className="admin-reference-score-card-heading">
              <div>
                <h2>Scoring behaviour</h2>
                <p>
                  Define how the comparison engine evaluates product attributes.
                </p>
              </div>
            </div>
            <div className="admin-reference-score-behavior-grid">
              <label>
                Missing specification handling
                <select
                  value={behavior.missingSpecificationHandling}
                  onChange={(event) =>
                    setBehavior((prev) => ({
                      ...prev,
                      missingSpecificationHandling: event.target.value,
                    }))
                  }
                >
                  <option value="exclude">Exclude from score</option>
                  <option value="average">Use average score</option>
                  <option value="zero">Score as zero</option>
                </select>
              </label>
              <label>
                Tie-break rule
                <select
                  value={behavior.tieBreakRule}
                  onChange={(event) =>
                    setBehavior((prev) => ({
                      ...prev,
                      tieBreakRule: event.target.value,
                    }))
                  }
                >
                  <option value="overall">Higher overall score</option>
                  <option value="lower_price">Lower price</option>
                  <option value="higher_performance">
                    Higher performance
                  </option>
                </select>
              </label>
            </div>
            <details className="admin-reference-score-advanced">
              <summary>Advanced chipset scoring rules</summary>
              <div className="admin-reference-score-rules">
                {chipsetRules.map((rule, index) => (
                  <div key={`chipset-rule-${index}`}>
                    <input
                      type="text"
                      value={rule.keyword}
                      onChange={(event) =>
                        setRule(index, { keyword: event.target.value })
                      }
                      placeholder="Chipset keyword"
                      aria-label={`Chipset rule ${index + 1} keyword`}
                    />
                    <input
                      type="number"
                      min="0"
                      max="100"
                      value={rule.score}
                      onChange={(event) =>
                        setRule(index, { score: event.target.value })
                      }
                      aria-label={`Chipset rule ${index + 1} score`}
                    />
                    <button
                      type="button"
                      onClick={() => deleteRule(index)}
                      aria-label={`Delete chipset rule ${index + 1}`}
                    >
                      <FaTrash aria-hidden="true" />
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  className="admin-reference-score-add-rule"
                  onClick={addRule}
                >
                  <FaPlus aria-hidden="true" />
                  Add Rule
                </button>
              </div>
            </details>
          </section>
        </div>
      </div>
    </div>
  );
}


