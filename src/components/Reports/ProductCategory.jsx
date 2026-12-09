import React, { useEffect, useMemo, useState } from "react";
import CountUp from "react-countup";
import {
  FaChartPie,
  FaDownload,
  FaExclamationCircle,
  FaLaptop,
  FaLayerGroup,
  FaMobileAlt,
  FaNetworkWired,
  FaSearch,
  FaSpinner,
  FaTv,
} from "react-icons/fa";
import { buildUrl, getAuthToken } from "../../api";
import AdminWorkspaceTabs from "../Ui/AdminWorkspaceTabs";
import CommonTable from "../Ui/CommonTable";
import "./ProductCategory.css";

const PAGE_SIZE = 5;

const TYPE_META = {
  smartphone: {
    label: "Smartphones",
    icon: FaMobileAlt,
  },
  laptop: {
    label: "Laptops",
    icon: FaLaptop,
  },
  tv: {
    label: "TVs",
    icon: FaTv,
  },
  homeappliance: {
    label: "Home Appliances",
    icon: FaTv,
  },
  home_appliance: {
    label: "Home Appliances",
    icon: FaTv,
  },
  network: {
    label: "Networking",
    icon: FaNetworkWired,
  },
  networking: {
    label: "Networking",
    icon: FaNetworkWired,
  },
};

const formatCount = (value) =>
  Number(value || 0).toLocaleString("en-US", {
    maximumFractionDigits: 0,
  });

const normalizeRegistryCategory = (row = {}) => {
  const type = String(row.product_type || row.type || "")
    .trim()
    .toLowerCase();

  return {
    id:
      row.id ||
      row.category_id ||
      `${type || "unknown"}-${String(row.name || "category").toLowerCase()}`,
    name: String(row.name || "").trim() || "Untitled category",
    product_type: type || "smartphone",
    description: String(row.description || "").trim(),
    created_at: row.created_at || row.updated_at || "",
  };
};

const normalizeReportBucket = (row = {}) => ({
  category: String(row.category || "").trim() || "Uncategorized",
  count: Number(row.count || 0) || 0,
});

const normalizeTotalRow = (row = {}) => {
  const type = String(row.product_type || "")
    .trim()
    .toLowerCase();

  return {
    product_type: type || "unknown",
    count: Number(row.count || 0) || 0,
  };
};

const normalizeCategoryKey = (name) =>
  String(name || "").trim().toLowerCase();

const getTypeMeta = (type) =>
  TYPE_META[String(type || "").trim().toLowerCase()] || {
    label: type || "Other",
    icon: FaLayerGroup,
  };

const EmptyState = ({ label }) => (
  <div className="admin-product-category-empty">
    {label}
  </div>
);

const ProductCategoryReport = () => {
  const [registryCategories, setRegistryCategories] = useState([]);
  const [categoryBuckets, setCategoryBuckets] = useState([]);
  const [productTypeTotals, setProductTypeTotals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [page, setPage] = useState(1);

  const authHeaders = useMemo(() => {
    const token = getAuthToken();
    return token ? { Authorization: `Bearer ${token}` } : {};
  }, []);

  useEffect(() => {
    let active = true;

    const loadReport = async () => {
      if (!active) return;
      setLoading(true);
      setError("");

      try {
        const [categoriesResponse, reportResponse] = await Promise.all([
          fetch(buildUrl("/api/categories"), {
            headers: authHeaders,
          }),
          fetch(buildUrl("/api/reports/products-by-category"), {
            headers: authHeaders,
          }),
        ]);

        const categoriesData = await categoriesResponse.json().catch(() => ({}));
        const reportData = await reportResponse.json().catch(() => ({}));

        if (!categoriesResponse.ok) {
          throw new Error(
            categoriesData?.message || "Failed to load category registry",
          );
        }

        if (!reportResponse.ok) {
          throw new Error(
            reportData?.message || "Failed to load category report",
          );
        }

        if (!active) return;

        const registryRows = Array.isArray(categoriesData)
          ? categoriesData
          : Array.isArray(categoriesData?.categories)
            ? categoriesData.categories
            : [];

        setRegistryCategories(
          registryRows.map(normalizeRegistryCategory).sort((left, right) =>
            left.name.localeCompare(right.name),
          ),
        );
        setCategoryBuckets(
          Array.isArray(reportData?.categories)
            ? reportData.categories.map(normalizeReportBucket)
            : [],
        );
        setProductTypeTotals(
          Array.isArray(reportData?.totals)
            ? reportData.totals.map(normalizeTotalRow)
            : [],
        );
      } catch (requestError) {
        if (!active) return;
        setError(requestError?.message || "Failed to load product category report");
        setRegistryCategories([]);
        setCategoryBuckets([]);
        setProductTypeTotals([]);
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    loadReport();

    return () => {
      active = false;
    };
  }, [authHeaders]);

  const totalTrackedProducts = useMemo(
    () => productTypeTotals.reduce((sum, row) => sum + Number(row.count || 0), 0),
    [productTypeTotals],
  );

  const smartphoneProductCount = useMemo(
    () => categoryBuckets.reduce((sum, bucket) => sum + bucket.count, 0),
    [categoryBuckets],
  );
  const uncategorizedCount = useMemo(
    () =>
      categoryBuckets.find(
        (bucket) => normalizeCategoryKey(bucket.category) === "uncategorized",
      )?.count || 0,
    [categoryBuckets],
  );
  const categoryCoverage =
    smartphoneProductCount > 0
      ? ((smartphoneProductCount - uncategorizedCount) / smartphoneProductCount) *
        100
      : 0;

  const categoryRows = useMemo(() => {
    const rowsByName = new Map();
    const bucketByName = new Map(
      categoryBuckets.map((bucket) => [
        normalizeCategoryKey(bucket.category),
        bucket.count,
      ]),
    );

    registryCategories
      .filter((category) => category.product_type === "smartphone")
      .forEach((category) => {
        const key = normalizeCategoryKey(category.name);
        rowsByName.set(key, {
          id: category.id,
          name: category.name,
          product_type: category.product_type,
          products: bucketByName.get(key) || 0,
          description: category.description,
        });
      });

    categoryBuckets.forEach((bucket) => {
      const key = normalizeCategoryKey(bucket.category);
      const existing = rowsByName.get(key);
      rowsByName.set(key, {
        id: existing?.id || `report-${key}`,
        name: bucket.category,
        product_type: existing?.product_type || "smartphone",
        products: bucket.count,
        description: existing?.description || "",
      });
    });

    return [...rowsByName.values()]
      .map((row) => ({
        ...row,
        coverage:
          smartphoneProductCount > 0
            ? (row.products / smartphoneProductCount) * 100
            : 0,
      }))
      .sort((left, right) => right.products - left.products || left.name.localeCompare(right.name));
  }, [categoryBuckets, registryCategories, smartphoneProductCount]);
  const maxCategoryCount = Math.max(
    1,
    ...categoryBuckets.map((bucket) => bucket.count),
  );

  const summaryCards = [
    {
      label: "Total products",
      value: totalTrackedProducts,
      tone: "blue",
      hint: "Across all product types",
      icon: FaChartPie,
    },
    {
      label: "Categories",
      value: registryCategories.length,
      tone: "green",
      hint: "Available in the category registry",
      icon: FaLayerGroup,
    },
    {
      label: "Data coverage",
      value: categoryCoverage,
      suffix: "%",
      decimals: 1,
      tone: "amber",
      hint: "Smartphone products assigned a category",
      icon: FaMobileAlt,
    },
    {
      label: "Uncategorized",
      value: uncategorizedCount,
      tone: "violet",
      hint: "Smartphone products without a category",
      icon: FaExclamationCircle,
    },
  ];

  const filteredRows = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return categoryRows.filter((row) => {
      const matchesCategory =
        selectedCategory === "all" || row.name === selectedCategory;
      const matchesQuery =
        !normalizedQuery ||
        `${row.name} ${row.product_type} ${row.description}`
          .toLowerCase()
          .includes(normalizedQuery);
      return matchesCategory && matchesQuery;
    });
  }, [categoryRows, query, selectedCategory]);

  const pageCount = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const pageRows = filteredRows.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE,
  );
  const firstVisibleRow = filteredRows.length
    ? (currentPage - 1) * PAGE_SIZE + 1
    : 0;
  const lastVisibleRow = Math.min(currentPage * PAGE_SIZE, filteredRows.length);

  const exportReport = () => {
    const headers = ["Category", "Products", "Product type", "Coverage", "Description"];
    const csvValue = (value) => {
      const text = String(value ?? "");
      const safeText = /^[\t\r=+\-@]/.test(text) ? `'${text}` : text;
      return `"${safeText.replace(/"/g, '""')}"`;
    };
    const rows = filteredRows.map((row) => [
      row.name,
      row.products,
      getTypeMeta(row.product_type).label,
      `${row.coverage.toFixed(1)}%`,
      row.description,
    ]);
    const csv = [headers, ...rows]
      .map((row) => row.map(csvValue).join(","))
      .join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const downloadLink = document.createElement("a");
    downloadLink.href = url;
    downloadLink.download = "product-category-report.csv";
    document.body.appendChild(downloadLink);
    downloadLink.click();
    downloadLink.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
  };

  return (
    <div className="admin-reference-screen admin-product-category-report">
      <AdminWorkspaceTabs group="reports" />

      <header className="admin-reference-heading admin-product-category-heading">
        <div>
          <h1>Product category report</h1>
          <p>Understand catalogue distribution and category coverage.</p>
        </div>
        <button
          className="admin-action-button admin-product-category-export"
          type="button"
          onClick={exportReport}
          disabled={loading || filteredRows.length === 0}
        >
          <FaDownload aria-hidden="true" />
          Export report
        </button>
      </header>

      {error ? (
        <div className="admin-reference-error" role="alert">
          <FaExclamationCircle aria-hidden="true" />
          <div>
            <strong>Unable to load the category report</strong>
            <p>{error}</p>
          </div>
        </div>
      ) : null}

      <section className="admin-product-category-metrics" aria-label="Category report summary">
        {summaryCards.map(({ label, value, hint, tone, icon, suffix, decimals }) => (
          <article
            className="admin-surface-card admin-product-category-metric"
            key={label}
          >
            <span
              className={`admin-product-category-metric__icon admin-product-category-metric__icon--${tone}`}
              aria-hidden="true"
            >
              {React.createElement(icon, { "aria-hidden": true })}
            </span>
            <div className="admin-product-category-metric__content">
              <span className="admin-product-category-metric__label">{label}</span>
              <strong className="admin-product-category-metric__value">
                <CountUp
                  end={Number(value || 0)}
                  duration={1.1}
                  separator=","
                  decimals={decimals || 0}
                  suffix={suffix || ""}
                />
              </strong>
              <span className="admin-product-category-metric__hint">{hint}</span>
            </div>
          </article>
        ))}
      </section>

      <section className="admin-product-category-charts" aria-label="Product distribution">
        <article className="admin-surface-card admin-product-category-panel">
          <header className="admin-product-category-panel__heading">
            <div>
              <h2>Products by type</h2>
              <p>Current product totals across device families.</p>
            </div>
            <span className="admin-product-category-panel__badge">By type</span>
          </header>
          <div className="admin-product-category-panel__body">
            {loading ? (
              <EmptyState label="Loading product type totals..." />
            ) : productTypeTotals.length === 0 ? (
              <EmptyState label="No product totals are available yet." />
            ) : (
              <div className="admin-product-category-bars">
                {[...productTypeTotals]
                  .sort((left, right) => right.count - left.count)
                  .map((row) => {
                    const meta = getTypeMeta(row.product_type);
                    const share =
                      totalTrackedProducts > 0
                        ? Math.round((row.count / totalTrackedProducts) * 100)
                        : 0;
                  return (
                    <div className="admin-product-category-bar-row" key={row.product_type}>
                      <span className="admin-product-category-bar-row__label">
                        {meta.label}
                      </span>
                      <div
                        className="admin-product-category-bar-row__track"
                        role="progressbar"
                        aria-label={`${meta.label} share`}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={share}
                      >
                        <span style={{ width: `${share}%` }} />
                      </div>
                      <strong>{formatCount(row.count)}</strong>
                    </div>
                  );
                  })}
              </div>
            )}
          </div>
        </article>

        <article className="admin-surface-card admin-product-category-panel">
          <header className="admin-product-category-panel__heading">
            <div>
              <h2>Products by category</h2>
              <p>Smartphone inventory grouped by its current category.</p>
            </div>
            <span className="admin-product-category-panel__badge">By category</span>
          </header>
          <div className="admin-product-category-panel__body">
            {loading ? (
              <EmptyState label="Loading category distribution..." />
            ) : categoryBuckets.length === 0 ? (
              <EmptyState label="No smartphone category data is available yet." />
            ) : (
              <div className="admin-product-category-bars">
                {categoryBuckets.slice(0, 5).map((bucket, index) => {
                  const share = Math.round(
                    (bucket.count / maxCategoryCount) * 100,
                  );
                  return (
                    <div
                      className="admin-product-category-bar-row"
                      key={`${bucket.category}-${index}`}
                    >
                      <span className="admin-product-category-bar-row__label">
                        {bucket.category}
                      </span>
                      <div
                        className="admin-product-category-bar-row__track"
                        role="progressbar"
                        aria-label={`${bucket.category} product share`}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={share}
                      >
                        <span style={{ width: `${share}%` }} />
                      </div>
                      <strong>{formatCount(bucket.count)}</strong>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </article>
      </section>

      <section className="admin-product-category-table-section">
        <div className="admin-product-category-toolbar">
          <label className="admin-reference-search admin-product-category-search">
            <FaSearch aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(event) => {
                setPage(1);
                setQuery(event.target.value);
              }}
              placeholder="Search report data..."
              aria-label="Search categories"
            />
          </label>
          <label className="admin-product-category-filter">
            <span className="sr-only">Filter by category</span>
            <select
              value={selectedCategory}
              onChange={(event) => {
                setPage(1);
                setSelectedCategory(event.target.value);
              }}
              aria-label="Filter by category"
            >
              <option value="all">Category: All</option>
              {categoryRows.map((row) => (
                <option key={row.id} value={row.name}>
                  {row.name}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="admin-reference-table-card admin-product-category-table-card">
          <div className="admin-product-category-table-scroll">
            <CommonTable className="hooks-table-compact">
              <thead>
                <tr>
                  <th scope="col">Category</th>
                  <th scope="col">Products</th>
                  <th scope="col">Product type</th>
                  <th scope="col">Coverage</th>
                  <th scope="col">Description</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={5}>
                      <span className="admin-product-category-table-state" role="status">
                        <FaSpinner aria-hidden="true" />
                        Loading categories...
                      </span>
                    </td>
                  </tr>
                ) : pageRows.length === 0 ? (
                  <tr>
                    <td colSpan={5}>
                      <span className="admin-product-category-table-state">
                        No categories match your filters.
                      </span>
                    </td>
                  </tr>
                ) : (
                  pageRows.map((row) => (
                    <tr key={row.id}>
                      <td className="admin-product-category-table-name">
                        {row.name}
                      </td>
                      <td>{formatCount(row.products)}</td>
                      <td>{getTypeMeta(row.product_type).label}</td>
                      <td>{row.coverage.toFixed(1)}%</td>
                      <td>{row.description || "—"}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </CommonTable>
          </div>
          <footer className="admin-reference-pagination">
            <span>
              Showing {firstVisibleRow}-{lastVisibleRow} of {filteredRows.length} records
            </span>
            <div className="admin-product-category-pagination">
              <button
                type="button"
                aria-label="Previous page"
                onClick={() => setPage((current) => Math.max(1, current - 1))}
                disabled={currentPage <= 1}
              >
                ‹
              </button>
              <button type="button" className="is-active" aria-current="page">
                {currentPage}
              </button>
              <span>of {pageCount}</span>
              <button
                type="button"
                aria-label="Next page"
                onClick={() => setPage((current) => Math.min(pageCount, current + 1))}
                disabled={currentPage >= pageCount}
              >
                ›
              </button>
            </div>
          </footer>
        </div>
      </section>
    </div>
  );
};

export default ProductCategoryReport;
