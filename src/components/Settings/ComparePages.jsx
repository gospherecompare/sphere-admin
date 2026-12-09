import CommonTable from "../Ui/CommonTable";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  FaArrowLeft,
  FaCheckCircle,
  FaDownload,
  FaEdit,
  FaEllipsisV,
  FaExclamationCircle,
  FaExternalLinkAlt,
  FaMagic,
  FaPlus,
  FaSave,
  FaSearch,
  FaSpinner,
  FaSyncAlt,
  FaTimes,
  FaTrash,
} from "react-icons/fa";
import AdminWorkspaceTabs from "../Ui/AdminWorkspaceTabs";
import { buildUrl, getAuthToken } from "../../api";

const SITE_ORIGIN = "https://tryhook.shop";
const MAX_COMPARE_ITEMS = 3;
const PAGE_SIZE = 5;
const DEFAULT_AUTO_SYNC_DAYS = 180;
const LATEST_WINDOW_OPTIONS = [
  { value: "all", label: "All Launches" },
  { value: "2", label: "Last 2 days" },
  { value: "7", label: "Last 1 week" },
  { value: "30", label: "Last 30 days" },
  { value: "custom", label: "From date" },
];
const DEFAULT_GENERATION_REASONS = [
  "User Comparison Trend",
  "Price Segment Demand",
  "Brand Rivalry",
  "Editorial Selection",
];
const DEVICE_ACCENT_CLASSES = [
  "from-[#0F172A] via-[#1E3A8A] to-[#60A5FA]",
  "from-[#111827] via-[#475569] to-[#E2E8F0]",
  "from-[#1E40AF] via-[#3B82F6] to-[#93C5FD]",
];

const EMPTY_FORM = {
  id: null,
  items: [],
  primary_product_id: null,
  compare_key: "",
  segment_label: "",
  smartphone_type_label: "",
  slug: "",
  title: "",
  meta_description: "",
  status: "published",
  source: "manual",
  generation_reason: "",
  system_score: 0,
  manual_compare_count: 0,
  last_compared_at: null,
  generated_at: null,
  route_path: "",
  updated_at: null,
  published_at: null,
};

const formatDateTime = (value) => {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
};

const formatDateOnly = (value) => {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
};

const formatRegistryDate = (value) => {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "2-digit",
    year: "numeric",
  }).format(date);
};

const toFiniteNumber = (value) => {
  if (value == null || value === "") return null;
  const parsed = Number(value);
  if (Number.isFinite(parsed)) return parsed;
  const match = String(value).replace(/,/g, "").match(/-?\d+(?:\.\d+)?/);
  if (!match) return null;
  const nextValue = Number(match[0]);
  return Number.isFinite(nextValue) ? nextValue : null;
};

const normalizeText = (value) =>
  String(value || "")
    .replace(/\s+/g, " ")
    .trim();

const toSlug = (value = "") =>
  String(value || "")
    .toLowerCase()
    .trim()
    .replace(/-price-in-india$/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");

const joinNamesWithoutCommas = (names = []) => {
  const clean = (Array.isArray(names) ? names : [])
    .map((name) => normalizeText(name))
    .filter(Boolean);
  if (!clean.length) return "";
  if (clean.length === 1) return clean[0];
  return clean.join(" and ");
};

const resolveSmartphoneSegmentLabel = (items = []) => {
  const prices = (Array.isArray(items) ? items : [])
    .map((item) => toFiniteNumber(item?.best_price))
    .filter((value) => value != null && value > 0);
  if (!prices.length) return "";

  const averagePrice = prices.reduce((sum, value) => sum + value, 0) / prices.length;
  if (averagePrice <= 10000) return "Entry";
  if (averagePrice <= 20000) return "Budget";
  if (averagePrice <= 30000) return "Lower Mid Range";
  if (averagePrice <= 45000) return "Mid Range";
  if (averagePrice <= 65000) return "Upper Mid Range";
  if (averagePrice <= 90000) return "Premium";
  if (averagePrice <= 130000) return "Flagship";
  return "Ultra Flagship";
};

const buildCompareSlug = (items = []) => {
  const parts = items
    .map((item) => item?.product_name || item?.name || "")
    .map((name) => toSlug(name))
    .filter(Boolean)
    .slice(0, MAX_COMPARE_ITEMS);
  if (parts.length < 2) return "";
  return `${parts.join("-and-")}-comparison`;
};

const buildCompareTitle = ({
  items = [],
  segmentLabel = "",
  smartphoneTypeLabel = "",
} = {}) => {
  const joinedNames = joinNamesWithoutCommas(
    items.map((item) => item?.product_name || item?.name || ""),
  );
  if (!joinedNames) {
    return "Compare Smartphones Price Specifications and Features in India";
  }

  const segment = normalizeText(segmentLabel);
  if (segment) {
    return `Compare ${joinedNames} in the ${segment} Segment Price Specifications and Features in India`;
  }

  const smartphoneType = normalizeText(smartphoneTypeLabel);
  if (smartphoneType) {
    return `Compare ${joinedNames} ${smartphoneType} Smartphones Price Specifications and Features in India`;
  }

  return `Compare ${joinedNames} Price Specifications and Features in India`;
};

const buildCompareDescription = ({
  items = [],
  segmentLabel = "",
  smartphoneTypeLabel = "",
} = {}) => {
  const joinedNames = joinNamesWithoutCommas(
    items.map((item) => item?.product_name || item?.name || ""),
  );
  if (!joinedNames) {
    return "Compare smartphones with latest price specifications camera battery performance and features in India.";
  }

  const segment = normalizeText(segmentLabel);
  if (segment) {
    return `Compare ${joinedNames} in the ${segment} Segment with latest price specifications camera battery performance and features in India`;
  }

  const smartphoneType = normalizeText(smartphoneTypeLabel);
  if (smartphoneType) {
    return `Compare ${joinedNames} ${smartphoneType} smartphones with latest price specifications camera battery performance and features in India`;
  }

  return `Compare ${joinedNames} with latest price specifications camera battery performance and features in India`;
};

const normalizeImageSource = (value) => {
  if (!value) return "";

  if (typeof value === "string") return value.trim();

  if (typeof value === "object") {
    const candidate = [
      value.secure_url,
      value.url,
      value.src,
      value.image_url,
      value.image,
      value.cover_image,
      value.thumbnail,
      value.hero_image,
      value.featured_image,
      value.primary_image,
      value.path,
      value.href,
    ].find((entry) => typeof entry === "string" && entry.trim());

    return candidate ? String(candidate).trim() : "";
  }

  return "";
};

const parseArrayLike = (value) => {
  if (Array.isArray(value)) return value;
  if (value && typeof value === "object") return [value];
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      if (Array.isArray(parsed)) return parsed;
      if (parsed && typeof parsed === "object") return [parsed];
    } catch {
      return [];
    }
  }
  return [];
};

const toAbsoluteImageUrl = (value) => {
  const normalized = normalizeImageSource(value);
  if (!normalized) return "";

  if (
    /^(?:https?:)?\/\//i.test(normalized) ||
    normalized.startsWith("data:") ||
    normalized.startsWith("blob:")
  ) {
    return normalized;
  }

  return buildUrl(normalized.startsWith("/") ? normalized : `/${normalized}`);
};

const collectCompareImageCandidates = (...inputs) => {
  const seen = new Set();
  const images = [];

  const visit = (value) => {
    if (!value) return;

    if (Array.isArray(value)) {
      value.forEach(visit);
      return;
    }

    const directCandidate = normalizeImageSource(value);
    if (directCandidate && !seen.has(directCandidate)) {
      seen.add(directCandidate);
      images.push(directCandidate);
    }

    if (typeof value === "object") {
      [value.images, value.gallery, value.media].forEach(visit);
    }
  };

  inputs.forEach(visit);
  return images;
};

const resolveCompareItemImage = (item) =>
  toAbsoluteImageUrl(
    collectCompareImageCandidates(
      item?.thumbnail_src,
      item?.image_url,
      item?.image,
      item?.thumbnail,
      item?.cover_image,
      item?.hero_image,
      item?.featured_image,
      item?.primary_image,
      item?.imageUrl,
      item?.thumbnailUrl,
      item?.images,
      item?.gallery,
      item?.media,
    )[0] || "",
  );

const resolveSmartphoneDetailImage = (record) =>
  toAbsoluteImageUrl(
    collectCompareImageCandidates(
      record?.hero_image,
      record?.image,
      record?.image_url,
      record?.thumbnail,
      record?.cover_image,
      record?.featured_image,
      record?.primary_image,
      record?.images,
      record?.gallery,
      record?.media,
      record?.images_json,
      record?.gallery_json,
      record?.media_json,
      parseArrayLike(record?.images_json),
      parseArrayLike(record?.gallery_json),
      parseArrayLike(record?.media_json),
      parseArrayLike(record?.images),
      parseArrayLike(record?.gallery),
      parseArrayLike(record?.media),
    )[0] || "",
  );

const getDeviceInitials = (value) => {
  const parts = String(value || "Compare")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2);
  return parts.map((part) => part[0]?.toUpperCase() || "").join("") || "CP";
};

const DeviceThumb = ({
  item,
  index = 0,
  className = "",
  textClassName = "text-xs",
  alt = "",
}) => {
  const imageSrc = resolveCompareItemImage(item);

  if (imageSrc) {
    return (
      <div className={`hooks-compare-device-thumb ${className}`}>
        <img
          src={imageSrc}
          alt={alt || item?.product_name || "Device thumbnail"}
          className="hooks-compare-device-thumb-image"
          loading="lazy"
        />
      </div>
    );
  }

  return (
    <div
      className={`hooks-compare-device-thumb hooks-compare-device-placeholder ${className} ${textClassName}`}
      data-accent={index % 4}
    >
      {getDeviceInitials(item?.product_name)}
    </div>
  );
};

const normalizeCompareItem = (item) => {
  const productId = Number(item?.product_id ?? item?.productId ?? item?.id);
  if (!Number.isInteger(productId) || productId <= 0) return null;
  return {
    product_id: productId,
    product_name: normalizeText(item?.product_name || item?.name || item?.title),
    product_type: normalizeText(item?.product_type || item?.productType || "smartphone"),
    brand_name: normalizeText(item?.brand_name || item?.brandName || ""),
    best_price: toFiniteNumber(item?.best_price ?? item?.bestPrice),
    reason: normalizeText(item?.reason || ""),
    position: Number(item?.position) || null,
    image_url: normalizeImageSource(item?.image_url ?? item?.imageUrl),
    image: item?.image ?? "",
    thumbnail: item?.thumbnail ?? "",
    cover_image: item?.cover_image ?? "",
    hero_image: item?.hero_image ?? "",
    featured_image: item?.featured_image ?? "",
    primary_image: item?.primary_image ?? "",
    images: Array.isArray(item?.images) ? item.images : [],
    gallery: Array.isArray(item?.gallery) ? item.gallery : [],
    media: Array.isArray(item?.media) ? item.media : [],
    thumbnail_src: resolveCompareItemImage(item),
  };
};

const ensurePrimaryFirst = (items = [], primaryProductId = null) => {
  const normalizedPrimaryId = Number(primaryProductId);
  const deduped = [];
  const seen = new Set();

  (Array.isArray(items) ? items : []).forEach((item) => {
    const normalized = normalizeCompareItem(item);
    if (!normalized) return;
    if (seen.has(normalized.product_id)) return;
    seen.add(normalized.product_id);
    deduped.push(normalized);
  });

  if (!deduped.length) return [];
  if (!Number.isInteger(normalizedPrimaryId) || normalizedPrimaryId <= 0) {
    return deduped.slice(0, MAX_COMPARE_ITEMS);
  }

  const primaryItem = deduped.find((item) => item.product_id === normalizedPrimaryId);
  const remaining = deduped.filter((item) => item.product_id !== normalizedPrimaryId);
  return (primaryItem ? [primaryItem, ...remaining] : deduped).slice(
    0,
    MAX_COMPARE_ITEMS,
  );
};

const normalizeComparePage = (page) => {
  const items = ensurePrimaryFirst(
    Array.isArray(page?.items) ? page.items : [],
    page?.primary_product_id ?? page?.primaryProductId,
  );
  const primaryProductId =
    Number(page?.primary_product_id ?? page?.primaryProductId) ||
    items[0]?.product_id ||
    null;

  return {
    id: Number(page?.id) || null,
    items,
    primary_product_id: primaryProductId,
    compare_key: normalizeText(page?.compare_key ?? page?.compareKey),
    segment_label: normalizeText(page?.segment_label ?? page?.segmentLabel),
    smartphone_type_label: normalizeText(
      page?.smartphone_type_label ?? page?.smartphoneTypeLabel,
    ),
    slug: normalizeText(page?.slug),
    title: normalizeText(page?.title),
    meta_description: normalizeText(page?.meta_description ?? page?.metaDescription),
    status: String(page?.status || "published").trim().toLowerCase() === "draft"
      ? "draft"
      : "published",
    source: String(page?.source || "manual").trim().toLowerCase() === "automatic"
      ? "automatic"
      : "manual",
    generation_reason: normalizeText(
      page?.generation_reason ?? page?.generationReason,
    ),
    system_score: toFiniteNumber(page?.system_score ?? page?.systemScore) ?? 0,
    manual_compare_count:
      Number(page?.manual_compare_count ?? page?.manualCompareCount) || 0,
    last_compared_at: page?.last_compared_at ?? page?.lastComparedAt ?? null,
    generated_at: page?.generated_at ?? page?.generatedAt ?? null,
    launch_date: page?.launch_date ?? page?.launchDate ?? null,
    primary_launch_date:
      page?.primary_launch_date ?? page?.primaryLaunchDate ?? null,
    latest_launch_date:
      page?.latest_launch_date ?? page?.latestLaunchDate ?? null,
    oldest_launch_date:
      page?.oldest_launch_date ?? page?.oldestLaunchDate ?? null,
    route_path: normalizeText(page?.route_path ?? page?.routePath),
    updated_at: page?.updated_at ?? page?.updatedAt ?? null,
    published_at: page?.published_at ?? page?.publishedAt ?? null,
  };
};

const normalizeCompareCategoryValue = (value) => {
  const normalized = normalizeText(value).toLowerCase().replace(/[\s-]+/g, "_");
  if (["", "mobile", "mobiles", "phone", "phones", "smartphones"].includes(normalized)) {
    return "smartphone";
  }
  return normalized;
};

const comparePageCategoryValue = (page) =>
  normalizeCompareCategoryValue(page?.items?.[0]?.product_type);

const comparePageCategory = (page) => {
  const value = comparePageCategoryValue(page);
  if (value === "smartphone") return "Smartphones";
  return value
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
};

const comparePageDisplayName = (page) => {
  const productNames = (Array.isArray(page?.items) ? page.items : [])
    .map((item) => normalizeText(item?.product_name || item?.name))
    .filter(Boolean);
  return productNames.length > 1
    ? productNames.join(" vs ")
    : page?.title || page?.slug || "Untitled compare page";
};

const normalizeCompareStats = (stats, pages = []) => {
  const fallbackPages = Array.isArray(pages) ? pages : [];
  const toStatNumber = (value, fallback = 0) => {
    const numeric = Number(value);
    return Number.isFinite(numeric) ? numeric : fallback;
  };
  return {
    total: toStatNumber(stats?.total, fallbackPages.length),
    published: toStatNumber(
      stats?.published,
      fallbackPages.filter((page) => page.status === "published").length,
    ),
    draft: toStatNumber(
      stats?.draft,
      fallbackPages.filter((page) => page.status === "draft").length,
    ),
    automatic: toStatNumber(
      stats?.automatic,
      fallbackPages.filter((page) => page.source === "automatic").length,
    ),
    manual: toStatNumber(
      stats?.manual,
      fallbackPages.filter((page) => page.source === "manual").length,
    ),
    automatic_published: toStatNumber(stats?.automatic_published),
    automatic_draft: toStatNumber(stats?.automatic_draft),
    filtered_total: toStatNumber(stats?.filtered_total, fallbackPages.length),
    category_options: Array.isArray(stats?.category_options)
      ? [...new Set(stats.category_options.map(normalizeCompareCategoryValue))]
      : [...new Set(fallbackPages.map(comparePageCategoryValue))],
    latest_updated_at: stats?.latest_updated_at || null,
    filtered_latest_updated_at: stats?.filtered_latest_updated_at || null,
    latest_launch_date: stats?.latest_launch_date || null,
    filtered_latest_launch_date: stats?.filtered_latest_launch_date || null,
  };
};

const resolveComparePageLatestTimestamp = (page) => {
  const itemLaunchDates = (Array.isArray(page?.items) ? page.items : [])
    .map((item) => item?.launch_date || item?.launchDate)
    .filter(Boolean)
    .sort();
  const raw =
    page?.primary_launch_date ||
    page?.launch_date ||
    page?.latest_launch_date ||
    itemLaunchDates[itemLaunchDates.length - 1] ||
    "";
  const date = raw ? new Date(raw) : null;
  return date && !Number.isNaN(date.getTime()) ? date.getTime() : null;
};

const resolveLatestWindowDays = (filter, fromDate = "") => {
  if (filter === "custom") {
    const date = fromDate ? new Date(`${fromDate}T00:00:00`) : null;
    if (!date || Number.isNaN(date.getTime())) return null;
    const today = new Date();
    today.setHours(23, 59, 59, 999);
    const diffDays = Math.ceil((today.getTime() - date.getTime()) / 86400000);
    return Math.max(1, diffDays);
  }

  const numeric = Number(filter);
  return Number.isFinite(numeric) && numeric > 0 ? numeric : null;
};

const matchesLatestWindow = (page, filter, fromDate = "") => {
  if (!filter || filter === "all") return true;
  const pageTime = resolveComparePageLatestTimestamp(page);
  if (!pageTime) return false;

  if (filter === "custom") {
    const date = fromDate ? new Date(`${fromDate}T00:00:00`) : null;
    if (!date || Number.isNaN(date.getTime())) return true;
    return pageTime >= date.getTime();
  }

  const days = resolveLatestWindowDays(filter);
  if (!days) return true;
  return Date.now() - pageTime <= days * 86400000;
};

const createEmptyForm = () => ({ ...EMPTY_FORM, items: [] });

export default function ComparePages() {
  const [pages, setPages] = useState([]);
  const [selectedPageId, setSelectedPageId] = useState(null);
  const [form, setForm] = useState(createEmptyForm());
  const [deviceThumbMap, setDeviceThumbMap] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [suggestions, setSuggestions] = useState([]);
  const [suggestionsLoading, setSuggestionsLoading] = useState(false);
  const [syncingAutomaticPages, setSyncingAutomaticPages] = useState(false);
  const [refreshingCompetitors, setRefreshingCompetitors] = useState(false);
  const [existingPageHint, setExistingPageHint] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [exporting, setExporting] = useState(false);
  const [registryQuery, setRegistryQuery] = useState("");
  const [sourceFilter, setSourceFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [segmentFilter, setSegmentFilter] = useState("all");
  const [latestWindowFilter, setLatestWindowFilter] = useState("all");
  const [latestFromDate, setLatestFromDate] = useState("");
  const [isCreateModeForced, setIsCreateModeForced] = useState(false);
  const [activeStudioView, setActiveStudioView] = useState("registry");
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedRegistryIds, setSelectedRegistryIds] = useState([]);
  const [bulkUpdating, setBulkUpdating] = useState(false);
  const [toasts, setToasts] = useState([]);
  const [compareStats, setCompareStats] = useState(() =>
    normalizeCompareStats(null, []),
  );
  const searchInputRef = useRef(null);
  const requestedThumbIdsRef = useRef(new Set());

  const showToast = useCallback((title, message, type = "success") => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, title, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 4000);
  }, []);

  const authHeaders = useCallback(() => {
    const token = getAuthToken();
    return {
      Authorization: token ? `Bearer ${token}` : "",
      "Content-Type": "application/json",
    };
  }, []);

  const buildComparePagesUrl = useCallback(
    (limit = PAGE_SIZE, offset = (currentPage - 1) * PAGE_SIZE) => {
      const params = new URLSearchParams({
        limit: String(limit),
        offset: String(offset),
      });
      params.set("date_basis", "launch");
      const query = normalizeText(registryQuery);
      const latestDays = resolveLatestWindowDays(
        latestWindowFilter,
        latestFromDate,
      );

      if (query) params.set("q", query);
      if (sourceFilter !== "all") params.set("source", sourceFilter);
      if (statusFilter !== "all") params.set("status", statusFilter);
      if (segmentFilter !== "all") params.set("segment", segmentFilter);
      if (latestWindowFilter === "custom" && latestFromDate) {
        params.set("from_date", latestFromDate);
      } else if (latestDays) {
        params.set("days", String(latestDays));
      }

      return `/api/admin/compare-pages?${params.toString()}`;
    },
    [
      currentPage,
      latestFromDate,
      latestWindowFilter,
      registryQuery,
      segmentFilter,
      sourceFilter,
      statusFilter,
    ],
  );

  const loadPages = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch(buildUrl(buildComparePagesUrl()), {
        method: "GET",
        headers: authHeaders(),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();
      const nextPages = Array.isArray(data?.pages)
        ? data.pages.map(normalizeComparePage)
        : [];
      setPages(nextPages);
      setCompareStats(normalizeCompareStats(data?.stats, nextPages));
    } catch (err) {
      setError("Failed to load compare pages");
    } finally {
      setLoading(false);
    }
  }, [authHeaders, buildComparePagesUrl]);

  const syncAutomaticPages = useCallback(async () => {
    setSyncingAutomaticPages(true);
    setError("");
    try {
      const response = await fetch(buildUrl("/api/admin/compare-pages/auto-sync"), {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({
          days:
            resolveLatestWindowDays(latestWindowFilter, latestFromDate) ||
            DEFAULT_AUTO_SYNC_DAYS,
          limit: 300,
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data?.message || `HTTP ${response.status}`);
      }
      await loadPages();
      const result = data?.result || {};
      showToast(
        "Auto Sync Complete",
        `Generated ${Number(result.generated) || 0} compare pages`,
        "success",
      );
    } catch (err) {
      const message = err?.message || "Failed to sync automatic compare pages";
      setError(message);
      showToast("Error", message, "error");
    } finally {
      setSyncingAutomaticPages(false);
    }
  }, [authHeaders, latestFromDate, latestWindowFilter, loadPages, showToast]);

  const refreshCompetitorAnalysis = useCallback(async () => {
    setRefreshingCompetitors(true);
    setError("");
    try {
      const response = await fetch(buildUrl("/api/admin/competitors/recompute"), {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({ limit: 5 }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data?.message || data?.error || `HTTP ${response.status}`);
      }
      showToast(
        "Competitors Refreshed",
        `Updated ${Number(data?.updated_products) || 0} phones with ${
          Number(data?.inserted_rows) || 0
        } recommendations`,
        "success",
      );
    } catch (err) {
      const message = err?.message || "Failed to refresh competitor analysis";
      setError(message);
      showToast("Error", message, "error");
    } finally {
      setRefreshingCompetitors(false);
    }
  }, [authHeaders, showToast]);

  const loadPageDetail = useCallback(
    async (pageId) => {
      const normalizedId = Number(pageId);
      if (!Number.isInteger(normalizedId) || normalizedId <= 0) return;

      setLoading(true);
      setError("");
      try {
        const response = await fetch(
          buildUrl(`/api/admin/compare-pages/${normalizedId}`),
          {
            method: "GET",
            headers: authHeaders(),
          },
        );
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const data = await response.json();
        const page = normalizeComparePage(data?.page || {});
        setSelectedPageId(page.id);
        setForm(page);
        setExistingPageHint(null);
        setIsCreateModeForced(false);
        setActiveStudioView("editor");
      } catch (err) {
        setError("Failed to load compare page details");
      } finally {
        setLoading(false);
      }
    },
    [authHeaders],
  );

  useEffect(() => {
    loadPages();
  }, [loadPages]);

  useEffect(() => {
    if (loading || isCreateModeForced || pages.length === 0) return;

    if (!selectedPageId) {
      setSelectedPageId(pages[0].id);
      setForm(pages[0]);
      return;
    }

    const matched = pages.find((page) => page.id === selectedPageId);
    if (!matched) return;

    if (form.id !== selectedPageId) {
      setForm(matched);
    }
  }, [form.id, isCreateModeForced, loading, pages, selectedPageId]);

  useEffect(() => {
    const query = searchQuery.trim();
    if (query.length < 2) {
      setSearchResults([]);
      setSearchLoading(false);
      return undefined;
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(async () => {
      try {
        setSearchLoading(true);
        const token = getAuthToken();
        const response = await fetch(
          buildUrl(`/api/search/admin?q=${encodeURIComponent(query)}`),
          {
            signal: controller.signal,
            headers: token
              ? {
                  Authorization: `Bearer ${token}`,
                }
              : {},
          },
        );
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const data = await response.json();
        const results = Array.isArray(data?.results) ? data.results : [];
        const smartphoneResults = results
          .filter(
            (item) =>
              item?.type === "product" &&
              String(item?.product_type || "")
                .trim()
                .toLowerCase() === "smartphone",
          )
          .map(normalizeCompareItem)
          .filter(Boolean)
          .slice(0, 8);
        setSearchResults(smartphoneResults);
      } catch (err) {
        if (err.name !== "AbortError") {
          setSearchResults([]);
        }
      } finally {
        if (!controller.signal.aborted) {
          setSearchLoading(false);
        }
      }
    }, 250);

    return () => {
      controller.abort();
      clearTimeout(timeoutId);
    };
  }, [searchQuery]);

  const fetchSuggestions = useCallback(
    async (productId, autoApply = false) => {
      const normalizedId = Number(productId);
      if (!Number.isInteger(normalizedId) || normalizedId <= 0) {
        setSuggestions([]);
        setExistingPageHint(null);
        return;
      }

      setSuggestionsLoading(true);
      try {
        const response = await fetch(
          buildUrl(`/api/admin/compare-pages/suggestions/${normalizedId}`),
          {
            method: "GET",
            headers: authHeaders(),
          },
        );
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const data = await response.json();
        const nextSuggestions = Array.isArray(data?.suggestions)
          ? data.suggestions.map(normalizeCompareItem).filter(Boolean)
          : [];
        setSuggestions(nextSuggestions);
        setExistingPageHint(
          data?.existing_page ? normalizeComparePage(data.existing_page) : null,
        );

        if (autoApply && nextSuggestions.length) {
          setForm((prev) => {
            const merged = ensurePrimaryFirst(
              [...prev.items, ...nextSuggestions],
              prev.primary_product_id || normalizedId,
            );
            return {
              ...prev,
              items: merged,
            };
          });
        }
      } catch (err) {
        setSuggestions([]);
        setExistingPageHint(null);
      } finally {
        setSuggestionsLoading(false);
      }
    },
    [authHeaders],
  );

  useEffect(() => {
    if (!form.primary_product_id) {
      setSuggestions([]);
      return;
    }
    fetchSuggestions(form.primary_product_id, false);
  }, [fetchSuggestions, form.primary_product_id]);

  const setField = (field, value) => {
    setForm((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  const resetDraft = () => {
    setSelectedPageId(null);
    setForm({ ...createEmptyForm(), status: "published" });
    setSearchQuery("");
    setSearchResults([]);
    setSuggestions([]);
    setExistingPageHint(null);
    setError("");
    setIsCreateModeForced(true);
    setActiveStudioView("editor");
  };

  const addItemToForm = (item, makePrimary = false) => {
    const normalized = normalizeCompareItem(item);
    if (!normalized) return;

    setForm((prev) => {
      const nextPrimary =
        makePrimary || !prev.primary_product_id
          ? normalized.product_id
          : prev.primary_product_id;
      return {
        ...prev,
        primary_product_id: nextPrimary,
        items: ensurePrimaryFirst([...prev.items, normalized], nextPrimary),
      };
    });
  };

  const handlePrimarySelection = (item) => {
    const normalized = normalizeCompareItem(item);
    if (!normalized) return;
    addItemToForm(normalized, true);
    setSearchQuery("");
    setSearchResults([]);
    setSelectedPageId(null);
    setIsCreateModeForced(true);
    fetchSuggestions(normalized.product_id, true);
  };

  const handleAddSuggestion = (item) => {
    addItemToForm(item, false);
  };

  const handleSetPrimary = (productId) => {
    setForm((prev) => ({
      ...prev,
      primary_product_id: productId,
      items: ensurePrimaryFirst(prev.items, productId),
    }));
  };

  const handleRemoveItem = (productId) => {
    setForm((prev) => {
      const remaining = prev.items.filter((item) => item.product_id !== productId);
      const nextPrimary =
        prev.primary_product_id === productId
          ? remaining[0]?.product_id || null
          : prev.primary_product_id;
      return {
        ...prev,
        primary_product_id: nextPrimary,
        items: ensurePrimaryFirst(remaining, nextPrimary),
      };
    });
  };

  const handleMoveItem = (index, direction) => {
    setForm((prev) => {
      const nextIndex = index + direction;
      if (index < 0 || nextIndex < 0 || nextIndex >= prev.items.length) return prev;

      const nextItems = [...prev.items];
      const moving = nextItems[index];
      nextItems[index] = nextItems[nextIndex];
      nextItems[nextIndex] = moving;
      return {
        ...prev,
        items: ensurePrimaryFirst(nextItems, prev.primary_product_id),
      };
    });
  };

  const copyValue = useCallback(
    async (value, label) => {
      if (!value) return;
      try {
        if (navigator?.clipboard?.writeText) {
          await navigator.clipboard.writeText(value);
          showToast("Copied", `${label} copied`, "success");
        }
      } catch {
        showToast("Error", `Unable to copy ${label.toLowerCase()}`, "error");
      }
    },
    [showToast],
  );

  const savePage = async (statusOverride = form.status) => {
    if (form.items.length < 2) {
      setError("Select at least 2 smartphones before saving.");
      showToast("Error", "Select at least 2 smartphones", "error");
      return;
    }

    const isNewPage = !form.id;
    setSaving(true);
    setError("");
    try {
      const payload = {
        product_ids: form.items.map((item) => item.product_id),
        primary_product_id:
          form.primary_product_id || form.items[0]?.product_id || null,
        compare_key: form.compare_key,
        segment_label: form.segment_label,
        smartphone_type_label: form.smartphone_type_label,
        slug: form.slug,
        title: form.title,
        meta_description: form.meta_description,
        status: statusOverride,
        source: form.source,
        generation_reason: form.generation_reason,
        system_score: form.system_score,
        manual_compare_count: form.manual_compare_count,
        last_compared_at: form.last_compared_at,
        generated_at: form.generated_at,
      };
      const endpoint = form.id
        ? `/api/admin/compare-pages/${form.id}`
        : "/api/admin/compare-pages";
      const method = form.id ? "PUT" : "POST";
      const response = await fetch(buildUrl(endpoint), {
        method,
        headers: authHeaders(),
        body: JSON.stringify(payload),
      });
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        const requestError = new Error(data?.message || `HTTP ${response.status}`);
        requestError.existingPage = data?.existingPage
          ? normalizeComparePage(data.existingPage)
          : null;
        throw requestError;
      }

      const data = await response.json();
      const page = normalizeComparePage(data?.page || {});
      setForm(page);
      setSelectedPageId(page.id);
      setIsCreateModeForced(false);
      setExistingPageHint(null);
      setPages((prev) => {
        const others = prev.filter((item) => item.id !== page.id);
        return [page, ...others].sort((left, right) =>
          String(right.updated_at || "").localeCompare(String(left.updated_at || "")),
        );
      });
      if (isNewPage) {
        setRegistryQuery("");
        setSourceFilter("all");
        setStatusFilter("all");
        setSegmentFilter("all");
        setLatestWindowFilter("all");
        setLatestFromDate("");
        setCurrentPage(1);
        setActiveStudioView("registry");
      }
      showToast(
        "Saved",
        page.status === "published"
          ? "Compare page published successfully"
          : "Compare page saved as draft",
        "success",
      );
    } catch (err) {
      const message = err?.message || "Failed to save compare page";
      if (err?.existingPage) {
        setExistingPageHint(err.existingPage);
      }
      setError(message);
      showToast("Error", message, "error");
    } finally {
      setSaving(false);
    }
  };

  const handleSaveAs = (status) => {
    setForm((prev) => ({ ...prev, status }));
    savePage(status);
  };

  const deletePage = async () => {
    if (!form.id) return;
    const confirmed = window.confirm("Delete this compare page?");
    if (!confirmed) return;

    setDeleting(true);
    setError("");
    try {
      const response = await fetch(buildUrl(`/api/admin/compare-pages/${form.id}`), {
        method: "DELETE",
        headers: authHeaders(),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);

      const deletedId = form.id;
      setPages((prev) => prev.filter((page) => page.id !== deletedId));
      setSelectedRegistryIds((prev) => prev.filter((id) => id !== deletedId));
      setSelectedPageId(null);
      setForm({ ...createEmptyForm(), status: "published" });
      setIsCreateModeForced(false);
      setActiveStudioView("registry");
      showToast("Deleted", "Compare page removed", "success");
    } catch (err) {
      setError("Failed to delete compare page");
      showToast("Error", "Failed to delete compare page", "error");
    } finally {
      setDeleting(false);
    }
  };

  const filteredPages = useMemo(() => {
    const query = normalizeText(registryQuery).toLowerCase();
    return pages.filter((page) => {
      const matchesQuery =
        !query ||
        [
          page.title,
          page.slug,
          page.route_path,
          page.segment_label,
          page.smartphone_type_label,
          ...page.items.map((item) => item.product_name),
        ].some((value) => String(value || "").toLowerCase().includes(query));

      const matchesSource = sourceFilter === "all" || page.source === sourceFilter;
      const matchesStatus = statusFilter === "all" || page.status === statusFilter;
      const matchesCategory =
        segmentFilter === "all" ||
        comparePageCategoryValue(page) === segmentFilter;
      const matchesLatest = matchesLatestWindow(
        page,
        latestWindowFilter,
        latestFromDate,
      );

      return (
        matchesQuery &&
        matchesSource &&
        matchesStatus &&
        matchesCategory &&
        matchesLatest
      );
    });
  }, [
    latestFromDate,
    latestWindowFilter,
    pages,
    registryQuery,
    segmentFilter,
    sourceFilter,
    statusFilter,
  ]);

  const segmentOptions = useMemo(
    () =>
      [...compareStats.category_options].sort((left, right) =>
        left.localeCompare(right),
      ),
    [compareStats.category_options],
  );

  useEffect(() => {
    const totalPages = Math.max(
      1,
      Math.ceil(compareStats.filtered_total / PAGE_SIZE),
    );
    setCurrentPage((prev) => Math.min(prev, totalPages));
  }, [compareStats.filtered_total]);

  const previewSegmentLabel = useMemo(
    () => form.segment_label || resolveSmartphoneSegmentLabel(form.items),
    [form.items, form.segment_label],
  );
  const previewSlug = useMemo(
    () => form.slug || buildCompareSlug(form.items),
    [form.items, form.slug],
  );
  const previewRoutePath = previewSlug ? `/compare/${previewSlug}` : "/compare";
  const previewTitle = useMemo(
    () =>
      form.title ||
      buildCompareTitle({
        items: form.items,
        segmentLabel: previewSegmentLabel,
        smartphoneTypeLabel: form.smartphone_type_label,
      }),
    [form.items, form.smartphone_type_label, form.title, previewSegmentLabel],
  );
  const previewDescription = useMemo(
    () =>
      form.meta_description ||
      buildCompareDescription({
        items: form.items,
        segmentLabel: previewSegmentLabel,
        smartphoneTypeLabel: form.smartphone_type_label,
      }),
    [
      form.items,
      form.meta_description,
      form.smartphone_type_label,
      previewSegmentLabel,
    ],
  );

  const totalPageCount = compareStats.total;
  const publishedPageCount = compareStats.published;
  const automaticPageCount = compareStats.automatic;
  const manualPageCount = compareStats.manual;

  const totalPages = Math.max(
    1,
    Math.ceil(compareStats.filtered_total / PAGE_SIZE),
  );
  const currentPageSafe = Math.min(currentPage, totalPages);
  const paginatedPages = filteredPages;
  const selectedRegistryIdSet = useMemo(
    () => new Set(selectedRegistryIds),
    [selectedRegistryIds],
  );
  const visibleRegistryIds = useMemo(
    () =>
      paginatedPages
        .map((page) => Number(page?.id))
        .filter((value) => Number.isInteger(value) && value > 0),
    [paginatedPages],
  );
  const allVisibleRegistryRowsSelected =
    visibleRegistryIds.length > 0 &&
    visibleRegistryIds.every((id) => selectedRegistryIdSet.has(id));

  const pageRangeStart =
    compareStats.filtered_total === 0
      ? 0
      : (currentPageSafe - 1) * PAGE_SIZE + 1;
  const pageRangeEnd = Math.min(
    currentPageSafe * PAGE_SIZE,
    compareStats.filtered_total,
  );
  const isCreateMode = isCreateModeForced || !form.id;

  const exportComparePages = async () => {
    setExporting(true);
    setError("");
    try {
      const allPages = [];
      const total = compareStats.filtered_total;
      const exportPageSize = 500;

      for (let offset = 0; offset < total; offset += exportPageSize) {
        const response = await fetch(
          buildUrl(buildComparePagesUrl(exportPageSize, offset)),
          {
            method: "GET",
            headers: authHeaders(),
          },
        );
        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
          throw new Error(data?.message || `HTTP ${response.status}`);
        }

        const batch = Array.isArray(data?.pages)
          ? data.pages.map(normalizeComparePage)
          : [];
        if (!batch.length) break;
        allPages.push(...batch);
      }

      const quote = (value) => `"${String(value ?? "").replace(/"/g, '""')}"`;
      const rows = [
        ["Comparison Page", "Category", "Products", "Slug", "Updated", "Status"],
        ...allPages.map((page) => [
          comparePageDisplayName(page),
          comparePageCategory(page),
          page.items.length,
          page.slug,
          formatRegistryDate(page.updated_at),
          page.status,
        ]),
      ];
      const blob = new Blob(
        [rows.map((row) => row.map(quote).join(",")).join("\r\n")],
        { type: "text/csv;charset=utf-8" },
      );
      const url = window.URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = "MobilesX_Compare_Pages.csv";
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.URL.revokeObjectURL(url);
      showToast("Exported", `Exported ${allPages.length} compare pages`, "success");
    } catch (err) {
      const message = err?.message || "Failed to export compare pages";
      setError(message);
      showToast("Error", message, "error");
    } finally {
      setExporting(false);
    }
  };

  const availableSuggestions = useMemo(() => {
    const selectedIds = new Set(
      form.items.map((item) => Number(item?.product_id)).filter((value) => Number.isInteger(value) && value > 0),
    );
    return suggestions.filter((item) => !selectedIds.has(Number(item?.product_id)));
  }, [form.items, suggestions]);

  const enhanceItemWithThumb = useCallback(
    (item) => {
      if (!item) return item;
      const productId = Number(item?.product_id);
      const thumbFromCache =
        Number.isInteger(productId) && productId > 0 ? deviceThumbMap[productId] : "";
      const nextThumb = thumbFromCache || resolveCompareItemImage(item);
      if (!nextThumb || nextThumb === item?.thumbnail_src) return item;
      return {
        ...item,
        thumbnail_src: nextThumb,
      };
    },
    [deviceThumbMap],
  );

  useEffect(() => {
    const pendingIds = new Map();
    const registerItem = (item) => {
      const productId = Number(item?.product_id);
      if (!Number.isInteger(productId) || productId <= 0) return;
      if (deviceThumbMap[productId]) return;
      if (requestedThumbIdsRef.current.has(productId)) return;
      if (resolveCompareItemImage(item)) return;
      pendingIds.set(productId, item);
    };

    paginatedPages.forEach((page) => page.items.forEach(registerItem));
    form.items.forEach(registerItem);
    searchResults.forEach(registerItem);
    suggestions.forEach(registerItem);
    (existingPageHint?.items || []).forEach(registerItem);

    if (!pendingIds.size) return undefined;

    pendingIds.forEach((_, productId) => {
      requestedThumbIdsRef.current.add(productId);
    });

    let cancelled = false;

    Promise.all(
      Array.from(pendingIds.keys()).map(async (productId) => {
        try {
          const token = getAuthToken();
          const response = await fetch(
            buildUrl(`/api/smartphone/${encodeURIComponent(productId)}`),
            {
              headers: token
                ? {
                    Authorization: `Bearer ${token}`,
                  }
                : {},
            },
          );

          if (!response.ok) return [productId, ""];

          const payload = await response.json().catch(() => ({}));
          const detail = payload?.data || payload || {};
          return [productId, resolveSmartphoneDetailImage(detail)];
        } catch {
          return [productId, ""];
        }
      }),
    ).then((entries) => {
      if (cancelled) return;

      setDeviceThumbMap((previous) => {
        let changed = false;
        const next = { ...previous };

        entries.forEach(([productId, imageUrl]) => {
          if (!imageUrl || next[productId] === imageUrl) return;
          next[productId] = imageUrl;
          changed = true;
        });

        return changed ? next : previous;
      });
    });

    return () => {
      cancelled = true;
    };
  }, [
    deviceThumbMap,
    existingPageHint,
    form.items,
    paginatedPages,
    searchResults,
    suggestions,
  ]);

  const generationReasonOptions = useMemo(
    () =>
      [...new Set([...DEFAULT_GENERATION_REASONS, form.generation_reason].filter(Boolean))],
    [form.generation_reason],
  );

  const pageNumberItems = useMemo(() => {
    const pagesToShow = [];
    const start = Math.max(1, Math.min(currentPageSafe - 1, totalPages - 3));
    const end = Math.min(totalPages, start + 3);
    for (let index = start; index <= end; index += 1) {
      pagesToShow.push(index);
    }
    return pagesToShow;
  }, [currentPageSafe, totalPages]);

  const editorIdentity = form.id
    ? `#CMP-${String(form.id).padStart(4, "0")}`
    : "New Draft";

  const currentRoutePath = form.route_path || previewRoutePath;

  const toggleRegistryPageSelection = (pageId) => {
    const normalizedId = Number(pageId);
    if (!Number.isInteger(normalizedId) || normalizedId <= 0) return;
    setSelectedRegistryIds((prev) =>
      prev.includes(normalizedId)
        ? prev.filter((id) => id !== normalizedId)
        : [...prev, normalizedId],
    );
  };

  const toggleVisibleRegistrySelection = () => {
    if (!visibleRegistryIds.length) return;
    setSelectedRegistryIds((prev) => {
      const selected = new Set(prev);
      const shouldClearVisible = visibleRegistryIds.every((id) => selected.has(id));
      if (shouldClearVisible) {
        visibleRegistryIds.forEach((id) => selected.delete(id));
      } else {
        visibleRegistryIds.forEach((id) => selected.add(id));
      }
      return Array.from(selected);
    });
  };

  const bulkUpdateSelectedPages = async (updates = {}) => {
    if (!selectedRegistryIds.length) {
      showToast("No Selection", "Select compare pages first", "error");
      return;
    }

    setBulkUpdating(true);
    setError("");
    try {
      const response = await fetch(buildUrl("/api/admin/compare-pages/bulk"), {
        method: "PATCH",
        headers: authHeaders(),
        body: JSON.stringify({
          ids: selectedRegistryIds,
          ...updates,
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data?.message || `HTTP ${response.status}`);
      }

      const updatedPages = Array.isArray(data?.pages)
        ? data.pages.map(normalizeComparePage)
        : [];
      if (updatedPages.length) {
        const updatedById = new Map(
          updatedPages.map((page) => [Number(page.id), page]),
        );
        setPages((prev) =>
          prev.map((page) => updatedById.get(Number(page.id)) || page),
        );
      }
      setSelectedRegistryIds([]);
      await loadPages();
      showToast(
        "Bulk Updated",
        `Updated ${Number(data?.updated_count) || updatedPages.length} compare pages`,
        "success",
      );
    } catch (err) {
      const message = err?.message || "Failed to update selected compare pages";
      setError(message);
      showToast("Error", message, "error");
    } finally {
      setBulkUpdating(false);
    }
  };

  const bulkDeleteSelectedPages = async () => {
    if (!selectedRegistryIds.length) {
      showToast("No Selection", "Select compare pages first", "error");
      return;
    }

    const confirmed = window.confirm(
      `Delete ${selectedRegistryIds.length} selected compare page${
        selectedRegistryIds.length === 1 ? "" : "s"
      }?`,
    );
    if (!confirmed) return;

    setBulkUpdating(true);
    setError("");
    try {
      const response = await fetch(buildUrl("/api/admin/compare-pages/bulk"), {
        method: "DELETE",
        headers: authHeaders(),
        body: JSON.stringify({ ids: selectedRegistryIds }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data?.message || `HTTP ${response.status}`);
      }

      const deletedIds = new Set(
        (Array.isArray(data?.deleted_ids) ? data.deleted_ids : selectedRegistryIds)
          .map((id) => Number(id))
          .filter((id) => Number.isInteger(id) && id > 0),
      );
      setPages((prev) => prev.filter((page) => !deletedIds.has(Number(page.id))));
      if (deletedIds.has(Number(selectedPageId))) {
        setSelectedPageId(null);
        setForm({ ...createEmptyForm(), status: "published" });
        setIsCreateModeForced(false);
      }
      setSelectedRegistryIds([]);
      await loadPages();
      showToast(
        "Deleted",
        `Deleted ${Number(data?.deleted_count) || deletedIds.size} compare pages`,
        "success",
      );
    } catch (err) {
      const message = err?.message || "Failed to delete selected compare pages";
      setError(message);
      showToast("Error", message, "error");
    } finally {
      setBulkUpdating(false);
    }
  };

  const deleteRegistryPage = async (page) => {
    const pageId = Number(page?.id);
    if (!Number.isInteger(pageId) || pageId <= 0) return;
    const confirmed = window.confirm(
      `Delete "${page.title || page.slug || "this compare page"}"?`,
    );
    if (!confirmed) return;

    setDeleting(true);
    setError("");
    try {
      const response = await fetch(
        buildUrl(`/api/admin/compare-pages/${pageId}`),
        {
          method: "DELETE",
          headers: authHeaders(),
        },
      );
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data?.message || `HTTP ${response.status}`);
      }

      setPages((prev) => prev.filter((item) => Number(item.id) !== pageId));
      setSelectedRegistryIds((prev) => prev.filter((id) => id !== pageId));
      if (Number(selectedPageId) === pageId) {
        setSelectedPageId(null);
        setForm({ ...createEmptyForm(), status: "published" });
        setIsCreateModeForced(false);
      }
      await loadPages();
      showToast("Deleted", "Compare page removed", "success");
    } catch (err) {
      const message = err?.message || "Failed to delete compare page";
      setError(message);
      showToast("Error", message, "error");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="admin-reference-screen admin-reference-compare">
      <div >
        {toasts.map((toast) => (
          <div
            key={toast.id}

          >
            {toast.type === "success" ? (
              <FaCheckCircle  />
            ) : (
              <FaExclamationCircle  />
            )}
            <div >
              <p >{toast.title}</p>
              <p >{toast.message}</p>
            </div>
            <button
              type="button"
              onClick={() =>
                setToasts((prev) => prev.filter((item) => item.id !== toast.id))
              }

            >
              <FaTimes  />
            </button>
          </div>
        ))}
      </div>

      <section className="admin-reference-heading">
        <div className="admin-reference-heading-copy">
          <h1>Compare pages</h1>
          <p>Create and manage SEO-friendly product comparison pages.</p>
        </div>

        <div className="admin-reference-heading-actions">
          <details className="admin-compare-actions-menu">
            <summary aria-label="More compare page actions" title="More actions">
              <FaEllipsisV aria-hidden="true" />
            </summary>
            <div>
              <button
                type="button"
                onClick={loadPages}
                disabled={loading || saving || deleting}
              >
                Refresh pages
              </button>
              <button
                type="button"
                onClick={syncAutomaticPages}
                disabled={loading || saving || deleting || syncingAutomaticPages}
              >
                {syncingAutomaticPages ? <FaSpinner /> : <FaMagic />}
                Auto Sync
              </button>
              <button
                type="button"
                onClick={refreshCompetitorAnalysis}
                disabled={refreshingCompetitors}
              >
                {refreshingCompetitors ? <FaSpinner /> : <FaSyncAlt />}
                Refresh Competitors
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelectedRegistryIds([]);
                  setSelectionMode((enabled) => !enabled);
                }}
              >
                {selectionMode ? "Exit bulk selection" : "Select for bulk actions"}
              </button>
              <div className="admin-compare-menu-filters">
                <label>
                  Source
                  <select
                    value={sourceFilter}
                    onChange={(event) => {
                      setCurrentPage(1);
                      setSourceFilter(event.target.value);
                    }}
                    aria-label="Filter by source"
                  >
                    <option value="all">All Sources</option>
                    <option value="automatic">Automatic</option>
                    <option value="manual">Manual</option>
                  </select>
                </label>
                <label>
                  Launch date
                  <select
                    value={latestWindowFilter}
                    onChange={(event) => {
                      setCurrentPage(1);
                      setLatestWindowFilter(event.target.value);
                    }}
                    aria-label="Filter by launch date"
                  >
                    {LATEST_WINDOW_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </label>
                {latestWindowFilter === "custom" ? (
                  <input
                    type="date"
                    value={latestFromDate}
                    onChange={(event) => {
                      setCurrentPage(1);
                      setLatestFromDate(event.target.value);
                    }}
                    aria-label="Launch date from"
                  />
                ) : null}
              </div>
            </div>
          </details>
          <button
            type="button"
            onClick={resetDraft}
            disabled={saving || deleting}
            className="admin-action-button is-primary"
          >
            <FaPlus />
            Create comparison
          </button>
        </div>
      </section>

      <AdminWorkspaceTabs group="compare" />

      <section className="admin-reference-summary">
        {[
          {
            label: "Total Pages",
            value: totalPageCount.toLocaleString("en-IN"),
            helper: "All compare pages",
            accent: "bg-violet-50 text-violet-600",
            icon: FaSave,
          },
          {
            label: "Published",
            value: publishedPageCount.toLocaleString("en-IN"),
            helper: "Live on website",
            accent: "bg-emerald-50 text-emerald-600",
            icon: FaCheckCircle,
          },
          {
            label: "Automatic",
            value: automaticPageCount.toLocaleString("en-IN"),
            helper: "Auto-generated",
            accent: "bg-blue-50 text-[#345CFF]",
            icon: FaMagic,
          },
          {
            label: "Manual",
            value: manualPageCount.toLocaleString("en-IN"),
            helper: "Manually created",
            accent: "bg-amber-50 text-amber-500",
            icon: FaPlus,
          },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.label}>
              <div>
                <div>
                  <Icon />
                </div>
                <div>
                  <p>{card.label}</p>
                  <p>{card.value}</p>
                  <p>{card.helper}</p>
                </div>
              </div>
            </div>
          );
        })}
      </section>

      {error ? (
        <div >
          {error}
        </div>
      ) : null}

      {existingPageHint ? (
        <div className="admin-reference-compare-notice" role="status">
          <div className="admin-reference-compare-notice-copy">
            <FaExclamationCircle aria-hidden="true" />
            <div>
              <strong>Compare page already exists</strong>
              <span>
                {existingPageHint.source === "automatic"
                  ? "This automatic compare page already matches the current devices."
                  : "You can open the existing page instead of creating a duplicate."}
              </span>
              <code>{existingPageHint.route_path || "/compare"}</code>
            </div>
          </div>
          <div className="admin-reference-compare-notice-actions">
            {existingPageHint.id ? (
              <button
                type="button"
                onClick={() => loadPageDetail(existingPageHint.id)}
              >
                Open Existing Page
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => setExistingPageHint(null)}
              aria-label="Dismiss existing compare page notice"
              title="Dismiss"
            >
              <FaTimes aria-hidden="true" />
            </button>
          </div>
        </div>
      ) : null}

      <section className="admin-reference-registry">
        {activeStudioView === "registry" ? (
          <div >
          <div className="admin-reference-registry-title">
            <h2>
              Compare Page Registry
            </h2>
          </div>

          <div className="admin-reference-toolbar admin-reference-compare-toolbar">
            <div className="admin-reference-search">
              <FaSearch aria-hidden="true" />
              <input
                type="text"
                value={registryQuery}
                onChange={(event) => {
                  setCurrentPage(1);
                  setRegistryQuery(event.target.value);
                }}
                placeholder="Search by name, model or SKU..."
                aria-label="Search comparison pages"
              />
            </div>
            <div className="admin-reference-filters">
              <select
                value={segmentFilter}
                onChange={(event) => {
                  setCurrentPage(1);
                  setSegmentFilter(event.target.value);
                }}
                aria-label="Filter by category"
              >
                <option value="all">Category: All</option>
                {segmentOptions.map((option) => (
                  <option key={option} value={option}>
                    {comparePageCategory({ items: [{ product_type: option }] })}
                  </option>
                ))}
              </select>
              <select
                value={statusFilter}
                onChange={(event) => {
                  setCurrentPage(1);
                  setStatusFilter(event.target.value);
                }}
                aria-label="Filter by status"
              >
                <option value="all">Status: All</option>
                <option value="published">Published</option>
                <option value="draft">Draft</option>
              </select>
            </div>
            <button
              type="button"
              className="admin-reference-export"
              onClick={exportComparePages}
              disabled={exporting || loading}
            >
              {exporting ? <FaSpinner aria-hidden="true" /> : <FaDownload aria-hidden="true" />}
              Export
            </button>
          </div>


          {selectedRegistryIds.length ? (
            <div className="admin-reference-compare-bulk-actions">
              <span >
                {selectedRegistryIds.length} selected
              </span>
              <div >
                <button
                  type="button"
                  onClick={() => bulkUpdateSelectedPages({ status: "published" })}
                  disabled={bulkUpdating}

                >
                  <FaCheckCircle  />
                  Publish
                </button>
                <button
                  type="button"
                  onClick={() => bulkUpdateSelectedPages({ status: "draft" })}
                  disabled={bulkUpdating}

                >
                  <FaTimes  />
                  Draft
                </button>
                <button
                  type="button"
                  onClick={() => bulkUpdateSelectedPages({ source: "automatic" })}
                  disabled={bulkUpdating}

                >
                  <FaMagic  />
                  Automatic
                </button>
                <button
                  type="button"
                  onClick={() => bulkUpdateSelectedPages({ source: "manual" })}
                  disabled={bulkUpdating}

                >
                  <FaSave  />
                  Manual
                </button>
                <button
                  type="button"
                  onClick={bulkDeleteSelectedPages}
                  disabled={bulkUpdating}

                >
                  {bulkUpdating ? (
                    <FaSpinner  />
                  ) : (
                    <FaTrash  />
                  )}
                  Delete
                </button>
              </div>
            </div>
          ) : null}

          <div className="admin-reference-table-card">
            <div className="admin-reference-table-scroll">
              <CommonTable
                className={`hooks-table-compact${selectionMode ? " hooks-table-selectable" : ""}`}
              >
                <thead>
                  <tr>
                    {selectionMode ? <th>
                      <input
                        type="checkbox"
                        checked={allVisibleRegistryRowsSelected}
                        onChange={toggleVisibleRegistrySelection}
                        disabled={!visibleRegistryIds.length || bulkUpdating}
                        aria-label="Select visible compare pages"

                      />
                    </th> : null}
                    <th>Compare Page</th>
                    <th>Category</th>
                    <th>Products</th>
                    <th>Slug</th>
                    <th>Updated</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr>
                      <td colSpan={selectionMode ? 8 : 7}>
                        <FaSpinner  />
                      </td>
                    </tr>
                  ) : paginatedPages.length === 0 ? (
                    <tr>
                      <td colSpan={selectionMode ? 8 : 7}>
                        No compare pages found.
                      </td>
                    </tr>
                  ) : (
                    paginatedPages.map((page) => {
                      const isActive = !isCreateMode && selectedPageId === page.id;
                      return (
                        <tr key={page.id} className={isActive ? "is-selected" : ""}>
                          {selectionMode ? <td>
                            <input
                              type="checkbox"
                              checked={selectedRegistryIdSet.has(Number(page.id))}
                              onChange={() => toggleRegistryPageSelection(page.id)}
                              disabled={bulkUpdating}
                              aria-label={`Select ${page.title || page.slug || "compare page"}`}

                            />
                          </td> : null}
                          <td>
                            <button
                              type="button"
                              className="hooks-table-compare-title"
                              onClick={() => loadPageDetail(page.id)}
                            >
                              {comparePageDisplayName(page)}
                            </button>
                          </td>
                          <td>{comparePageCategory(page)}</td>
                          <td>{page.items.length.toLocaleString("en-IN")}</td>
                          <td className="hooks-table-compare-slug">
                            {page.slug || "-"}
                          </td>
                          <td>{formatRegistryDate(page.updated_at) || "-"}</td>
                          <td>
                            <span
                              className={`hooks-table-status ${
                                page.status === "published"
                                  ? "hooks-table-status-published"
                                  : "hooks-table-status-draft"
                              }`}
                            >
                              {page.status === "published" ? "Published" : "Draft"}
                            </span>
                          </td>
                          <td>
                            <div className="hooks-table-actions">
                              <button
                                type="button"
                                onClick={() => loadPageDetail(page.id)}
                                disabled={loading || deleting}
                                aria-label={`Edit ${page.title || "compare page"}`}
                                title="Edit compare page"
                              >
                                <FaEdit aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                className="hooks-table-action-danger"
                                onClick={() => deleteRegistryPage(page)}
                                disabled={deleting || bulkUpdating}
                                aria-label={`Delete ${page.title || "compare page"}`}
                                title="Delete compare page"
                              >
                                <FaTrash aria-hidden="true" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </CommonTable>
            </div>
          </div>

          <div className="admin-reference-mobile-cards admin-reference-compare-cards">
            {loading ? (
              <div >
                <FaSpinner  />
              </div>
            ) : paginatedPages.length === 0 ? (
              <div >
                No compare pages found.
              </div>
            ) : (
              paginatedPages.map((page) => {
                const isActive = !isCreateMode && selectedPageId === page.id;
                return (
                  <article
                    className={`admin-reference-compare-card${isActive ? " is-active" : ""}`}
                    key={page.id}
                  >
                    <div className="admin-reference-compare-card-heading">
                      <div>
                        {selectionMode ? (
                          <input
                            type="checkbox"
                            checked={selectedRegistryIdSet.has(Number(page.id))}
                            onChange={() => toggleRegistryPageSelection(page.id)}
                            disabled={bulkUpdating}
                            aria-label={`Select ${page.title || page.slug || "compare page"}`}
                          />
                        ) : null}
                        <div>
                          <button
                            type="button"
                            className="hooks-table-compare-title"
                            onClick={() => loadPageDetail(page.id)}
                          >
                            {comparePageDisplayName(page)}
                          </button>
                          <p>{page.slug || "-"}</p>
                        </div>
                      </div>
                      <div className="hooks-table-actions">
                        <button
                          type="button"
                          onClick={() => loadPageDetail(page.id)}
                          aria-label={`Edit ${page.title || "compare page"}`}
                        >
                          <FaEdit aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          className="hooks-table-action-danger"
                          onClick={() => deleteRegistryPage(page)}
                          disabled={deleting || bulkUpdating}
                          aria-label={`Delete ${page.title || "compare page"}`}
                        >
                          <FaTrash aria-hidden="true" />
                        </button>
                      </div>
                    </div>

                    <div className="admin-reference-compare-card-meta">
                      <div>
                        <span>Category</span>
                        <span>{comparePageCategory(page)}</span>
                      </div>
                      <div>
                        <span>Products</span>
                        <span>{page.items.length.toLocaleString("en-IN")}</span>
                      </div>
                      <div>
                        <span>Updated</span>
                        <span>{formatRegistryDate(page.updated_at) || "-"}</span>
                      </div>
                      <div>
                        <span>Status</span>
                        <span
                          className={`hooks-table-status ${
                            page.status === "published"
                              ? "hooks-table-status-published"
                              : "hooks-table-status-draft"
                          }`}
                        >
                          {page.status === "published" ? "Published" : "Draft"}
                        </span>
                      </div>
                    </div>
                  </article>
                );
              })
            )}
          </div>

          <div className="admin-reference-pagination">
            <div>
              <p>
                Showing {pageRangeStart}-{pageRangeEnd} of{" "}
                {compareStats.filtered_total.toLocaleString("en-IN")} records
              </p>
              <div className="admin-reference-pagination-controls">
              <button
                type="button"
                onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
                disabled={currentPageSafe <= 1}
              >
                {"<"}
              </button>
              {pageNumberItems.map((pageNumber) => (
                <button
                  key={pageNumber}
                  type="button"
                  onClick={() => setCurrentPage(pageNumber)}
                  className={pageNumber === currentPageSafe ? "is-active" : ""}
                >
                  {pageNumber}
                </button>
              ))}
              {pageNumberItems[pageNumberItems.length - 1] < totalPages ? (
                <span aria-hidden="true">...</span>
              ) : null}
              <button
                type="button"
                onClick={() => setCurrentPage((prev) => Math.min(totalPages, prev + 1))}
                disabled={currentPageSafe >= totalPages}
              >
                {">"}
              </button>
              </div>
            </div>
          </div>
        </div>
        ) : null}

        {activeStudioView === "editor" ? (
          <div >
          <div >
            <div >
              <button
                type="button"
                onClick={() => setActiveStudioView("registry")}

              >
                <FaArrowLeft  />
                Registry
              </button>
              <h2 >
                Compare Page Editor
              </h2>
            </div>
            <div >ID: {editorIdentity}</div>
          </div>

          <div >
            <section >
              <h3 >
                1. Select Smartphones (2 to 3)
              </h3>

              <div >
                <div >
                  {form.items.map((item, index) => {
                    const isPrimary = item.product_id === form.primary_product_id;
                    const canMoveLeft = index > 0;
                    const canMoveRight = index < form.items.length - 1;
                    return (
                      <div
                        key={item.product_id}

                      >
                        {isPrimary ? (
                          <span >
                            Primary
                          </span>
                        ) : null}
                        <button
                          type="button"
                          onClick={() => handleRemoveItem(item.product_id)}

                        >
                          <FaTimes  />
                        </button>
                        <div >
                          <div >
                            <span  />
                            <span  />
                            <span  />
                            <span  />
                          </div>
                          <DeviceThumb
                            item={enhanceItemWithThumb(item)}
                            index={index}

                            alt={`${item.product_name} thumbnail`}
                          />
                          <div >
                            <p >
                              {item.product_name}
                            </p>
                            <p >
                              {item.brand_name || "Unknown brand"}
                            </p>
                          </div>
                        </div>
                        <div >
                          {!isPrimary ? (
                            <button
                              type="button"
                              onClick={() => handleSetPrimary(item.product_id)}

                            >
                              Make Primary
                            </button>
                          ) : (
                            <span >
                              Primary Device
                            </span>
                          )}
                          <div >
                            {canMoveLeft ? (
                              <button
                                type="button"
                                onClick={() => handleMoveItem(index, -1)}

                                aria-label="Move device left"
                              >
                                <span >{"<"}</span>
                              </button>
                            ) : null}
                            {canMoveRight ? (
                              <button
                                type="button"
                                onClick={() => handleMoveItem(index, 1)}

                                aria-label="Move device right"
                              >
                                <span >{">"}</span>
                              </button>
                            ) : null}
                          </div>
                        </div>
                      </div>
                    );
                  })}

                  {form.items.length < MAX_COMPARE_ITEMS ? (
                    <button
                      type="button"
                      onClick={() => searchInputRef.current?.focus()}

                    >
                      <div>
                        <p >+</p>
                        <p >
                          Add Device
                        </p>
                        <p >
                          ({form.items.length} to 3 devices)
                        </p>
                      </div>
                    </button>
                  ) : null}
                </div>

                <div >
                  <button
                    type="button"
                    onClick={() => fetchSuggestions(form.primary_product_id, true)}
                    disabled={!form.primary_product_id || suggestionsLoading}

                  >
                    {suggestionsLoading ? (
                      <FaSpinner  />
                    ) : (
                      <FaMagic />
                    )}
                    Suggest device combinations
                  </button>

                  {form.items.length ? (
                    <button
                      type="button"
                      onClick={() => {
                        setForm((prev) => ({
                          ...prev,
                          items: [],
                          primary_product_id: null,
                        }));
                        setSuggestions([]);
                      }}

                    >
                      <FaTrash  />
                      Clear all
                    </button>
                  ) : null}
                </div>

                <div >
                  <FaSearch  />
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={searchQuery}
                    onChange={(event) => setSearchQuery(event.target.value)}
                    id="compare-page-device-search"
                    placeholder="Search smartphones to add into this compare page"

                  />
                </div>

                {searchQuery.trim().length >= 2 ? (
                  <div >
                    {searchLoading ? (
                      <div >
                        <span >
                          <FaSpinner  />
                          Searching smartphones
                        </span>
                      </div>
                    ) : searchResults.length === 0 ? (
                      <div >
                        No smartphone results found.
                      </div>
                    ) : (
                      <div >
                        {searchResults.map((item, index) => {
                          const alreadyAdded = form.items.some(
                            (entry) => entry.product_id === item.product_id,
                          );
                          return (
                            <div
                              key={item.product_id}

                            >
                              <div >
                                <DeviceThumb
                                  item={enhanceItemWithThumb(item)}
                                  index={index}

                                  alt={`${item.product_name} thumbnail`}
                                />
                                <div >
                                  <p >
                                    {item.product_name}
                                  </p>
                                  <p >
                                    {item.brand_name || "Unknown brand"}
                                    {item.best_price != null
                                      ? ` | Rs ${Number(item.best_price).toLocaleString("en-IN")}`
                                      : ""}
                                  </p>
                                </div>
                              </div>
                              <div >
                                <button
                                  type="button"
                                  onClick={() => addItemToForm(item, false)}
                                  disabled={
                                    alreadyAdded ||
                                    (form.items.length >= MAX_COMPARE_ITEMS &&
                                      !alreadyAdded)
                                  }

                                >
                                  {alreadyAdded ? "Added" : "Add"}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handlePrimarySelection(item)}
                                  disabled={
                                    form.items.length >= MAX_COMPARE_ITEMS &&
                                    !alreadyAdded
                                  }

                                >
                                  Use as Primary
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                ) : null}

                {form.primary_product_id && availableSuggestions.length ? (
                  <div >
                    {availableSuggestions.map((item) => (
                      <button
                        key={`suggestion-${item.product_id}`}
                        type="button"
                        onClick={() => handleAddSuggestion(item)}
                        disabled={form.items.length >= MAX_COMPARE_ITEMS}

                      >
                        {`+ ${item.product_name}`}
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>
            </section>

            <section >
              <h3 >2. SEO Settings</h3>
              <div >
                <div>
                  <label >
                    Slug
                  </label>
                  <div >
                    <input
                      type="text"
                      value={form.slug}
                      onChange={(event) => setField("slug", event.target.value)}
                      placeholder={previewSlug || "auto generated on save"}

                    />
                    <button
                      type="button"
                      onClick={() => copyValue(previewSlug, "Slug")}

                    >
                      Copy
                    </button>
                  </div>
                </div>

                <div>
                  <div >
                    <label >
                      SEO Title
                    </label>
                    <span >
                      {form.title.length || previewTitle.length}/70
                    </span>
                  </div>
                  <input
                    type="text"
                    value={form.title}
                    onChange={(event) => setField("title", event.target.value)}
                    placeholder={previewTitle}

                  />
                </div>

                <div>
                  <div >
                    <label >
                      Meta Description
                    </label>
                    <span >
                      {form.meta_description.length || previewDescription.length}/160
                    </span>
                  </div>
                  <textarea
                    value={form.meta_description}
                    onChange={(event) => setField("meta_description", event.target.value)}
                    placeholder={previewDescription}
                    rows={3}

                  />
                </div>
              </div>
            </section>

            <section >
              <h3 >
                3. Publishing Settings
              </h3>

              <div >
                <div>
                  <label >
                    Status
                  </label>
                  <select
                    value={form.status}
                    onChange={(event) => setField("status", event.target.value)}

                  >
                    <option value="draft">Draft</option>
                    <option value="published">Published</option>
                  </select>
                </div>
                <div>
                  <label >
                    Source
                  </label>
                  <select
                    value={form.source}
                    onChange={(event) => setField("source", event.target.value)}

                  >
                    <option value="automatic">Automatic</option>
                    <option value="manual">Manual</option>
                  </select>
                </div>
                <div>
                  <label >
                    Generation Reason
                  </label>
                  <select
                    value={form.generation_reason}
                    onChange={(event) =>
                      setField("generation_reason", event.target.value)
                    }

                  >
                    <option value="">Select reason</option>
                    {generationReasonOptions.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div >
                <div>
                  <label >
                    Segment Label
                  </label>
                  <input
                    type="text"
                    value={form.segment_label}
                    onChange={(event) => setField("segment_label", event.target.value)}
                    placeholder={previewSegmentLabel || "Premium"}

                  />
                </div>
                <div>
                  <label >
                    Smartphone Type Label
                  </label>
                  <input
                    type="text"
                    value={form.smartphone_type_label}
                    onChange={(event) =>
                      setField("smartphone_type_label", event.target.value)
                    }
                    placeholder="Camera Flagship"

                  />
                </div>
              </div>

              <div >
                <label >
                  Route Path (Auto-generated)
                </label>
                <div >
                  <input
                    type="text"
                    value={currentRoutePath}
                    readOnly

                  />
                  <button
                    type="button"
                    onClick={() => copyValue(currentRoutePath, "Route path")}

                  >
                    Copy
                  </button>
                </div>
              </div>
            </section>

            <section >
              <h3 >4. Live Preview</h3>

              <div >
                <div >
                  <div >
                    {form.items.length ? (
                      form.items.slice(0, MAX_COMPARE_ITEMS).map((item, index) => (
                        <React.Fragment key={`preview-${item.product_id}`}>
                          <DeviceThumb
                            item={enhanceItemWithThumb(item)}
                            index={index}

                            alt={`${item.product_name} preview`}
                          />
                          {index < Math.min(form.items.length, MAX_COMPARE_ITEMS) - 1 ? (
                            <span >VS</span>
                          ) : null}
                        </React.Fragment>
                      ))
                    ) : (
                      <div >
                        Add devices to preview compare layout
                      </div>
                    )}
                  </div>

                  <div >
                    <h4 >
                      {previewTitle}
                    </h4>
                    <a
                      href={`${SITE_ORIGIN}${currentRoutePath}`}
                      target="_blank"
                      rel="noreferrer"

                    >
                      {`${SITE_ORIGIN}${currentRoutePath}`}
                      <FaExternalLinkAlt  />
                    </a>
                    <p >
                      {previewDescription}
                    </p>
                    <div >
                      <span >
                        {form.items.length} Devices
                      </span>
                      <span >
                        {form.source === "automatic" ? "Auto Generated" : "Manual"}
                      </span>
                      <span >
                        {form.updated_at
                          ? `Updated ${formatDateTime(form.updated_at)}`
                          : "Not saved yet"}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            <section >
              <div >
                {form.id ? (
                  <button
                    type="button"
                    onClick={deletePage}
                    disabled={saving || deleting}

                  >
                    {deleting ? <FaSpinner  /> : <FaTrash />}
                    Delete Page
                  </button>
                ) : (
                  <span >
                    Create a published compare page
                  </span>
                )}

                <div >
                  <button
                    type="button"
                    onClick={() => handleSaveAs("draft")}
                    disabled={loading || saving || deleting}

                  >
                    {saving && form.status === "draft" ? (
                      <FaSpinner  />
                    ) : (
                      <FaSave />
                    )}
                    Save Draft
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSaveAs("published")}
                    disabled={loading || saving || deleting}

                  >
                    {saving && form.status === "published" ? (
                      <FaSpinner  />
                    ) : (
                      <FaSave />
                    )}
                    Publish Page
                  </button>
                </div>
              </div>
            </section>
          </div>
        </div>
        ) : null}
      </section>
    </div>
  );
}

