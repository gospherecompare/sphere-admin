import CommonTable from "../Ui/CommonTable";
import "./BlogEditor.css";
import React, {
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useOutletContext, useParams } from "react-router-dom";
import Cookies from "js-cookie";
import {
  FaBold,
  FaCode,
  FaChevronDown,
  FaChevronLeft,
  FaChevronRight,
  FaCopy,
  FaDownload,
  FaEllipsisV,
  FaEraser,
  FaFilter,
  FaItalic,
  FaLink,
  FaListOl,
  FaListUl,
  FaNewspaper,
  FaPen,
  FaPlus,
  FaQuoteRight,
  FaRedo,
  FaRegEye,
  FaSearch,
  FaSyncAlt,
  FaTable,
  FaStrikethrough,
  FaUndo,
  FaUnderline,
  FaUpload,
  FaTrashAlt,
  FaTag,
  FaImage,
  FaStar,
  FaCheckCircle,
  FaCalendarAlt,
  FaUserEdit,
} from "react-icons/fa";
import { buildUrl, getAuthToken } from "../../api";
import { uploadToCloudinary } from "../../config/cloudinary";
import { requestDeleteApproval } from "../../utils/deleteApproval";
import {
  isBlogPublishedAtInFuture,
  parseBlogPublishedAt,
  toBlogDateTimeLocalValue,
} from "../../utils/blogDateTime";
import { getAuthorOptions, syncRbacState } from "../../utils/rbacStore";
import { useToast } from "../Ui/ToastProvider";
import TiptapStoryEditor from "./TiptapStoryEditor";

const DEFAULT_PRODUCT_TEMPLATE = [
  "{{product_name}} is powered by {{processor}} and features {{display}}.",
  "It comes with {{battery}} and {{main_camera}} for everyday usage.",
  "Current pricing is around {{price}}.",
].join("\n\n");

const DEFAULT_CUSTOM_TEMPLATE = [
  "Write your custom news update here.",
  "Example: Weekly mobile launch highlights and the gadgets worth tracking.",
].join("\n\n");

const PRODUCT_TYPE_LABELS = {
  smartphone: "Smartphones",
  laptop: "Laptops",
  tv: "TVs",
};

const STORY_CATEGORY_OPTIONS = [
  { value: "technology", label: "Technology" },
  { value: "ai", label: "AI" },
  { value: "smartphones", label: "Smartphones" },
  { value: "chips", label: "Chips & Semiconductors" },
  { value: "laptops", label: "Laptops" },
  { value: "software", label: "Software" },
  { value: "cybersecurity", label: "Cybersecurity" },
  { value: "consumer-tech", label: "Consumer Tech" },
  { value: "apps", label: "Apps" },
  { value: "internet", label: "Internet" },
  { value: "science", label: "Science" },
  { value: "space", label: "Space" },
  { value: "health-tech", label: "Health Technology" },
  { value: "renewable-energy", label: "Renewable Energy" },
  { value: "sports-technology", label: "Sports Technology" },
  { value: "wearables", label: "Wearables" },
  { value: "sports-science", label: "Sports Science" },
  { value: "launches", label: "Launches" },
  { value: "guides", label: "Guides" },
  { value: "gadgets", label: "Gadgets" },
  { value: "mobiles", label: "Mobiles (Legacy)" },
  { value: "news", label: "News" },
];
const NEWS_ARTICLES_PAGE_SIZE = 5;

const HERO_IMAGE_SOURCE = {
  ASSET: "asset",
  NONE: "none",
  URL: "url",
};

const normalizeHeroImageSource = (value) => {
  const text = String(value || "")
    .trim()
    .toLowerCase();
  if (!text) return "";
  if (text === "asset" || text === "product" || text === "product_asset")
    return HERO_IMAGE_SOURCE.ASSET;
  if (text === "none" || text === "removed" || text === "empty")
    return HERO_IMAGE_SOURCE.NONE;
  if (text === "url" || text === "upload" || text === "custom")
    return HERO_IMAGE_SOURCE.URL;
  return "";
};

const inferHeroImageSource = (heroImage, productImages = []) => {
  if (!heroImage) return HERO_IMAGE_SOURCE.URL;
  return Array.isArray(productImages) && productImages.includes(heroImage)
    ? HERO_IMAGE_SOURCE.ASSET
    : HERO_IMAGE_SOURCE.URL;
};

const toPlainObject = (value) => {
  if (value && typeof value === "object" && !Array.isArray(value)) return value;

  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        return parsed;
      }
    } catch {
      return {};
    }
  }

  return {};
};

const normalizeImageSource = (value) => {
  if (!value) return "";

  if (typeof value === "string") return value.trim();

  if (typeof value === "object") {
    const candidate = [
      value.url,
      value.src,
      value.image_url,
      value.image,
      value.cover_image,
      value.thumbnail,
      value.href,
    ].find((entry) => typeof entry === "string" && entry.trim());

    return candidate ? String(candidate).trim() : "";
  }

  return "";
};

const collectImageCandidates = (...inputs) => {
  const seen = new Set();
  const images = [];

  inputs.forEach((input) => {
    const values = Array.isArray(input) ? input : [input];
    values.forEach((value) => {
      const normalized = normalizeImageSource(value);
      if (!normalized || seen.has(normalized)) return;
      seen.add(normalized);
      images.push(normalized);
    });
  });

  return images;
};

const getFirstImageCandidate = (...inputs) =>
  collectImageCandidates(...inputs)[0] || "";

const getProductThumbnail = (product) =>
  getFirstImageCandidate(
    product?.image,
    product?.hero_image,
    product?.image_url,
    product?.cover_image,
    product?.thumbnail,
    product?.images,
  );

const formatDateLabel = (value) => {
  if (!value) return "Not updated yet";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);

  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
};

const formatDateParts = (value, isPublishedAt = false) => {
  if (!value) return { dateLabel: "--", timeLabel: "" };
  const date = isPublishedAt ? parseBlogPublishedAt(value) : new Date(value);
  if (!date || Number.isNaN(date.getTime()))
    return { dateLabel: "--", timeLabel: "" };

  return {
    dateLabel: new Intl.DateTimeFormat(undefined, {
      month: "short",
      day: "2-digit",
      year: "numeric",
    }).format(date),
    timeLabel: new Intl.DateTimeFormat(undefined, {
      hour: "2-digit",
      minute: "2-digit",
    }).format(date),
  };
};

const isFutureDateValue = (value) => {
  return isBlogPublishedAtInFuture(value);
};

const isBlogRowPublished = (row) => {
  const baseStatus = String(row?.status || "")
    .trim()
    .toLowerCase();
  return typeof row?.is_published === "boolean"
    ? row.is_published
    : baseStatus === "published";
};

const getListingStatusKey = (row) => {
  if (isBlogRowPublished(row)) {
    return isFutureDateValue(row?.published_at) ? "scheduled" : "published";
  }

  return "draft";
};

const getListingStatusLabel = (row) => {
  const key = getListingStatusKey(row);
  if (key === "scheduled") return "Scheduled";
  if (key === "published") return "Published";
  return "Draft";
};

const LISTING_STATUS_BADGES = {
  all: "border-slate-200 bg-slate-50 text-slate-700",
  draft: "border-amber-200 bg-amber-50 text-amber-700",
  published: "border-emerald-200 bg-emerald-50 text-emerald-700",
  scheduled: "border-blue-200 bg-blue-50 text-blue-700",
  trash: "border-rose-200 bg-rose-50 text-rose-700",
};

const getAiSummaryStatusMeta = (value = "not_created") => {
  const normalized = String(value || "not_created")
    .trim()
    .toLowerCase();

  if (normalized === "generated") {
    return {
      label: "Ready",
      className: "border border-emerald-200 bg-emerald-50 text-emerald-700",
    };
  }

  if (normalized === "generating") {
    return {
      label: "Generating",
      className: "border border-amber-200 bg-amber-50 text-amber-700",
    };
  }

  if (normalized === "pending") {
    return {
      label: "Queued",
      className: "border border-amber-200 bg-amber-50 text-amber-700",
    };
  }

  if (normalized === "waiting_for_data") {
    return {
      label: "Waiting",
      className: "border border-sky-200 bg-sky-50 text-sky-700",
    };
  }

  if (normalized === "failed") {
    return {
      label: "Failed",
      className: "border border-rose-200 bg-rose-50 text-rose-700",
    };
  }

  if (normalized === "disabled") {
    return {
      label: "Disabled",
      className: "border border-slate-200 bg-slate-50 text-slate-500",
    };
  }

  return {
    label: "Not created",
    className: "border border-slate-200 bg-slate-50 text-slate-500",
  };
};

const getDefaultAuthorName = () => {
  try {
    return String(Cookies.get("username") || "").trim();
  } catch {
    return "";
  }
};

const parseCommaSeparatedList = (value) =>
  Array.from(
    new Set(
      String(value || "")
        .split(/[,;\n]+/)
        .map((item) => String(item || "").trim())
        .filter(Boolean),
    ),
  );

const formatCommaSeparatedList = (values = []) =>
  Array.isArray(values) ? values.join(", ") : "";

const countWords = (value) =>
  String(value || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;

const formatWordCountLabel = (value) => {
  const count = countWords(value);
  return `${count} ${count === 1 ? "word" : "words"}`;
};

const getDefaultStoryCategory = (mode = "general") =>
  mode === "product" ? "launches" : "technology";

const normalizeSelectedProductIds = (...sources) => {
  const seen = new Set();
  const ids = [];

  const pushValue = (value) => {
    const normalized = Number(
      value && typeof value === "object"
        ? (value.product_id ?? value.productId ?? value.id)
        : value,
    );
    if (
      !Number.isInteger(normalized) ||
      normalized <= 0 ||
      seen.has(normalized)
    ) {
      return;
    }
    seen.add(normalized);
    ids.push(normalized);
  };

  sources.forEach((source) => {
    if (Array.isArray(source)) {
      source.forEach(pushValue);
      return;
    }
    pushValue(source);
  });

  return ids;
};

const orderSelectedProducts = (products = [], productIds = []) => {
  const byId = new Map(
    (Array.isArray(products) ? products : [])
      .map((product) => [Number(product?.product_id), product])
      .filter(([productId]) => Number.isInteger(productId) && productId > 0),
  );
  const orderedIds = normalizeSelectedProductIds(productIds);
  return orderedIds.map((productId) => byId.get(productId)).filter(Boolean);
};

const buildSelectedProductNames = (products = []) =>
  (Array.isArray(products) ? products : [])
    .map((product) => String(product?.name || "").trim())
    .filter(Boolean);

const buildDefaultProductStoryTitle = (products = []) => {
  const names = buildSelectedProductNames(products);
  if (names.length === 0) return "";
  if (names.length === 1) {
    return `${names[0]} - Specs, Price and Highlights`;
  }
  if (names.length === 2) {
    return `${names[0]} vs ${names[1]}: Specs, price and key differences`;
  }
  if (names.length === 3) {
    return `${names[0]}, ${names[1]} and ${names[2]}: Launches, pricing and highlights`;
  }
  return `${names[0]}, ${names[1]} and ${names.length - 2} more: Launch roundup`;
};

const buildProductSelectionAlt = (products = []) => {
  const names = buildSelectedProductNames(products);
  if (names.length === 0) return "";
  if (names.length === 1) return names[0];
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  return `${names[0]}, ${names[1]} and more`;
};

const normalizeBlogTags = (value) => {
  if (Array.isArray(value)) {
    return parseCommaSeparatedList(value.join(", "));
  }

  if (typeof value === "string") {
    return parseCommaSeparatedList(value);
  }

  if (value && typeof value === "object") {
    return parseCommaSeparatedList(value.tags || value.keywords || "");
  }

  return [];
};

const tagsToInputValue = (value) =>
  formatCommaSeparatedList(normalizeBlogTags(value));

const normalizeBoolean = (value) => {
  if (typeof value === "string") {
    const normalized = value.trim().toLowerCase();
    if (!normalized) return false;
    return ["1", "true", "yes", "on"].includes(normalized);
  }

  return Boolean(value);
};

const getCategoryLabel = (value) =>
  STORY_CATEGORY_OPTIONS.find(
    (option) =>
      option.value ===
      String(value || "")
        .trim()
        .toLowerCase(),
  )?.label ||
  String(value || "").trim() ||
  "News";

const toDateTimeLocalValue = (value) => {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";

  const pad = (num) => String(num).padStart(2, "0");
  const year = date.getFullYear();
  const month = pad(date.getMonth() + 1);
  const day = pad(date.getDate());
  const hours = pad(date.getHours());
  const minutes = pad(date.getMinutes());
  return `${year}-${month}-${day}T${hours}:${minutes}`;
};

const getCurrentDateTimeLocalValue = () =>
  toDateTimeLocalValue(new Date());

const escapeHtml = (value) =>
  String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const decodeHtmlEntitiesOnce = (value) => {
  let text = String(value || "");
  const replacements = [
    ["&lt;", "<"],
    ["&gt;", ">"],
    ["&quot;", '"'],
    ["&#39;", "'"],
    ["&nbsp;", " "],
    ["&amp;", "&"],
  ];

  replacements.forEach(([encoded, decoded]) => {
    text = text.split(encoded).join(decoded);
  });

  return text;
};

const getArticleSummary = (row) => {
  const source = [
    row?.excerpt,
    row?.summary,
    row?.content_plain,
    row?.content,
    row?.content_rendered,
    row?.content_template,
    row?.body,
  ].find((value) => typeof value === "string" && value.trim());

  if (!source) {
    return row?.slug
      ? `/blog/${row.slug}`
      : "Add a short article summary";
  }

  const plainText = decodeHtmlEntitiesOnce(
    sanitizeArticleMarkup(source).replace(/<[^>]*>/g, " "),
  )
    .replace(/\s+/g, " ")
    .trim();

  return plainText.length > 150
    ? `${plainText.slice(0, 147).trimEnd()}...`
    : plainText;
};

const containsArticleMarkup = (value) =>
  /<\s*\/?(?:p|br|h[1-6]|ul|ol|li|table|thead|tbody|tr|th|td|blockquote|pre|code|figure|figcaption|img)\b/i.test(
    String(value || ""),
  );

const normalizeArticleContent = (value) => {
  let text = String(value || "")
    .replace(/\r\n?/g, "\n")
    .trim();

  // Older stories can contain encoded HTML. Decode only until the structural
  // tags appear so text such as "3 &lt; 5" remains text instead of becoming a tag.
  for (
    let pass = 0;
    pass < 3 && text && !containsArticleMarkup(text);
    pass += 1
  ) {
    const next = decodeHtmlEntitiesOnce(text);
    if (next === text) break;
    text = next;
  }

  return text;
};

const applyInlineBoldMarkers = (value) =>
  String(value || "")
    .split(/(<(?:pre|code)\b[^>]*>[\s\S]*?<\/(?:pre|code)>)/gi)
    .map((segment) => {
      if (/^<(?:pre|code)\b/i.test(segment)) return segment;

      return segment
        .split(/(<[^>]+>)/g)
        .map((part) => {
          if (!part || part.startsWith("<")) return part;

          return part
            .replace(/\*\*([\s\S]*?)\*\*/g, (full, inner) => {
              const text = String(inner || "");
              return text.trim() ? `<strong>${text}</strong>` : full;
            })
            .replace(/__([\s\S]*?)__/g, (full, inner) => {
              const text = String(inner || "");
              return text.trim() ? `<strong>${text}</strong>` : full;
            });
        })
        .join("");
    })
    .join("");

const renderBlogTemplatePreview = (content, tokenMap = {}) =>
  normalizeArticleContent(content).replace(
    /\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g,
    (full, key) => {
      const normalizedKey = String(key || "")
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9_]+/g, "_");
      const value = toPlainObject(tokenMap)[normalizedKey];
      return value == null || value === "" ? full : escapeHtml(String(value));
    },
  );

const hasStructuredArticleMarkup = (value) =>
  /<\s*(?:p|br|h[1-6]|ul|ol|li|table|thead|tbody|tr|th|td|blockquote|pre|code|a|strong|em|b|i|u|s|del|figure|figcaption|img)\b/i.test(
    normalizeArticleContent(value),
  );

const sanitizeArticleMarkup = (value) => {
  const normalized = normalizeArticleContent(value)
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<(\/?)(?:div|section|article)\b[^>]*>/gi, (_, closing) =>
      closing ? "</p>" : "<p>",
    )
    .replace(
      /<(script|style|iframe|object|embed|form|input|button|textarea|select|svg|canvas)[^>]*>[\s\S]*?<\/\1>/gi,
      "",
    )
    .replace(/<h1\b/gi, "<h2")
    .replace(/<\/h1>/gi, "</h2>")
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(
      /\s(?:style|class|id|aria-[\w-]+|data-[\w-]+)\s*=\s*("[^"]*"|'[^']*')/gi,
      "",
    )
    .replace(/\s(?:style|class|id)\s*=\s*[^\s>]+/gi, "")
    .replace(/href\s*=\s*(['"])\s*javascript:[^'"]*\1/gi, 'href="#"')
    .replace(/src\s*=\s*(['"])\s*javascript:[^'"]*\1/gi, "")
    .replace(/&nbsp;/gi, " ")
    .replace(/<p>\s*(?:<br\s*\/?>|\s)*<\/p>/gi, "");

  return applyInlineBoldMarkers(normalized)
    .replace(
      /<(?!\/?(?:p|br|strong|em|b|i|u|s|del|code|pre|a|ul|ol|li|h2|h3|h4|h5|h6|blockquote|table|thead|tbody|tr|th|td|figure|figcaption|img)\b)[^>]+>/gi,
      "",
    )
    .trim();
};

const buildInlineImageHtml = (source, { alt = "", caption = "" } = {}) => {
  const normalizedSource = String(source || "").trim();
  if (!normalizedSource) return "";

  const normalizedAlt = String(alt || "").trim();
  const normalizedCaption = String(caption || "").trim();

  return [
    `<img src="${escapeHtml(normalizedSource)}" alt="${escapeHtml(
      normalizedAlt,
    )}" />`,
    normalizedCaption ? `<p><em>${escapeHtml(normalizedCaption)}</em></p>` : "",
    "<p><br /></p>",
  ].join("");
};

const buildEditorSurfaceHtml = (value) => {
  const content = normalizeArticleContent(value);
  if (!content) return "";

  if (hasStructuredArticleMarkup(content)) {
    return sanitizeArticleMarkup(content);
  }

  return content
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean)
    .map(
      (paragraph) =>
        `<p>${applyInlineBoldMarkers(
          escapeHtml(paragraph).replace(/\n/g, "<br />"),
        )}</p>`,
    )
    .join("");
};

const buildArticlePreviewHtml = (value) => {
  const content = normalizeArticleContent(value);
  if (!content) return "";

  if (hasStructuredArticleMarkup(content)) {
    return sanitizeArticleMarkup(content)
      .replace(
        /<table\b([^>]*)>/gi,
        '<div class="article-table-wrap"><table$1>',
      )
      .replace(/<\/table>/gi, "</table></div>");
  }

  return content
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean)
    .map(
      (paragraph) =>
        `<p>${applyInlineBoldMarkers(
          escapeHtml(paragraph).replace(/\n/g, "<br />"),
        )}</p>`,
    )
    .join("");
};

const clampTableCount = (value, fallback, min = 1, max = 12) => {
  const parsed = Number.parseInt(String(value || "").trim(), 10);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
};

const hasMeaningfulArticleContent = (value) =>
  Boolean(
    buildEditorSurfaceHtml(value)
      .replace(/<[^>]+>/g, " ")
      .replace(/&nbsp;/gi, " ")
      .replace(/\s+/g, "")
      .trim(),
  );

const collectArticleTemplateTokens = (value) => {
  const source = String(value || "");
  const tokens = new Set();
  const matcher = /\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g;
  let match = matcher.exec(source);

  while (match) {
    const token = String(match[1] || "")
      .trim()
      .toLowerCase();
    if (token) tokens.add(token);
    match = matcher.exec(source);
  }

  return Array.from(tokens);
};

const resolveStoredArticleContent = (record, fallback = "") => {
  const candidateFields = [
    record?.content_template,
    record?.content_rendered,
    record?.content,
    record?.content_html,
    record?.body,
    record?.body_html,
    record?.article_body,
    record?.story_body,
    fallback,
  ];

  const match = candidateFields.find((value) =>
    hasMeaningfulArticleContent(value),
  );

  return normalizeArticleContent(match || fallback);
};

const NewsWorkspaceTabs = () => (
  <nav
    className="admin-workspace-tabs admin-news-tabs"
    aria-label="Content sections"
  >
    <button
      type="button"
      className="admin-workspace-tab is-active"
      aria-current="page"
    >
      News Articles
    </button>
  </nav>
);

const BlogEditor = () => {
  const toast = useToast();
  const { id: routeArticleId } = useParams();
  const setPageBreadcrumbTail = useOutletContext();
  // Auto-load article if route param is present and not already loaded
  useEffect(() => {
    if (routeArticleId && String(blogId) !== String(routeArticleId)) {
      loadBlogArticle(Number(routeArticleId));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routeArticleId]);
  const [blogMode, setBlogMode] = useState("product");
  const [productType, setProductType] = useState("smartphone");
  const [candidates, setCandidates] = useState([]);
  const [candidatesLoading, setCandidatesLoading] = useState(false);
  const [candidateProductId, setCandidateProductId] = useState(null);
  const [selectedProductIds, setSelectedProductIds] = useState([]);
  const [selectedProducts, setSelectedProducts] = useState([]);
  const [selectedProductId, setSelectedProductId] = useState(null);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [tokenMap, setTokenMap] = useState({});
  const [tokenKeys, setTokenKeys] = useState([]);
  const [blogId, setBlogId] = useState(null);
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [excerpt, setExcerpt] = useState("");
  const [category, setCategory] = useState(getDefaultStoryCategory("product"));
  const [brandName, setBrandName] = useState("");
  const [authorName, setAuthorName] = useState(getDefaultAuthorName());
  const [authorUserId, setAuthorUserId] = useState("");
  const [authorOptions, setAuthorOptions] = useState([]);
  const [brandOptions, setBrandOptions] = useState([]);
  const [metaTitle, setMetaTitle] = useState("");
  const [metaDescription, setMetaDescription] = useState("");
  const [heroImage, setHeroImage] = useState("");
  const [heroImageSource, setHeroImageSource] = useState(HERO_IMAGE_SOURCE.NONE);
  const [heroImageAlt, setHeroImageAlt] = useState("");
  const [heroImageCaption, setHeroImageCaption] = useState("");
  const [tagsInput, setTagsInput] = useState("");
  const [featured, setFeatured] = useState(false);
  const [trending, setTrending] = useState(false);
  const [pinned, setPinned] = useState(false);
  const [publishedAt, setPublishedAt] = useState("");
  const [uploadingHeroImage, setUploadingHeroImage] = useState(false);
  const [uploadingInlineImage, setUploadingInlineImage] = useState(false);
  const [status, setStatus] = useState("draft");
  const [contentTemplate, setContentTemplate] = useState(
    DEFAULT_PRODUCT_TEMPLATE,
  );
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const lastMessageToastRef = useRef("");
  const lastErrorToastRef = useRef("");
  const [linkDialogOpen, setLinkDialogOpen] = useState(false);
  const [linkDialogUrl, setLinkDialogUrl] = useState("");
  const [linkDialogText, setLinkDialogText] = useState("");
  const [linkDialogError, setLinkDialogError] = useState("");
  const [libraryRows, setLibraryRows] = useState([]);
  const [libraryLoading, setLibraryLoading] = useState(false);
  const [libraryError, setLibraryError] = useState("");
  const [libraryTab, setLibraryTab] = useState("all");
  const [libraryStatus, setLibraryStatus] = useState("all");
  const [libraryCategoryFilter, setLibraryCategoryFilter] = useState("all");
  const [libraryAuthorFilter, setLibraryAuthorFilter] = useState("all");
  const [libraryQuery, setLibraryQuery] = useState("");
  const [libraryPage, setLibraryPage] = useState(1);
  const [selectedLibraryIds, setSelectedLibraryIds] = useState([]);
  const [bulkAuthorUserId, setBulkAuthorUserId] = useState("");
  const [bulkUpdating, setBulkUpdating] = useState(false);
  const [workspaceView, setWorkspaceView] = useState("listing");
  const [activeEditorSection, setActiveEditorSection] = useState("article");
  const [selectedLibraryId, setSelectedLibraryId] = useState(null);
  const [loadingEntryId, setLoadingEntryId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [publishingId, setPublishingId] = useState(null);
  const [newPostMenuOpen, setNewPostMenuOpen] = useState(false);
  const [libraryActionMenuId, setLibraryActionMenuId] = useState(null);
  const [composerSidebarTab, setComposerSidebarTab] = useState("post");
  const [composerPreviewOpen, setComposerPreviewOpen] = useState(false);
  const [editorUiState, setEditorUiState] = useState({
    canRedo: false,
    canUndo: false,
    hasSelection: false,
    isBlockquote: false,
    isBold: false,
    isBulletList: false,
    isCodeBlock: false,
    isEmpty: true,
    isFocused: false,
    isH2: false,
    isH3: false,
    isItalic: false,
    isLink: false,
    isOrderedList: false,
    isParagraph: true,
    isStrike: false,
    isUnderline: false,
  });
  const storyEditorRef = useRef(null);

  useEffect(() => {
    if (typeof setPageBreadcrumbTail !== "function") return undefined;

    setPageBreadcrumbTail(
      workspaceView === "composer"
        ? {
            label: blogId ? "Edit" : "Create",
            onClick: () => setWorkspaceView("listing"),
          }
        : null,
    );
    return () => setPageBreadcrumbTail(null);
  }, [blogId, setPageBreadcrumbTail, workspaceView]);
  const heroImageInputRef = useRef(null);
  const inlineImageInputRef = useRef(null);
  const linkUrlInputRef = useRef(null);
  const slugInputRef = useRef(null);
  const tagsInputRef = useRef(null);
  const deferredLibraryQuery = useDeferredValue(libraryQuery);

  const authHeaders = useMemo(() => {
    const token = getAuthToken();
    return token
      ? { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }
      : { "Content-Type": "application/json" };
  }, []);

  useEffect(() => {
    let mounted = true;

    const refreshAuthorOptions = async () => {
      try {
        const response = await fetch(
          buildUrl("/api/rbac/users?includeInactive=false"),
          {
            headers: authHeaders,
          },
        );
        const data = await response.json().catch(() => []);

        if (!response.ok) {
          throw new Error(data?.message || "Failed to load authors");
        }

        const users = Array.isArray(data) ? data : [];
        syncRbacState({ users });
        if (!mounted) return;
        setAuthorOptions(
          users.map((user) => ({
            value: String(user.id),
            label:
              user.display_name ||
              user.full_name ||
              user.author_name ||
              user.user_name ||
              user.username ||
              "User",
            secondary: user.role_title || user.role || "viewer",
            user,
          })),
        );
      } catch {
        if (!mounted) return;
        try {
          setAuthorOptions(getAuthorOptions({ includeInactive: false }));
        } catch {
          setAuthorOptions([]);
        }
      }
    };

    refreshAuthorOptions();

    const handleStorage = () => {
      if (!mounted) return;
      try {
        setAuthorOptions(getAuthorOptions({ includeInactive: false }));
      } catch {
        setAuthorOptions([]);
      }
    };
    window.addEventListener("storage", handleStorage);
    return () => {
      mounted = false;
      window.removeEventListener("storage", handleStorage);
    };
  }, [authHeaders]);

  useEffect(() => {
    let mounted = true;

    const refreshBrandOptions = async () => {
      try {
        const response = await fetch(buildUrl("/api/brands"), {
          headers: authHeaders,
        });
        const data = await response.json().catch(() => ({}));

        if (!response.ok) {
          throw new Error(data?.message || "Failed to load brands");
        }

        const rows = Array.isArray(data?.brands)
          ? data.brands
          : Array.isArray(data)
            ? data
            : [];
        const options = Array.from(
          new Set(
            rows
              .map((brand) => String(brand?.name || "").trim())
              .filter(Boolean),
          ),
        ).sort((a, b) => a.localeCompare(b));

        if (mounted) setBrandOptions(options);
      } catch {
        if (mounted) setBrandOptions([]);
      }
    };

    refreshBrandOptions();

    return () => {
      mounted = false;
    };
  }, [authHeaders]);

  const libraryStats = useMemo(() => {
    return libraryRows.reduce(
      (acc, row) => {
        acc.total += 1;
        acc[getListingStatusKey(row)] += 1;
        return acc;
      },
      {
        total: 0,
        published: 0,
        draft: 0,
        scheduled: 0,
        trash: 0,
      },
    );
  }, [libraryRows]);

  const libraryCategoryOptions = useMemo(
    () =>
      Array.from(
        new Set(
          libraryRows
            .map((row) => String(row.category || "").trim())
            .filter(Boolean),
        ),
      ).sort((a, b) => a.localeCompare(b)),
    [libraryRows],
  );

  const libraryAuthorOptions = useMemo(
    () =>
      Array.from(
        new Set(
          libraryRows
            .map((row) => String(row.author_name || "").trim())
            .filter(Boolean),
        ),
      ).sort((a, b) => a.localeCompare(b)),
    [libraryRows],
  );

  const filteredLibrary = useMemo(() => {
    const query = String(deferredLibraryQuery || "")
      .trim()
      .toLowerCase();

    return libraryRows.filter((row) => {
      const rowStatus = getListingStatusKey(row);
      const rowCategory = String(row.category || "")
        .trim()
        .toLowerCase();
      const rowAuthor = String(row.author_name || "")
        .trim()
        .toLowerCase();
      const haystack = [
        row.title,
        row.slug,
        row.category,
        row.author_name,
        row.product_names,
        row.product_name,
        row.brand_name,
        row.product_type,
        row.hero_image_alt,
        row.hero_image_caption,
        normalizeBlogTags(row.tags).join(" "),
        row.featured ? "featured" : "",
        row.trending ? "trending" : "",
        row.pinned ? "pinned" : "",
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      if (libraryTab !== "all" && rowStatus !== libraryTab) return false;
      if (libraryStatus !== "all" && rowStatus !== libraryStatus) return false;
      if (
        libraryCategoryFilter !== "all" &&
        rowCategory !==
          String(libraryCategoryFilter || "")
            .trim()
            .toLowerCase()
      ) {
        return false;
      }
      if (
        libraryAuthorFilter !== "all" &&
        rowAuthor !==
          String(libraryAuthorFilter || "")
            .trim()
            .toLowerCase()
      ) {
        return false;
      }

      return !query || haystack.includes(query);
    });
  }, [
    deferredLibraryQuery,
    libraryAuthorFilter,
    libraryCategoryFilter,
    libraryRows,
    libraryStatus,
    libraryTab,
  ]);

  const totalLibraryPages = useMemo(
    () =>
      Math.max(
        1,
        Math.ceil(filteredLibrary.length / NEWS_ARTICLES_PAGE_SIZE),
      ),
    [filteredLibrary.length],
  );
  const paginatedLibrary = useMemo(() => {
    const start = (libraryPage - 1) * NEWS_ARTICLES_PAGE_SIZE;
    return filteredLibrary.slice(
      start,
      start + NEWS_ARTICLES_PAGE_SIZE,
    );
  }, [filteredLibrary, libraryPage]);

  const selectedLibraryIdSet = useMemo(
    () => new Set(selectedLibraryIds),
    [selectedLibraryIds],
  );
  const selectedLibraryRows = useMemo(
    () =>
      libraryRows.filter((row) => selectedLibraryIdSet.has(Number(row?.id))),
    [libraryRows, selectedLibraryIdSet],
  );
  const selectedPublishedCount = selectedLibraryRows.filter((row) =>
    isBlogRowPublished(row),
  ).length;
  const selectedDraftCount = Math.max(
    0,
    selectedLibraryRows.length - selectedPublishedCount,
  );

  const selectedCandidateProduct = useMemo(() => {
    const normalizedId = Number(candidateProductId);
    if (!Number.isInteger(normalizedId) || normalizedId <= 0) return null;

    return (
      candidates.find((row) => Number(row?.product_id) === normalizedId) || null
    );
  }, [candidateProductId, candidates]);

  const selectedCandidateProductImage = useMemo(
    () => getProductThumbnail(selectedCandidateProduct),
    [selectedCandidateProduct],
  );

  const selectedPrimaryProductImage = useMemo(
    () => getProductThumbnail(selectedProduct),
    [selectedProduct],
  );

  const selectedProductBrandName = useMemo(
    () => String(selectedProduct?.brand_name || "").trim(),
    [selectedProduct?.brand_name],
  );

  const effectiveBrandName = useMemo(
    () =>
      String(
        brandName || (blogMode === "product" ? selectedProductBrandName : ""),
      ).trim(),
    [blogMode, brandName, selectedProductBrandName],
  );

  const selectedProductImageChoices = useMemo(
    () =>
      collectImageCandidates(
        selectedProduct?.hero_image,
        selectedProduct?.image,
        selectedProduct?.image_url,
        selectedProduct?.cover_image,
        selectedProduct?.thumbnail,
        selectedProduct?.images,
      ),
    [selectedProduct],
  );

  const defaultSelectedProductImage = selectedProductImageChoices[0] || "";

  const currentHeroImageSource = useMemo(
    () => normalizeHeroImageSource(heroImageSource),
    [heroImageSource],
  );

  const defaultHeroAltText = useMemo(() => {
    const productAlt =
      blogMode === "product" ? buildProductSelectionAlt(selectedProducts) : "";
    return title.trim() || productAlt || "Article thumbnail";
  }, [blogMode, selectedProducts, title]);

  const renderedTemplatePreview = useMemo(
    () => renderBlogTemplatePreview(contentTemplate, tokenMap),
    [contentTemplate, tokenMap],
  );

  const editorHasContent = useMemo(
    () => hasMeaningfulArticleContent(contentTemplate),
    [contentTemplate],
  );

  const articlePreviewHtml = useMemo(
    () => buildArticlePreviewHtml(renderedTemplatePreview),
    [renderedTemplatePreview],
  );

  const prepareEditorForExternalContent = () => {
    storyEditorRef.current?.clearSavedSelection?.();
  };

  const loadEditorTemplate = (nextContent) => {
    prepareEditorForExternalContent();
    setContentTemplate(nextContent);
  };

  const applyProductSelection = (products = [], preferredProductIds = []) => {
    const orderedProducts = orderSelectedProducts(
      products,
      preferredProductIds,
    );
    const orderedIds = normalizeSelectedProductIds(
      preferredProductIds.length ? preferredProductIds : orderedProducts,
    );
    const primaryProduct = orderedProducts[0] || null;
    const primaryProductId = orderedIds[0] || null;

    setSelectedProducts(orderedProducts);
    setSelectedProductIds(orderedIds);
    setSelectedProduct(primaryProduct);
    setSelectedProductId(primaryProductId);
  };

  const resetProductContext = () => {
    applyProductSelection([], []);
    setTokenMap({});
    setTokenKeys([]);
  };

  const hydrateProductStoryDraft = (products = [], existing = null) => {
    const orderedProducts = orderSelectedProducts(
      products,
      normalizeSelectedProductIds(products),
    );
    const primaryProduct = orderedProducts[0] || null;
    const primaryImages = collectImageCandidates(
      primaryProduct?.hero_image,
      primaryProduct?.image,
      primaryProduct?.image_url,
      primaryProduct?.cover_image,
      primaryProduct?.thumbnail,
      primaryProduct?.images,
    );

    if (existing) {
      const existingHeroSource = normalizeHeroImageSource(
        existing.hero_image_source,
      );
      setBlogId(existing.id || null);
      setSelectedLibraryId(existing.id || null);
      setTitle(existing.title || "");
      setSlug(existing.slug || "");
      setExcerpt(existing.excerpt || "");
      setCategory(existing.category || getDefaultStoryCategory("product"));
      setBrandName(existing.brand_name || primaryProduct?.brand_name || "");
      setAuthorName(existing.author_name || "");
      setAuthorUserId(
        existing.author_user_id ? String(existing.author_user_id) : "",
      );
      setMetaTitle(existing.meta_title || "");
      setMetaDescription(existing.meta_description || "");
      const heroChoice =
        existingHeroSource === HERO_IMAGE_SOURCE.NONE
          ? ""
          : existing.hero_image ||
            getFirstImageCandidate(
              primaryProduct?.hero_image,
              primaryProduct?.image,
              primaryProduct?.image_url,
              primaryProduct?.cover_image,
              primaryProduct?.thumbnail,
              primaryProduct?.images,
            );
      setHeroImage(heroChoice);
      setHeroImageSource(
        existingHeroSource || inferHeroImageSource(heroChoice, primaryImages),
      );
      setHeroImageAlt(
        existing.hero_image_alt || buildProductSelectionAlt(orderedProducts),
      );
      setHeroImageCaption(existing.hero_image_caption || "");
      setTagsInput(tagsToInputValue(existing.tags));
      setFeatured(normalizeBoolean(existing.featured));
      setTrending(normalizeBoolean(existing.trending));
      setPinned(normalizeBoolean(existing.pinned));
      setPublishedAt(toBlogDateTimeLocalValue(existing.published_at));
      setStatus(
        existing.is_published || existing.status === "published"
          ? "published"
          : "draft",
      );
      loadEditorTemplate(
        resolveStoredArticleContent(existing, DEFAULT_PRODUCT_TEMPLATE),
      );
      setMessage("Loaded saved product-linked story.");
      return;
    }

    setBlogId(null);
    setSelectedLibraryId(null);
    setTitle(buildDefaultProductStoryTitle(orderedProducts));
    setSlug("");
    setExcerpt("");
    setCategory(getDefaultStoryCategory("product"));
    setBrandName(primaryProduct?.brand_name || "");
    setAuthorName(getDefaultAuthorName());
    setAuthorUserId("");
    setMetaTitle("");
    setMetaDescription("");
    setHeroImage("");
    setHeroImageSource(HERO_IMAGE_SOURCE.NONE);
    setHeroImageAlt(buildProductSelectionAlt(orderedProducts));
    setHeroImageCaption("");
    setTagsInput("");
    setFeatured(false);
    setTrending(false);
    setPinned(false);
    setPublishedAt("");
    setStatus("draft");
    loadEditorTemplate(DEFAULT_PRODUCT_TEMPLATE);
    setMessage("Ready to draft a new product-linked story.");
  };

  const startNewProductStory = (nextType = productType) => {
    setError("");
    setMessage("Choose one or more products to start a linked story.");
    setActiveEditorSection("article");
    setWorkspaceView("composer");
    setComposerSidebarTab("post");
    setComposerPreviewOpen(false);
    setBlogMode("product");
    setProductType(nextType);
    setBlogId(null);
    setSelectedLibraryId(null);
    setCandidateProductId(null);
    setSelectedProductIds([]);
    setSelectedProducts([]);
    setSelectedProductId(null);
    setSelectedProduct(null);
    setTokenMap({});
    setTokenKeys([]);
    setTitle("");
    setSlug("");
    setExcerpt("");
    setCategory(getDefaultStoryCategory("product"));
    setBrandName("");
    setAuthorName(getDefaultAuthorName());
    setAuthorUserId("");
    setMetaTitle("");
    setMetaDescription("");
    setHeroImage("");
    setHeroImageSource(HERO_IMAGE_SOURCE.NONE);
    setHeroImageAlt("");
    setHeroImageCaption("");
    setTagsInput("");
    setFeatured(false);
    setTrending(false);
    setPinned(false);
    setPublishedAt("");
    setStatus("draft");
    loadEditorTemplate(DEFAULT_PRODUCT_TEMPLATE);
  };

  const startNewGeneralArticle = () => {
    setError("");
    setMessage("Ready for a new general article.");
    setActiveEditorSection("article");
    setWorkspaceView("composer");
    setComposerSidebarTab("post");
    setComposerPreviewOpen(false);
    setBlogMode("general");
    setBlogId(null);
    setSelectedLibraryId(null);
    setCandidateProductId(null);
    setSelectedProductIds([]);
    setSelectedProducts([]);
    setSelectedProductId(null);
    setSelectedProduct(null);
    setTokenMap({});
    setTokenKeys([]);
    setTitle("");
    setSlug("");
    setExcerpt("");
    setCategory(getDefaultStoryCategory("general"));
    setBrandName("");
    setAuthorName(getDefaultAuthorName());
    setAuthorUserId("");
    setMetaTitle("");
    setMetaDescription("");
    setHeroImage("");
    setHeroImageSource(HERO_IMAGE_SOURCE.URL);
    setHeroImageAlt("");
    setHeroImageCaption("");
    setTagsInput("");
    setFeatured(false);
    setTrending(false);
    setPinned(false);
    setPublishedAt("");
    setStatus("draft");
    loadEditorTemplate(DEFAULT_CUSTOM_TEMPLATE);
  };

  const loadLibrary = async () => {
    setLibraryLoading(true);
    setLibraryError("");

    try {
      const params = new URLSearchParams();
      params.set("limit", "100");

      const response = await fetch(
        buildUrl(`/api/admin/blogs?${params.toString()}`),
        {
          headers: authHeaders,
        },
      );
      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data?.message || "Failed to load content library");
      }

      setLibraryRows(Array.isArray(data?.rows) ? data.rows : []);
    } catch (err) {
      setLibraryRows([]);
      setLibraryError(err.message || "Failed to load content library");
    } finally {
      setLibraryLoading(false);
    }
  };

  const loadCandidates = async (
    typeOverride = productType,
    preferredProductId = null,
  ) => {
    setCandidatesLoading(true);
    setError("");

    try {
      const response = await fetch(
        buildUrl(
          `/api/admin/blogs/candidates?type=${encodeURIComponent(typeOverride)}&limit=30`,
        ),
        { headers: authHeaders },
      );
      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data?.message || "Failed to load story candidates");
      }

      const rows = Array.isArray(data?.rows) ? data.rows : [];
      setCandidates(rows);

      if (!rows.length) {
        setCandidateProductId(null);
        return;
      }

      const preferredId =
        Number(preferredProductId || candidateProductId || selectedProductId) ||
        null;
      const hasPreferred = preferredId
        ? rows.some((row) => row.product_id === preferredId)
        : false;
      setCandidateProductId(hasPreferred ? preferredId : rows[0].product_id);
    } catch (err) {
      setError(err.message || "Failed to load story candidates");
      setCandidates([]);
      setCandidateProductId(null);
    } finally {
      setCandidatesLoading(false);
    }
  };

  const loadProductContext = async (
    productIds,
    { resetDraft = false, hydrateExisting = false } = {},
  ) => {
    const normalizedIds = normalizeSelectedProductIds(productIds);
    if (normalizedIds.length === 0) {
      resetProductContext();
      return;
    }

    setError("");

    try {
      const response = await fetch(buildUrl("/api/admin/blogs/context"), {
        method: "POST",
        headers: authHeaders,
        body: JSON.stringify({
          product_ids: normalizedIds,
          primary_product_id: normalizedIds[0],
          match_existing: hydrateExisting,
        }),
      });
      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data?.message || "Failed to load story suggestions");
      }

      const orderedIds = normalizeSelectedProductIds(
        data?.product_ids?.length ? data.product_ids : normalizedIds,
      );
      const products = orderSelectedProducts(data?.products || [], orderedIds);
      applyProductSelection(products, orderedIds);
      setTokenMap(data?.token_map || {});
      setTokenKeys(Array.isArray(data?.token_keys) ? data.token_keys : []);

      if (resetDraft) {
        hydrateProductStoryDraft(
          products,
          hydrateExisting ? data?.existing_blog || null : null,
        );
        return;
      }

      const primaryProduct = products[0] || null;
      const primaryImages = collectImageCandidates(
        primaryProduct?.hero_image,
        primaryProduct?.image,
        primaryProduct?.image_url,
        primaryProduct?.cover_image,
        primaryProduct?.thumbnail,
        primaryProduct?.images,
      );
      const fallbackHero = getFirstImageCandidate(
        primaryProduct?.hero_image,
        primaryProduct?.image,
        primaryProduct?.image_url,
        primaryProduct?.cover_image,
        primaryProduct?.thumbnail,
        primaryProduct?.images,
      );
      const currentHeroSource = normalizeHeroImageSource(heroImageSource);

      if (!title.trim()) {
        setTitle(buildDefaultProductStoryTitle(products));
      }
      if (currentHeroSource === HERO_IMAGE_SOURCE.ASSET) {
        setHeroImage(fallbackHero);
        setHeroImageSource(inferHeroImageSource(fallbackHero, primaryImages));
      }
      if (!heroImageAlt || currentHeroSource === HERO_IMAGE_SOURCE.ASSET) {
        setHeroImageAlt(buildProductSelectionAlt(products));
      }
      if (!String(brandName || "").trim() && primaryProduct?.brand_name) {
        setBrandName(primaryProduct.brand_name);
      }

      setMessage(
        products.length > 1
          ? "Product selection updated for this story."
          : "Product context loaded for this story.",
      );
    } catch (err) {
      setError(err.message || "Failed to load product suggestions");
    }
  };

  const handleAddCandidateProduct = () => {
    const nextId = Number(candidateProductId);
    if (!Number.isInteger(nextId) || nextId <= 0) return;
    if (selectedProductIds.includes(nextId)) {
      setMessage("That product is already linked to this story.");
      return;
    }

    const nextIds = [...selectedProductIds, nextId];
    const shouldResetDraft = selectedProductIds.length === 0 && !blogId;
    loadProductContext(nextIds, {
      resetDraft: shouldResetDraft,
      hydrateExisting: false,
    });
  };

  const handleRemoveSelectedProduct = (productIdToRemove) => {
    const nextIds = selectedProductIds.filter(
      (productId) => productId !== productIdToRemove,
    );

    if (!nextIds.length) {
      resetProductContext();
      setHeroImage("");
      setHeroImageAlt("");
      setMessage("All linked products were removed from this story.");
      return;
    }

    loadProductContext(nextIds, { resetDraft: false, hydrateExisting: false });
  };

  const handleSetPrimaryProduct = (productIdToPromote) => {
    const nextIds = [
      productIdToPromote,
      ...selectedProductIds.filter(
        (productId) => productId !== productIdToPromote,
      ),
    ];
    loadProductContext(nextIds, { resetDraft: false, hydrateExisting: false });
  };

  const insertInlineImage = ({ source, alt = "", caption = "" }) => {
    const markup = buildInlineImageHtml(source, {
      alt: alt || title || "Article image",
      caption,
    });
    if (!markup) return false;

    return Boolean(storyEditorRef.current?.insertHtml?.(markup));
  };

  const handleInlineImageUpload = async (file) => {
    if (!file) return;

    setUploadingInlineImage(true);
    setError("");

    try {
      const data = await uploadToCloudinary(file, "banners", {
        resourceType: "image",
      });

      if (!data?.secure_url) {
        throw new Error("No secure_url returned from upload");
      }

      const fileLabel = String(file.name || "")
        .replace(/\.[^.]+$/, "")
        .replace(/[-_]+/g, " ")
        .trim();
      const fallbackAlt = title || fileLabel || "Article image";
      const requestedAlt =
        typeof window !== "undefined"
          ? runEditorPromptTask(() =>
              window.prompt("Add alt text for the image", fallbackAlt),
            )
          : fallbackAlt;
      const requestedCaption =
        typeof window !== "undefined"
          ? runEditorPromptTask(() =>
              window.prompt("Optional caption or credit", ""),
            )
          : "";

      insertInlineImage({
        source: data.secure_url,
        alt: String(requestedAlt || fallbackAlt).trim() || fallbackAlt,
        caption: String(requestedCaption || "").trim(),
      });
      setMessage("Inline image inserted into the story.");
    } catch (err) {
      setError(err?.message || "Failed to upload inline image");
    } finally {
      setUploadingInlineImage(false);
    }
  };

  const openInlineImagePicker = () => {
    const input = inlineImageInputRef.current;
    if (!input) return;
    storyEditorRef.current?.saveSelection?.();
    input.click();
  };

  const openHeroImagePicker = () => {
    const input = heroImageInputRef.current;
    if (!input) return;
    input.click();
  };

  const handleHeroImageUpload = async (file) => {
    if (!file) return;

    setUploadingHeroImage(true);
    setError("");

    try {
      const data = await uploadToCloudinary(file, "banners", {
        resourceType: "image",
      });

      if (!data?.secure_url) {
        throw new Error("No secure_url returned from upload");
      }

      setHeroImage(data.secure_url);
      setHeroImageSource(HERO_IMAGE_SOURCE.URL);
      if (!heroImageAlt.trim()) {
        setHeroImageAlt(defaultHeroAltText);
      }
      setMessage("Thumbnail image uploaded.");
    } catch (err) {
      setError(err?.message || "Failed to upload thumbnail image");
    } finally {
      setUploadingHeroImage(false);
    }
  };

  const handleUsePrimaryProductImage = () => {
    if (!defaultSelectedProductImage) {
      setError("Primary product image is not available.");
      return;
    }

    setHeroImage(defaultSelectedProductImage);
    setHeroImageSource(
      inferHeroImageSource(
        defaultSelectedProductImage,
        selectedProductImageChoices,
      ),
    );
    if (!heroImageAlt.trim()) {
      setHeroImageAlt(defaultHeroAltText);
    }
    setMessage("Primary product image applied as the thumbnail.");
  };

  const handleRemoveHeroImage = () => {
    setHeroImage("");
    setHeroImageSource(HERO_IMAGE_SOURCE.NONE);
    setMessage("Thumbnail removed from this story.");
  };

  const loadBlogArticle = async (articleId) => {
    if (!articleId) return;

    setActiveEditorSection("article");
    setWorkspaceView("composer");
    setComposerSidebarTab("post");
    setComposerPreviewOpen(false);
    setLoadingEntryId(articleId);
    setError("");
    setMessage("");

    try {
      const response = await fetch(buildUrl(`/api/admin/blogs/${articleId}`), {
        headers: authHeaders,
      });
      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data?.message || "Failed to load article");
      }

      const article = data?.blog || null;
      if (!article) throw new Error("Article not found");

      const productIds = normalizeSelectedProductIds(
        article.product_ids,
        article.products,
        article.product_id,
      );
      const nextProducts = orderSelectedProducts(
        article.products || [],
        productIds,
      );
      const nextTokenMap = toPlainObject(
        article.token_map || article.token_snapshot,
      );
      const isProductStory = productIds.length > 0;

      setBlogMode(isProductStory ? "product" : "general");
      setProductType(
        article.product_type || nextProducts[0]?.product_type || "smartphone",
      );
      setSelectedLibraryId(article.id || null);
      setBlogId(article.id || null);
      setCandidateProductId(null);
      applyProductSelection(nextProducts, productIds);
      setTokenMap(nextTokenMap);
      setTokenKeys(
        Array.isArray(article.token_keys)
          ? article.token_keys
          : Object.keys(nextTokenMap).sort(),
      );
      setTitle(article.title || "");
      setSlug(article.slug || "");
      setExcerpt(article.excerpt || "");
      setCategory(
        article.category ||
          getDefaultStoryCategory(isProductStory ? "product" : "general"),
      );
      setBrandName(article.brand_name || nextProducts[0]?.brand_name || "");
      setAuthorName(article.author_name || "");
      setAuthorUserId(
        article.author_user_id ? String(article.author_user_id) : "",
      );
      setMetaTitle(article.meta_title || "");
      setMetaDescription(article.meta_description || "");
      setHeroImage(article.hero_image || "");
      setHeroImageSource(
        normalizeHeroImageSource(article.hero_image_source) ||
          (isProductStory ? HERO_IMAGE_SOURCE.ASSET : HERO_IMAGE_SOURCE.URL),
      );
      setHeroImageAlt(article.hero_image_alt || "");
      setHeroImageCaption(article.hero_image_caption || "");
      setTagsInput(tagsToInputValue(article.tags));
      setFeatured(normalizeBoolean(article.featured));
      setTrending(normalizeBoolean(article.trending));
      setPinned(normalizeBoolean(article.pinned));
      setPublishedAt(toBlogDateTimeLocalValue(article.published_at));
      setStatus(
        article.is_published || article.status === "published"
          ? "published"
          : "draft",
      );
      loadEditorTemplate(
        resolveStoredArticleContent(
          article,
          isProductStory ? DEFAULT_PRODUCT_TEMPLATE : DEFAULT_CUSTOM_TEMPLATE,
        ),
      );
      setMessage(
        isProductStory
          ? "Loaded saved product-linked story."
          : "Loaded saved article.",
      );
    } catch (err) {
      setError(err.message || "Failed to load article");
      setBlogMode("general");
      setCandidateProductId(null);
      setSelectedProductIds([]);
      setSelectedProducts([]);
      setSelectedLibraryId(null);
      setBlogId(null);
      setSelectedProductId(null);
      setSelectedProduct(null);
      setTokenMap({});
      setTokenKeys([]);
      setHeroImage("");
      setCategory(getDefaultStoryCategory("general"));
      setAuthorName(getDefaultAuthorName());
      setAuthorUserId("");
      setHeroImageAlt("");
      setHeroImageCaption("");
      setTagsInput("");
      setFeatured(false);
      setTrending(false);
      setPinned(false);
      setPublishedAt("");
    } finally {
      setLoadingEntryId(null);
    }
  };

  useEffect(() => {
    loadLibrary();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    setLibraryPage(1);
  }, [
    libraryAuthorFilter,
    libraryCategoryFilter,
    libraryQuery,
    libraryStatus,
    libraryTab,
  ]);

  useEffect(() => {
    setLibraryPage((prev) => Math.min(prev, totalLibraryPages));
  }, [totalLibraryPages]);

  useEffect(() => {
    if (blogMode !== "product") return;
    loadCandidates(productType);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [blogMode, productType]);

  useEffect(() => {
    if (!linkDialogOpen) return undefined;
    if (typeof window === "undefined") return undefined;

    const frameId = window.requestAnimationFrame(() => {
      linkUrlInputRef.current?.focus();
      linkUrlInputRef.current?.select?.();
    });

    return () => window.cancelAnimationFrame(frameId);
  }, [linkDialogOpen]);

  const insertEditorHtml = (html) =>
    Boolean(storyEditorRef.current?.insertHtml?.(html));

  const insertEditorText = (text) =>
    Boolean(storyEditorRef.current?.insertText?.(text));

  const runEditorPromptTask = (task) => {
    storyEditorRef.current?.saveSelection?.();
    return typeof task === "function" ? task() : undefined;
  };

  const getSavedEditorSelectionText = () =>
    String(storyEditorRef.current?.getSelectedText?.() || "").trim();

  const closeLinkDialog = () => {
    setLinkDialogOpen(false);
    setLinkDialogUrl("");
    setLinkDialogText("");
    setLinkDialogError("");
  };

  const applyLink = () => {
    const selectionText = getSavedEditorSelectionText();
    const currentHref = String(
      storyEditorRef.current?.getCurrentLinkHref?.() || "",
    ).trim();

    setLinkDialogUrl(currentHref);
    setLinkDialogText(selectionText || "");
    setLinkDialogError("");
    setLinkDialogOpen(true);
  };

  const submitLinkDialog = () => {
    const normalizedUrl = String(linkDialogUrl || "").trim();
    if (!normalizedUrl) {
      setLinkDialogError("Link URL is required.");
      return;
    }

    const selectionText = getSavedEditorSelectionText();
    const normalizedText = String(linkDialogText || "").trim();
    const currentHref = String(
      storyEditorRef.current?.getCurrentLinkHref?.() || "",
    ).trim();
    const isEditingExistingLink = editorUiState.isLink || Boolean(currentHref);

    if (
      selectionText &&
      (!normalizedText || normalizedText === selectionText)
    ) {
      storyEditorRef.current?.setLink?.(normalizedUrl);
      setMessage("Link updated in content.");
      closeLinkDialog();
      return;
    }

    if (!selectionText && isEditingExistingLink && !normalizedText) {
      storyEditorRef.current?.setLink?.(normalizedUrl);
      setMessage("Link updated in content.");
      closeLinkDialog();
      return;
    }

    const linkLabel = normalizedText || selectionText || normalizedUrl;
    insertEditorHtml(
      `<a href="${escapeHtml(normalizedUrl)}">${escapeHtml(linkLabel)}</a>`,
    );
    setMessage("Link added to content.");
    closeLinkDialog();
  };

  const insertStarterLayout = () =>
    insertEditorHtml(
      [
        "<h2>What you need to know</h2>",
        "<p>Start with the key update in one direct paragraph.</p>",
        "<h3>Why it matters</h3>",
        "<p>Add context, pricing, availability, or market impact here.</p>",
        "<ul><li>First highlight</li><li>Second highlight</li></ul>",
      ].join(""),
    );

  const insertGuideStepLayout = () =>
    insertEditorHtml(
      [
        "<h2>How to use this feature</h2>",
        "<p>Open with a clear intro so the reader knows what changed and why it matters.</p>",
        "<h3><strong>Step 1:</strong> Open the right setting</h3>",
        "<p>Explain the first action in direct language and mention the exact screen or menu to open.</p>",
        "<h3><strong>Step 2:</strong> Turn the feature on</h3>",
        "<p>Call out the toggle, tap target, or confirmation message the reader should watch for.</p>",
        "<h3><strong>Step 3:</strong> Confirm the result</h3>",
        "<p>Close with what changes after setup, plus any caveat or tip that saves the reader time.</p>",
      ].join(""),
    );

  const insertTableLayout = () => {
    if (typeof window === "undefined") return;

    runEditorPromptTask(() => {
      const requestedColumns = window.prompt(
        "How many columns should the table have?",
        "2",
      );
      if (requestedColumns === null) return;

      const requestedRows = window.prompt(
        "How many body rows should the table have?",
        "2",
      );
      if (requestedRows === null) return;

      const columnCount = clampTableCount(requestedColumns, 2, 1, 8);
      const rowCount = clampTableCount(requestedRows, 2, 1, 20);

      const headerLabels =
        blogMode === "product" && columnCount === 2
          ? ["Spec", "Details"]
          : Array.from(
              { length: columnCount },
              (_, index) => `Column ${index + 1}`,
            );

      const productPresetRows =
        blogMode === "product" && columnCount === 2
          ? [
              ["Battery", "{{battery}}"],
              ["Processor", "{{processor}}"],
              ["Price", "{{price}}"],
              ["Display", "{{display}}"],
              ["Main Camera", "{{main_camera}}"],
              ["RAM", "{{ram}}"],
              ["Storage", "{{storage}}"],
              ["OS", "{{os}}"],
            ]
          : [];

      const tableRows = Array.from({ length: rowCount }, (_, rowIndex) => {
        const presetRow = productPresetRows[rowIndex] || [];
        const cells = Array.from({ length: columnCount }, (_, columnIndex) => {
          if (presetRow[columnIndex]) return presetRow[columnIndex];
          if (columnIndex === 0) return `Row ${rowIndex + 1}`;
          return "";
        });

        return `<tr>${cells
          .map((cell) => `<td>${escapeHtml(cell)}</td>`)
          .join("")}</tr>`;
      });

      insertEditorHtml(
        [
          "<table>",
          `<thead><tr>${headerLabels
            .map((label) => `<th>${escapeHtml(label)}</th>`)
            .join("")}</tr></thead>`,
          "<tbody>",
          ...tableRows,
          "</tbody>",
          "</table>",
        ].join(""),
      );
    });
  };

  const insertEmbedPlaceholder = () => {
    storyEditorRef.current?.insertHtml?.(
      [
        "<blockquote>",
        "<p><strong>Embed block</strong></p>",
        "<p>Paste a YouTube, X, benchmark chart, or source URL here.</p>",
        "</blockquote>",
      ].join(""),
    );
  };

  const insertToken = (tokenKey) => {
    insertEditorText(`{{${tokenKey}}}`);
  };

  const handleToolbarAction = (event, action, disabled = false) => {
    event.preventDefault();
    if (disabled) return;
    storyEditorRef.current?.saveSelection?.();
    action();
  };

  const editorTemplateActions = [
    {
      key: "starter",
      label: "News layout",
      description: "Insert a launch/news article structure.",
      onClick: insertStarterLayout,
    },
    {
      key: "guide",
      label: "Guide layout",
      description: "Insert a step-by-step explainer structure.",
      onClick: insertGuideStepLayout,
    },
  ];

  const editorSelectionLabel = editorUiState.hasSelection
    ? "Text selected"
    : editorUiState.isFocused
      ? "Cursor active"
      : "Click editor to start";

  const applyEditorBlockMode = (nextMode) => {
    storyEditorRef.current?.saveSelection?.();

    if (nextMode === "h2") {
      storyEditorRef.current?.toggleHeading?.(2);
      return;
    }
    if (nextMode === "h3") {
      storyEditorRef.current?.toggleHeading?.(3);
      return;
    }
    if (nextMode === "quote") {
      storyEditorRef.current?.toggleBlockquote?.();
      return;
    }
    if (nextMode === "bullets") {
      storyEditorRef.current?.toggleBulletList?.();
      return;
    }
    if (nextMode === "numbers") {
      storyEditorRef.current?.toggleOrderedList?.();
      return;
    }
    if (nextMode === "code") {
      storyEditorRef.current?.toggleCodeBlock?.();
      return;
    }

    storyEditorRef.current?.setParagraph?.();
  };

  const saveBlog = async (statusOverride = null) => {
    const productIdsForSave =
      blogMode === "product"
        ? normalizeSelectedProductIds(selectedProductIds)
        : [];
    const productIdForSave = productIdsForSave[0] || null;
    const nextIsPublished =
      statusOverride === "published"
        ? true
        : statusOverride === "draft"
          ? false
          : status === "published";
    const wasPublished = status === "published";
    const nextStatus = nextIsPublished ? "published" : "draft";
    const contentForSave = buildEditorSurfaceHtml(contentTemplate);
    const unresolvedTokens = collectArticleTemplateTokens(
      renderBlogTemplatePreview(contentForSave, tokenMap),
    );
    const productImageChoices =
      blogMode === "product"
        ? collectImageCandidates(
            selectedProduct?.hero_image,
            selectedProduct?.image,
            selectedProduct?.image_url,
            selectedProduct?.cover_image,
            selectedProduct?.thumbnail,
            selectedProduct?.images,
          )
        : [];
    const effectiveHeroImageSource =
      blogMode === "product"
        ? normalizeHeroImageSource(heroImageSource) ||
          inferHeroImageSource(heroImage, productImageChoices)
        : normalizeHeroImageSource(heroImageSource) || HERO_IMAGE_SOURCE.URL;

    if (blogMode === "product" && productIdsForSave.length === 0) {
      setError("Select at least one product first");
      return;
    }
    if (!title.trim()) {
      setError("Title is required");
      return;
    }
    if (!hasMeaningfulArticleContent(contentForSave)) {
      setError("Content is required");
      return;
    }
    if (nextStatus === "published" && unresolvedTokens.length) {
      setError(
        `Resolve these content placeholders before publishing: ${unresolvedTokens
          .map((token) => `{{${token}}}`)
          .join(", ")}`,
      );
      return;
    }

    setSaving(true);
    setMessage("");
    setError("");

    try {
      const response = await fetch(buildUrl("/api/admin/blogs"), {
        method: "POST",
        headers: authHeaders,
        body: JSON.stringify({
          blog_id: blogId || null,
          product_id: productIdForSave || null,
          product_ids: productIdsForSave,
          primary_product_id: productIdForSave || null,
          title,
          slug,
          excerpt,
          meta_title: metaTitle,
          meta_description: metaDescription,
          category,
          brand_name: effectiveBrandName || null,
          author_name: authorName,
          author_user_id: authorUserId || null,
          hero_image: heroImage || null,
          hero_image_source: effectiveHeroImageSource,
          hero_image_alt: heroImageAlt,
          hero_image_caption: heroImageCaption,
          tags: parseCommaSeparatedList(tagsInput),
          featured,
          trending,
          pinned,
          is_published: nextIsPublished,
          status: nextStatus,
          published_at: nextIsPublished
            ? statusOverride === "published"
              ? getCurrentDateTimeLocalValue()
              : publishedAt || getCurrentDateTimeLocalValue()
            : null,
          content_template: contentForSave,
          token_map: tokenMap,
        }),
      });
      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data?.message || "Failed to save content");
      }

      setMessage(
        nextIsPublished
          ? "Content published successfully"
          : wasPublished
            ? "Content unpublished successfully"
            : "Draft saved successfully",
      );
      if (data?.blog?.id) {
        setBlogId(data.blog.id);
        setSelectedLibraryId(data.blog.id);
      }
      if (Array.isArray(data?.blog?.product_ids)) {
        applyProductSelection(selectedProducts, data.blog.product_ids);
      }
      setStatus(data?.blog?.is_published ? "published" : nextStatus);
      if (data?.blog?.slug) setSlug(data.blog.slug);
      if (data?.blog?.category) setCategory(data.blog.category);
      if (typeof data?.blog?.brand_name !== "undefined") {
        setBrandName(data.blog.brand_name || effectiveBrandName || "");
      }
      if (typeof data?.blog?.author_name !== "undefined") {
        setAuthorName(data.blog.author_name || "");
      }
      if (typeof data?.blog?.author_user_id !== "undefined") {
        setAuthorUserId(
          data.blog.author_user_id ? String(data.blog.author_user_id) : "",
        );
      }
      const savedHeroImageSource = normalizeHeroImageSource(
        data?.blog?.hero_image_source,
      );
      if (
        data?.blog &&
        Object.prototype.hasOwnProperty.call(data.blog, "hero_image")
      ) {
        setHeroImage(
          data.blog.hero_image ||
            (savedHeroImageSource === HERO_IMAGE_SOURCE.ASSET
              ? defaultSelectedProductImage
              : ""),
        );
      }
      if (
        data?.blog &&
        Object.prototype.hasOwnProperty.call(data.blog, "hero_image_source")
      ) {
        setHeroImageSource(
          savedHeroImageSource ||
            HERO_IMAGE_SOURCE.URL,
        );
      }
      if (typeof data?.blog?.hero_image_alt !== "undefined") {
        setHeroImageAlt(data.blog.hero_image_alt || "");
      }
      if (typeof data?.blog?.hero_image_caption !== "undefined") {
        setHeroImageCaption(data.blog.hero_image_caption || "");
      }
      if (Array.isArray(data?.blog?.tags)) {
        setTagsInput(tagsToInputValue(data.blog.tags));
      }
      if (typeof data?.blog?.featured !== "undefined") {
        setFeatured(Boolean(data.blog.featured));
      }
      if (typeof data?.blog?.trending !== "undefined") {
        setTrending(Boolean(data.blog.trending));
      }
      if (typeof data?.blog?.pinned !== "undefined") {
        setPinned(Boolean(data.blog.pinned));
      }
      if (typeof data?.blog?.published_at !== "undefined") {
        setPublishedAt(toBlogDateTimeLocalValue(data.blog.published_at));
      }
      if (data?.blog?.token_map) {
        setTokenMap(data.blog.token_map);
      }
      if (Array.isArray(data?.blog?.token_keys)) {
        setTokenKeys(data.blog.token_keys);
      }
      await loadLibrary();
    } catch (err) {
      const rawMessage = String(err?.message || "Failed to save content");
      if (/eligibility threshold/i.test(rawMessage)) {
        setError(
          "Connected API is using old blog eligibility rules. Switch admin API to the updated server and retry publish.",
        );
      } else {
        setError(rawMessage);
      }
    } finally {
      setSaving(false);
    }
  };

  const deleteBlog = async (row) => {
    const targetId = Number(row?.id);
    if (!Number.isInteger(targetId) || targetId <= 0) return;

    const targetLabel = row?.title || "this entry";
    const deleteApproval = requestDeleteApproval({
      itemName: targetLabel,
      itemLabel: "news article",
    });
    if (!deleteApproval) {
      return;
    }
    if (deleteApproval.error) {
      setError(deleteApproval.error);
      return;
    }

    setDeletingId(targetId);
    setError("");
    setMessage("");

    try {
      const response = await fetch(buildUrl(`/api/admin/blogs/${targetId}`), {
        method: "DELETE",
        headers: authHeaders,
        body: JSON.stringify(deleteApproval),
      });
      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data?.message || "Failed to delete content");
      }

      const isCurrentEntry =
        blogId === targetId || selectedLibraryId === targetId;

      if (isCurrentEntry && row?.product_id) {
        const nextProductIds = normalizeSelectedProductIds(
          row?.product_ids,
          row?.products,
          row?.product_id,
        );
        setBlogMode("product");
        setProductType(row.product_type || "smartphone");
        setSelectedLibraryId(null);
        setBlogId(null);
        await loadProductContext(nextProductIds, {
          resetDraft: true,
          hydrateExisting: false,
        });
        setMessage("Deleted saved story. You can continue with a fresh draft.");
      } else if (isCurrentEntry) {
        startNewGeneralArticle();
        setMessage("Deleted saved article. Ready for a new draft.");
      } else {
        setMessage("Content deleted successfully.");
      }

      await loadLibrary();
    } catch (err) {
      setError(err.message || "Failed to delete content");
    } finally {
      setDeletingId(null);
    }
  };

  const toggleBlogPublishState = async (row) => {
    const targetId = Number(row?.id);
    if (!Number.isInteger(targetId) || targetId <= 0) return;

    const currentlyPublished = isBlogRowPublished(row);
    const nextIsPublished = !currentlyPublished;

    setPublishingId(targetId);
    setError("");
    setMessage("");

    try {
      const response = await fetch(
        buildUrl(`/api/admin/blogs/${targetId}/publish`),
        {
          method: "PATCH",
          headers: authHeaders,
          body: JSON.stringify({
            is_published: nextIsPublished,
            published_at: nextIsPublished
              ? getCurrentDateTimeLocalValue()
              : null,
          }),
        },
      );
      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          data?.message ||
            `Failed to ${nextIsPublished ? "publish" : "unpublish"} content`,
        );
      }

      if (blogId === targetId || selectedLibraryId === targetId) {
        setStatus(nextIsPublished ? "published" : "draft");
        if (typeof data?.blog?.published_at !== "undefined") {
          setPublishedAt(toBlogDateTimeLocalValue(data.blog.published_at));
        }
      }

      setMessage(
        nextIsPublished
          ? "Content published successfully."
          : "Content unpublished successfully.",
      );
      await loadLibrary();
    } catch (err) {
      setError(err.message || "Failed to update publish status");
    } finally {
      setPublishingId(null);
    }
  };

  const handleLibrarySelect = (row) => {
    if (!row?.id) return;

    setWorkspaceView("composer");
    setComposerSidebarTab("post");
    setComposerPreviewOpen(false);
    setError("");
    setMessage("Loading selected story...");
    void loadBlogArticle(Number(row.id));
  };

  const toggleLibrarySelection = (rowId) => {
    setSelectedLibraryIds((prev) =>
      prev.includes(rowId)
        ? prev.filter((value) => value !== rowId)
        : [...prev, rowId],
    );
  };

  const toggleLibrarySelectionForPage = () => {
    const pageIds = paginatedLibrary
      .map((row) => Number(row.id))
      .filter((id) => Number.isInteger(id) && id > 0);

    setSelectedLibraryIds((prev) => {
      const hasAllPageIds =
        pageIds.length > 0 && pageIds.every((id) => prev.includes(id));

      if (hasAllPageIds) {
        return prev.filter((id) => !pageIds.includes(id));
      }

      return Array.from(new Set([...prev, ...pageIds]));
    });
  };

  const mergeUpdatedLibraryRows = (rows = []) => {
    const updatedRows = Array.isArray(rows) ? rows : [];
    if (!updatedRows.length) return;

    const updatedById = new Map(
      updatedRows
        .map((row) => [Number(row?.id), row])
        .filter(([id]) => Number.isInteger(id) && id > 0),
    );
    setLibraryRows((prev) =>
      prev.map((row) => updatedById.get(Number(row?.id)) || row),
    );

    const activeId = Number(blogId || selectedLibraryId);
    const activeRow = updatedById.get(activeId);
    if (activeRow) {
      setStatus(
        activeRow.is_published || activeRow.status === "published"
          ? "published"
          : "draft",
      );
      if (typeof activeRow.published_at !== "undefined") {
        setPublishedAt(toBlogDateTimeLocalValue(activeRow.published_at));
      }
      if (typeof activeRow.author_name !== "undefined") {
        setAuthorName(activeRow.author_name || "");
      }
      if (typeof activeRow.author_user_id !== "undefined") {
        setAuthorUserId(
          activeRow.author_user_id ? String(activeRow.author_user_id) : "",
        );
      }
    }
  };

  const bulkUpdateNewsArticles = async (updates = {}, successMessage = "") => {
    if (!selectedLibraryIds.length) {
      setError("Select news articles first");
      return;
    }

    setBulkUpdating(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch(buildUrl("/api/admin/blogs/bulk"), {
        method: "PATCH",
        headers: authHeaders,
        body: JSON.stringify({
          ids: selectedLibraryIds,
          ...updates,
        }),
      });
      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data?.message || "Failed to update selected articles");
      }

      mergeUpdatedLibraryRows(data?.rows || data?.data || []);
      setSelectedLibraryIds([]);
      await loadLibrary();
      setMessage(
        successMessage ||
          `Updated ${Number(data?.updated_count) || selectedLibraryIds.length} news article${
            (Number(data?.updated_count) || selectedLibraryIds.length) === 1
              ? ""
              : "s"
          }.`,
      );
    } catch (err) {
      setError(err.message || "Failed to update selected articles");
    } finally {
      setBulkUpdating(false);
    }
  };

  const bulkAssignAuthor = async () => {
    if (!bulkAuthorUserId) {
      setError("Choose an author before applying bulk author update");
      return;
    }

    const selectedAuthor = authorOptions.find(
      (option) => String(option.value) === String(bulkAuthorUserId),
    );

    await bulkUpdateNewsArticles(
      {
        author_user_id: Number(bulkAuthorUserId),
        author_name: selectedAuthor?.label || "",
      },
      `Assigned ${selectedAuthor?.label || "author"} to selected news articles.`,
    );
    setBulkAuthorUserId("");
  };

  const bulkDeleteNewsArticles = async () => {
    if (!selectedLibraryIds.length) {
      setError("Select news articles first");
      return;
    }

    const deleteApproval = requestDeleteApproval({
      itemName: `${selectedLibraryIds.length} selected news article${
        selectedLibraryIds.length === 1 ? "" : "s"
      }`,
      itemLabel: "news articles",
    });
    if (!deleteApproval) return;
    if (deleteApproval.error) {
      setError(deleteApproval.error);
      return;
    }

    setBulkUpdating(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch(buildUrl("/api/admin/blogs/bulk"), {
        method: "DELETE",
        headers: authHeaders,
        body: JSON.stringify({
          ids: selectedLibraryIds,
          ...deleteApproval,
        }),
      });
      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data?.message || "Failed to delete selected articles");
      }

      const deletedIds = new Set(
        (Array.isArray(data?.deleted_ids)
          ? data.deleted_ids
          : selectedLibraryIds
        )
          .map((id) => Number(id))
          .filter((id) => Number.isInteger(id) && id > 0),
      );
      setLibraryRows((prev) =>
        prev.filter((row) => !deletedIds.has(Number(row?.id))),
      );
      if (deletedIds.has(Number(blogId || selectedLibraryId))) {
        setSelectedLibraryId(null);
        setBlogId(null);
        startNewGeneralArticle();
      }
      setSelectedLibraryIds([]);
      await loadLibrary();
      setMessage(
        `Deleted ${Number(data?.deleted_count) || deletedIds.size} news article${
          (Number(data?.deleted_count) || deletedIds.size) === 1 ? "" : "s"
        }.`,
      );
    } catch (err) {
      setError(err.message || "Failed to delete selected articles");
    } finally {
      setBulkUpdating(false);
    }
  };

  const exportLibraryCsv = () => {
    if (typeof window === "undefined" || filteredLibrary.length === 0) return;

    const rows = filteredLibrary.map((row) => ({
      id: row.id ?? "",
      title: row.title ?? "",
      slug: row.slug ?? "",
      author: row.author_name ?? "",
      category: row.category ?? "",
      status: getListingStatusLabel(row),
      published_at: row.published_at ?? "",
      updated_at: row.updated_at ?? "",
      product_name: row.product_names ?? row.product_name ?? "",
      brand_name: row.brand_name ?? "",
      tags: normalizeBlogTags(row.tags).join(", "),
    }));

    const headers = Object.keys(rows[0] || {});
    const csv = [
      headers.join(","),
      ...rows.map((row) =>
        headers
          .map((header) => `"${String(row[header] ?? "").replace(/"/g, '""')}"`)
          .join(","),
      ),
    ].join("\n");

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "news-posts-library.csv";
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  };

  const copyBlogPermalink = async (row) => {
    if (typeof window === "undefined" || !row?.slug) return;

    const permalink = `${window.location.origin}/news/${row.slug}`;
    try {
      await navigator.clipboard.writeText(permalink);
      setMessage("Post link copied to clipboard.");
      setError("");
    } catch {
      setError("Failed to copy the post link.");
    }
  };

  const paginationItems = useMemo(() => {
    if (totalLibraryPages <= 7) {
      return Array.from({ length: totalLibraryPages }, (_, index) => index + 1);
    }

    if (libraryPage <= 3) {
      return [1, 2, 3, 4, "...", totalLibraryPages];
    }

    if (libraryPage >= totalLibraryPages - 2) {
      return [
        1,
        "...",
        totalLibraryPages - 3,
        totalLibraryPages - 2,
        totalLibraryPages - 1,
        totalLibraryPages,
      ];
    }

    return [
      1,
      "...",
      libraryPage - 1,
      libraryPage,
      libraryPage + 1,
      "...",
      totalLibraryPages,
    ];
  }, [libraryPage, totalLibraryPages]);

  const selectedPageIds = useMemo(
    () =>
      paginatedLibrary
        .map((row) => Number(row.id))
        .filter((id) => Number.isInteger(id) && id > 0),
    [paginatedLibrary],
  );

  const areAllPageRowsSelected =
    selectedPageIds.length > 0 &&
    selectedPageIds.every((id) => selectedLibraryIdSet.has(id));

  const currentPageRangeStart =
    filteredLibrary.length === 0
      ? 0
      : (libraryPage - 1) * NEWS_ARTICLES_PAGE_SIZE + 1;
  const currentPageRangeEnd = Math.min(
    libraryPage * NEWS_ARTICLES_PAGE_SIZE,
    filteredLibrary.length,
  );

  const libraryStatusTabs = useMemo(
    () => [
      {
        key: "all",
        label: "All Posts",
        count: libraryStats.total,
        pillClassName: "bg-violet-100 text-violet-700",
      },
      {
        key: "published",
        label: "Published",
        count: libraryStats.published,
        pillClassName: "bg-emerald-100 text-emerald-700",
      },
      {
        key: "draft",
        label: "Drafts",
        count: libraryStats.draft,
        pillClassName: "bg-amber-100 text-amber-700",
      },
      {
        key: "scheduled",
        label: "Scheduled",
        count: libraryStats.scheduled,
        pillClassName: "bg-blue-100 text-blue-700",
      },
      {
        key: "trash",
        label: "Trash",
        count: libraryStats.trash,
        pillClassName: "bg-rose-100 text-rose-700",
      },
    ],
    [libraryStats],
  );

  const activeTagList = useMemo(
    () => normalizeBlogTags(tagsInput),
    [tagsInput],
  );
  const activeComposerRow = useMemo(() => {
    const activeId = Number(blogId || selectedLibraryId);
    if (!Number.isInteger(activeId) || activeId <= 0) return null;

    return libraryRows.find((row) => Number(row?.id) === activeId) || null;
  }, [blogId, libraryRows, selectedLibraryId]);
  const composerStatusKey = getListingStatusKey({
    status,
    is_published: status === "published",
    published_at: publishedAt,
  });
  const composerStatusLabel = getListingStatusLabel({
    status,
    is_published: status === "published",
    published_at: publishedAt,
  });
  const isComposerPublished = status === "published";
  const composerUpdatedSource =
    activeComposerRow?.updated_at ||
    activeComposerRow?.published_at ||
    publishedAt ||
    "";
  const composerUpdatedLabel = composerUpdatedSource
    ? formatDateLabel(composerUpdatedSource)
    : "Not updated yet";
  const editorPermalinkDisplay =
    typeof window === "undefined"
      ? slug
        ? `/blog/${slug}`
        : "/blog/your-post-slug"
      : `${window.location.origin}/blog/${slug || "your-post-slug"}`;
  const editorBlockModeValue = editorUiState.isH2
    ? "h2"
    : editorUiState.isH3
      ? "h3"
      : editorUiState.isCodeBlock
        ? "code"
        : editorUiState.isBlockquote
          ? "quote"
          : editorUiState.isBulletList
            ? "bullets"
            : editorUiState.isOrderedList
              ? "numbers"
              : "paragraph";
  const titleWordCountLabel = formatWordCountLabel(title);
  const excerptWordCountLabel = formatWordCountLabel(excerpt);
  const heroImageAltWordCountLabel = formatWordCountLabel(heroImageAlt);
  const heroImageCaptionWordCountLabel = formatWordCountLabel(heroImageCaption);
  const articlePlainText = useMemo(
    () =>
      normalizeArticleContent(renderedTemplatePreview)
        .replace(/<[^>]+>/g, " ")
        .replace(/\s+/g, " ")
        .trim(),
    [renderedTemplatePreview],
  );
  const articleWordCount = countWords(articlePlainText);
  const seoScore = Math.min(
    100,
    [
      title.trim() ? 20 : 0,
      excerpt.trim() ? 15 : 0,
      metaTitle.trim() ? 20 : 0,
      metaDescription.trim() ? 20 : 0,
      activeTagList.length ? 10 : 0,
      editorHasContent ? 15 : 0,
    ].reduce((sum, value) => sum + value, 0),
  );
  const seoScoreLabel =
    seoScore >= 85
      ? "Great job!"
      : seoScore >= 65
        ? "Almost there"
        : "Needs work";
  const seoScorePercent = Math.max(0, Math.min(100, Number(seoScore) || 0));
  const focusKeywordValue = activeTagList[0] || "";
  const focusKeywordWordCountLabel = formatWordCountLabel(focusKeywordValue);
  const authorNameWordCountLabel = formatWordCountLabel(authorName);
  const isLoadingStoryMessage = message === "Loading selected story...";

  useEffect(() => {
    if (!message) {
      lastMessageToastRef.current = "";
      return;
    }
    if (lastMessageToastRef.current === message) return;
    lastMessageToastRef.current = message;
    if (isLoadingStoryMessage) {
      toast.info(message, "Opening story");
      return;
    }
    toast.success(message, "Workspace updated");
  }, [isLoadingStoryMessage, message, toast]);

  useEffect(() => {
    if (!error) {
      lastErrorToastRef.current = "";
      return;
    }
    if (lastErrorToastRef.current === error) return;
    lastErrorToastRef.current = error;
    toast.error(error, "Something went wrong");
  }, [error, toast]);

  const focusTagsField = () => {
    setComposerSidebarTab("post");
    setTimeout(() => {
      tagsInputRef.current?.focus();
    }, 40);
  };

  return (
    <div
      className={`admin-reference-screen admin-news-workspace${workspaceView === "composer" ? " admin-news-workspace--editor" : ""}`}
    >
      {workspaceView === "listing" ? (
        <header className="admin-reference-heading admin-news-page-header">
          <div className="admin-news-title-copy">
            <h1>News articles</h1>
            <p>Create, edit and publish technology news and editorial content.</p>
          </div>
          <div className="admin-news-header-actions">
            <div className="admin-news-create-menu">
              <button
                type="button"
                onClick={() => {
                  setNewPostMenuOpen(false);
                  startNewGeneralArticle();
                }}
                className="admin-action-button is-primary admin-news-button admin-news-button--primary"
              >
                <FaPlus aria-hidden="true" />
                Create article
              </button>
              <button
                type="button"
                onClick={() => setNewPostMenuOpen((prev) => !prev)}
                className="admin-action-button is-primary admin-news-button admin-news-button--primary admin-news-create-menu__toggle"
                aria-label="Choose article type"
                aria-expanded={newPostMenuOpen}
              >
                <FaChevronDown aria-hidden="true" />
              </button>

              {newPostMenuOpen ? (
                <div className="admin-news-create-menu__items">
                  <button
                    type="button"
                    onClick={() => {
                      setNewPostMenuOpen(false);
                      startNewGeneralArticle();
                    }}
                  >
                    <strong>General article</strong>
                    <span>Start a normal post not linked to a product.</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setNewPostMenuOpen(false);
                      startNewProductStory();
                    }}
                  >
                    <strong>Product-linked story</strong>
                    <span>Build a post from a connected device profile.</span>
                  </button>
                </div>
              ) : null}
            </div>
          </div>
        </header>
      ) : (
        <header className="admin-reference-heading admin-news-page-header admin-news-page-header--editor">
          <div className="admin-news-editor-heading">
            <div className="admin-news-editor-title-row">
              <h1>Article editor</h1>
              <span className={`admin-news-status admin-news-status--${composerStatusKey}`}>
                {composerStatusLabel}
              </span>
            </div>
            <p>Write and optimize a news article with editorial and SEO controls.</p>
            <span className="admin-news-last-updated">
              Last updated: {composerUpdatedLabel}
              {authorName ? ` by ${authorName}` : ""}
            </span>
          </div>
          <div className="admin-news-header-actions">
            <button
              type="button"
              onClick={() => saveBlog("draft")}
              disabled={saving}
              className="admin-action-button admin-news-button"
            >
              {saving && !isComposerPublished
                ? "Saving..."
                : isComposerPublished
                  ? "Unpublish"
                  : "Save draft"}
            </button>
            <button
              type="button"
              onClick={() => setComposerPreviewOpen(true)}
              className="admin-action-button admin-news-button admin-news-preview-button"
            >
              <FaRegEye aria-hidden="true" />
              Preview
            </button>
            <button
              type="button"
              onClick={() => saveBlog("published")}
              disabled={saving}
              className="admin-action-button is-primary admin-news-button admin-news-button--primary"
            >
              <FaUpload aria-hidden="true" />
              {saving && isComposerPublished ? "Publishing..." : "Publish"}
            </button>
          </div>
        </header>
      )}

      {workspaceView === "listing" ? (
        <section className="admin-news-metrics" aria-label="Article statistics">
          {libraryStatusTabs
            .filter((tab) => tab.key !== "trash")
            .map((tab) => {
              const label = tab.key === "all" ? "Total articles" : tab.label;
              const icon =
                tab.key === "published" ? (
                  <FaCheckCircle aria-hidden="true" />
                ) : tab.key === "draft" ? (
                  <FaPen aria-hidden="true" />
                ) : tab.key === "scheduled" ? (
                  <FaCalendarAlt aria-hidden="true" />
                ) : (
                  <FaNewspaper aria-hidden="true" />
                );
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setLibraryTab(tab.key)}
                  aria-pressed={libraryTab === tab.key}
                  className={`admin-news-metric admin-news-metric--${tab.key}`}
                >
                  <span className="admin-news-metric__icon">{icon}</span>
                  <span className="admin-news-metric__copy">
                    <strong>{tab.count.toLocaleString()}</strong>
                    <span>{label}</span>
                  </span>
                </button>
              );
            })}
        </section>
      ) : null}

      <NewsWorkspaceTabs />
      {workspaceView === "composer" ? (
        <nav
          className="admin-workspace-tabs admin-news-editor-tabs"
          aria-label="News article editor sections"
        >
          <button
            type="button"
            className={`admin-workspace-tab ${
              activeEditorSection === "article" ? "is-active" : ""
            }`}
            aria-pressed={activeEditorSection === "article"}
            onClick={() => setActiveEditorSection("article")}
          >
            Article
          </button>
          <button
            type="button"
            className={`admin-workspace-tab ${
              activeEditorSection === "seo" ? "is-active" : ""
            }`}
            aria-pressed={activeEditorSection === "seo"}
            onClick={() => setActiveEditorSection("seo")}
          >
            SEO
          </button>
        </nav>
      ) : null}

      <div className="admin-news-content">
        {workspaceView === "listing" ? (
          <div className="admin-news-list">
            <div className="admin-news-toolbar">
              <div className="admin-news-filter-grid">
                <div className="admin-news-search">
                  <FaSearch aria-hidden="true" />
                  <input
                    value={libraryQuery}
                    onChange={(event) => setLibraryQuery(event.target.value)}
                    placeholder="Search by title or content..."
                    aria-label="Search news articles"
                  />
                </div>

                <select
                  value={libraryCategoryFilter}
                  onChange={(event) =>
                    setLibraryCategoryFilter(event.target.value)
                  }
                  aria-label="Filter by category"
                >
                  <option value="all">Category: All</option>
                  {libraryCategoryOptions.map((option) => (
                    <option key={option} value={option}>
                      {getCategoryLabel(option)}
                    </option>
                  ))}
                </select>

                <select
                  value={libraryStatus}
                  onChange={(event) => setLibraryStatus(event.target.value)}
                  aria-label="Filter by status"
                >
                  <option value="all">Status: All</option>
                  <option value="published">Published</option>
                  <option value="draft">Draft</option>
                  <option value="scheduled">Scheduled</option>
                </select>

                <select
                  value={libraryAuthorFilter}
                  onChange={(event) =>
                    setLibraryAuthorFilter(event.target.value)
                  }
                  aria-label="Filter by author"
                >
                  <option value="all">Author: All</option>
                  {libraryAuthorOptions.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={exportLibraryCsv}
                  disabled={filteredLibrary.length === 0}
                  className="admin-news-button admin-news-export"
                >
                  <FaDownload aria-hidden="true" />
                  Export
                </button>
              </div>
            </div>

            {libraryError ? (
              <div className="admin-news-error">
                {libraryError}
              </div>
            ) : null}

            {selectedLibraryIds.length ? (
              <div className="admin-news-bulk-toolbar">
                <div className="admin-news-bulk-summary" aria-live="polite">
                  <span>
                    {selectedLibraryIds.length} selected
                  </span>
                  <span>
                    {selectedPublishedCount} published, {selectedDraftCount}{" "}
                    draft
                  </span>
                </div>

                <div className="admin-news-bulk-actions">
                  <div className="admin-news-bulk-author">
                    <select
                      className="admin-news-bulk-author-select"
                      value={bulkAuthorUserId}
                      onChange={(event) =>
                        setBulkAuthorUserId(event.target.value)
                      }
                      disabled={bulkUpdating || authorOptions.length === 0}
                      aria-label="Choose author for selected articles"
                    >
                      <option value="">Choose author</option>
                      {authorOptions.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => void bulkAssignAuthor()}
                      disabled={bulkUpdating || !bulkAuthorUserId}
                      className="admin-news-button admin-news-bulk-action"
                    >
                      <FaUserEdit aria-hidden="true" />
                      Assign Author
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      void bulkUpdateNewsArticles(
                        { is_published: true },
                        "Selected news articles published.",
                      )
                    }
                    disabled={bulkUpdating}
                    className="admin-news-button admin-news-button--primary admin-news-bulk-action"
                  >
                    {bulkUpdating ? (
                      <FaSyncAlt aria-hidden="true" />
                    ) : (
                      <FaCheckCircle aria-hidden="true" />
                    )}
                    Publish
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void bulkUpdateNewsArticles(
                        { is_published: false },
                        "Selected news articles moved to draft.",
                      )
                    }
                    disabled={bulkUpdating}
                    className="admin-news-button admin-news-bulk-action"
                  >
                    <FaEraser aria-hidden="true" />
                    Draft
                  </button>
                  <button
                    type="button"
                    onClick={() => void bulkDeleteNewsArticles()}
                    disabled={bulkUpdating}
                    className="admin-news-button admin-news-bulk-action admin-news-bulk-action--danger"
                  >
                    <FaTrashAlt aria-hidden="true" />
                    Delete
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedLibraryIds([]);
                      setBulkAuthorUserId("");
                    }}
                    disabled={bulkUpdating}
                    className="admin-news-button admin-news-bulk-action admin-news-button--subtle"
                  >
                    Clear
                  </button>
                </div>
              </div>
            ) : null}

            <div className="admin-news-table-wrap">
              <CommonTable className="hooks-table-compact">
                <thead>
                  <tr>
                    <th>
                      <div className="hooks-table-news-heading">
                        <input
                          type="checkbox"
                          checked={areAllPageRowsSelected}
                          onChange={toggleLibrarySelectionForPage}
                          disabled={bulkUpdating || paginatedLibrary.length === 0}
                          aria-label="Select visible news articles"
                        />
                        <span>Article</span>
                      </div>
                    </th>
                    <th>Category</th>
                    <th>Author</th>
                    <th>Published</th>
                    <th>Updated</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>

                <tbody>
                  {libraryLoading && libraryRows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={7}
                      >
                        Loading content library...
                      </td>
                    </tr>
                  ) : paginatedLibrary.length === 0 ? (
                    <tr>
                      <td
                        colSpan={7}
                      >
                        {libraryTab === "trash"
                          ? "Trash view is ready for future deleted-record support."
                          : "No posts match the current filters."}
                      </td>
                    </tr>
                  ) : (
                    paginatedLibrary.map((row) => {
                      const rowId = Number(row.id);
                      const rowCategory =
                        row.category ||
                        (row.product_id
                          ? getDefaultStoryCategory("product")
                          : getDefaultStoryCategory("general"));
                      const rowStatus = getListingStatusKey(row);
                      const publishedDate = formatDateParts(
                        row.published_at,
                        true,
                      );
                      const updatedDate = formatDateParts(row.updated_at);

                      return (
                        <tr key={row.id}>
                          <td>
                            <div className="hooks-table-news-article">
                              <input
                                type="checkbox"
                                checked={selectedLibraryIds.includes(rowId)}
                                onChange={() => toggleLibrarySelection(rowId)}
                                disabled={bulkUpdating}
                                aria-label={`Select ${row.title || "news article"}`}
                              />
                              <div className="hooks-table-product-copy">
                                <div className="hooks-table-product-name">
                                  {row.title || "Untitled content"}
                                </div>
                                <div className="hooks-table-product-meta">
                                  {getArticleSummary(row)}
                                </div>
                              </div>
                            </div>
                          </td>

                          <td>
                            <span className="hooks-table-product-name">
                              {getCategoryLabel(rowCategory)}
                            </span>
                          </td>

                          <td>
                            <span className="hooks-table-product-name">
                              {row.author_name || "No byline"}
                            </span>
                          </td>

                          <td>
                            <span className="hooks-table-product-name">
                              {publishedDate.dateLabel}
                            </span>
                          </td>

                          <td>
                            <span className="hooks-table-product-name">
                              {row.updated_at ? updatedDate.dateLabel : "—"}
                            </span>
                          </td>

                          <td>
                            <span
                              className={`hooks-table-badge ${
                                rowStatus === "published"
                                  ? "hooks-table-badge-green"
                                  : rowStatus === "scheduled"
                                    ? "hooks-table-badge-blue"
                                    : "hooks-table-badge-amber"
                              }`}
                            >
                              {getListingStatusLabel(row)}
                            </span>
                          </td>

                          <td>
                            <div className="hooks-table-actions">
                              <button
                                type="button"
                                onClick={() => handleLibrarySelect(row)}
                                disabled={
                                  loadingEntryId === row.id ||
                                  deletingId === row.id
                                }

                                title="Open in composer"
                                aria-label={`Edit ${row.title || "article"}`}
                              >
                                <FaPen aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                onClick={() => void deleteBlog(row)}
                                disabled={deletingId === row.id}
                                className="hooks-table-action-danger"
                                title="Delete article"
                                aria-label={`Delete ${row.title || "article"}`}
                              >
                                <FaTrashAlt aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setLibraryActionMenuId((prev) =>
                                    prev === row.id ? null : row.id,
                                  )
                                }

                                title="More actions"
                                aria-label={`More actions for ${row.title || "article"}`}
                              >
                                <FaEllipsisV aria-hidden="true" />
                              </button>

                              {libraryActionMenuId === row.id ? (
                                <div className="hooks-table-actions-menu">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setLibraryActionMenuId(null);
                                      void copyBlogPermalink(row);
                                    }}

                                  >
                                    Copy link
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setLibraryActionMenuId(null);
                                      void toggleBlogPublishState(row);
                                    }}
                                    disabled={publishingId === row.id}

                                  >
                                    {isBlogRowPublished(row)
                                      ? "Unpublish post"
                                      : "Publish post"}
                                  </button>
                                </div>
                              ) : null}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </CommonTable>
            </div>

            <div className="admin-news-mobile-cards">
              {libraryLoading && libraryRows.length === 0 ? (
                <div className="admin-news-empty">
                  Loading content library...
                </div>
              ) : paginatedLibrary.length === 0 ? (
                <div className="admin-news-empty">
                  {libraryTab === "trash"
                    ? "Trash view is ready for future deleted-record support."
                    : "No posts match the current filters."}
                </div>
              ) : (
                <div className="admin-news-mobile-card-list">
                  {paginatedLibrary.map((row) => {
                    const rowId = Number(row.id);
                    const rowCategory =
                      row.category ||
                      (row.product_id
                        ? getDefaultStoryCategory("product")
                        : getDefaultStoryCategory("general"));
                    const publishedDate = formatDateParts(
                      row.published_at,
                      true,
                    );
                    const updatedDate = formatDateParts(row.updated_at);

                    return (
                      <article
                        key={`mobile-${row.id}`}
                        className="admin-news-mobile-card"
                      >
                        <div >
                          <input
                            type="checkbox"
                            checked={selectedLibraryIds.includes(rowId)}
                            onChange={() => toggleLibrarySelection(rowId)}
                            disabled={bulkUpdating}
                            aria-label={`Select ${row.title || "news article"}`}

                          />

                          <div >
                            {row.hero_image ? (
                              <img
                                src={row.hero_image}
                                alt={
                                  row.hero_image_alt ||
                                  row.title ||
                                  "Story cover"
                                }

                              />
                            ) : (
                              <div >
                                <FaNewspaper  />
                              </div>
                            )}
                          </div>

                          <div >
                            <div >
                              {row.title || "Untitled content"}
                            </div>
                            <div >
                              {getArticleSummary(row)}
                            </div>
                            {row.product_names ? (
                              <div >
                                Products: {row.product_names}
                              </div>
                            ) : null}
                          </div>
                        </div>

                        <div >
                          <div>
                            <div >
                              Author
                            </div>
                            <div >
                              {row.author_name || "No byline"}
                            </div>
                          </div>
                          <div>
                            <div >
                              Category
                            </div>
                            <div >
                              {getCategoryLabel(rowCategory)}
                            </div>
                          </div>
                          <div>
                            <div >
                              AI Summary
                            </div>
                            <span

                            >
                              {getAiSummaryStatusMeta(row.ai_summary_status).label}
                            </span>
                            {row.ai_summary_status === "failed" && row.ai_summary_error ? (
                              <div >
                                {row.ai_summary_error}
                              </div>
                            ) : null}
                          </div>
                          <div>
                            <div >
                              Status
                            </div>
                            <span

                            >
                              {getListingStatusLabel(row)}
                            </span>
                          </div>
                          <div>
                            <div >
                              Published
                            </div>
                            <div >
                              {publishedDate.dateLabel}
                              {publishedDate.timeLabel
                                ? `, ${publishedDate.timeLabel}`
                                : ""}
                            </div>
                            {row.updated_at ? (
                              <div >
                                Updated {updatedDate.dateLabel}
                                {updatedDate.timeLabel
                                  ? `, ${updatedDate.timeLabel}`
                                  : ""}
                              </div>
                            ) : null}
                          </div>
                        </div>

                        <div >
                          <button
                            type="button"
                            onClick={() => handleLibrarySelect(row)}
                            disabled={
                              loadingEntryId === row.id || deletingId === row.id
                            }

                          >
                            <FaPen  />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => copyBlogPermalink(row)}
                            disabled={!row.slug}

                          >
                            <FaCopy  />
                            Copy Link
                          </button>
                          <button
                            type="button"
                            onClick={() => void toggleBlogPublishState(row)}
                            disabled={publishingId === row.id}

                          >
                            {publishingId === row.id ? (
                              <FaSyncAlt  />
                            ) : (
                              <FaCheckCircle  />
                            )}
                            {isBlogRowPublished(row) ? "Unpublish" : "Publish"}
                          </button>
                          <button
                            type="button"
                            onClick={() => void deleteBlog(row)}

                          >
                            <FaTrashAlt  />
                            Delete
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="admin-news-pagination">
              <div className="admin-news-pagination__meta">
                <span>
                  Showing {currentPageRangeStart}-{currentPageRangeEnd} of{" "}
                  {filteredLibrary.length.toLocaleString()} records
                </span>
              </div>

              <div className="admin-news-pagination__controls">
                <button
                  type="button"
                  onClick={() =>
                    setLibraryPage((prev) => Math.max(1, prev - 1))
                  }
                  disabled={libraryPage <= 1}
                  className="admin-news-pagination__button"
                  aria-label="Previous page"
                >
                  <FaChevronLeft aria-hidden="true" />
                </button>

                <div className="admin-news-pagination__pages">
                  {paginationItems.map((item, index) =>
                    item === "..." ? (
                      <span
                        key={`ellipsis-${index}`}
                        className="admin-news-pagination__ellipsis"
                      >
                        ...
                      </span>
                    ) : (
                      <button
                        key={item}
                        type="button"
                        onClick={() => setLibraryPage(Number(item))}
                        className={`admin-news-pagination__page ${
                          libraryPage === Number(item) ? "is-active" : ""
                        }`}
                        aria-current={
                          libraryPage === Number(item) ? "page" : undefined
                        }
                      >
                        {item}
                      </button>
                    ),
                  )}
                </div>

                <button
                  type="button"
                  onClick={() =>
                    setLibraryPage((prev) =>
                      Math.min(totalLibraryPages, prev + 1),
                    )
                  }
                  disabled={libraryPage >= totalLibraryPages}
                  className="admin-news-pagination__button"
                  aria-label="Next page"
                >
                  <FaChevronRight aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        ) : null}

        {workspaceView === "composer" ? (
          <div className="admin-news-editor">
            <div
              className={`admin-news-editor__grid ${
                activeEditorSection === "seo" ? "is-seo" : ""
              }`}
            >
              <div
                className="admin-news-editor__main"
                hidden={activeEditorSection !== "article"}
              >
                <div
                  id="story-editor-panel"
                  className="admin-surface-card admin-news-editor__canvas"
                >
                  <div className="admin-news-editor__fields">
                    <div className="admin-news-editor__article-fields">
                      <div className="admin-news-editor__title-field">
                        <label >
                          Article title <span >*</span>
                        </label>
                        <input
                          value={title}
                          onChange={(event) => setTitle(event.target.value)}
                          placeholder="Enter the post title"

                        />
                        <div className="admin-news-editor__title-count">
                          {titleWordCountLabel}
                        </div>
                      </div>

                      <div className="admin-news-editor__permalink">
                        <label htmlFor="news-article-slug">URL slug</label>
                        <input
                          id="news-article-slug"
                          ref={slugInputRef}
                          value={slug}
                          onChange={(event) => setSlug(event.target.value)}
                          placeholder="/news/your-article-slug"
                        />
                        <span className="admin-news-editor__permalink-preview">
                          {editorPermalinkDisplay}
                        </span>
                      </div>

                      <div className="admin-news-editor__content-field">
                        <div className="admin-news-editor__selection-hint">
                          <label >
                            Article content
                          </label>
                          <div >
                            {editorSelectionLabel}
                          </div>
                        </div>

                        <div className="admin-news-editor__rich-editor">
                          <div className="admin-news-editor__toolbar">
                            <div className="admin-news-editor__toolbar-controls">
                              <select
                                value={editorBlockModeValue}
                                onChange={(event) =>
                                  applyEditorBlockMode(event.target.value)
                                }

                              >
                                <option value="paragraph">Paragraph</option>
                                <option value="h2">Heading 2</option>
                                <option value="h3">Heading 3</option>
                                <option value="code">Code Block</option>
                                <option value="quote">Quote</option>
                                <option value="bullets">Bullet List</option>
                                <option value="numbers">Numbered List</option>
                              </select>

                              {editorUiState.isBulletList ||
                              editorUiState.isOrderedList ? (
                                <button
                                  type="button"
                                  onPointerDown={(event) =>
                                    handleToolbarAction(event, () =>
                                      applyEditorBlockMode("paragraph"),
                                    )
                                  }

                                  title="Exit the current list and continue with a paragraph"
                                >
                                  End list
                                </button>
                              ) : null}

                              <div  />

                              <button
                                type="button"
                                onPointerDown={(event) =>
                                  handleToolbarAction(event, () =>
                                    storyEditorRef.current?.toggleBold?.(),
                                  )
                                }

                                title="Bold"
                              >
                                <FaBold />
                              </button>
                              <button
                                type="button"
                                onPointerDown={(event) =>
                                  handleToolbarAction(event, () =>
                                    storyEditorRef.current?.toggleItalic?.(),
                                  )
                                }

                                title="Italic"
                              >
                                <FaItalic />
                              </button>
                              <button
                                type="button"
                                onPointerDown={(event) =>
                                  handleToolbarAction(event, () =>
                                    storyEditorRef.current?.toggleUnderline?.(),
                                  )
                                }

                                title="Underline"
                              >
                                <FaUnderline />
                              </button>
                              <button
                                type="button"
                                onPointerDown={(event) =>
                                  handleToolbarAction(event, () =>
                                    storyEditorRef.current?.toggleStrike?.(),
                                  )
                                }

                                title="Strikethrough"
                              >
                                <FaStrikethrough />
                              </button>
                              <button
                                type="button"
                                onPointerDown={(event) =>
                                  handleToolbarAction(event, () =>
                                    storyEditorRef.current?.clearFormatting?.(),
                                  )
                                }

                                title="Clear formatting and continue with normal text"
                              >
                                <FaEraser />
                              </button>
                              <button
                                type="button"
                                onPointerDown={(event) =>
                                  handleToolbarAction(event, applyLink)
                                }

                                title="Add link"
                              >
                                <FaLink />
                              </button>
                              <button
                                type="button"
                                onPointerDown={(event) =>
                                  handleToolbarAction(
                                    event,
                                    () => storyEditorRef.current?.unsetLink?.(),
                                    !editorUiState.isLink,
                                  )
                                }

                                title="Remove link"
                              >
                                <FaLink  />
                              </button>
                              <button
                                type="button"
                                onPointerDown={(event) =>
                                  handleToolbarAction(
                                    event,
                                    () => openInlineImagePicker(),
                                    uploadingInlineImage,
                                  )
                                }

                                title="Upload image"
                              >
                                <FaImage />
                              </button>
                              <button
                                type="button"
                                onPointerDown={(event) =>
                                  handleToolbarAction(
                                    event,
                                    insertEmbedPlaceholder,
                                  )
                                }

                                title="Insert embed block"
                              >
                                <FaNewspaper />
                              </button>
                              <button
                                type="button"
                                onPointerDown={(event) =>
                                  handleToolbarAction(event, () =>
                                    storyEditorRef.current?.toggleBlockquote?.(),
                                  )
                                }

                                title="Quote"
                              >
                                <FaQuoteRight />
                              </button>
                              <button
                                type="button"
                                onPointerDown={(event) =>
                                  handleToolbarAction(event, () =>
                                    storyEditorRef.current?.toggleBulletList?.(),
                                  )
                                }

                                title="Bullet list"
                              >
                                <FaListUl />
                              </button>
                              <button
                                type="button"
                                onPointerDown={(event) =>
                                  handleToolbarAction(event, () =>
                                    storyEditorRef.current?.toggleOrderedList?.(),
                                  )
                                }

                                title="Numbered list"
                              >
                                <FaListOl />
                              </button>
                              <button
                                type="button"
                                onPointerDown={(event) =>
                                  handleToolbarAction(event, insertTableLayout)
                                }

                                title="Insert table"
                              >
                                <FaTable />
                              </button>
                              <button
                                type="button"
                                onPointerDown={(event) =>
                                  handleToolbarAction(event, () =>
                                    storyEditorRef.current?.toggleCodeBlock?.(),
                                  )
                                }

                                title="Code block"
                              >
                                <FaCode />
                              </button>

                              <div  />

                              <button
                                type="button"
                                onPointerDown={(event) =>
                                  handleToolbarAction(
                                    event,
                                    () => storyEditorRef.current?.undo?.(),
                                    !editorUiState.canUndo,
                                  )
                                }

                                title="Undo"
                              >
                                <FaUndo />
                              </button>
                              <button
                                type="button"
                                onPointerDown={(event) =>
                                  handleToolbarAction(
                                    event,
                                    () => storyEditorRef.current?.redo?.(),
                                    !editorUiState.canRedo,
                                  )
                                }

                                title="Redo"
                              >
                                <FaRedo />
                              </button>
                              <button
                                type="button"
                                onClick={() => setComposerSidebarTab("block")}

                                title="More options"
                              >
                                <FaEllipsisV />
                              </button>
                            </div>
                          </div>

                          <input
                            ref={heroImageInputRef}
                            type="file"
                            accept="image/*"
                            className="admin-news-file-input"

                            onChange={async (event) => {
                              const file = event.target.files?.[0] || null;
                              await handleHeroImageUpload(file);
                              event.target.value = "";
                            }}
                          />

                          <input
                            ref={inlineImageInputRef}
                            type="file"
                            accept="image/*"
                            className="admin-news-file-input"

                            onChange={async (event) => {
                              const file = event.target.files?.[0] || null;
                              await handleInlineImageUpload(file);
                              event.target.value = "";
                            }}
                          />

                          <div className="admin-news-editor__surface">
                            <TiptapStoryEditor
                              ref={storyEditorRef}
                              value={contentTemplate}
                              onChange={setContentTemplate}
                              onEditorStateChange={setEditorUiState}
                              normalizeContent={buildEditorSurfaceHtml}

                            />
                          </div>

                          <div >
                            <div >
                              <span>Words: {articleWordCount}</span>
                            </div>

                            <div >
                              <span>
                                {message
                                  ? "Saved a few seconds ago"
                                  : "Editing in progress"}
                              </span>
                              <span >
                                {saving
                                  ? "Saving..."
                                  : composerStatusLabel === "Published"
                                    ? "Published"
                                    : "Draft saved"}
                              </span>
                              <span

                              >
                                <FaCheckCircle  />
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="admin-news-editor__sidebar">
                <section
                  className="admin-surface-card admin-news-editor__panel"
                  hidden={activeEditorSection !== "article"}
                >
                  <header className="admin-news-editor__panel-heading">
                    <h2>Publishing details</h2>
                  </header>
                  <div className="admin-news-editor__panel-body">
                    <div className="admin-news-editor__field">
                      <label htmlFor="news-article-category">Category</label>
                      <select
                        id="news-article-category"
                        value={category || ""}
                        onChange={(event) => setCategory(event.target.value)}
                      >
                        <option value="">Select category</option>
                        {STORY_CATEGORY_OPTIONS.map((option) => (
                          <option key={option.value} value={option.value}>
                            {option.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="admin-news-editor__field">
                      <label htmlFor="news-article-author">Author</label>
                      <select
                        id="news-article-author"
                        value={authorUserId}
                        onChange={(event) => {
                          const nextAuthorId = event.target.value;
                          setAuthorUserId(nextAuthorId);
                          const selectedAuthor = authorOptions.find(
                            (option) =>
                              String(option.value) === String(nextAuthorId),
                          );
                          if (selectedAuthor?.label) {
                            setAuthorName(selectedAuthor.label);
                          }
                        }}
                      >
                        <option value="">Custom byline</option>
                        {authorOptions.map((option) => (
                          <option key={option.value} value={option.value}>
                            {option.label} - {option.secondary}
                          </option>
                        ))}
                      </select>
                      {!authorUserId ? (
                        <input
                          aria-label="Custom author byline"
                          value={authorName}
                          onChange={(event) => setAuthorName(event.target.value)}
                          placeholder="Custom byline"
                        />
                      ) : null}
                    </div>
                    <div className="admin-news-editor__field">
                      <label>Featured image (optional)</label>
                      {heroImage ? (
                        <div className="admin-news-editor__image-preview">
                          <img
                            src={heroImage}
                            alt={heroImageAlt || defaultHeroAltText}
                          />
                          <button
                            type="button"
                            onClick={handleRemoveHeroImage}
                          >
                            Remove image
                          </button>
                        </div>
                      ) : null}
                      <div className="admin-news-editor__image-actions">
                        <button
                          type="button"
                          className="admin-news-editor__image-upload"
                          onClick={openHeroImagePicker}
                          disabled={uploadingHeroImage}
                        >
                          <FaUpload aria-hidden="true" />
                          {uploadingHeroImage
                            ? "Uploading image..."
                            : "Upload cover image"}
                        </button>
                        {blogMode === "product" &&
                        defaultSelectedProductImage ? (
                          <button
                            type="button"
                            className="admin-news-editor__image-secondary-action"
                            onClick={handleUsePrimaryProductImage}
                          >
                            Use Product Image
                          </button>
                        ) : null}
                      </div>
                      <div className="admin-news-editor__field">
                        <label htmlFor="news-article-image-url">Image URL</label>
                        <input
                          id="news-article-image-url"
                          value={
                            currentHeroImageSource === HERO_IMAGE_SOURCE.NONE
                              ? ""
                              : heroImage
                          }
                          onChange={(event) => {
                            const nextValue = String(
                              event.target.value || "",
                            ).trim();
                            setHeroImage(nextValue);
                            setHeroImageSource(
                              nextValue
                                ? HERO_IMAGE_SOURCE.URL
                                : HERO_IMAGE_SOURCE.NONE,
                            );
                          }}
                          placeholder="https://example.com/story-thumbnail.jpg"
                        />
                        <span className="admin-news-editor__image-help">
                          Optional. Upload an image, paste a URL, or choose the
                          product image.
                        </span>
                      </div>
                      <div className="admin-news-editor__field">
                        <label htmlFor="news-article-image-alt">Alt text</label>
                        <input
                          id="news-article-image-alt"
                          value={heroImageAlt}
                          onChange={(event) =>
                            setHeroImageAlt(event.target.value)
                          }
                          placeholder={defaultHeroAltText}
                        />
                        <span className="admin-news-editor__image-help">
                          {heroImageAltWordCountLabel}
                        </span>
                      </div>
                      <div className="admin-news-editor__field">
                        <label htmlFor="news-article-image-caption">
                          Caption
                        </label>
                        <textarea
                          id="news-article-image-caption"
                          value={heroImageCaption}
                          onChange={(event) =>
                            setHeroImageCaption(event.target.value)
                          }
                          rows={3}
                          placeholder="Optional photo caption or credit"
                        />
                        <span className="admin-news-editor__image-help">
                          {heroImageCaptionWordCountLabel}
                        </span>
                      </div>
                    </div>
                  </div>
                </section>

                <section
                  id="news-seo-settings"
                  className="admin-surface-card admin-news-editor__panel"
                  hidden={activeEditorSection !== "seo"}
                >
                  <header className="admin-news-editor__panel-heading">
                    <h2>SEO settings</h2>
                  </header>
                  <div className="admin-news-editor__panel-body">
                    <div className="admin-news-editor__field">
                      <label htmlFor="news-article-seo-title">SEO title</label>
                      <input
                        id="news-article-seo-title"
                        value={metaTitle}
                        onChange={(event) => setMetaTitle(event.target.value)}
                        placeholder="Write an SEO title"
                      />
                    </div>
                    <div className="admin-news-editor__field">
                      <label htmlFor="news-article-meta-description">
                        Meta description
                      </label>
                      <textarea
                        id="news-article-meta-description"
                        value={metaDescription}
                        onChange={(event) =>
                          setMetaDescription(event.target.value)
                        }
                        rows={4}
                        placeholder="Write a concise description..."
                      />
                    </div>
                    <div className="admin-news-editor__field">
                      <label htmlFor="news-article-focus-keyword">
                        Focus keyword
                      </label>
                      <input
                        id="news-article-focus-keyword"
                        value={focusKeywordValue}
                        onChange={(event) => {
                          const nextKeyword = String(
                            event.target.value || "",
                          ).trim();
                          const nextTags = [...activeTagList];

                          if (nextKeyword) {
                            if (nextTags.length) {
                              nextTags[0] = nextKeyword;
                            } else {
                              nextTags.push(nextKeyword);
                            }
                          } else if (nextTags.length) {
                            nextTags.shift();
                          }

                          setTagsInput(
                            Array.from(new Set(nextTags.filter(Boolean))).join(
                              ", ",
                            ),
                          );
                        }}
                      />
                      <span className="admin-news-editor__image-help">
                        {focusKeywordWordCountLabel}
                      </span>
                    </div>
                    <div className="admin-news-seo-score">
                      <div className="admin-news-seo-score__header">
                        <div>SEO Score: {seoScore} / 100</div>
                        <div>{seoScoreLabel}</div>
                      </div>
                      <div className="admin-news-seo-score__track">
                        <div
                          className="admin-news-seo-score__progress"
                          style={{ width: `${seoScorePercent}%` }}
                        />
                      </div>
                      <div>
                        Improve the title, summary, and focus keyword coverage
                        to strengthen organic reach.
                      </div>
                    </div>
                  </div>
                </section>

                <details
                  className="admin-news-editor__advanced"
                  hidden={activeEditorSection !== "article"}
                >
                  <summary>More article settings</summary>
                  <div className="admin-news-editor__advanced-content">
                <div >
                  <div >
                    {[
                      { key: "post", label: "Post" },
                      { key: "block", label: "Block" },
                    ].map((tab) => (
                      <button
                        key={tab.key}
                        type="button"
                        onClick={() => setComposerSidebarTab(tab.key)}
                        aria-pressed={composerSidebarTab === tab.key}

                      >
                        {tab.label}
                        {composerSidebarTab === tab.key ? (
                          <span  />
                        ) : null}
                      </button>
                    ))}
                  </div>
                </div>

                {composerSidebarTab === "post" ? (
                  <>
                    <div className="admin-news-editor__advanced-panel">
                      <div className="admin-news-editor__advanced-panel-header">
                        <h3 >
                          Status & Visibility
                        </h3>
                      </div>
                      <div className="admin-news-editor__advanced-panel-body">
                        <div className="admin-news-editor__advanced-field">
                          <label className="admin-news-editor__advanced-field-label">
                            Publish
                          </label>
                          <label className="admin-news-editor__publish-toggle">
                            <input
                              type="checkbox"
                              checked={isComposerPublished}
                              onChange={(event) =>
                                setStatus(
                                  event.target.checked ? "published" : "draft",
                                )
                              }
                            />
                            <span className="admin-news-editor__publish-state">
                              <span>
                                {isComposerPublished
                                  ? "Published"
                                  : "Unpublished"}
                              </span>
                            </span>
                          </label>
                        </div>

                        <div className="admin-news-editor__advanced-field">
                          <label className="admin-news-editor__advanced-field-label">
                            Visibility
                          </label>
                          <select
                            value="public"
                            readOnly
                          >
                            <option value="public">Public</option>
                          </select>
                        </div>

                        <div className="admin-news-editor__advanced-field">
                          <div className="admin-news-editor__date-heading">
                            <label className="admin-news-editor__advanced-field-label">
                              Published on
                            </label>
                            <div className="admin-news-editor__date-actions">
                              <button
                                type="button"
                                className="admin-news-editor__date-action"
                                onClick={() =>
                                  setPublishedAt(
                                    toDateTimeLocalValue(new Date()),
                                  )
                                }
                              >
                                Use now
                              </button>
                              {publishedAt ? (
                                <button
                                  type="button"
                                  className="admin-news-editor__date-action"
                                  onClick={() => setPublishedAt("")}
                                >
                                  Clear
                                </button>
                              ) : null}
                            </div>
                          </div>
                          <input
                            className="admin-news-editor__date-input"
                            type="datetime-local"
                            value={publishedAt}
                            onChange={(event) =>
                              setPublishedAt(event.target.value)
                            }
                          />
                          <p className="admin-news-editor__date-note">
                            Publishing records the current date and time,
                            replacing any previously saved value.
                          </p>
                        </div>

                        {blogId ? (
                          <button
                            type="button"
                            onClick={() =>
                              deleteBlog({
                                id: blogId,
                                title,
                                product_id:
                                  blogMode === "product"
                                    ? selectedProductId
                                    : null,
                                product_ids:
                                  blogMode === "product"
                                    ? selectedProductIds
                                    : [],
                                products:
                                  blogMode === "product"
                                    ? selectedProducts
                                    : [],
                                product_type:
                                  blogMode === "product" ? productType : null,
                              })
                            }
                            disabled={deletingId === blogId}
                            className="admin-news-editor__trash-button"
                          >
                            {deletingId === blogId
                              ? "Moving..."
                              : "Move to Trash"}
                          </button>
                        ) : null}
                      </div>
                    </div>

                    <div >
                      <div >
                        <h3 >
                          Tags
                        </h3>
                        <button
                          type="button"
                          onClick={focusTagsField}

                        >
                          Add New Tag
                        </button>
                      </div>
                      <div >
                        <div >
                          {activeTagList.length ? (
                            activeTagList.map((tag) => (
                              <button
                                key={tag}
                                type="button"
                                onClick={() =>
                                  setTagsInput(
                                    activeTagList
                                      .filter((value) => value !== tag)
                                      .join(", "),
                                  )
                                }

                              >
                                <span>{tag}</span>
                                <span >x</span>
                              </button>
                            ))
                          ) : (
                            <span >
                              No tags added yet
                            </span>
                          )}
                        </div>
                        <input
                          ref={tagsInputRef}
                          value={tagsInput}
                          onChange={(event) => setTagsInput(event.target.value)}
                          placeholder="Press comma to separate tags"

                        />
                        <div >
                          Press Enter or comma to add more tags
                        </div>
                      </div>
                    </div>

                    <div >
                      <div >
                        <h3 >
                          Excerpt
                        </h3>
                      </div>
                      <div >
                        <textarea
                          value={excerpt}
                          onChange={(event) => setExcerpt(event.target.value)}
                          rows={4}
                          placeholder="Write a short summary for cards and search results"

                        />
                        <div >
                          {excerptWordCountLabel}
                        </div>
                      </div>
                    </div>

                    <div >
                      <div >
                        <h3 >
                          Brand
                        </h3>
                      </div>
                      <div >
                        <div>
                          <label >
                            Brand / Source
                          </label>
                          <input
                            value={brandName}
                            onChange={(event) =>
                              setBrandName(event.target.value)
                            }
                            placeholder={
                              blogMode === "product"
                                ? selectedProductBrandName ||
                                  "Primary product brand"
                                : "Example: Google, OnePlus, NASA, ISRO"
                            }
                            list="blog-brand-options"

                          />
                          <datalist id="blog-brand-options">
                            {brandOptions.map((option) => (
                              <option key={option} value={option} />
                            ))}
                          </datalist>
                        </div>
                        <div >
                          {blogMode === "product"
                            ? `Shown on public cards. If empty, it uses ${selectedProductBrandName || "the primary product brand"}.`
                            : "Shown on public cards for general technology, science, and internet stories."}
                        </div>
                      </div>
                    </div>

                  </>
                ) : (
                  <>
                    <div className="admin-news-editor__advanced-panel admin-news-editor__story-setup">
                      <div className="admin-news-editor__advanced-panel-header">
                        <h3>
                          Story Setup
                        </h3>
                      </div>
                      <div className="admin-news-editor__advanced-panel-body admin-news-editor__story-setup-body">
                        <div className="admin-news-editor__story-field">
                          <label className="admin-news-editor__advanced-field-label">
                            Post Type
                          </label>
                          <div className="admin-news-editor__story-mode-toggle">
                            <button
                              type="button"
                              onClick={() => startNewGeneralArticle()}
                              aria-pressed={blogMode === "general"}
                            >
                              General
                            </button>
                            <button
                              type="button"
                              onClick={() => startNewProductStory(productType)}
                              aria-pressed={blogMode === "product"}
                            >
                              Product Linked
                            </button>
                          </div>
                        </div>

                        {blogMode === "product" ? (
                          <>
                            <div className="admin-news-editor__story-field">
                              <label className="admin-news-editor__advanced-field-label">
                                Product Type
                              </label>
                              <select
                                value={productType}
                                onChange={(event) =>
                                  setProductType(event.target.value)
                                }
                              >
                                <option value="smartphone">Smartphones</option>
                                <option value="laptop">Laptops</option>
                                <option value="tv">TVs</option>
                              </select>
                            </div>

                            <div className="admin-news-editor__story-field">
                              <label className="admin-news-editor__advanced-field-label">
                                Candidate Product
                              </label>
                              <div className="admin-news-editor__candidate-control">
                                <select
                                  value={candidateProductId || ""}
                                  onChange={(event) =>
                                    setCandidateProductId(
                                      Number(event.target.value) || null,
                                    )
                                  }
                                  disabled={
                                    candidatesLoading || candidates.length === 0
                                  }
                                >
                                  {candidates.length === 0 ? (
                                    <option value="">
                                      {candidatesLoading
                                        ? "Loading..."
                                        : "No candidates"}
                                    </option>
                                  ) : null}
                                  {candidates.map((row) => (
                                    <option
                                      key={row.product_id}
                                      value={row.product_id}
                                    >
                                      {row.name} ({row.brand_name || "Brand"})
                                      {selectedProductIds.includes(
                                        Number(row.product_id),
                                      )
                                        ? " - Linked"
                                        : ""}
                                    </option>
                                  ))}
                                </select>
                                <button
                                  type="button"
                                  className="admin-news-editor__candidate-add"
                                  onClick={handleAddCandidateProduct}
                                  disabled={
                                    !candidateProductId ||
                                    candidatesLoading ||
                                    selectedProductIds.includes(
                                      Number(candidateProductId),
                                    )
                                  }
                                >
                                  Add
                                </button>
                              </div>
                              <p className="admin-news-editor__story-help">
                                Change the type filter anytime to add
                                smartphones, laptops, and TVs into one story.
                              </p>
                              {selectedCandidateProduct ? (
                                <div className="admin-news-editor__candidate-preview">
                                  <div className="admin-news-editor__product-thumbnail">
                                    {selectedCandidateProductImage ? (
                                      <img
                                        src={selectedCandidateProductImage}
                                        alt={
                                          selectedCandidateProduct?.name ||
                                          "Product"
                                        }
                                      />
                                    ) : (
                                      <div className="is-empty">
                                        <FaImage aria-hidden="true" />
                                      </div>
                                    )}
                                  </div>
                                  <div className="admin-news-editor__product-copy">
                                    <div className="admin-news-editor__product-name">
                                      {selectedCandidateProduct?.name ||
                                        "Unnamed product"}
                                    </div>
                                    <div className="admin-news-editor__product-meta">
                                      {[
                                        selectedCandidateProduct?.brand_name,
                                        selectedCandidateProduct?.product_type,
                                      ]
                                        .filter(Boolean)
                                        .join(" / ") || "Product details"}
                                    </div>
                                    <div className="admin-news-editor__product-price">
                                      {selectedCandidateProduct?.price ||
                                        "No price"}
                                    </div>
                                  </div>
                                </div>
                              ) : null}
                            </div>

                            <div className="admin-news-editor__linked-products">
                              <div className="admin-news-editor__linked-products-heading">
                                Linked Products
                              </div>
                              {selectedProducts.length === 0 ? (
                                <div className="admin-news-editor__linked-empty">
                                  Add products from the candidate list to build
                                  a multi-product story. The first linked item
                                  becomes the primary product for hero defaults
                                  and summary tokens.
                                </div>
                              ) : (
                                <div className="admin-news-editor__linked-list">
                                  {selectedProducts.map((product, index) => {
                                    const productThumbnail =
                                      getProductThumbnail(product);

                                    return (
                                      <article
                                        key={product.product_id}
                                        className="admin-news-editor__linked-product"
                                      >
                                        <div className="admin-news-editor__linked-product-main">
                                          <div className="admin-news-editor__product-thumbnail">
                                            {productThumbnail ? (
                                              <img
                                                src={productThumbnail}
                                                alt={product?.name || "Product"}
                                              />
                                            ) : (
                                              <div className="is-empty">
                                                <FaImage aria-hidden="true" />
                                              </div>
                                            )}
                                          </div>
                                          <div className="admin-news-editor__product-copy">
                                            <div className="admin-news-editor__linked-product-title">
                                              <div className="admin-news-editor__product-name">
                                                {product?.name ||
                                                  "Unnamed product"}
                                              </div>
                                              {index === 0 ? (
                                                <span className="admin-news-editor__primary-badge">
                                                  Primary
                                                </span>
                                              ) : null}
                                            </div>
                                            <div className="admin-news-editor__product-meta">
                                              {[
                                                product?.brand_name,
                                                product?.product_type,
                                              ]
                                                .filter(Boolean)
                                                .join(" / ") ||
                                                "Product details"}
                                            </div>
                                            <div className="admin-news-editor__product-price">
                                              {product?.price || "-"}
                                            </div>
                                          </div>
                                        </div>

                                        <div className="admin-news-editor__linked-product-actions">
                                          {index > 0 ? (
                                            <button
                                              type="button"
                                              onClick={() =>
                                                handleSetPrimaryProduct(
                                                  Number(product.product_id),
                                                )
                                              }
                                            >
                                              Make Primary
                                            </button>
                                          ) : null}
                                          <button
                                            type="button"
                                            onClick={() =>
                                              handleRemoveSelectedProduct(
                                                Number(product.product_id),
                                              )
                                            }
                                          >
                                            Remove
                                          </button>
                                        </div>
                                      </article>
                                    );
                                  })}
                                </div>
                              )}
                            </div>

                            <div className="admin-news-editor__primary-snapshot">
                              <div className="admin-news-editor__linked-products-heading">
                                Primary Product Snapshot
                              </div>
                              <div className="admin-news-editor__candidate-preview">
                                <div className="admin-news-editor__product-thumbnail">
                                  {selectedPrimaryProductImage ? (
                                    <img
                                      src={selectedPrimaryProductImage}
                                      alt={
                                        selectedProduct?.name ||
                                        "Primary product"
                                      }
                                    />
                                  ) : (
                                    <div className="is-empty">
                                      <FaImage aria-hidden="true" />
                                    </div>
                                  )}
                                </div>
                                <div className="admin-news-editor__product-copy">
                                  <div className="admin-news-editor__product-name">
                                    {selectedProduct?.name || "-"}
                                  </div>
                                  <div className="admin-news-editor__product-meta">
                                    {selectedProduct?.brand_name || "-"}
                                  </div>
                                  <div className="admin-news-editor__product-price">
                                    {selectedProduct?.price || "-"}
                                  </div>
                                </div>
                              </div>
                            </div>
                          </>
                        ) : (
                          <div className="admin-news-editor__linked-empty">
                            General article mode is best for explainers,
                            roundups, and editorial posts that are not tied to
                            one product.
                          </div>
                        )}
                      </div>
                    </div>

                    <div >
                      <div >
                        <h3 >
                          Author & Permalink
                        </h3>
                      </div>
                      <div >
                        <div>
                          <label >
                            Author
                          </label>
                          <select
                            value={authorUserId}
                            onChange={(event) => {
                              const nextAuthorId = event.target.value;
                              setAuthorUserId(nextAuthorId);
                              const selectedAuthor = authorOptions.find(
                                (option) =>
                                  String(option.value) === String(nextAuthorId),
                              );
                              if (selectedAuthor?.label) {
                                setAuthorName(selectedAuthor.label);
                              }
                            }}

                          >
                            <option value="">Custom byline</option>
                            {authorOptions.map((option) => (
                              <option key={option.value} value={option.value}>
                                {option.label} - {option.secondary}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label >
                            Custom Byline
                          </label>
                          <input
                            value={authorName}
                            onChange={(event) =>
                              setAuthorName(event.target.value)
                            }

                          />
                          <div >
                            {authorNameWordCountLabel}
                          </div>
                        </div>

                        <div>
                          <label >
                            Slug
                          </label>
                          <input
                            value={slug}
                            onChange={(event) => setSlug(event.target.value)}
                            placeholder="optional-custom-slug"

                          />
                        </div>

                        <div >
                          {editorPermalinkDisplay}
                        </div>
                      </div>
                    </div>

                    <div className="admin-news-editor__advanced-panel">
                      <div className="admin-news-editor__advanced-panel-header">
                        <h3 >
                          Post Flags
                        </h3>
                      </div>
                      <div className="admin-news-editor__advanced-panel-body admin-news-editor__post-flags-list">
                        {[
                          {
                            key: "featured",
                            label: "Featured",
                            active: featured,
                            onClick: () => setFeatured((prev) => !prev),
                          },
                          {
                            key: "trending",
                            label: "Trending",
                            active: trending,
                            onClick: () => setTrending((prev) => !prev),
                          },
                          {
                            key: "pinned",
                            label: "Pinned",
                            active: pinned,
                            onClick: () => setPinned((prev) => !prev),
                          },
                        ].map((item) => (
                          <button
                            key={item.key}
                            type="button"
                            className="admin-news-editor__post-flag"
                            aria-pressed={item.active}
                            onClick={item.onClick}
                          >
                            <span
                              className="admin-news-editor__post-flag-indicator"
                              aria-hidden="true"
                            />
                            <span>{item.label}</span>
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="admin-news-editor__advanced-panel">
                      <div className="admin-news-editor__advanced-panel-header">
                        <h3 >
                          Starter Layouts
                        </h3>
                      </div>
                      <div className="admin-news-editor__advanced-panel-body admin-news-editor__starter-layouts">
                        {editorTemplateActions.map((item) => (
                          <button
                            key={item.key}
                            type="button"
                            className="admin-news-editor__starter-layout"
                            onClick={item.onClick}
                          >
                            <span className="admin-news-editor__starter-layout-copy">
                              <span className="admin-news-editor__starter-layout-title">
                                {item.label}
                              </span>
                              <span className="admin-news-editor__starter-layout-description">
                                {item.description}
                              </span>
                            </span>
                            <FaPlus aria-hidden="true" />
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="admin-news-editor__advanced-panel admin-news-editor__product-facts">
                      <div className="admin-news-editor__advanced-panel-header">
                        <h3>
                          Product Facts
                        </h3>
                      </div>
                      <div className="admin-news-editor__advanced-panel-body admin-news-editor__product-facts-body">
                        {blogMode === "product" && tokenKeys.length > 0 ? (
                          <p className="admin-news-editor__product-facts-help">
                            Select a fact to insert it into your story.
                          </p>
                        ) : null}
                        <div className="admin-news-editor__product-facts-list">
                          {blogMode !== "product" ? (
                            <span className="admin-news-editor__product-facts-empty">
                              Switch to a product-linked story to use dynamic
                              facts.
                            </span>
                          ) : tokenKeys.length === 0 ? (
                            <span className="admin-news-editor__product-facts-empty">
                              No product facts available
                            </span>
                          ) : (
                            tokenKeys.map((tokenKey) => (
                              <button
                                key={tokenKey}
                                type="button"
                                onPointerDown={(event) =>
                                  handleToolbarAction(event, () =>
                                    insertToken(tokenKey),
                                  )
                                }
                                className="admin-news-editor__product-fact-token"
                                aria-label={`Insert ${tokenKey.replace(/_/g, " ")} product fact`}
                              >
                                {`{{${tokenKey}}}`}
                              </button>
                            ))
                          )}
                        </div>
                      </div>
                    </div>
                  </>
                )}
                  </div>
                </details>
              </div>
            </div>
          </div>
        ) : null}
      </div>
      {linkDialogOpen ? (
        <div >
          <div >
            <form
              onSubmit={(event) => {
                event.preventDefault();
                submitLinkDialog();
              }}
            >
              <div >
                <div >
                  Content Link
                </div>
                <div >
                  Add or edit a link
                </div>
              </div>

              <div >
                <div>
                  <label >
                    Link URL
                  </label>
                  <input
                    ref={linkUrlInputRef}
                    value={linkDialogUrl}
                    onChange={(event) => {
                      setLinkDialogUrl(event.target.value);
                      if (linkDialogError) setLinkDialogError("");
                    }}
                    placeholder="https://example.com"

                  />
                </div>

                <div>
                  <label >
                    Link Text
                  </label>
                  <input
                    value={linkDialogText}
                    onChange={(event) => setLinkDialogText(event.target.value)}
                    placeholder="Optional. Leave blank to use selected text or the URL."

                  />
                  <div >
                    This opens inline in the editor now, so mobile users do not
                    get a browser alert prompt.
                  </div>
                </div>

                {linkDialogError ? (
                  <div >
                    {linkDialogError}
                  </div>
                ) : null}
              </div>

              <div >
                <button
                  type="button"
                  onClick={closeLinkDialog}

                >
                  Cancel
                </button>
                <button
                  type="submit"

                >
                  Apply Link
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
      {composerPreviewOpen ? (
        <div >
          <div >
            <div >
              <div>
                <div >
                  Preview
                </div>
                <div >
                  Article preview
                </div>
              </div>
              <button
                type="button"
                onClick={() => setComposerPreviewOpen(false)}

              >
                Close
              </button>
            </div>

            <div >
              <div >
                <h2 >
                  {title || "Your post title will appear here"}
                </h2>

                {excerpt ? (
                  <p >
                    {excerpt}
                  </p>
                ) : null}

                <div

                  dangerouslySetInnerHTML={{
                    __html:
                      articlePreviewHtml ||
                      "<p>Start writing in the editor to preview the story here.</p>",
                  }}
                />
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
};

export default BlogEditor;
