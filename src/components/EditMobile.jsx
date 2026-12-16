// components/EditMobile.js - Updated with CreateMobile UI and dropdown logic
import React, { useState, useEffect, useMemo, useRef, createRef } from "react";
import { createPortal } from "react-dom";
import { useParams, useNavigate } from "react-router-dom";
import "./EditMobile.css";
import Cookies from "js-cookie";
import { buildUrl } from "../api";
import {
  deleteSmartphoneImage,
  getSmartphoneImageSizes,
  uploadSmartphoneImage,
} from "../config/cloudinary";
import { formatImageSize, sumImageSizes } from "../utils/imageSize";
import DynamicForm from "./DynamicForm";
import useFormDraft from "../hooks/useFormDraft";
import {
  getSmartphonePreviewPath,
  saveSmartphonePreviewSnapshot,
} from "../utils/smartphonePreview";
import {
  formatLaunchStageLabel,
  formatSaleStageLabel,
  formatStoreStageLabel,
  getSmartphoneLifecycle,
  getSmartphoneRenderState,
  isUpcomingLaunchStage,
} from "../utils/smartphoneLifecycle";
import { buildMobileSubmitPayload } from "../utils/mobileEditorLogic";
import {
  editorCardClassName,
  editorDangerButtonClassName,
  editorFieldClassName,
  editorGhostButtonClassName,
  editorPrimaryButtonClassName,
  editorSectionBodyClassName,
  editorSectionButtonClassName,
  editorSelectClassName,
  editorTextareaClassName,
  EditorScorePill,
  EditorSpecTabs,
  EditorSidebarCard,
  EditorSidebarRow,
  EditorStatusChip,
  EditorStepper,
  MobileEditorHeader,
  MobileEditorToolsNav,
  normalizeScoreValue,
} from "./MobileEditorUi";
import ProductNewsAssignments from "./ProductNewsAssignments";
import {
  FaMobile,
  FaSave,
  FaTimes,
  FaArrowLeft,
  FaUpload,
  FaCloudUploadAlt,
  FaPlus,
  FaSpinner,
  FaCamera,
  FaBatteryFull,
  FaMicrochip,
  FaDesktop,
  FaMemory,
  FaEye,
  FaStar,
  FaWifi,
  FaEdit,
  FaTrash,
  FaLink,
  FaTint,
  FaBars,
  FaChevronDown,
  FaChevronRight,
  FaExclamationTriangle,
  FaTags,
  FaBoxOpen,
  FaCog,
  FaCheckCircle,
  FaExclamationCircle,
  FaInfoCircle,
  FaTimesCircle,
  FaCalendar,
  FaSearch,
  FaTag,
  FaPercent,
  FaSimCard,
} from "react-icons/fa";

const LAUNCH_STATUS_OPTIONS = [
  { value: "rumored", label: "Rumored" },
  { value: "announced", label: "Announced" },
  { value: "upcoming", label: "Upcoming" },
  { value: "released", label: "Released" },
];

const SALE_STATUS_OPTIONS = [
  { value: "sale_tbd", label: "Sale TBD" },
  { value: "sale_scheduled", label: "Sale Scheduled" },
  { value: "preorder", label: "Pre-order" },
  { value: "on_sale", label: "Sale Live" },
  { value: "out_of_stock", label: "Out of Stock" },
];

const STORE_STAGE_OPTIONS = [
  { value: "none", label: "None" },
  { value: "listed", label: "Store Pending" },
  { value: "prebooking", label: "Pre-booking" },
  { value: "live", label: "Live" },
  { value: "unavailable", label: "Unavailable" },
];

const LAUNCH_DATE_TYPE_OPTIONS = [
  { value: "rumored", label: "Rumored" },
  { value: "expected", label: "Expected" },
  { value: "confirmed", label: "Confirmed" },
];

const CONFIDENCE_OPTIONS = [
  { value: "low", label: "Low" },
  { value: "medium", label: "Medium" },
  { value: "high", label: "High" },
];

const SPEC_CONFIDENCE_OPTIONS = [
  { value: "leaked", label: "Leaked" },
  { value: "expected", label: "Expected" },
  { value: "confirmed", label: "Confirmed" },
];

const EditMobile = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [imageSizesByUrl, setImageSizesByUrl] = useState({});
  const [activeSpecTab, setActiveSpecTab] = useState("build_design");
  const [publishEnabled, setPublishEnabled] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [categoriesList, setCategoriesList] = useState([]);
  const [brandOther, setBrandOther] = useState(false);
  const [dataLoaded, setDataLoaded] = useState(false);
  const [error, setError] = useState(null);
  const [customJsonFields, setCustomJsonFields] = useState({});
  const [activeEditTab, setActiveEditTab] = useState("basic");
  const formRef = useRef(null);

  // Custom dropdown and date picker states
  const [showBrandDropdown, setShowBrandDropdown] = useState(false);
  const [showCategoryDropdown, setShowCategoryDropdown] = useState(false);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [brandSearch, setBrandSearch] = useState("");
  const [categorySearch, setCategorySearch] = useState("");

  // Memory and store dropdown states
  const [showRamDropdown, setShowRamDropdown] = useState({});
  const [showStorageDropdown, setShowStorageDropdown] = useState({});
  const [showStoreDropdown, setShowStoreDropdown] = useState({});
  const [ramSearch, setRamSearch] = useState({});
  const [storageSearch, setStorageSearch] = useState({});
  const [storeSearch, setStoreSearch] = useState({});

  // Refs for variant dropdowns
  const ramDropdownRefs = useRef({});
  const storageDropdownRefs = useRef({});
  const storeDropdownRefs = useRef({});
  const sectionRefs = useRef({});
  const [brandsList, setBrandsList] = useState([]);
  const [storesList, setStoresList] = useState([]);
  const [memoryOptions, setMemoryOptions] = useState({
    rams: [],
    storages: [],
  });
  const [selectedDate, setSelectedDate] = useState({
    year: new Date().getFullYear(),
    month: new Date().getMonth(),
    day: new Date().getDate(),
  });

  // Refs for dropdown closing
  const brandDropdownRef = useRef(null);
  const categoryDropdownRef = useRef(null);
  const datePickerRef = useRef(null);

  const [toasts, setToasts] = useState([]);
  const [expandedSections, setExpandedSections] = useState({
    basic: true,
    images: true,
    variants: true,
    specs: true,
    sensors: true,
  });
  // Default form structure
  const defaultFormData = {
    id: "",
    product_id: "",
    name: "",
    segment: "Smart Phone",
    brand: "",
    model: "",
    launch_date: "",
    sale_start_date: "",
    launch_status_override: "upcoming",
    sale_status_override: "sale_tbd",
    store_stage_override: "none",
    launch_date_type: "confirmed",
    price_confidence: "medium",
    expected_price: "",
    spec_confidence: "expected",
    official_preorder_url: "",
    create_ai_summary: true,
    created_at: "",
    images: [],
    colors: [],
    variants: [],
    variant_store_prices: [],
    build_design: {},
    display: {},
    performance: {},
    camera: {},
    battery: {},
    connectivity: {},
    network: {},
    sensors: "",
    ports: {},
    audio: {},
    multimedia: {},
    is_foldable: false,
  };

  const [formData, setFormData] = useState(defaultFormData);
  const { clearDraft } = useFormDraft({
    draftKey: `hooks-admin:edit-mobile:${id}`,
    value: formData,
    setValue: setFormData,
    enabled: dataLoaded,
  });

  const autoLifecycleState = getSmartphoneLifecycle({
    launchDate: formData.launch_date,
    saleStartDate: formData.sale_start_date,
    launchStatus: formData.launch_status_override,
    saleStage: formData.sale_status_override,
    storeStage: formData.store_stage_override,
    variants: formData.variants,
  });
  const launchStatusAuto = autoLifecycleState.launchStage;
  const effectiveLaunchStatus =
    formData.launch_status_override || autoLifecycleState.launchStage;
  const saleStage = autoLifecycleState.saleStage;
  const storeStage = autoLifecycleState.storeStage;
  const renderState = getSmartphoneRenderState({
    launchStage: effectiveLaunchStatus,
    saleStage,
    storeStage,
  });
  const isUpcomingDevice =
    renderState.renderType === "upcoming" ||
    isUpcomingLaunchStage(effectiveLaunchStatus);
  const specEditorHiddenKeys = [
    "score",
    "sphere_score",
    "sphere_description",
    "sphere_images",
  ];

  // Months array
  const months = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
  ];

  const parseDateSafe = (value) => {
    if (!value) return null;
    const str = String(value).trim();
    if (!str) return null;

    // Keep date-only values stable without timezone drift.
    const dateOnly = str.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (dateOnly) {
      const year = Number(dateOnly[1]);
      const month = Number(dateOnly[2]) - 1;
      const day = Number(dateOnly[3]);
      const d = new Date(year, month, day);
      return Number.isNaN(d.getTime()) ? null : d;
    }

    // Accept day-first values like 20-02-2026 / 20/02/2026
    const dayFirst = str.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
    if (dayFirst) {
      const day = Number(dayFirst[1]);
      const month = Number(dayFirst[2]) - 1;
      const year = Number(dayFirst[3]);
      const d = new Date(year, month, day);
      return Number.isNaN(d.getTime()) ? null : d;
    }

    const d = new Date(str);
    return Number.isNaN(d.getTime()) ? null : d;
  };

  const toDateInputValue = (value) => {
    if (!value) return "";
    const str = String(value).trim();
    if (!str) return "";

    // Accept values like 2026-02-20T00:00:00.000Z / 2026-02-20
    const isoPrefix = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (isoPrefix) {
      return `${isoPrefix[1]}-${isoPrefix[2]}-${isoPrefix[3]}`;
    }

    const parsed = parseDateSafe(str);
    return parsed ? parsed.toISOString().split("T")[0] : "";
  };

  const pickFirstValidDateInput = (...values) => {
    for (const value of values) {
      const normalized = toDateInputValue(value);
      if (normalized) return normalized;
    }
    return "";
  };

  // Generate years for dropdown
  const generateYears = () => {
    const currentYear = new Date().getFullYear();
    const years = [];
    for (let year = 2000; year <= currentYear + 2; year++) {
      years.push(year);
    }
    return years.reverse();
  };

  // Generate days based on selected month and year
  const getDaysInMonth = (year, month) => {
    return new Date(year, month + 1, 0).getDate();
  };

  // Filter brands based on search
  const filteredBrands = brandsList.filter((brand) =>
    brand.name.toLowerCase().includes(brandSearch.toLowerCase()),
  );

  // Filter categories based on search
  const filteredCategories = categoriesList.filter((category) =>
    category.label.toLowerCase().includes(categorySearch.toLowerCase()),
  );

  // Get selected brand name
  const getSelectedBrandName = () => {
    const selectedBrand = brandsList.find(
      (brand) => brand.name === formData?.brand,
    );
    return selectedBrand ? selectedBrand.name : formData?.brand || "";
  };

  // Get selected category label
  const getSelectedCategoryLabel = () => {
    const selectedCategory = categoriesList.find(
      (cat) => cat.value === formData?.segment,
    );
    return selectedCategory?.label || formData?.segment || "";
  };

  // Handle date selection
  const handleDateSelect = () => {
    const dateStr = `${selectedDate.year}-${(selectedDate.month + 1)
      .toString()
      .padStart(2, "0")}-${selectedDate.day.toString().padStart(2, "0")}`;
    setFormData((prev) => ({
      ...prev,
      launch_date: dateStr,
    }));
    setShowDatePicker(false);
  };

  // Handle brand selection
  const handleBrandSelect = (brand) => {
    setFormData((prev) => ({
      ...prev,
      brand: brand.name,
    }));
    setShowBrandDropdown(false);
    setBrandSearch("");
  };

  // Handle segment selection
  const handleCategorySelect = (category) => {
    setFormData((prev) => ({
      ...prev,
      segment: category.value,
    }));
    setShowCategoryDropdown(false);
    setCategorySearch("");
  };

  // Toast system
  const showToast = (title, message, type = "success") => {
    const id = Date.now();
    const newToast = { id, title, message, type };
    setToasts((prev) => [...prev, newToast]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((toast) => toast.id !== id));
    }, 5000);
  };

  const removeToast = (id) => {
    setToasts((prev) => prev.filter((toast) => toast.id !== id));
  };

  // Toggle section expansion
  const toggleSection = (section) => {
    setExpandedSections((prev) => ({
      ...prev,
      [section]: !prev[section],
    }));
  };

  // Initialize date from form data
  useEffect(() => {
    if (formData?.launch_date) {
      const date = parseDateSafe(formData.launch_date);
      if (date) {
        setSelectedDate({
          year: date.getFullYear(),
          month: date.getMonth(),
          day: date.getDate(),
        });
      }
    }
  }, [formData?.launch_date]);

  const editorSteps = [
    { id: "basic", label: "Basic info" },
    { id: "specs", label: "Specifications" },
    { id: "variants", label: "Stores & pricing" },
    { id: "publish", label: "SEO & publish" },
  ];

  const specTabs = [
    { id: "build_design", label: "Build & Design", icon: FaMobile },
    { id: "display", label: "Display", icon: FaDesktop },
    { id: "performance", label: "Performance", icon: FaMicrochip },
    { id: "camera", label: "Camera", icon: FaCamera },
    { id: "battery", label: "Battery", icon: FaBatteryFull },
    { id: "connectivity", label: "Connectivity", icon: FaWifi },
    { id: "network", label: "Network", icon: FaSimCard },
    { id: "ports", label: "Ports", icon: FaMicrochip },
    { id: "audio", label: "Audio", icon: FaMicrochip },
    { id: "multimedia", label: "Multimedia", icon: FaDesktop },
  ];

  const openEditorSection = (sectionId) => {
    setActiveEditTab(sectionId);
    setExpandedSections((prev) => ({ ...prev, [sectionId]: true }));
    window.requestAnimationFrame(() => {
      sectionRefs.current[sectionId]?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    });
  };

  const selectedBrandName = getSelectedBrandName();
  const specScoreItems = specTabs
    .map((tab, index) => ({
      label: tab.label,
      value: normalizeScoreValue(
        formData?.[tab.id]?.sphere_score ?? formData?.[tab.id]?.score,
      ),
      tone: ["emerald", "indigo", "blue", "violet", "amber"][index % 5],
    }))
    .filter((item) => item.value !== null);
  const overallScore = specScoreItems.length
    ? Math.round(
        specScoreItems.reduce((total, item) => total + item.value, 0) /
          specScoreItems.length,
      )
    : null;
  const editChecklistItems = [
    [
      Boolean(
        String(formData.name || "").trim() &&
          formData.brand &&
          String(formData.model || "").trim(),
      ),
      "Product name and brand",
    ],
    [Boolean(formData.launch_date), "Launch information"],
    [specScoreItems.length > 0, "Technical specifications"],
    [formData.images.length > 0, "At least one product image"],
  ];
  const completionPercent = Math.round(
    (editChecklistItems.filter(([isComplete]) => isComplete).length /
      editChecklistItems.length) *
      100,
  );

  const getSpecUiHints = (specId) => {
    const base = {
      labelOverrides: {
        ai_features: "AI Features",
        score: "Score",
        ip_rating: "IP Rating",
        water_dust_resistance: "Water/Dust Resistance",
        screen_to_body_ratio: "Screen-to-Body Ratio",
        touch_sampling_rate: "Touch Sampling Rate",
        pixel_density: "Pixel Density",
        rated_capacity: "Rated Capacity",
        fast_charging: "Fast Charging",
        wireless_charging: "Wireless Charging",
        fm_radio: "FM Radio",
        antutu_score: "AnTuTu Score",
        cpu_cores: "CPU Cores",
        "5g_bands": "5G Bands",
        "5g_support": "5G Support",
        esim_support: "eSIM Support",
      },
      helpText: {
        ai_features: "Add one feature per item (e.g., AI Unblur)",
      },
      placeholderOverrides: {},
      arrayItemPlaceholderOverrides: {
        ai_features: "e.g., AI Unblur",
      },
    };

    const perSpec = {
      build_design: {
        labelOverrides: {
          material: "Materials",
          colors: "Colors",
          durability: "Durability / Warranty",
        },
        helpText: {
          colors: "Add one color name per item (e.g., Black Velvet)",
          ip_rating: "Ingress protection rating (e.g., IP68)",
        },
        placeholderOverrides: {
          height: "e.g., 150.8 mm",
          width: "e.g., 71.7 mm",
          thickness: "e.g., 8.2 mm",
          weight: "e.g., 185 g",
          material: "e.g., Glass / Aluminum",
          ip_rating: "e.g., IP68",
          durability: "e.g., Gorilla Glass / Warranty details",
        },
        arrayItemPlaceholderOverrides: {
          colors: "e.g., Black Velvet",
        },
      },
      display: {
        labelOverrides: {
          size: "Display Size",
          resolution: "Display Resolution",
          type: "Display Type",
          panel: "Panel Type",
          refresh_rate: "Refresh Rate",
          brightness: "Brightness",
          color_depth: "Color Depth",
          cover_glass: "Cover Glass",
          wet_touch: "Wet Touch",
          glove_mode: "Glove Mode",
          protection: "Protection",
        },
        placeholderOverrides: {
          size: "e.g., 6.32 inch",
          resolution: "e.g., 2640 × 1216",
          panel: "e.g., LTPO AMOLED",
          refresh_rate: "e.g., 1–120 Hz",
          touch_sampling_rate: "e.g., 240 Hz",
          screen_to_body_ratio: "e.g., 93%",
          pixel_density: "e.g., 460 PPI",
          brightness: "e.g., 1600 nits (HBM)",
          color_depth: "e.g., 10-bit, 100% DCI-P3",
          cover_glass: "e.g., Gorilla Glass",
          protection: "e.g., Gorilla Glass Victus",
        },
      },
      performance: {
        labelOverrides: {
          operating_system: "OS (Android/iOS)",
          os: "UI / Skin",
          processor: "Processor",
          chipset: "Chipset",
          benchmark_score: "Benchmark Score",
          ram_boost: "RAM Boost",
          ram_type: "RAM Type",
          storage: "Storage",
          storage_type: "Storage Type",
          network_boost: "Network Boost / Gaming",
        },
        placeholderOverrides: {
          operating_system: "e.g., Android 15 (OxygenOS 15)",
          os: "e.g., OxygenOS / One UI / iOS",
          processor: "e.g., Snapdragon 8 Elite",
          chipset: "e.g., Snapdragon 8 Elite",
          cpu: "e.g., Oryon @ 4.32 GHz",
          gpu: "e.g., Adreno 830",
          benchmark_score: "e.g., 1,850,000",
          antutu_score: "e.g., 2,000,000",
          ram_type: "e.g., LPDDR5X",
          storage_type: "e.g., UFS 4.0",
          storage: "e.g., 256 GB / 512 GB",
        },
      },
      camera: {
        labelOverrides: {
          rear_camera: "Rear Camera System",
          front_camera: "Front (Selfie) Camera",
          ultra_wide: "Ultra Wide Lens",
          wide: "Wide Lens",
          telephoto: "Telephoto Lens",
          periscope: "Periscope Lens",
          macro: "Macro Lens",
          depth: "Depth Sensor",
          main: "Main Lens",
          sensor: "Sensor Model",
          resolution: "Resolution",
          aperture: "Aperture",
          focal_length: "Focal Length",
          optical_zoom: "Optical Zoom",
          digital_zoom: "Digital Zoom",
          ois: "Optical Stabilization (OIS)",
          eis: "Electronic Stabilization (EIS)",
          autofocus: "Autofocus",
          fov: "Field of View (FOV)",
          underwater_photography: "Underwater Mode",
        },
        helpText: {
          rear_camera:
            "Add lenses under this (main, telephoto, ultra wide, etc.)",
          front_camera: "Selfie camera details",
        },
        placeholderOverrides: {
          resolution: "e.g., 50 MP",
          sensor: "e.g., Sony LYT-700",
          aperture: "e.g., f/1.8",
          optical_zoom: "e.g., 2x",
          digital_zoom: "e.g., 10x",
          focal_length: "e.g., 24 mm",
          ois: "e.g., Supported / No",
          eis: "e.g., Supported / No",
          autofocus: "e.g., Supported / No",
          fov: "e.g., 90 deg",
        },
      },
      battery: {
        labelOverrides: {
          capacity: "Battery Capacity",
          type: "Battery Type",
          charging: "Charging Type",
        },
        placeholderOverrides: {
          capacity: "e.g., 5850 mAh",
          rated_capacity: "e.g., 5700 mAh",
          fast_charging: "e.g., 80W SUPERVOOC",
          wireless_charging: "e.g., 50W",
          charging: "e.g., USB Type-C",
          type: "e.g., Li-Po",
        },
      },
      connectivity: {
        labelOverrides: {
          audio: "Audio Technology",
          sim_type: "SIM Type",
          sim_slots: "SIM Slots",
          dual_standby: "Dual Standby",
        },
        helpText: {
          wifi: "Add supported Wi-Fi standards (Wi-Fi 7, Wi-Fi 6E, etc.)",
        },
        placeholderOverrides: {
          bluetooth: "e.g., Bluetooth 6.0",
          usb: "e.g., USB Type-C",
          audio: "e.g., Dolby Atmos / OReality Audio",
          nfc: "e.g., Yes / No",
          sim_type: "e.g., Dual Nano-SIM + eSIM",
          sim_slots: "e.g., 2",
          esim_support: "e.g., Yes / No",
          dual_standby: "e.g., Yes / No",
        },
        arrayItemPlaceholderOverrides: {
          wifi: "e.g., Wi-Fi 7",
        },
      },
      network: {
        labelOverrides: {
          sim: "SIM",
          network_types: "Network Types",
          network_bands: "Network Bands",
        },
        helpText: {
          "5g_bands": "Add one band per item (e.g., n78)",
        },
        placeholderOverrides: {
          sim: "e.g., Dual Nano-SIM + eSIM",
          network_types: "e.g., 2G / 3G / 4G / 5G",
          "5g_support": "e.g., Yes / No",
          network_bands: "e.g., SA/NSA, LTE bands, etc.",
        },
        arrayItemPlaceholderOverrides: {
          "5g_bands": "e.g., n78",
        },
      },
      ports: {
        labelOverrides: {
          usb_type: "USB Type",
          headphone_jack: "Headphone Jack",
          charging_port: "Charging Port",
        },
        placeholderOverrides: {
          usb_type: "e.g., USB-C (USB 3.1)",
          headphone_jack: "e.g., Yes / No",
          charging_port: "e.g., USB Type-C",
        },
      },
      audio: {
        labelOverrides: {
          speaker_type: "Speaker Type",
          speaker_count: "Speaker Count",
          max_volume: "Max Volume",
          microphone_count: "Microphone Count",
          microphone_features: "Microphone Features",
        },
        placeholderOverrides: {
          speakers: "e.g., Stereo speakers",
          speaker_type: "e.g., Dual speaker",
          speaker_count: "e.g., 2",
          max_volume: "e.g., 90 dB",
          microphone: "e.g., Dual mic",
          microphone_count: "e.g., 2",
          microphone_features: "e.g., Noise cancellation",
          audio_jack: "e.g., No",
        },
      },
      multimedia: {
        labelOverrides: {
          video_formats: "Video Formats",
          audio_formats: "Audio Formats",
          rear_video: "Rear Video",
          front_video: "Front Video",
          slow_motion: "Slow Motion",
        },
        helpText: {
          rear_video: "Add supported FPS per resolution (4K, 1080p, etc.)",
          front_video: "Selfie video recording options",
          slow_motion: "Add resolution + FPS pairs (e.g., 1080p 240fps)",
        },
        placeholderOverrides: {
          video_formats: "e.g., MP4, MKV",
          audio_formats: "e.g., AAC, FLAC",
          fm_radio: "e.g., Yes / No",
        },
        arrayItemPlaceholderOverrides: {
          "4k": "e.g., 60fps",
          "1080p": "e.g., 60fps",
          "720p": "e.g., 30fps",
          slow_motion: "e.g., 1080p 240fps",
        },
      },
    };

    const spec = perSpec[specId] || {};
    return {
      labelOverrides: {
        ...base.labelOverrides,
        ...(spec.labelOverrides || {}),
      },
      helpText: {
        ...base.helpText,
        ...(spec.helpText || {}),
      },
      placeholderOverrides: {
        ...base.placeholderOverrides,
        ...(spec.placeholderOverrides || {}),
      },
      arrayItemPlaceholderOverrides: {
        ...base.arrayItemPlaceholderOverrides,
        ...(spec.arrayItemPlaceholderOverrides || {}),
      },
    };
  };

  // Scroll to top on component mount
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  // Fetch categories
  useEffect(() => {
    const fetchCategories = async () => {
      try {
        const token = Cookies.get("authToken");
        const res = await fetch(buildUrl("/api/categories"), {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
        if (!res.ok) return;
        const data = await res.json();
        let rows = [];
        if (Array.isArray(data)) rows = data;
        else if (data && Array.isArray(data.categories)) rows = data.categories;
        else if (data && Array.isArray(data.data)) rows = data.data;
        else rows = data || [];

        const opts = rows
          .filter((r) => {
            const pt = (r.product_type || r.type || "")
              .toString()
              .toLowerCase();
            return (
              pt === "smartphone" ||
              pt === "mobile" ||
              pt === "phone" ||
              pt.includes("phone")
            );
          })
          .map((r) => ({
            value: r.name || r.value || `cat_${r.id}`,
            label: r.name || r.title || r.value || `Segment ${r.id}`,
          }));

        if (opts.length) setCategoriesList(opts);
      } catch (err) {
        console.error("Failed to fetch categories:", err);
      }
    };
    fetchCategories();
  }, []);

  // Fetch brands
  useEffect(() => {
    const fetchBrands = async () => {
      try {
        const res = await fetch(buildUrl("/api/brands"));
        if (!res.ok) return;
        const data = await res.json();
        const brandsArray = data.brands || data || [];
        setBrandsList(brandsArray);
      } catch (err) {
        console.error("Failed to fetch brands:", err);
      }
    };
    fetchBrands();
  }, []);

  // Close dropdowns when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (
        brandDropdownRef.current &&
        !brandDropdownRef.current.contains(event.target)
      ) {
        setShowBrandDropdown(false);
      }
      if (
        categoryDropdownRef.current &&
        !categoryDropdownRef.current.contains(event.target)
      ) {
        setShowCategoryDropdown(false);
      }
      if (
        datePickerRef.current &&
        !datePickerRef.current.contains(event.target)
      ) {
        setShowDatePicker(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  // Close mobile nav when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (
        mobileNavOpen &&
        !event.target.closest(".mobile-nav") &&
        !event.target.closest(".mobile-nav-toggle")
      ) {
        setMobileNavOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [mobileNavOpen]);

  // Load mobile data
  useEffect(() => {
    const loadMobileData = async () => {
      if (!id) {
        console.error("No ID provided");
        setError("No mobile ID provided");
        setIsLoading(false);
        return;
      }

      setIsLoading(true);
      setDataLoaded(false);
      setError(null);

      try {
        const token = Cookies.get("authToken");

        const response = await fetch(buildUrl(`/api/smartphone/${id}`), {
          headers: {
            Authorization: token ? `Bearer ${token}` : "",
            "Content-Type": "application/json",
          },
        });

        if (!response.ok) {
          const errorText = await response.text();
          console.error("API Error:", errorText);
          throw new Error(`Failed to load mobile (${response.status})`);
        }

        const responseData = await response.json();
        const apiData = responseData?.data || responseData;

        if (!apiData || Object.keys(apiData).length === 0) {
          throw new Error("Empty response from server");
        }

        const safeParse = (val, fallback) => {
          if (val === undefined || val === null) return fallback;
          if (Array.isArray(val) || typeof val === "object") return val;
          if (typeof val === "string") {
            try {
              const parsed = JSON.parse(val);
              return parsed;
            } catch (e) {
              return val;
            }
          }
          return val;
        };

        // Normalize variants
        const rawVariants = Array.isArray(apiData?.variants_json)
          ? apiData.variants_json
          : Array.isArray(apiData?.variants)
            ? apiData.variants
            : [];
        const variants = rawVariants.map((v) => {
          const parsedStorePrices = Array.isArray(v?.store_prices)
            ? v.store_prices
            : Array.isArray(v?.stores)
              ? v.stores
              : safeParse(v?.store_prices ?? v?.stores, []);

          const stores = (parsedStorePrices || []).map((sp) => ({
            id: sp?.id,
            store_name: sp?.store_name || sp?.store || "",
            price:
              sp?.price !== undefined && sp?.price !== null
                ? String(sp.price)
                : "",
            url: sp?.url || "",
            offer_text: sp?.offer_text || "",
            sale_start_date: pickFirstValidDateInput(
              sp?.sale_start_date,
              sp?.sale_date,
              sp?.saleStartDate,
            ),
            discount: sp?.discount || "",
            offers: sp?.offers || "",
            custom_properties: sp?.custom_properties || {},
          }));

          return {
            id: v?.id || v?.variant_id || v?.variantId,
            ram: v?.ram || "",
            storage: v?.storage || v?.storage_size || "",
            base_price:
              v?.base_price !== undefined && v?.base_price !== null
                ? String(v.base_price)
                : "",
            color_name: v?.color_name || v?.color || "",
            color_code: v?.color_code || v?.colorCode || "",
            custom_properties: v?.custom_properties || {},
            store_prices: parsedStorePrices,
            stores,
          };
        });

        // Build variant_store_prices
        const variant_store_prices = [];
        variants.forEach((v, idx) => {
          if (Array.isArray(v.store_prices) && v.store_prices.length) {
            v.store_prices.forEach((sp) => {
              const payload = {
                id: sp?.id,
                store_name: sp?.store_name || sp?.store || "",
                price:
                  sp?.price !== undefined && sp?.price !== null
                    ? String(sp.price)
                    : "",
                url: sp?.url || "",
                offer_text: sp?.offer_text || "",
                sale_start_date: pickFirstValidDateInput(
                  sp?.sale_start_date,
                  sp?.sale_date,
                  sp?.saleStartDate,
                ),
                discount: sp?.discount || "",
                offers: sp?.offers || "",
                custom_properties: sp?.custom_properties || {},
              };

              if (v.id) {
                payload.variant_id = v.id;
              } else {
                payload.variant_index = idx;
              }

              variant_store_prices.push(payload);
            });
          }
        });

        // Pre-normalize API JSONB-like sections
        const normalizeSafe = (val) => safeParse(val, {});

        // Merge connectivity/network/connectivity_network into a single object
        const connectivityObj = {
          ...normalizeSafe(apiData?.connectivity_network),
          ...normalizeSafe(apiData?.connectivity_json),
          ...normalizeSafe(apiData?.network_json),
          ...normalizeSafe(apiData?.connectivity),
          ...normalizeSafe(apiData?.network),
        };

        // Helper: if a section contains nested `sphere_rating`, extract its fields
        const extractSphereRating = (section) => {
          try {
            const sec = normalizeSafe(section);
            if (sec && typeof sec === "object" && sec.sphere_rating) {
              const sr = sec.sphere_rating || {};
              const out = { ...sec };
              if (sr.score !== undefined) out.sphere_score = sr.score;
              if (Array.isArray(sr.images)) out.sphere_images = sr.images;
              if (sr.description !== undefined)
                out.sphere_description = sr.description;
              // remove nested key to avoid duplication
              delete out.sphere_rating;
              return out;
            }
            return sec;
          } catch (e) {
            return normalizeSafe(section);
          }
        };

        // Transform API data
        const transformedData = {
          id: apiData?.id || "",
          product_id: apiData?.product_id || apiData?.productId || "",
          name:
            apiData?.name ||
            apiData?.product_name ||
            apiData?.productName ||
            "",
          segment: apiData?.segment || apiData?.category || "Smart Phone",
          brand:
            apiData?.brand || apiData?.brand_name || apiData?.brandName || "",
          model: apiData?.model || "",
          official_preorder_url:
            apiData?.official_preorder_url ||
            apiData?.officialPreorderUrl ||
            apiData?.official_product_url ||
            apiData?.officialProductUrl ||
            "",
          rating: apiData?.rating ?? apiData?.averageRating,
          rating_count:
            apiData?.rating_count ??
            apiData?.ratingCount ??
            apiData?.totalRatings,
          launch_date: pickFirstValidDateInput(
            apiData?.launch_date,
            apiData?.launchDate,
            apiData?.created_at,
            apiData?.createdAt,
          ),
          sale_start_date: pickFirstValidDateInput(
            apiData?.sale_start_date,
            apiData?.saleStartDate,
            apiData?.sale_date,
            apiData?.saleDate,
          ),
          launch_status_override:
            apiData?.launch_status_override ||
            apiData?.launchStatusOverride ||
            apiData?.launch_status ||
            apiData?.launchStatus ||
            "upcoming",
          sale_status_override:
            apiData?.sale_status_override ||
            apiData?.saleStatusOverride ||
            apiData?.sale_status ||
            apiData?.saleStatus ||
            "sale_tbd",
          store_stage_override:
            apiData?.store_stage_override ||
            apiData?.storeStageOverride ||
            apiData?.store_stage ||
            apiData?.storeStage ||
            "none",
          launch_date_type:
            apiData?.launch_date_type || apiData?.launchDateType || "confirmed",
          price_confidence:
            apiData?.price_confidence || apiData?.priceConfidence || "medium",
          expected_price:
            apiData?.expected_price || apiData?.expectedPrice || "",
          spec_confidence:
            apiData?.spec_confidence || apiData?.specConfidence || "expected",
          created_at: apiData?.created_at || apiData?.createdAt || "",
          images: Array.isArray(
            safeParse(apiData?.images_json ?? apiData?.images, []),
          )
            ? safeParse(apiData?.images_json ?? apiData?.images, [])
            : [],
          colors:
            Array.isArray(safeParse(apiData?.colors, [])) &&
            safeParse(apiData?.colors, []).length > 0
              ? safeParse(apiData?.colors, []).map((c) => ({
                  id: c?.id || Date.now() + Math.random(),
                  name: c?.name || "",
                  code: c?.code || "#000000",
                }))
              : [],
          variants: variants.map((v) => ({
            id: v.id,
            ram: v.ram || "",
            storage: v.storage || "",
            base_price: v.base_price || "",
            custom_properties: v.custom_properties || {},
            stores: v.stores || [],
          })),
          variant_store_prices: variant_store_prices,
          build_design: extractSphereRating(
            apiData?.build_design_json ?? apiData?.build_design,
          ),
          display: extractSphereRating(
            apiData?.display_json ?? apiData?.display,
          ),
          performance: extractSphereRating(
            apiData?.performance_json ?? apiData?.performance,
          ),
          camera: extractSphereRating(apiData?.camera_json ?? apiData?.camera),
          battery: extractSphereRating(
            apiData?.battery_json ?? apiData?.battery,
          ),
          // populate connectivity and network separately (fallback to merged object)
          connectivity: (function () {
            const c = extractSphereRating(
              apiData?.connectivity_json ?? apiData?.connectivity,
            );
            if (c && Object.keys(c).length) return c;
            return extractSphereRating(connectivityObj);
          })(),
          network: (function () {
            const n = extractSphereRating(
              apiData?.network_json ?? apiData?.network,
            );
            if (n && Object.keys(n).length) return n;
            return extractSphereRating(connectivityObj);
          })(),
          sensors:
            typeof apiData?.sensors === "string"
              ? apiData.sensors
              : safeParse(apiData?.sensors, ""),
          ports: safeParse(
            apiData?.ports_json ?? apiData?.port_json ?? apiData?.ports,
            {},
          ),
          audio: safeParse(apiData?.audio_json ?? apiData?.audio, {}),
          multimedia: safeParse(
            apiData?.multimedia_json ?? apiData?.multimedia,
            {},
          ),
          is_foldable: apiData?.is_foldable || false,
        };

        // Deduplicate overlapping keys: prefer `connectivity` keys, remove them from `network`
        try {
          const connKeys = Object.keys(transformedData.connectivity || {});
          if (connKeys.length && transformedData.network) {
            connKeys.forEach((k) => {
              if (k in transformedData.network) {
                delete transformedData.network[k];
              }
            });
          }
        } catch (e) {
          // ignore
        }

        // Detect dynamic/custom keys in JSONB objects
        const jsonbFields = [
          "build_design",
          "display",
          "performance",
          "camera",
          "battery",
          "connectivity",
          "network",
          "ports",
          "audio",
          "multimedia",
        ];

        const normalizeKey = (k) =>
          String(k || "")
            .toLowerCase()
            .trim()
            .replace(/[_\s]+/g, "");

        jsonbFields.forEach((field) => {
          const serverObj = safeParse(transformedData[field], {});
          const defaults = getDefaultFields(field) || {};
          const defaultKeys = Object.keys(defaults || {});

          const defMap = {};
          defaultKeys.forEach((dk) => {
            defMap[normalizeKey(dk)] = dk;
          });

          const merged = { ...(defaults || {}) };
          const customKeys = [];

          if (serverObj && typeof serverObj === "object") {
            for (const sk of Object.keys(serverObj)) {
              const sval = serverObj[sk];
              const n = normalizeKey(sk);

              if (
                (sk === "fold" || sk === "flip") &&
                typeof sval === "object"
              ) {
                merged[sk] = { ...(defaults[sk] || {}) };
                const innerDef = defaults[sk] || {};
                const innerDefMap = {};
                Object.keys(innerDef).forEach((ik) => {
                  innerDefMap[normalizeKey(ik)] = ik;
                });
                for (const isk of Object.keys(sval)) {
                  const inv = sval[isk];
                  const inn = normalizeKey(isk);
                  if (innerDefMap[inn]) {
                    merged[sk][innerDefMap[inn]] = inv;
                  } else {
                    merged[sk][isk] = inv;
                    if (!customKeys.includes(isk)) customKeys.push(isk);
                  }
                }
                continue;
              }

              if (defMap[n]) {
                merged[defMap[n]] = sval;
              } else {
                merged[sk] = sval;
                if (!customKeys.includes(sk)) customKeys.push(sk);
              }
            }
          }

          transformedData[field] = merged;
        });

        setFormData({
          ...transformedData,
        });
        try {
          const imageMetadata = await getSmartphoneImageSizes(
            apiData?.product_id || apiData?.productId || id,
          );
          setImageSizesByUrl(
            Object.fromEntries(
              imageMetadata.map((image) => [
                image.image_url,
                {
                  source_size_bytes: image.source_size_bytes,
                  cloudinary_size_bytes: image.cloudinary_size_bytes,
                },
              ]),
            ),
          );
        } catch (sizeError) {
          console.error("Could not load smartphone image sizes:", sizeError);
          showToast(
            "Image sizes unavailable",
            sizeError.message || "Could not load saved image sizes.",
            "info",
          );
        }
        // Avoid stale session draft overriding freshly loaded server values.
        clearDraft();

        const publishedVal =
          apiData?.published ??
          apiData?.publish ??
          apiData?.is_published ??
          apiData?.isPublished ??
          apiData?.is_published ??
          undefined;
        if (publishedVal !== undefined) {
          setPublishEnabled(!!publishedVal);
        }

        setDataLoaded(true);
      } catch (err) {
        console.error("Error loading mobile data:", err);
        setError(err.message || "Failed to load mobile data");
        showToast(
          "Error",
          err.message || "Failed to load mobile data",
          "error",
        );
      } finally {
        setIsLoading(false);
      }
    };

    // Fetch auxiliary data
    const fetchAuxiliary = async () => {
      try {
        const token = Cookies.get("authToken");

        // Online stores
        const storesEndpoint = token
          ? buildUrl("/api/online-stores")
          : buildUrl("/api/public/online-stores");
        const storesRes = await fetch(storesEndpoint, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
        if (storesRes.ok) {
          const data = await storesRes.json();
          const rows = (data && (data.data || data.rows || data)) || [];
          const opts = (rows || []).map((r) => ({ id: r.id, name: r.name }));
          setStoresList(opts);
        }

        // RAM/storage options
        const ramRes = await fetch(buildUrl("/api/ram-storage-config"), {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
        if (ramRes.ok) {
          const d = await ramRes.json();
          const rows = (d && (d.data || d.rows || d)) || [];
          const rams = Array.from(
            new Set(
              (rows || [])
                .map((r) => (r.ram ? String(r.ram).trim() : null))
                .filter(Boolean),
            ),
          ).map((v) => ({ id: v, name: v }));
          const storages = Array.from(
            new Set(
              (rows || [])
                .map((r) => (r.storage ? String(r.storage).trim() : null))
                .filter(Boolean),
            ),
          ).map((v) => ({ id: v, name: v }));
          setMemoryOptions({ rams, storages });
        }
      } catch (err) {
        console.error("Failed to fetch auxiliary data:", err);
      }
    };

    loadMobileData();
    fetchAuxiliary();
  }, [id]);

  // Handle basic input changes
  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  // Handle smartphone field changes (for consistency with CreateMobile)
  const handleSmartphoneChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const setSpecSection = (specKey, nextValue) => {
    setFormData((prev) => ({
      ...prev,
      [specKey]: nextValue,
    }));
  };

  const setFoldableSpecSectionSide = (specKey, side, nextValue) => {
    setFormData((prev) => {
      const current =
        prev &&
        prev[specKey] &&
        typeof prev[specKey] === "object" &&
        !Array.isArray(prev[specKey])
          ? prev[specKey]
          : {};

      const foldValue =
        side === "fold"
          ? nextValue
          : current.fold && typeof current.fold === "object"
            ? current.fold
            : {};
      const flipValue =
        side === "flip"
          ? nextValue
          : current.flip && typeof current.flip === "object"
            ? current.flip
            : {};

      return {
        ...prev,
        [specKey]: {
          ...current,
          fold: foldValue,
          flip: flipValue,
        },
      };
    });
  };

  // Handle JSONB object changes
  const handleJsonbChange = (field, key, value, group = null) => {
    setFormData((prev) => {
      if (group) {
        return {
          ...prev,
          [field]: {
            ...((prev && prev[field]) || {}),
            [group]: {
              ...(((prev || {})[field] || {})[group] || {}),
              [key]: value,
            },
          },
        };
      }

      return {
        ...prev,
        [field]: {
          ...((prev && prev[field]) || {}),
          [key]: value,
        },
      };
    });
  };

  // Update nested object property (e.g., ports.usb -> { label, value })
  const handleNestedObjectFieldChange = (field, key, innerKey, prop, value) => {
    setFormData((prev) => {
      const section = { ...((prev || {})[field] || {}) };
      const objForKey =
        section[key] && typeof section[key] === "object"
          ? { ...section[key] }
          : {};
      const inner =
        objForKey[innerKey] && typeof objForKey[innerKey] === "object"
          ? { ...objForKey[innerKey] }
          : {};
      inner[prop] = value;
      objForKey[innerKey] = inner;
      section[key] = objForKey;
      return {
        ...prev,
        [field]: section,
      };
    });
  };

  // Update nested primitive value (e.g., camera.rear_camera.main = "50 MP")
  const handlePrimitiveNestedChange = (field, parentKey, innerKey, value) => {
    setFormData((prev) => {
      const section = { ...((prev || {})[field] || {}) };
      const parent =
        section[parentKey] && typeof section[parentKey] === "object"
          ? { ...section[parentKey] }
          : {};
      parent[innerKey] = value;
      section[parentKey] = parent;
      return {
        ...prev,
        [field]: section,
      };
    });
  };

  // Handle array field changes
  const handleArrayFieldChange = (field, index, key, value) => {
    setFormData((prev) => ({
      ...prev,
      [field]: prev[field].map((item, i) =>
        i === index ? { ...item, [key]: value } : item,
      ),
    }));
  };

  // Add new item to array field
  const addArrayFieldItem = (field, defaultItem) => {
    setFormData((prev) => {
      const arr = Array.isArray(prev[field]) ? prev[field] : [];
      return {
        ...prev,
        [field]: [...arr, { ...defaultItem }],
      };
    });
  };

  // Remove item from array field
  const removeArrayFieldItem = (field, index) => {
    setFormData((prev) => {
      const newArr = prev[field].filter((_, i) => i !== index);
      return { ...prev, [field]: newArr };
    });
  };

  // Add variant
  const addVariant = () => {
    addArrayFieldItem("variants", {
      ram: "",
      storage: "",
      base_price: "",
      stores: [],
    });
    showToast("Variant Added", "New variant added", "success");
  };

  // Add store to variant
  const addStoreToVariant = (variantIndex) => {
    setFormData((prev) => {
      const updatedVariants = [...prev.variants];
      updatedVariants[variantIndex] = {
        ...updatedVariants[variantIndex],
        stores: [
          ...(updatedVariants[variantIndex].stores || []),
          {
            store_name: "",
            price: "",
            url: "",
            offer_text: "",
            sale_start_date: "",
            discount: "",
            offers: "",
          },
        ],
      };
      return { ...prev, variants: updatedVariants };
    });
    showToast("Store Added", "New store added to variant", "success");
  };

  // Handle image upload
  const handleImageUpload = async (files) => {
    if (!files || files.length === 0) return;
    const fileList = Array.from(files);
    const productId = formData.product_id;
    if (!productId) {
      showToast(
        "Upload Failed",
        "Save or reload the smartphone before uploading images.",
        "error",
      );
      return;
    }
    setUploading(true);

    try {
      const uploadedImages = [];
      for (const file of fileList) {
        const data = await uploadSmartphoneImage(productId, file);
        if (data && data.secure_url) uploadedImages.push(data);
      }

      setFormData((prev) => {
        const replacedUrls = new Set(
          uploadedImages
            .map((image) => image.replaced_secure_url)
            .filter(Boolean),
        );
        return {
          ...prev,
          images: [
            ...prev.images.filter((image) => !replacedUrls.has(image)),
            ...uploadedImages.map((image) => image.secure_url),
          ],
        };
      });
      setImageSizesByUrl((previous) => {
        const next = { ...previous };
        uploadedImages.forEach((image) => {
          if (image.replaced_secure_url) delete next[image.replaced_secure_url];
          next[image.secure_url] = {
            source_size_bytes: image.source_size_bytes,
            cloudinary_size_bytes: image.cloudinary_size_bytes,
          };
        });
        return next;
      });

      const sourceTotal = sumImageSizes(uploadedImages, "source_size_bytes");
      const cloudinaryTotal = sumImageSizes(
        uploadedImages,
        "cloudinary_size_bytes",
      );
      const sizeMismatchCount = uploadedImages.filter(
        (image) =>
          image.cloudinary_size_bytes != null &&
          Number(image.source_size_bytes) !==
            Number(image.cloudinary_size_bytes),
      ).length;

      showToast(
        "Upload Successful",
        `${uploadedImages.length} image(s) uploaded. App source total: ${formatImageSize(sourceTotal)}. Cloudinary stored total: ${formatImageSize(cloudinaryTotal)}.${sizeMismatchCount ? ` ${sizeMismatchCount} image(s) differ in size; see per-image measurements.` : ""}`,
        "success",
      );
    } catch (error) {
      console.error("Image upload error:", error);
      showToast(
        "Upload Failed",
        error.message || "Error uploading images",
        "error",
      );
    } finally {
      setUploading(false);
    }
  };

  // Remove image
  const removeImage = async (index) => {
    const imageUrl = formData.images[index];
    if (!imageUrl || uploading) return;

    setUploading(true);
    try {
      await deleteSmartphoneImage(
        Number(formData.product_id || id),
        imageUrl,
      );
      setFormData((prev) => ({
        ...prev,
        images: prev.images.filter((_, i) => i !== index),
      }));
      setImageSizesByUrl((previous) => {
        const next = { ...previous };
        delete next[imageUrl];
        return next;
      });
      showToast(
        "Image Removed",
        "Image removed from the smartphone and Cloudinary.",
        "success",
      );
    } catch (removeError) {
      console.error("Smartphone image removal error:", removeError);
      showToast(
        "Remove Failed",
        removeError.message || "Failed to remove smartphone image.",
        "error",
      );
    } finally {
      setUploading(false);
    }
  };

  // Get default fields for each specification category from loaded `formData`
  // Previously this returned hardcoded lists. Now it derives the input keys
  // from the server response (i.e. the object's key/value pairs), so the UI
  // renders fields dynamically based on the data shape.
  const getDefaultFields = (category) => {
    if (!formData || typeof formData !== "object") return {};
    const value = formData[category];
    if (!value || typeof value !== "object") return {};
    // Exclude any custom fields that are rendered separately to avoid duplicates
    const allKeys = Object.keys(value);
    const customKeys = Array.isArray(customJsonFields[category])
      ? customJsonFields[category]
      : [];
    const res = {};
    allKeys.forEach((k) => {
      if (!customKeys.includes(k)) res[k] = value[k];
    });
    return res;
  };

  // Return an array of field descriptors [{ key, label, value }] for UI mapping
  const getDefaultFieldsArray = (category) => {
    const obj = getDefaultFields(category) || {};
    return Object.keys(obj).map((k) => ({
      key: k,
      label: String(k).replace(/_/g, " "),
      value: obj[k],
    }));
  };

  // Add custom field
  const addCustomJsonField = (field) => {
    const fieldName = prompt("Enter field name:");
    if (fieldName && fieldName.trim()) {
      const cleanFieldName = fieldName.trim();
      setCustomJsonFields((prev) => ({
        ...prev,
        [field]: [...(prev[field] || []), cleanFieldName],
      }));
      // initialize custom field as label/value object for consistency
      setFormData((prev) => ({
        ...prev,
        [field]: {
          ...prev[field],
          [cleanFieldName]: { label: cleanFieldName, value: "" },
        },
      }));
      showToast(
        "Field Added",
        `Custom field "${cleanFieldName}" added`,
        "success",
      );
    }
  };

  // Update a custom field's inner property (label or value)
  const handleCustomFieldChange = (field, key, prop, value) => {
    setFormData((prev) => {
      const section = { ...((prev || {})[field] || {}) };
      const item =
        section[key] && typeof section[key] === "object"
          ? { ...section[key] }
          : {};
      item[prop] = value;
      section[key] = item;
      return {
        ...prev,
        [field]: section,
      };
    });
  };

  // Remove custom field
  const removeCustomJsonField = (field, fieldName) => {
    setCustomJsonFields((prev) => ({
      ...prev,
      [field]: (prev[field] || []).filter((name) => name !== fieldName),
    }));
    setFormData((prev) => {
      const updatedField = { ...prev[field] };
      delete updatedField[fieldName];
      return {
        ...prev,
        [field]: updatedField,
      };
    });
    showToast("Field Removed", `Custom field "${fieldName}" removed`, "info");
  };

  const buildPreviewFormData = () => ({
    product: {
      name: formData.name || "",
      brand_id: "",
    },
    smartphone: {
      segment: formData.segment || "Smart Phone",
      brand: formData.brand || "",
      model: formData.model || "",
      launch_date: formData.launch_date || "",
      launch_status_override: formData.launch_status_override || "",
      sale_status_override: formData.sale_status_override || "",
      store_stage_override: formData.store_stage_override || "",
      launch_date_type: formData.launch_date_type || "",
      price_confidence: formData.price_confidence || "",
      expected_price: formData.expected_price || "",
      spec_confidence: formData.spec_confidence || "",
      official_preorder_url: formData.official_preorder_url || "",
      colors: Array.isArray(formData.colors) ? formData.colors : [],
      is_foldable: Boolean(formData.is_foldable),
      build_design: formData.build_design || {},
      display: formData.display || {},
      performance: formData.performance || {},
      camera: formData.camera || {},
      battery: formData.battery || {},
      connectivity: formData.connectivity || {},
      network: formData.network || {},
      ports: formData.ports || {},
      audio: formData.audio || {},
      multimedia: formData.multimedia || {},
      sensors: formData.sensors || "",
    },
    images: Array.isArray(formData.images) ? formData.images : [],
    variants: Array.isArray(formData.variants)
      ? formData.variants.map((variant) => ({
          ...variant,
          stores: Array.isArray(variant?.stores) ? variant.stores : [],
        }))
      : [],
  });

  const handlePreview = () => {
    const previewFormData = buildPreviewFormData();
    const previewState = saveSmartphonePreviewSnapshot({
      formData: previewFormData,
      publishEnabled,
    });
    navigate(getSmartphonePreviewPath(previewState || previewFormData), {
      state: { previewState },
    });
  };

  // Form submit handler
  const handleSubmit = async (e, publishState = publishEnabled) => {
    e.preventDefault();
    setIsSaving(true);

    // Basic validation
    if (!formData.name.trim()) {
      showToast("Validation Error", "Mobile name is required", "error");
      setIsSaving(false);
      return;
    }

    if (!formData.brand) {
      showToast("Validation Error", "Brand is required", "error");
      setIsSaving(false);
      return;
    }

    if (!formData.model.trim()) {
      showToast("Validation Error", "Model is required", "error");
      setIsSaving(false);
      return;
    }

    try {
      const submitData = buildMobileSubmitPayload({
        formData,
        mode: "edit",
        id,
        isUpcomingDevice,
        publishEnabled: publishState,
      });

      const token = Cookies.get("authToken");
      const res = await fetch(buildUrl(`/api/smartphone/${id}`), {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: token ? `Bearer ${token}` : "",
        },
        body: JSON.stringify(submitData),
      });

      if (!res.ok) {
        const errorText = await res.text();
        throw new Error(errorText || `Server responded ${res.status}`);
      }

      showToast(
        publishState ? "Mobile published" : "Mobile unpublished",
        `Mobile "${formData.name}" updated and ${
          publishState ? "published" : "unpublished"
        } successfully.`,
        "success",
      );

      // Navigate back after short delay
      clearDraft();
      setTimeout(() => {
        navigate(-1);
      }, 1500);
    } catch (error) {
      console.error("Update mobile error:", error);
      showToast(
        publishState ? "Publish failed" : "Update failed",
        `Error updating mobile: ${error.message}`,
        "error",
      );
    } finally {
      setIsSaving(false);
    }
  };

  // Toast Component
  const Toast = ({ toast }) => {
    const icon = {
      success: <FaCheckCircle  />,
      error: <FaExclamationCircle  />,
      warning: <FaExclamationCircle  />,
      info: <FaInfoCircle  />,
    };
    const type = Object.prototype.hasOwnProperty.call(icon, toast.type)
      ? toast.type
      : "info";

    return (
      <div
        className={`app-toast app-toast--${type}`}
        role={type === "error" ? "alert" : "status"}
        aria-live={type === "error" ? "assertive" : "polite"}
        aria-atomic="true"
      >
        <span className="app-toast-icon" aria-hidden="true">
          {icon[type]}
        </span>
        <div className="app-toast-copy">
          <p className="app-toast-title">{toast.title}</p>
          <p className="app-toast-message">{toast.message}</p>
        </div>
        <button
          type="button"
          className="app-toast-dismiss"
          onClick={() => removeToast(toast.id)}
          aria-label="Dismiss notification"
        >
          <FaTimesCircle aria-hidden="true" />
        </button>
      </div>
    );
  };

  const specUi = getSpecUiHints(activeSpecTab);

  // Custom Dropdown Component - Matching CreateMobile
  const CustomDropdown = ({
    value,
    placeholder,
    isOpen,
    setIsOpen,
    searchValue,
    setSearchValue,
    filteredOptions,
    onSelect,
    selectedLabel,
    dropdownRef,
    type = "brand",
    showSearch = true,
  }) => {
    const getKey = () => {
      if (type === "brand") {
        return { valueKey: "id", labelKey: "name" };
      } else if (type === "category") {
        return { valueKey: "value", labelKey: "label" };
      } else if (type === "memory" || type === "store") {
        return { valueKey: "id", labelKey: "name" };
      }
      return { valueKey: "id", labelKey: "name" };
    };

    const getSearchPlaceholder = () => {
      if (type === "memory") return "Search memory...";
      if (type === "store") return "Search stores...";
      if (type === "brand") return "Search brands...";
      return "Search...";
    };

    const { valueKey, labelKey } = getKey();

    return (
      <div className="admin-mobile-custom-dropdown" ref={dropdownRef}>
        <button
          type="button"
          className="admin-mobile-custom-dropdown-trigger"
          onClick={() => {
            setIsOpen(!isOpen);
            setSearchValue("");
          }}

        >
          <span

          >
            {selectedLabel || placeholder}
          </span>
          <FaChevronDown

          />
        </button>

        {isOpen && (
          <div className="admin-mobile-custom-dropdown-menu">
            {showSearch && (
              <div className="admin-mobile-custom-dropdown-search">
                <div>
                  <FaSearch  />
                  <input
                    type="text"
                    value={searchValue}
                    onChange={(e) => setSearchValue(e.target.value)}

                    placeholder={getSearchPlaceholder()}
                    autoFocus
                  />
                </div>
              </div>
            )}

            <div className="admin-mobile-custom-dropdown-options">
              {filteredOptions.length > 0 ? (
                filteredOptions.map((option, idx) => (
                  <button
                    key={option[valueKey]}
                    type="button"
                    className="admin-mobile-custom-dropdown-option"
                    onClick={() => onSelect(option)}

                  >
                    <span >
                      {option[labelKey]}
                    </span>
                    {option[valueKey] === value && (
                      <span >
                        <FaCheckCircle  />
                      </span>
                    )}
                  </button>
                ))
              ) : (
                <div >
                  <p>No {type === "brand" ? "brands" : "categories"} found</p>
                  <p >
                    Try different search term
                  </p>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    );
  };

  // Add custom fields UI to Camera tab
  const CameraCustomFields = () => {
    const list = customJsonFields.camera || [];
    if (!list.length)
      return (
        <div >
          <button
            onClick={() => addCustomJsonField("camera")}

          >
            <FaPlus  />
            <span>Add Custom Camera Field</span>
          </button>
        </div>
      );

    return (
      <div >
        {list.map((customField) => {
          const val = formData.camera?.[customField];
          const isObj = val && typeof val === "object" && !Array.isArray(val);
          return (
            <div
              key={customField}

            >
              <label >
                {String(customField).replace(/_/g, " ")}
              </label>
              {isObj ? (
                <div >
                  <div>
                    <label >
                      Label
                    </label>
                    <input
                      type="text"
                      value={val.label || ""}
                      onChange={(e) =>
                        handleCustomFieldChange(
                          "camera",
                          customField,
                          "label",
                          e.target.value,
                        )
                      }
                      placeholder="Label"

                    />
                  </div>
                  <div>
                    <label >
                      Value
                    </label>
                    <input
                      type="text"
                      value={val.value !== undefined ? String(val.value) : ""}
                      onChange={(e) =>
                        handleCustomFieldChange(
                          "camera",
                          customField,
                          "value",
                          e.target.value,
                        )
                      }
                      placeholder="Value"

                    />
                  </div>
                </div>
              ) : (
                <input
                  type="text"
                  value={val || ""}
                  onChange={(e) =>
                    handleJsonbChange("camera", customField, e.target.value)
                  }
                  placeholder={`Enter ${String(customField).replace(/_/g, " ")}`}

                />
              )}
              <button
                onClick={() => removeCustomJsonField("camera", customField)}

              >
                <FaTrash  />
              </button>
            </div>
          );
        })}

        <div>
          <button
            onClick={() => addCustomJsonField("camera")}

          >
            <FaPlus  />
            <span>Add Custom Camera Field</span>
          </button>
        </div>
      </div>
    );
  };

  // Camera Specs Input Component
  const CameraSpecsInput = () => {
    const cameraData = formData.camera || {};

    const cameraCategories = [
      { key: "rear_camera", label: "Rear Camera" },
      { key: "front_camera", label: "Front Camera" },
    ];

    const cameraProperties = [
      "main",
      "ultra_wide",
      "telephoto",
      "macro",
      "depth",
      "thermal",
      "periscope",
    ];

    const handleCameraChange = (category, property, value) => {
      const categoryData =
        (cameraData[category] && typeof cameraData[category] === "object"
          ? { ...cameraData[category] }
          : {}) || {};

      categoryData[property] = value || null;

      if (!categoryData[property]) {
        delete categoryData[property];
      }

      setFormData((prev) => ({
        ...prev,
        camera: {
          ...cameraData,
          [category]: Object.keys(categoryData).length ? categoryData : null,
        },
      }));
    };

    return (
      <div >
        {cameraCategories.map((category) => (
          <div
            key={category.key}

          >
            <h3 >
              <FaCamera  />
              {category.label}
            </h3>

            <div >
              {cameraProperties.map((prop) => (
                <div key={prop}>
                  <label >
                    {prop.replace(/_/g, " ")}
                  </label>
                  <input
                    type="text"
                    value={
                      (cameraData[category.key] &&
                        cameraData[category.key][prop]) ||
                      ""
                    }
                    onChange={(e) =>
                      handleCameraChange(category.key, prop, e.target.value)
                    }
                    placeholder={`e.g., 50 MP, f/1.8`}

                  />
                </div>
              ))}

              {/* Other camera specs */}
              <div>
                <label >
                  Video Recording
                </label>
                <input
                  type="text"
                  value={cameraData[category.key]?.video_recording || ""}
                  onChange={(e) =>
                    handleCameraChange(
                      category.key,
                      "video_recording",
                      e.target.value,
                    )
                  }
                  placeholder={`e.g., 8K@30fps, 4K@60fps`}

                />
              </div>

              <div>
                <label >
                  Features
                </label>
                <input
                  type="text"
                  value={cameraData[category.key]?.features || ""}
                  onChange={(e) =>
                    handleCameraChange(category.key, "features", e.target.value)
                  }
                  placeholder={`e.g., OIS, HDR, Night mode`}

                />
              </div>
            </div>
          </div>
        ))}

        {/* Other camera properties */}
        <div >
          <h3 >Camera Features</h3>
          <div >
            <div>
              <label >
                AI Features
              </label>
              <input
                type="text"
                value={cameraData.ai_features || ""}
                onChange={(e) =>
                  handleJsonbChange("camera", "ai_features", e.target.value)
                }
                placeholder={`e.g., Object detection, Scene recognition`}

              />
            </div>
            <div>
              <label >
                Slow Motion
              </label>
              <input
                type="text"
                value={cameraData.slow_motion || ""}
                onChange={(e) =>
                  handleJsonbChange("camera", "slow_motion", e.target.value)
                }
                placeholder={`e.g., 240fps @ 1080p, 960fps @ 720p`}

              />
            </div>
          </div>
        </div>
      </div>
    );
  };

  // Audio Specs Input Component
  const AudioSpecsInput = () => {
    const audioData = formData.audio || {};

    const handleAudioChange = (key, value) => {
      handleJsonbChange("audio", key, value);
    };

    return (
      <div >
        <div >
          <h3 >
            <FaMicrochip  />
            Speaker Configuration
          </h3>

          <div >
            <div>
              <label >
                Speaker Type
              </label>
              <input
                type="text"
                value={audioData.speaker_type || ""}
                onChange={(e) =>
                  handleAudioChange("speaker_type", e.target.value)
                }
                placeholder={`e.g., Stereo, Mono, Quad speakers`}

              />
            </div>

            <div>
              <label >
                Speaker Count
              </label>
              <input
                type="text"
                value={audioData.speaker_count || ""}
                onChange={(e) =>
                  handleAudioChange("speaker_count", e.target.value)
                }
                placeholder={`e.g., Dual, Quad, Single`}

              />
            </div>

            <div>
              <label >
                Max Volume
              </label>
              <input
                type="text"
                value={audioData.max_volume || ""}
                onChange={(e) =>
                  handleAudioChange("max_volume", e.target.value)
                }
                placeholder={`e.g., 85 dB`}

              />
            </div>

            <div>
              <label >
                Audio Jack
              </label>
              <input
                type="text"
                value={audioData.audio_jack || ""}
                onChange={(e) =>
                  handleAudioChange("audio_jack", e.target.value)
                }
                placeholder={`e.g., 3.5mm, None`}

              />
            </div>
          </div>
        </div>

        <div >
          <h3 >Audio Features</h3>

          <div >
            <div>
              <label >
                Audio Codecs
              </label>
              <input
                type="text"
                value={audioData.audio_codecs || ""}
                onChange={(e) =>
                  handleAudioChange("audio_codecs", e.target.value)
                }
                placeholder={`e.g., MP3, AAC, FLAC, Dolby Atmos`}

              />
            </div>

            <div>
              <label >
                Microphone Count
              </label>
              <input
                type="text"
                value={audioData.microphone_count || ""}
                onChange={(e) =>
                  handleAudioChange("microphone_count", e.target.value)
                }
                placeholder={`e.g., Dual, Quad, Single`}

              />
            </div>

            <div>
              <label >
                Microphone Features
              </label>
              <input
                type="text"
                value={audioData.microphone_features || ""}
                onChange={(e) =>
                  handleAudioChange("microphone_features", e.target.value)
                }
                placeholder={`e.g., Noise cancellation, Directional`}

              />
            </div>

            <div>
              <label >
                Surround Sound
              </label>
              <input
                type="text"
                value={audioData.surround_sound || ""}
                onChange={(e) =>
                  handleAudioChange("surround_sound", e.target.value)
                }
                placeholder={`e.g., Dolby Atmos, Spatial Audio`}

              />
            </div>
          </div>
        </div>
      </div>
    );
  };

  // Add custom fields UI to Audio tab
  const AudioCustomFields = () => {
    const list = customJsonFields.audio || [];
    if (!list.length)
      return (
        <div >
          <button
            onClick={() => addCustomJsonField("audio")}

          >
            <FaPlus  />
            <span>Add Custom Audio Field</span>
          </button>
        </div>
      );

    return (
      <div >
        {list.map((customField) => {
          const val = formData.audio?.[customField];
          const isObj = val && typeof val === "object" && !Array.isArray(val);
          return (
            <div
              key={customField}

            >
              <label >
                {String(customField).replace(/_/g, " ")}
              </label>
              {isObj ? (
                <div >
                  <div>
                    <label >
                      Label
                    </label>
                    <input
                      type="text"
                      value={val.label || ""}
                      onChange={(e) =>
                        handleCustomFieldChange(
                          "audio",
                          customField,
                          "label",
                          e.target.value,
                        )
                      }
                      placeholder="Label"

                    />
                  </div>
                  <div>
                    <label >
                      Value
                    </label>
                    <input
                      type="text"
                      value={val.value !== undefined ? String(val.value) : ""}
                      onChange={(e) =>
                        handleCustomFieldChange(
                          "audio",
                          customField,
                          "value",
                          e.target.value,
                        )
                      }
                      placeholder="Value"

                    />
                  </div>
                </div>
              ) : (
                <input
                  type="text"
                  value={val || ""}
                  onChange={(e) =>
                    handleJsonbChange("audio", customField, e.target.value)
                  }
                  placeholder={`Enter ${String(customField).replace(/_/g, " ")}`}

                />
              )}
              <button
                onClick={() => removeCustomJsonField("audio", customField)}

              >
                <FaTrash  />
              </button>
            </div>
          );
        })}

        <div>
          <button
            onClick={() => addCustomJsonField("audio")}

          >
            <FaPlus  />
            <span>Add Custom Audio Field</span>
          </button>
        </div>
      </div>
    );
  };

  // Multimedia Specs Input Component
  const MultimediaSpecsInput = () => {
    const multimediaData = formData.multimedia || {};

    const handleMultimediaChange = (key, value) => {
      handleJsonbChange("multimedia", key, value);
    };

    return (
      <div >
        <div >
          <h3 >
            <FaDesktop  />
            Video Recording & Playback
          </h3>

          <div >
            <div>
              <label >
                Max Recording Resolution
              </label>
              <input
                type="text"
                value={multimediaData.max_recording_resolution || ""}
                onChange={(e) =>
                  handleMultimediaChange(
                    "max_recording_resolution",
                    e.target.value,
                  )
                }
                placeholder={`e.g., 8K@30fps`}

              />
            </div>

            <div>
              <label >
                Video Codecs
              </label>
              <input
                type="text"
                value={multimediaData.video_codecs || ""}
                onChange={(e) =>
                  handleMultimediaChange("video_codecs", e.target.value)
                }
                placeholder={`e.g., H.264, H.265, VP9`}

              />
            </div>

            <div>
              <label >
                Video Stabilization
              </label>
              <input
                type="text"
                value={multimediaData.video_stabilization || ""}
                onChange={(e) =>
                  handleMultimediaChange("video_stabilization", e.target.value)
                }
                placeholder={`e.g., EIS, OIS, Both`}

              />
            </div>

            <div>
              <label >
                Max Playback Resolution
              </label>
              <input
                type="text"
                value={multimediaData.max_playback_resolution || ""}
                onChange={(e) =>
                  handleMultimediaChange(
                    "max_playback_resolution",
                    e.target.value,
                  )
                }
                placeholder={`e.g., 8K`}

              />
            </div>
          </div>
        </div>

        <div >
          <h3 >
            Media Formats & Features
          </h3>

          <div >
            <div>
              <label >
                Supported Image Formats
              </label>
              <input
                type="text"
                value={multimediaData.image_formats || ""}
                onChange={(e) =>
                  handleMultimediaChange("image_formats", e.target.value)
                }
                placeholder={`e.g., JPEG, PNG, RAW, HEIF`}

              />
            </div>

            <div>
              <label >
                Supported Audio Formats
              </label>
              <input
                type="text"
                value={multimediaData.audio_formats || ""}
                onChange={(e) =>
                  handleMultimediaChange("audio_formats", e.target.value)
                }
                placeholder={`e.g., MP3, AAC, FLAC, WAV`}

              />
            </div>

            <div>
              <label >
                Supported Video Formats
              </label>
              <input
                type="text"
                value={multimediaData.video_formats || ""}
                onChange={(e) =>
                  handleMultimediaChange("video_formats", e.target.value)
                }
                placeholder={`e.g., MP4, WebM, MKV`}

              />
            </div>

            <div>
              <label >
                Streaming Apps
              </label>
              <input
                type="text"
                value={multimediaData.streaming_apps || ""}
                onChange={(e) =>
                  handleMultimediaChange("streaming_apps", e.target.value)
                }
                placeholder={`e.g., Netflix, Prime Video, YouTube`}

              />
            </div>

            <div >
              <label >
                Special Features
              </label>
              <input
                type="text"
                value={multimediaData.special_features || ""}
                onChange={(e) =>
                  handleMultimediaChange("special_features", e.target.value)
                }
                placeholder={`e.g., HDR10, Refresh rate support, Gaming mode`}

              />
            </div>
          </div>
        </div>
      </div>
    );
  };

  // Add custom fields UI to Multimedia tab
  const MultimediaCustomFields = () => {
    const list = customJsonFields.multimedia || [];
    if (!list.length)
      return (
        <div >
          <button
            onClick={() => addCustomJsonField("multimedia")}

          >
            <FaPlus  />
            <span>Add Custom Multimedia Field</span>
          </button>
        </div>
      );

    return (
      <div >
        {list.map((customField) => {
          const val = formData.multimedia?.[customField];
          const isObj = val && typeof val === "object" && !Array.isArray(val);
          return (
            <div
              key={customField}

            >
              <label >
                {String(customField).replace(/_/g, " ")}
              </label>
              {isObj ? (
                <div >
                  <div>
                    <label >
                      Label
                    </label>
                    <input
                      type="text"
                      value={val.label || ""}
                      onChange={(e) =>
                        handleCustomFieldChange(
                          "multimedia",
                          customField,
                          "label",
                          e.target.value,
                        )
                      }
                      placeholder="Label"

                    />
                  </div>
                  <div>
                    <label >
                      Value
                    </label>
                    <input
                      type="text"
                      value={val.value !== undefined ? String(val.value) : ""}
                      onChange={(e) =>
                        handleCustomFieldChange(
                          "multimedia",
                          customField,
                          "value",
                          e.target.value,
                        )
                      }
                      placeholder="Value"

                    />
                  </div>
                </div>
              ) : (
                <input
                  type="text"
                  value={val || ""}
                  onChange={(e) =>
                    handleJsonbChange("multimedia", customField, e.target.value)
                  }
                  placeholder={`Enter ${String(customField).replace(/_/g, " ")}`}

                />
              )}
              <button
                onClick={() => removeCustomJsonField("multimedia", customField)}

              >
                <FaTrash  />
              </button>
            </div>
          );
        })}

        <div>
          <button
            onClick={() => addCustomJsonField("multimedia")}

          >
            <FaPlus  />
            <span>Add Custom Multimedia Field</span>
          </button>
        </div>
      </div>
    );
  };

  // Custom Date Picker Component with Calendar Grid - Matching CreateMobile
  const DatePicker = () => {
    const daysInMonth = getDaysInMonth(selectedDate.year, selectedDate.month);
    const firstDay = new Date(
      selectedDate.year,
      selectedDate.month,
      1,
    ).getDay();
    const today = new Date();
    const isToday = (day) =>
      day === today.getDate() &&
      selectedDate.month === today.getMonth() &&
      selectedDate.year === today.getFullYear();

    // Generate calendar days
    const calendarDays = [];
    for (let i = 0; i < firstDay; i++) {
      calendarDays.push(null);
    }
    for (let day = 1; day <= daysInMonth; day++) {
      calendarDays.push(day);
    }

    const handlePrevMonth = () => {
      setSelectedDate((prev) => {
        if (prev.month === 0) {
          return { ...prev, month: 11, year: prev.year - 1 };
        }
        return { ...prev, month: prev.month - 1 };
      });
    };

    const handleNextMonth = () => {
      setSelectedDate((prev) => {
        if (prev.month === 11) {
          return { ...prev, month: 0, year: prev.year + 1 };
        }
        return { ...prev, month: prev.month + 1 };
      });
    };

    const handleDaySelect = (day) => {
      if (day) {
        setSelectedDate((prev) => ({ ...prev, day }));
      }
    };

    const handleToday = () => {
      setSelectedDate({
        year: today.getFullYear(),
        month: today.getMonth(),
        day: today.getDate(),
      });
    };

    const launchDateObj = parseDateSafe(formData.launch_date);
    const hasValidLaunchDate = !!launchDateObj;

    return (
      <div className="admin-mobile-store-date-picker" ref={datePickerRef}>
        <button
          type="button"
          className="admin-mobile-store-date-trigger"
          onClick={() => setShowDatePicker(!showDatePicker)}
          aria-expanded={showDatePicker}
          aria-haspopup="dialog"
        >
          <div className="admin-mobile-store-date-copy">
            <FaCalendar aria-hidden="true" />
            <div>
              <span className="admin-mobile-store-date-value">
                {hasValidLaunchDate
                  ? launchDateObj.toLocaleDateString("en-US", {
                      year: "numeric",
                      month: "short",
                      day: "numeric",
                    })
                  : "Select Launch Date"}
              </span>
              {hasValidLaunchDate && (
                <span className="admin-mobile-store-date-weekday">
                  {launchDateObj.toLocaleDateString("en-US", {
                    weekday: "short",
                  })}
                </span>
              )}
            </div>
          </div>
          <FaChevronDown aria-hidden="true" />
        </button>

        {showDatePicker && (
          <div
            className="admin-mobile-store-date-popover"
            role="dialog"
            aria-label="Choose launch date"
          >
            {/* Header */}
            <div className="admin-mobile-store-date-header">
              <h3>
                {months[selectedDate.month]} {selectedDate.year}
              </h3>
              <p>
                {selectedDate.day
                  ? `${selectedDate.day} ${months[selectedDate.month]} ${selectedDate.year}`
                  : "Pick a date"}
              </p>
            </div>

            {/* Month/Year Navigation */}
            <div className="admin-mobile-store-date-calendar-heading">
              <button
                type="button"
                onClick={handlePrevMonth}
                className="is-previous"
                aria-label="Previous month"
              >
                <FaChevronDown aria-hidden="true" />
              </button>

              <div className="admin-mobile-store-date-month-selects">
                <select
                  value={selectedDate.month}
                  onChange={(e) =>
                    setSelectedDate((prev) => ({
                      ...prev,
                      month: parseInt(e.target.value, 10),
                    }))
                  }
                  aria-label="Month"
                >
                  {months.map((month, idx) => (
                    <option key={month} value={idx}>
                      {month}
                    </option>
                  ))}
                </select>

                <select
                  value={selectedDate.year}
                  onChange={(e) =>
                    setSelectedDate((prev) => ({
                      ...prev,
                      year: parseInt(e.target.value, 10),
                    }))
                  }
                  aria-label="Year"
                >
                  {generateYears().map((year) => (
                    <option key={year} value={year}>
                      {year}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                onClick={handleNextMonth}
                className="is-next"
                aria-label="Next month"
              >
                <FaChevronDown aria-hidden="true" />
              </button>
            </div>

            {/* Weekday Headers */}
            <div className="admin-mobile-store-date-weekdays">
              {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => (
                <div key={day}>
                  {day}
                </div>
              ))}
            </div>

            {/* Calendar Grid */}
            <div className="admin-mobile-store-date-days">
              {calendarDays.map((day, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleDaySelect(day)}
                  className={day === selectedDate.day ? "is-selected" : ""}
                  disabled={!day}
                  aria-label={
                    day ? `${months[selectedDate.month]} ${day}` : undefined
                  }
                >
                  {day}
                </button>
              ))}
            </div>

            {/* Today & Action Buttons */}
            <div className="admin-mobile-store-date-actions">
              <button
                type="button"
                onClick={handleToday}
              >
                Today
              </button>
              <div>
                <button
                  type="button"
                  onClick={() => setShowDatePicker(false)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleDateSelect}
                >
                  Apply
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  };

  const StoreSaleDatePicker = ({ value, onChange }) => {
    const pickerRef = useRef(null);
    const normalizedValue = toDateInputValue(value);
    const parsedValue = parseDateSafe(normalizedValue);
    const hasValidDate = !!parsedValue;
    const initialBaseDate = parsedValue || new Date();
    const [showPicker, setShowPicker] = useState(false);
    const [pickerDate, setPickerDate] = useState({
      year: initialBaseDate.getFullYear(),
      month: initialBaseDate.getMonth(),
      day: initialBaseDate.getDate(),
    });

    useEffect(() => {
      const parsed = parseDateSafe(value);
      if (!parsed) return;
      setPickerDate({
        year: parsed.getFullYear(),
        month: parsed.getMonth(),
        day: parsed.getDate(),
      });
    }, [value]);

    useEffect(() => {
      if (!showPicker) return;
      const handleOutsideClick = (event) => {
        if (pickerRef.current && !pickerRef.current.contains(event.target)) {
          setShowPicker(false);
        }
      };
      document.addEventListener("mousedown", handleOutsideClick);
      return () =>
        document.removeEventListener("mousedown", handleOutsideClick);
    }, [showPicker]);

    const today = new Date();
    const daysInMonth = getDaysInMonth(pickerDate.year, pickerDate.month);
    const firstDay = new Date(pickerDate.year, pickerDate.month, 1).getDay();
    const calendarDays = [];
    for (let i = 0; i < firstDay; i++) {
      calendarDays.push(null);
    }
    for (let day = 1; day <= daysInMonth; day++) {
      calendarDays.push(day);
    }

    const isToday = (day) =>
      day === today.getDate() &&
      pickerDate.month === today.getMonth() &&
      pickerDate.year === today.getFullYear();

    const handlePrevMonth = () => {
      setPickerDate((prev) => {
        if (prev.month === 0) {
          return { ...prev, month: 11, year: prev.year - 1 };
        }
        return { ...prev, month: prev.month - 1 };
      });
    };

    const handleNextMonth = () => {
      setPickerDate((prev) => {
        if (prev.month === 11) {
          return { ...prev, month: 0, year: prev.year + 1 };
        }
        return { ...prev, month: prev.month + 1 };
      });
    };

    const handleApply = () => {
      const dateStr = `${pickerDate.year}-${(pickerDate.month + 1)
        .toString()
        .padStart(2, "0")}-${pickerDate.day.toString().padStart(2, "0")}`;
      onChange(dateStr);
      setShowPicker(false);
    };

    const handleToday = () => {
      const next = {
        year: today.getFullYear(),
        month: today.getMonth(),
        day: today.getDate(),
      };
      setPickerDate(next);
      const dateStr = `${next.year}-${(next.month + 1)
        .toString()
        .padStart(2, "0")}-${next.day.toString().padStart(2, "0")}`;
      onChange(dateStr);
      setShowPicker(false);
    };

    const handleClear = () => {
      onChange("");
      setShowPicker(false);
    };

    return (
      <div className="admin-mobile-store-date-picker" ref={pickerRef}>
        <button
          type="button"
          className="admin-mobile-store-date-trigger"
          onClick={() => setShowPicker((prev) => !prev)}

        >
          <div className="admin-mobile-store-date-copy">
            <FaCalendar aria-hidden="true" />
            <div>
              <span className="admin-mobile-store-date-value">
                {hasValidDate
                  ? parsedValue.toLocaleDateString("en-US", {
                      year: "numeric",
                      month: "long",
                      day: "numeric",
                    })
                  : "Select Sale Start Date"}
              </span>
              {hasValidDate && (
                <span className="admin-mobile-store-date-weekday">
                  {parsedValue.toLocaleDateString("en-US", {
                    weekday: "short",
                  })}
                </span>
              )}
            </div>
          </div>
          <FaChevronDown aria-hidden="true" />
        </button>

        {showPicker && (
          <div className="admin-mobile-store-date-popover">
            <div className="admin-mobile-store-date-header">
              <h3>
                {months[pickerDate.month]} {pickerDate.year}
              </h3>
              <p>
                {pickerDate.day
                  ? `${pickerDate.day} ${months[pickerDate.month]} ${pickerDate.year}`
                  : "Pick a date"}
              </p>
            </div>

            <div className="admin-mobile-store-date-calendar-heading">
              <button
                type="button"
                onClick={handlePrevMonth}

                title="Previous month"
              >
                <FaChevronDown  />
              </button>

              <div className="admin-mobile-store-date-month-selects">
                <select
                  value={pickerDate.month}
                  onChange={(e) =>
                    setPickerDate((prev) => ({
                      ...prev,
                      month: parseInt(e.target.value, 10),
                    }))
                  }

                >
                  {months.map((month, idx) => (
                    <option key={month} value={idx}>
                      {month}
                    </option>
                  ))}
                </select>

                <select
                  value={pickerDate.year}
                  onChange={(e) =>
                    setPickerDate((prev) => ({
                      ...prev,
                      year: parseInt(e.target.value, 10),
                    }))
                  }

                >
                  {generateYears().map((year) => (
                    <option key={year} value={year}>
                      {year}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                onClick={handleNextMonth}

                title="Next month"
              >
                <FaChevronDown  />
              </button>
            </div>

            <div className="admin-mobile-store-date-weekdays">
              {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => (
                <div key={day}>
                  {day}
                </div>
              ))}
            </div>

            <div className="admin-mobile-store-date-days">
              {calendarDays.map((day, idx) => (
                <button
                  key={idx}
                  type="button"
                  className={day === pickerDate.day ? "is-selected" : ""}
                  onClick={() =>
                    day && setPickerDate((prev) => ({ ...prev, day }))
                  }
                  disabled={!day}

                >
                  {day}
                </button>
              ))}
            </div>

            <div className="admin-mobile-store-date-actions">
              <div>
                <button
                  type="button"
                  onClick={handleToday}

                >
                  Today
                </button>
                {hasValidDate && (
                  <button
                    type="button"
                    onClick={handleClear}

                  >
                    Clear
                  </button>
                )}
              </div>
              <div >
                <button
                  type="button"
                  onClick={() => setShowPicker(false)}

                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleApply}

                >
                  Apply
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  };

  if (isLoading) {
    return (
      <div className="mobile-editor-page admin-mobile-edit-page admin-mobile-load-state">
        <section
          className="admin-mobile-load-card"
          role="status"
          aria-live="polite"
        >
          <span className="admin-mobile-load-icon is-loading">
            <FaSpinner aria-hidden="true" />
          </span>
          <h2>Loading smartphone details</h2>
          <p>Please wait while we fetch the product record.</p>
        </section>
      </div>
    );
  }

  if (error) {
    return (
      <div className="mobile-editor-page admin-mobile-edit-page admin-mobile-load-state">
        <section className="admin-mobile-load-card is-error" role="alert">
          <span className="admin-mobile-load-icon">
            <FaExclamationTriangle aria-hidden="true" />
          </span>
          <h2>Error loading smartphone</h2>
          <p>We couldn&apos;t retrieve this product record.</p>
          <p className="admin-mobile-load-error-detail">{error}</p>
          <div className="admin-mobile-load-actions">
            <button type="button" onClick={() => navigate(-1)}>
              Go back
            </button>
            <button
              type="button"
              className="is-primary"
              onClick={() => window.location.reload()}
            >
              Retry
            </button>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="mobile-editor-page admin-mobile-edit-page">
      {/* Toast Container */}
      {toasts.length > 0 &&
        createPortal(
          <div
            className="app-toast-stack"
            role="region"
            aria-label="Notifications"
            aria-live="polite"
          >
            {toasts.map((toast) => (
              <Toast key={toast.id} toast={toast} />
            ))}
          </div>,
          document.body,
        )}

      <div className="admin-mobile-editor-header-wrap">
        <MobileEditorHeader
          title="Edit smartphone"
          description="Update the selected smartphone record and publication settings."
          actions={
            <div className="admin-mobile-editor-actions">
            <button
              type="button"
              className="admin-mobile-editor-draft"
              onClick={(event) => {
                setPublishEnabled(false);
                handleSubmit(event, false);
              }}
              disabled={isSaving}
            >
              <span>Save as draft</span>
            </button>
            <button
              type="button"
              className="admin-mobile-editor-save"
              onClick={handleSubmit}
              disabled={isSaving}
            >
              {isSaving ? (
                <FaSpinner aria-hidden="true" />
              ) : (
                <FaSave aria-hidden="true" />
              )}
              <span>{isSaving ? "Saving..." : "Save changes"}</span>
            </button>
            </div>
          }
        />
        <MobileEditorToolsNav navigate={navigate} />
        <EditorStepper
          steps={editorSteps}
          activeStep={activeEditTab}
          onSelect={openEditorSection}
          ariaLabel="Product editing steps"
        />
      </div>

      <div className="admin-mobile-editor-layout">
        <div className="admin-mobile-editor-main">
          {/* Basic Information Section */}
          <div
            className="admin-mobile-editor-section admin-mobile-basic-section"
            ref={(node) => {
              sectionRefs.current.basic = node;
            }}
          >
            <button
              className="admin-mobile-section-toggle"
              onClick={() => toggleSection("basic")}
            >
              <div >
                <div >
                  <FaMobile  />
                </div>
                <div >
                  <h2 >
                    Basic Information
                  </h2>
                  <p >
                    Name, brand, model and market segment
                  </p>
                </div>
              </div>
              {expandedSections.basic ? (
                <FaChevronDown  />
              ) : (
                <FaChevronRight  />
              )}
            </button>

            {expandedSections.basic && (
              <div className="admin-mobile-section-content">
                <div className="admin-mobile-basic-grid">
                  <div className="admin-mobile-field">
                    <label>
                      Mobile Name *
                    </label>
                    <input
                      type="text"
                      name="name"
                      value={formData.name || ""}
                      onChange={handleChange}
                      required

                      placeholder="e.g., iPhone 15 Pro Max"
                    />
                  </div>

                  <div className="admin-mobile-field">
                    <label>
                      Brand *
                    </label>
                    <CustomDropdown
                      value={formData.brand}
                      placeholder="Select Brand"
                      isOpen={showBrandDropdown}
                      setIsOpen={setShowBrandDropdown}
                      searchValue={brandSearch}
                      setSearchValue={setBrandSearch}
                      filteredOptions={filteredBrands}
                      onSelect={handleBrandSelect}
                      selectedLabel={getSelectedBrandName()}
                      dropdownRef={brandDropdownRef}
                      type="brand"
                      showSearch={true}
                    />
                  </div>

                  <div className="admin-mobile-field">
                    <label>
                      Model *
                    </label>
                    <input
                      type="text"
                      name="model"
                      value={formData.model || ""}
                      onChange={handleChange}
                      required

                      placeholder="e.g., A3103"
                    />
                  </div>

                  <div className="admin-mobile-field">
                    <label>
                      Segment *
                    </label>
                    <CustomDropdown
                      value={formData.segment}
                      placeholder="Select Segment"
                      isOpen={showCategoryDropdown}
                      setIsOpen={setShowCategoryDropdown}
                      searchValue={categorySearch}
                      setSearchValue={setCategorySearch}
                      filteredOptions={filteredCategories}
                      onSelect={handleCategorySelect}
                      selectedLabel={getSelectedCategoryLabel()}
                      dropdownRef={categoryDropdownRef}
                      type="category"
                      showSearch={true}
                    />
                  </div>

                  <div className="admin-mobile-field">
                    <label>
                      Launch Date
                    </label>
                    <DatePicker />
                    {parseDateSafe(formData.created_at) && (
                      <p >
                        Created:{" "}
                        {parseDateSafe(formData.created_at).toLocaleString(
                          "en-US",
                          {
                            year: "numeric",
                            month: "short",
                            day: "2-digit",
                            hour: "2-digit",
                            minute: "2-digit",
                          },
                        )}
                      </p>
                    )}
                  </div>

                  <div className="admin-mobile-field">
                    <label>
                      Official Preorder URL
                    </label>
                    <input
                      type="url"
                      name="official_preorder_url"
                      value={formData.official_preorder_url || ""}
                      onChange={handleChange}

                      placeholder="https://brand.com/product/preorder"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          <section
            className="admin-mobile-editor-section admin-mobile-lifecycle-section"
            ref={(node) => {
              sectionRefs.current.lifecycle = node;
            }}
          >
            <header className="admin-mobile-lifecycle-heading">
              <h2>Market lifecycle</h2>
              <p>Control catalogue visibility before and after launch.</p>
            </header>
            <div className="admin-mobile-lifecycle-content">
              <div className="admin-mobile-lifecycle-fields">
                <div className="admin-mobile-lifecycle-selects">
                  {[
                    [
                      "launch_status_override",
                      "Launch Status",
                      LAUNCH_STATUS_OPTIONS,
                    ],
                    [
                      "sale_status_override",
                      "Sale Status",
                      SALE_STATUS_OPTIONS,
                    ],
                    [
                      "store_stage_override",
                      "Store Stage",
                      STORE_STAGE_OPTIONS,
                    ],
                    [
                      "launch_date_type",
                      "Launch Date Type",
                      LAUNCH_DATE_TYPE_OPTIONS,
                    ],
                    [
                      "price_confidence",
                      "Price Confidence",
                      CONFIDENCE_OPTIONS,
                    ],
                    [
                      "spec_confidence",
                      "Specification Confidence",
                      SPEC_CONFIDENCE_OPTIONS,
                    ],
                  ].map(([name, label, options]) => (
                    <label key={name}>
                      <span>{label}</span>
                      <select
                        name={name}
                        value={formData[name] || ""}
                        onChange={handleChange}
                      >
                        {options.map((option) => (
                          <option key={option.value} value={option.value}>
                            {option.label}
                          </option>
                        ))}
                      </select>
                    </label>
                  ))}
                </div>

                <label className="admin-mobile-expected-price">
                  <span>Expected Price</span>
                  <input
                    type="number"
                    min="0"
                    name="expected_price"
                    value={formData.expected_price || ""}
                    onChange={handleChange}
                    placeholder="Optional, e.g. 15999"
                  />
                  <small>
                    Used only when no confirmed variant/store price exists.
                  </small>
                </label>

                <label className="admin-mobile-lifecycle-ai-summary">
                  <input
                    type="checkbox"
                    name="create_ai_summary"
                    checked={formData.create_ai_summary !== false}
                    onChange={(event) =>
                      setFormData((previous) => ({
                        ...previous,
                        create_ai_summary: event.target.checked,
                      }))
                    }
                  />
                  <span>
                    <strong>Create AI summary automatically</strong>
                    <small>Generation runs after saving.</small>
                  </span>
                </label>

                <label className="admin-mobile-sale-start-date">
                  <span>Sale Start Date</span>
                  <input
                    type="date"
                    name="sale_start_date"
                    value={formData.sale_start_date || ""}
                    onChange={handleChange}
                  />
                  <small>Used when the product has no store listing yet.</small>
                </label>
              </div>

              <div className="admin-mobile-lifecycle-summary">
                <p>
                  Auto launch:{" "}
                  {formatLaunchStageLabel(launchStatusAuto) || "Released"}
                </p>
                <p>
                  Sale stage:{" "}
                  {formatSaleStageLabel(saleStage) || "Sale Date TBA"}
                </p>
                <p>
                  Store state:{" "}
                  {formatStoreStageLabel(storeStage) || "No Store Listing"}
                </p>
                <p>
                  Render Result:{" "}
                  {renderState.renderType === "available"
                    ? "All Smartphones"
                    : "Upcoming"}
                </p>
                <p>Display Status: {renderState.displayStatus}</p>
              </div>
            </div>
          </section>

          {/* Images Section */}
          <div
            className="admin-mobile-editor-section admin-mobile-images-section"
            ref={(node) => {
              sectionRefs.current.images = node;
            }}
          >
            <button
              className="admin-mobile-section-toggle"
              onClick={() => toggleSection("images")}
            >
              <div >
                <div >
                  <FaCamera  />
                </div>
                <div >
                  <h2 >
                    Images
                  </h2>
                  <p >
                    {formData.images.length} images uploaded
                  </p>
                </div>
              </div>
              {expandedSections.images ? (
                <FaChevronDown  />
              ) : (
                <FaChevronRight  />
              )}
            </button>

            {expandedSections.images && (
              <div className="admin-mobile-section-content admin-mobile-images-content">
                {formData.images.length > 0 && (
                  <div className="admin-mobile-image-list-wrap">
                    <div className="admin-mobile-image-list">
                      {formData.images.map((src, idx) => {
                        return (
                          <div key={idx} className="admin-mobile-image-item">
                            <div className="admin-mobile-image-item-preview">
                              <img src={src} alt={`Product image ${idx + 1}`} />
                            </div>
                            <button
                              type="button"
                              disabled={uploading}
                              onClick={() => removeImage(idx)}
                              className="admin-mobile-image-remove"
                              aria-label={`Delete image ${idx + 1}`}
                            >
                              ×
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
                <div className="admin-mobile-image-size-summary">
                  <div>
                    <span>App source total</span>
                    <strong>
                      {formatImageSize(
                        sumImageSizes(
                          formData.images.map(
                            (url) => imageSizesByUrl[url] || {},
                          ),
                          "source_size_bytes",
                        ),
                      )}
                    </strong>
                  </div>
                  <div>
                    <span>Cloudinary stored total</span>
                    <strong>
                      {formatImageSize(
                        sumImageSizes(
                          formData.images.map(
                            (url) => imageSizesByUrl[url] || {},
                          ),
                          "cloudinary_size_bytes",
                        ),
                      )}
                    </strong>
                  </div>
                  <p>
                    Cloudinary size recorded for{" "}
                    {
                      formData.images.filter(
                        (url) =>
                          imageSizesByUrl[url]?.cloudinary_size_bytes != null,
                      ).length
                    }{" "}
                    of {formData.images.length} images.
                  </p>
                </div>

                <label className="admin-mobile-image-upload">
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    title="Upload mobile images"
                    aria-label="Upload mobile images"
                    onChange={(e) => {
                      const files = Array.from(e.target.files || []);
                      if (files.length) handleImageUpload(files);
                      e.target.value = "";
                    }}

                    className="admin-mobile-image-input"
                  />
                  <div className="admin-mobile-image-upload-prompt">
                    <FaCamera aria-hidden="true" />
                    <p>
                      {uploading ? "Uploading..." : "Choose images"}
                    </p>
                    <p>
                      Images get unique random names automatically. Up to 10MB each.
                    </p>
                  </div>
                </label>
              </div>
            )}
          </div>

          {/* Variants Section with updated store fields */}
          <div
            className="admin-mobile-editor-section admin-mobile-variants-section"
            ref={(node) => {
              sectionRefs.current.variants = node;
            }}
          >
            <button
              className="admin-mobile-section-toggle"
              onClick={() => toggleSection("variants")}
            >
              <div >
                <div >
                  <FaBoxOpen  />
                </div>
                <div >
                  <h2 >
                    Variants & Stores
                  </h2>
                  <p >
                    {formData.variants.length} variants added
                  </p>
                </div>
              </div>
              {expandedSections.variants ? (
                <FaChevronDown  />
              ) : (
                <FaChevronRight  />
              )}
            </button>

            {expandedSections.variants && (
              <div className="admin-mobile-section-content admin-mobile-variants-content">
                <button
                  type="button"
                  className="admin-mobile-add-variant"
                  onClick={addVariant}

                >
                  <FaPlus  />
                  <span>Add Variant</span>
                </button>

                {formData.variants.map((variant, index) => (
                  <div
                    key={index}
                    className="admin-mobile-variant-card"
                  >
                    <div className="admin-mobile-variant-heading">
                      <h3>
                        Variant #{index + 1}
                      </h3>
                      <button
                        type="button"
                        className="admin-mobile-remove-button"
                        onClick={() => removeArrayFieldItem("variants", index)}

                      >
                        <FaTrash />
                      </button>
                    </div>

                    <div className="admin-mobile-variant-fields">
                      <div>
                        <label >
                          RAM
                        </label>
                        <CustomDropdown
                          value={variant.ram || ""}
                          placeholder="Select RAM"
                          isOpen={showRamDropdown[index] || false}
                          setIsOpen={(val) =>
                            setShowRamDropdown((prev) => ({
                              ...prev,
                              [index]: val,
                            }))
                          }
                          searchValue={ramSearch[index] || ""}
                          setSearchValue={(val) =>
                            setRamSearch((prev) => ({ ...prev, [index]: val }))
                          }
                          filteredOptions={(memoryOptions.rams || []).filter(
                            (opt) =>
                              opt.name
                                .toLowerCase()
                                .includes(
                                  (ramSearch[index] || "").toLowerCase(),
                                ),
                          )}
                          onSelect={(opt) => {
                            handleArrayFieldChange(
                              "variants",
                              index,
                              "ram",
                              opt.name,
                            );
                            setShowRamDropdown((prev) => ({
                              ...prev,
                              [index]: false,
                            }));
                          }}
                          selectedLabel={
                            memoryOptions.rams?.find(
                              (r) => r.name === variant.ram,
                            )?.name ||
                            variant.ram ||
                            ""
                          }
                          dropdownRef={
                            ramDropdownRefs.current[index] ||
                            (ramDropdownRefs.current[index] = createRef())
                          }
                          type="memory"
                          showSearch={true}
                        />
                      </div>
                      <div>
                        <label >
                          Storage
                        </label>
                        <CustomDropdown
                          value={variant.storage || ""}
                          placeholder="Select Storage"
                          isOpen={showStorageDropdown[index] || false}
                          setIsOpen={(val) =>
                            setShowStorageDropdown((prev) => ({
                              ...prev,
                              [index]: val,
                            }))
                          }
                          searchValue={storageSearch[index] || ""}
                          setSearchValue={(val) =>
                            setStorageSearch((prev) => ({
                              ...prev,
                              [index]: val,
                            }))
                          }
                          filteredOptions={(
                            memoryOptions.storages || []
                          ).filter((opt) =>
                            opt.name
                              .toLowerCase()
                              .includes(
                                (storageSearch[index] || "").toLowerCase(),
                              ),
                          )}
                          onSelect={(opt) => {
                            handleArrayFieldChange(
                              "variants",
                              index,
                              "storage",
                              opt.name,
                            );
                            setShowStorageDropdown((prev) => ({
                              ...prev,
                              [index]: false,
                            }));
                          }}
                          selectedLabel={
                            memoryOptions.storages?.find(
                              (s) => s.name === variant.storage,
                            )?.name ||
                            variant.storage ||
                            ""
                          }
                          dropdownRef={
                            storageDropdownRefs.current[index] ||
                            (storageDropdownRefs.current[index] = createRef())
                          }
                          type="memory"
                          showSearch={true}
                        />
                      </div>
                      <div>
                        <label >
                          Base Price (₹)
                        </label>
                        <input
                          type="number"
                          value={variant.base_price ?? ""}
                          onChange={(e) => {
                            handleArrayFieldChange(
                              "variants",
                              index,
                              "base_price",
                              e.target.value,
                            );
                          }}
                          placeholder="e.g., 59999"

                        />
                      </div>
                    </div>

                    <div className="admin-mobile-variant-stores">
                      <div className="admin-mobile-stores-heading">
                        <h4>
                          Stores
                        </h4>
                        <button
                          type="button"
                          className="admin-mobile-add-store"
                          onClick={() => addStoreToVariant(index)}

                        >
                          <FaPlus  />
                          Add Store
                        </button>
                      </div>

                      {(variant.stores || []).map((store, storeIndex) => (
                        <div
                          key={storeIndex}
                          className="admin-mobile-store-card"
                        >
                          <div className="admin-mobile-store-fields admin-mobile-store-primary-fields">
                            <div>
                              <label >
                                Store Name
                              </label>
                              <CustomDropdown
                                value={store.store_name || ""}
                                placeholder="Select Store"
                                isOpen={
                                  showStoreDropdown[`${index}-${storeIndex}`] ||
                                  false
                                }
                                setIsOpen={(val) =>
                                  setShowStoreDropdown((prev) => ({
                                    ...prev,
                                    [`${index}-${storeIndex}`]: val,
                                  }))
                                }
                                searchValue={
                                  storeSearch[`${index}-${storeIndex}`] || ""
                                }
                                setSearchValue={(val) =>
                                  setStoreSearch((prev) => ({
                                    ...prev,
                                    [`${index}-${storeIndex}`]: val,
                                  }))
                                }
                                filteredOptions={(storesList || []).filter(
                                  (opt) =>
                                    opt.name
                                      .toLowerCase()
                                      .includes(
                                        (
                                          storeSearch[
                                            `${index}-${storeIndex}`
                                          ] || ""
                                        ).toLowerCase(),
                                      ),
                                )}
                                onSelect={(opt) => {
                                  const newVariants = [...formData.variants];
                                  newVariants[index].stores[storeIndex] = {
                                    ...newVariants[index].stores[storeIndex],
                                    store_name: opt.name,
                                  };
                                  setFormData((prev) => ({
                                    ...prev,
                                    variants: newVariants,
                                  }));
                                  setShowStoreDropdown((prev) => ({
                                    ...prev,
                                    [`${index}-${storeIndex}`]: false,
                                  }));
                                }}
                                selectedLabel={
                                  storesList?.find(
                                    (s) => s.name === store.store_name,
                                  )?.name || ""
                                }
                                dropdownRef={
                                  storeDropdownRefs.current[
                                    `${index}-${storeIndex}`
                                  ] ||
                                  (storeDropdownRefs.current[
                                    `${index}-${storeIndex}`
                                  ] = createRef())
                                }
                                type="store"
                                showSearch={true}
                              />
                            </div>
                            <div>
                              <label >
                                Price (₹)
                              </label>
                              <input
                                type="number"
                                value={store.price ?? ""}
                                onChange={(e) => {
                                  const newVariants = [...formData.variants];
                                  newVariants[index].stores[storeIndex] = {
                                    ...newVariants[index].stores[storeIndex],
                                    price: e.target.value,
                                  };
                                  setFormData((prev) => ({
                                    ...prev,
                                    variants: newVariants,
                                  }));
                                }}
                                placeholder="Actual price"

                              />
                            </div>
                          </div>

                          <div className="admin-mobile-store-fields admin-mobile-store-offer-fields">
                            <div>
                              <label >
                                <FaTag  />
                                Discount (%)
                              </label>
                              <input
                                type="number"
                                min="0"
                                max="100"
                                value={store.discount ?? ""}
                                onChange={(e) => {
                                  const newVariants = [...formData.variants];
                                  newVariants[index].stores[storeIndex] = {
                                    ...newVariants[index].stores[storeIndex],
                                    discount: e.target.value,
                                  };
                                  setFormData((prev) => ({
                                    ...prev,
                                    variants: newVariants,
                                  }));
                                }}
                                placeholder="e.g., 15"

                              />
                            </div>
                            <div className="admin-mobile-store-fields admin-mobile-store-link-fields">
                              <label >
                                <FaPercent  />
                                Special Offers
                              </label>
                              <input
                                type="text"
                                value={store.offers ?? ""}
                                onChange={(e) => {
                                  const newVariants = [...formData.variants];
                                  newVariants[index].stores[storeIndex] = {
                                    ...newVariants[index].stores[storeIndex],
                                    offers: e.target.value,
                                  };
                                  setFormData((prev) => ({
                                    ...prev,
                                    variants: newVariants,
                                  }));
                                }}
                                placeholder="e.g., Bank Offer, Exchange Bonus"

                              />
                            </div>
                          </div>

                          <div >
                            <div>
                              <label >
                                Affiliate URL
                              </label>
                              <input
                                type="url"
                                value={store.url ?? ""}
                                onChange={(e) => {
                                  const newVariants = [...formData.variants];
                                  newVariants[index].stores[storeIndex] = {
                                    ...newVariants[index].stores[storeIndex],
                                    url: e.target.value,
                                  };
                                  setFormData((prev) => ({
                                    ...prev,
                                    variants: newVariants,
                                  }));
                                }}
                                placeholder="https://affiliate-link.com/product"

                              />
                            </div>
                            <div>
                              <label >
                                Offer Text
                              </label>
                              <div className="admin-mobile-offer-text-field">
                                <input
                                  type="text"
                                  value={store.offer_text ?? ""}
                                  onChange={(e) => {
                                    const newVariants = [...formData.variants];
                                    newVariants[index].stores[storeIndex] = {
                                      ...newVariants[index].stores[storeIndex],
                                      offer_text: e.target.value,
                                    };
                                    setFormData((prev) => ({
                                      ...prev,
                                      variants: newVariants,
                                    }));
                                  }}
                                  placeholder="e.g., Limited time offer"

                                />
                                <button
                                  type="button"
                                  className="admin-mobile-remove-button"
                                  onClick={() => {
                                    const newVariants = [...formData.variants];
                                    newVariants[index].stores = newVariants[
                                      index
                                    ].stores.filter((_, i) => i !== storeIndex);
                                    setFormData((prev) => ({
                                      ...prev,
                                      variants: newVariants,
                                    }));
                                  }}

                                  title="Remove store"
                                >
                                  <FaTrash />
                                </button>
                              </div>
                            </div>
                            <div>
                              <label >
                                Sale Start Date
                              </label>
                              <StoreSaleDatePicker
                                value={store.sale_start_date}
                                onChange={(nextValue) => {
                                  const newVariants = [...formData.variants];
                                  newVariants[index].stores[storeIndex] = {
                                    ...newVariants[index].stores[storeIndex],
                                    sale_start_date: nextValue,
                                  };
                                  setFormData((prev) => ({
                                    ...prev,
                                    variants: newVariants,
                                  }));
                                }}
                              />
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Specifications Section with updated connectivity fields */}
          <div
            className="admin-mobile-editor-section admin-mobile-specs-section"
            ref={(node) => {
              sectionRefs.current.specs = node;
            }}
          >
            <button
              className="admin-mobile-section-toggle"
              onClick={() => toggleSection("specs")}
            >
              <div >
                <div >
                  <FaMicrochip  />
                </div>
                <div >
                  <h2 >
                    Technical Specifications
                  </h2>
                  <p >
                    Configure all technical details
                  </p>
                </div>
              </div>
              {expandedSections.specs ? (
                <FaChevronDown  />
              ) : (
                <FaChevronRight  />
              )}
            </button>

            {expandedSections.specs && (
              <div className="admin-mobile-section-content admin-mobile-specs-content">
                <EditorSpecTabs
                  tabs={specTabs}
                  activeTab={activeSpecTab}
                  onSelect={setActiveSpecTab}
                />

                {/* Specification Fields */}
                <div className="admin-mobile-spec-field-area mobile-editor-spec-fields">
                  {/* Dynamic JSON editor (supports nested objects/arrays like camera_json + ai_features) */}
                  <div className="admin-mobile-foldable-control">
                    <label >
                      <input
                        type="checkbox"
                        checked={!!formData.is_foldable}
                        onChange={(e) => {
                          const enabled = e.target.checked;
                          setFormData((prev) => {
                            const cur = prev || {};
                            const updated = {
                              ...cur,
                              is_foldable: enabled,
                            };
                            const existing = cur[activeSpecTab] || {};
                            if (enabled) {
                              if (!existing.fold && !existing.flip) {
                                updated[activeSpecTab] = {
                                  fold: {},
                                  flip: { ...existing },
                                };
                              }
                            } else {
                              if (existing.flip) {
                                updated[activeSpecTab] = {
                                  ...(existing.flip || {}),
                                };
                              }
                            }
                            return { ...updated };
                          });
                        }}
                        title="Enable to edit Fold and Flip specs separately"
                        aria-label="Foldable device toggle"

                      />
                      <span >
                        Foldable device
                      </span>
                    </label>
                  </div>

                  {activeSpecTab === "network" && (
                    <div className="admin-mobile-spec-note">
                      <div >
                        <FaSimCard  />
                        <span >
                          Enter SIM details like SIM type, slots, eSIM support,
                          etc.
                        </span>
                      </div>
                    </div>
                  )}

                  {formData.is_foldable ? (
                    <div className="admin-mobile-foldable-groups">
                      <div className="admin-mobile-foldable-group">
                        <h4 >Fold</h4>
                        <div className="admin-mobile-dynamic-form">
                          <DynamicForm
                            data={formData[activeSpecTab]?.fold || {}}
                            onChange={(next) =>
                              setFoldableSpecSectionSide(
                                activeSpecTab,
                                "fold",
                                next,
                              )
                            }
                            hiddenKeys={specEditorHiddenKeys}
                            labelOverrides={specUi.labelOverrides}
                            helpText={specUi.helpText}
                            placeholderOverrides={specUi.placeholderOverrides}
                            arrayItemPlaceholderOverrides={
                              specUi.arrayItemPlaceholderOverrides
                            }
                          />
                        </div>
                      </div>

                      <div className="admin-mobile-foldable-group">
                        <h4 >Flip</h4>
                        <div className="admin-mobile-dynamic-form">
                          <DynamicForm
                            data={formData[activeSpecTab]?.flip || {}}
                            onChange={(next) =>
                              setFoldableSpecSectionSide(
                                activeSpecTab,
                                "flip",
                                next,
                              )
                            }
                            hiddenKeys={specEditorHiddenKeys}
                            labelOverrides={specUi.labelOverrides}
                            helpText={specUi.helpText}
                            placeholderOverrides={specUi.placeholderOverrides}
                            arrayItemPlaceholderOverrides={
                              specUi.arrayItemPlaceholderOverrides
                            }
                          />
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="admin-mobile-dynamic-form">
                      <DynamicForm
                        data={formData[activeSpecTab] || {}}
                        onChange={(next) => setSpecSection(activeSpecTab, next)}
                        hiddenKeys={specEditorHiddenKeys}
                        labelOverrides={specUi.labelOverrides}
                        helpText={specUi.helpText}
                        placeholderOverrides={specUi.placeholderOverrides}
                        arrayItemPlaceholderOverrides={
                          specUi.arrayItemPlaceholderOverrides
                        }
                      />
                    </div>
                  )}

                  {/* Legacy editor (disabled) */}
                  {false && (
                    <>
                      {/* Special handling for Camera, Audio, and Multimedia tabs */}
                      {activeSpecTab === "camera" && (
                        <>
                          <CameraSpecsInput />
                          <CameraCustomFields />
                        </>
                      )}

                      {activeSpecTab === "audio" && (
                        <>
                          <AudioSpecsInput />
                          <AudioCustomFields />
                        </>
                      )}

                      {activeSpecTab === "multimedia" && (
                        <>
                          <MultimediaSpecsInput />
                          <MultimediaCustomFields />
                        </>
                      )}

                      {activeSpecTab !== "camera" &&
                        activeSpecTab !== "audio" &&
                        activeSpecTab !== "multimedia" && (
                          <>
                            {/* Foldable toggle */}
                            <div >
                              <label >
                                <input
                                  type="checkbox"
                                  checked={!!formData.is_foldable}
                                  onChange={(e) => {
                                    const enabled = e.target.checked;
                                    setFormData((prev) => {
                                      const cur = prev || {};
                                      const updated = {
                                        ...cur,
                                        is_foldable: enabled,
                                      };
                                      const existing = cur[activeSpecTab] || {};
                                      if (enabled) {
                                        if (!existing.fold && !existing.flip) {
                                          updated[activeSpecTab] = {
                                            fold: {},
                                            flip: { ...existing },
                                          };
                                        }
                                      } else {
                                        if (existing.flip) {
                                          updated[activeSpecTab] = {
                                            ...(existing.flip || {}),
                                          };
                                        }
                                      }
                                      return { ...updated };
                                    });
                                  }}
                                  title="Enable to edit Fold and Flip specs separately"
                                  aria-label="Foldable device toggle"

                                />
                                <span >
                                  Foldable device
                                </span>
                              </label>
                            </div>

                            {activeSpecTab === "network" && (
                              <div >
                                <div >
                                  <FaSimCard  />
                                  <span >
                                    Enter SIM details like SIM type, slots, eSIM
                                    support, etc.
                                  </span>
                                </div>
                              </div>
                            )}

                            <div >
                              {formData.is_foldable ? (
                                <>
                                  <div >
                                    <h4 >
                                      Fold
                                    </h4>
                                    {getDefaultFieldsArray(activeSpecTab).map(
                                      (field) => (
                                        <div
                                          key={"fold-" + field.key}

                                        >
                                          <label >
                                            {field.label}
                                          </label>
                                          <input
                                            type="text"
                                            value={
                                              (formData[activeSpecTab] &&
                                                formData[activeSpecTab].fold &&
                                                formData[activeSpecTab].fold[
                                                  field.key
                                                ]) ||
                                              ""
                                            }
                                            onChange={(e) =>
                                              handleJsonbChange(
                                                activeSpecTab,
                                                field.key,
                                                e.target.value,
                                                "fold",
                                              )
                                            }

                                            placeholder={`Enter ${field.label}`}
                                          />
                                        </div>
                                      ),
                                    )}
                                  </div>

                                  <div >
                                    <h4 >
                                      Flip
                                    </h4>
                                    {getDefaultFieldsArray(activeSpecTab).map(
                                      (field) => (
                                        <div
                                          key={"flip-" + field.key}

                                        >
                                          <label >
                                            {field.label}
                                          </label>
                                          <input
                                            type="text"
                                            value={
                                              (formData[activeSpecTab] &&
                                                formData[activeSpecTab].flip &&
                                                formData[activeSpecTab].flip[
                                                  field.key
                                                ]) ||
                                              ""
                                            }
                                            onChange={(e) =>
                                              handleJsonbChange(
                                                activeSpecTab,
                                                field.key,
                                                e.target.value,
                                                "flip",
                                              )
                                            }

                                            placeholder={`Enter ${field.label}`}
                                          />
                                        </div>
                                      ),
                                    )}
                                  </div>
                                </>
                              ) : (
                                getDefaultFieldsArray(activeSpecTab).map(
                                  (field) => {
                                    const rawVal = field.value;
                                    const isObj =
                                      rawVal &&
                                      typeof rawVal === "object" &&
                                      !Array.isArray(rawVal);
                                    return (
                                      <div key={field.key}>
                                        <label >
                                          {field.label}
                                        </label>
                                        {isObj ? (
                                          (() => {
                                            try {
                                              const obj = rawVal || {};
                                              const values = Object.values(
                                                obj || {},
                                              );
                                              const isLabelValueMap =
                                                values.length > 0 &&
                                                values.every(
                                                  (v) =>
                                                    v &&
                                                    typeof v === "object" &&
                                                    ("label" in v ||
                                                      "value" in v),
                                                );

                                              const isPrimitiveMap =
                                                values.length > 0 &&
                                                values.every(
                                                  (v) =>
                                                    v === null ||
                                                    (typeof v !== "object" &&
                                                      !Array.isArray(v)),
                                                );

                                              if (isLabelValueMap) {
                                                return (
                                                  <div >
                                                    {Object.keys(obj).map(
                                                      (innerKey) => {
                                                        const innerVal =
                                                          obj[innerKey] || {};
                                                        return (
                                                          <div
                                                            key={innerKey}

                                                          >
                                                            <div >
                                                              {innerKey.replace(
                                                                /_/g,
                                                                " ",
                                                              )}
                                                            </div>
                                                            <div >
                                                              <div>
                                                                <label >
                                                                  Label
                                                                </label>
                                                                <input
                                                                  type="text"
                                                                  value={
                                                                    innerVal.label ||
                                                                    ""
                                                                  }
                                                                  onChange={(
                                                                    e,
                                                                  ) =>
                                                                    handleNestedObjectFieldChange(
                                                                      activeSpecTab,
                                                                      field.key,
                                                                      innerKey,
                                                                      "label",
                                                                      e.target
                                                                        .value,
                                                                    )
                                                                  }

                                                                  placeholder="Label"
                                                                />
                                                              </div>
                                                              <div>
                                                                <label >
                                                                  Value
                                                                </label>
                                                                <input
                                                                  type="text"
                                                                  value={
                                                                    innerVal.value !==
                                                                    undefined
                                                                      ? String(
                                                                          innerVal.value,
                                                                        )
                                                                      : innerVal.label ||
                                                                        ""
                                                                  }
                                                                  onChange={(
                                                                    e,
                                                                  ) =>
                                                                    handleNestedObjectFieldChange(
                                                                      activeSpecTab,
                                                                      field.key,
                                                                      innerKey,
                                                                      "value",
                                                                      e.target
                                                                        .value,
                                                                    )
                                                                  }

                                                                  placeholder="Value"
                                                                />
                                                              </div>
                                                            </div>
                                                          </div>
                                                        );
                                                      },
                                                    )}
                                                  </div>
                                                );
                                              }

                                              if (isPrimitiveMap) {
                                                return (
                                                  <div >
                                                    {Object.keys(obj).map(
                                                      (innerKey) => (
                                                        <div
                                                          key={innerKey}

                                                        >
                                                          <div >
                                                            {innerKey.replace(
                                                              /_/g,
                                                              " ",
                                                            )}
                                                          </div>
                                                          <input
                                                            type="text"
                                                            value={
                                                              obj[innerKey] !==
                                                              undefined
                                                                ? String(
                                                                    obj[
                                                                      innerKey
                                                                    ],
                                                                  )
                                                                : ""
                                                            }
                                                            onChange={(e) =>
                                                              handlePrimitiveNestedChange(
                                                                activeSpecTab,
                                                                field.key,
                                                                innerKey,
                                                                e.target.value,
                                                              )
                                                            }

                                                            placeholder={`Enter ${innerKey.replace(/_/g, " ")}`}
                                                          />
                                                        </div>
                                                      ),
                                                    )}
                                                  </div>
                                                );
                                              }

                                              // Mixed object: render primitive entries as inputs and complex entries as JSON textarea
                                              const entries = Object.entries(
                                                obj || {},
                                              );
                                              const primitiveEntries =
                                                entries.filter(
                                                  ([k, v]) =>
                                                    v === null ||
                                                    (typeof v !== "object" &&
                                                      !Array.isArray(v)),
                                                );
                                              const complexEntries =
                                                entries.filter(
                                                  ([k, v]) =>
                                                    v &&
                                                    (typeof v === "object" ||
                                                      Array.isArray(v)),
                                                );

                                              if (primitiveEntries.length > 0) {
                                                return (
                                                  <div >
                                                    {primitiveEntries.map(
                                                      ([
                                                        innerKey,
                                                        innerVal,
                                                      ]) => (
                                                        <div
                                                          key={innerKey}

                                                        >
                                                          <div >
                                                            {innerKey.replace(
                                                              /_/g,
                                                              " ",
                                                            )}
                                                          </div>
                                                          <input
                                                            type="text"
                                                            value={
                                                              innerVal !==
                                                              undefined
                                                                ? String(
                                                                    innerVal,
                                                                  )
                                                                : ""
                                                            }
                                                            onChange={(e) =>
                                                              handlePrimitiveNestedChange(
                                                                activeSpecTab,
                                                                field.key,
                                                                innerKey,
                                                                e.target.value,
                                                              )
                                                            }

                                                            placeholder={`Enter ${innerKey.replace(/_/g, " ")}`}
                                                          />
                                                        </div>
                                                      ),
                                                    )}

                                                    {complexEntries.length >
                                                      0 && (
                                                      <div>
                                                        <label >
                                                          Complex / structured
                                                          keys (JSON)
                                                        </label>
                                                        <textarea
                                                          value={(() => {
                                                            try {
                                                              const complexObj =
                                                                Object.fromEntries(
                                                                  complexEntries,
                                                                );
                                                              return JSON.stringify(
                                                                complexObj,
                                                                null,
                                                                2,
                                                              );
                                                            } catch (e) {
                                                              return "";
                                                            }
                                                          })()}
                                                          onChange={(e) => {
                                                            const v =
                                                              e.target.value;
                                                            try {
                                                              const parsed =
                                                                JSON.parse(v);
                                                              // merge parsed complex keys back into the full object
                                                              const newObj = {
                                                                ...obj,
                                                                ...parsed,
                                                              };
                                                              handleJsonbChange(
                                                                activeSpecTab,
                                                                field.key,
                                                                newObj,
                                                              );
                                                            } catch (err) {
                                                              // ignore parse errors for now
                                                            }
                                                          }}

                                                          rows={6}
                                                          placeholder={`Paste JSON here (e.g., {"key": "value"})`}
                                                        />
                                                      </div>
                                                    )}
                                                  </div>
                                                );
                                              }
                                            } catch (e) {
                                              // fallthrough to textarea fallback
                                            }

                                            return (
                                              <textarea
                                                value={(() => {
                                                  try {
                                                    return JSON.stringify(
                                                      rawVal,
                                                      null,
                                                      2,
                                                    );
                                                  } catch (e) {
                                                    return String(rawVal);
                                                  }
                                                })()}
                                                onChange={(e) => {
                                                  const v = e.target.value;
                                                  try {
                                                    const parsed =
                                                      JSON.parse(v);
                                                    handleJsonbChange(
                                                      activeSpecTab,
                                                      field.key,
                                                      parsed,
                                                    );
                                                  } catch (err) {
                                                    // fallback to raw string when not valid JSON
                                                    handleJsonbChange(
                                                      activeSpecTab,
                                                      field.key,
                                                      v,
                                                    );
                                                  }
                                                }}

                                                rows={4}
                                                placeholder={`Enter JSON for ${field.label}`}
                                              />
                                            );
                                          })()
                                        ) : (
                                          <input
                                            type="text"
                                            value={rawVal || ""}
                                            onChange={(e) =>
                                              handleJsonbChange(
                                                activeSpecTab,
                                                field.key,
                                                e.target.value,
                                              )
                                            }

                                            placeholder={`Enter ${field.label}`}
                                          />
                                        )}
                                      </div>
                                    );
                                  },
                                )
                              )}

                              {(customJsonFields[activeSpecTab] || []).map(
                                (customField) => {
                                  const val =
                                    formData[activeSpecTab]?.[customField];
                                  const isObj =
                                    val &&
                                    typeof val === "object" &&
                                    !Array.isArray(val);
                                  return (
                                    <div key={customField} >
                                      <label >
                                        {String(customField).replace(/_/g, " ")}
                                      </label>
                                      {isObj ? (
                                        <div >
                                          <div>
                                            <label >
                                              Label
                                            </label>
                                            <input
                                              type="text"
                                              value={val.label || ""}
                                              onChange={(e) =>
                                                handleCustomFieldChange(
                                                  activeSpecTab,
                                                  customField,
                                                  "label",
                                                  e.target.value,
                                                )
                                              }

                                              placeholder="Label"
                                            />
                                          </div>
                                          <div>
                                            <label >
                                              Value
                                            </label>
                                            <input
                                              type="text"
                                              value={
                                                val.value !== undefined
                                                  ? String(val.value)
                                                  : ""
                                              }
                                              onChange={(e) =>
                                                handleCustomFieldChange(
                                                  activeSpecTab,
                                                  customField,
                                                  "value",
                                                  e.target.value,
                                                )
                                              }

                                              placeholder="Value"
                                            />
                                          </div>
                                        </div>
                                      ) : (
                                        <input
                                          type="text"
                                          value={val || ""}
                                          onChange={(e) =>
                                            handleJsonbChange(
                                              activeSpecTab,
                                              customField,
                                              e.target.value,
                                            )
                                          }

                                          placeholder={`Enter ${String(customField).replace(/_/g, " ")}`}
                                        />
                                      )}
                                      <button
                                        onClick={() =>
                                          removeCustomJsonField(
                                            activeSpecTab,
                                            customField,
                                          )
                                        }

                                      >
                                        <FaTrash  />
                                      </button>
                                    </div>
                                  );
                                },
                              )}

                              <div >
                                <button
                                  onClick={() =>
                                    addCustomJsonField(activeSpecTab)
                                  }

                                >
                                  <FaPlus  />
                                  <span>Add Custom Field</span>
                                </button>
                              </div>
                            </div>
                          </>
                        )}
                    </>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Sensors Section */}
          <div
            className="admin-mobile-editor-section admin-mobile-sensors-section"
            ref={(node) => {
              sectionRefs.current.sensors = node;
            }}
          >
            <button
              className="admin-mobile-section-toggle"
              onClick={() => toggleSection("sensors")}
            >
              <div >
                <div >
                  <FaMicrochip  />
                </div>
                <div >
                  <h2 >
                    Sensors
                  </h2>
                  <p >
                    Add sensor information
                  </p>
                </div>
              </div>
              {expandedSections.sensors ? (
                <FaChevronDown  />
              ) : (
                <FaChevronRight  />
              )}
            </button>

            {expandedSections.sensors && (
              <div className="admin-mobile-section-content admin-mobile-sensors-content">
                <textarea
                  name="sensors"
                  value={formData.sensors || ""}
                  onChange={handleChange}
                  placeholder="Enter sensors (comma-separated or JSON array)..."

                  rows="4"
                />
                <p >
                  Example: Fingerprint, Accelerometer, Gyroscope, Compass
                </p>
              </div>
            )}
          </div>

          <div className="admin-mobile-editor-section admin-mobile-news-section">
            <ProductNewsAssignments
              productId={formData?.product_id || formData?.productId || id}
              productLabel="mobile"
            />
          </div>

          <div
            className="admin-mobile-publish-panel"
            ref={(node) => {
              sectionRefs.current.publish = node;
            }}
          >
            <div className="admin-mobile-publish-inner">
              <div className="admin-mobile-publish-copy">
                <div className="admin-mobile-publish-title">
                  <span>
                    Publish Status
                  </span>
                  <EditorStatusChip
                    label={publishEnabled ? "Published" : "Draft"}
                    tone={publishEnabled ? "success" : "warning"}
                  />
                </div>
                <div className="admin-mobile-publish-metadata">
                  <span>
                    Launch:{" "}
                    {formatLaunchStageLabel(effectiveLaunchStatus) || "Not set"}
                  </span>
                  <span>
                    Sale: {formatSaleStageLabel(saleStage) || "Sale Date TBA"}
                  </span>
                  <span>
                    Store:{" "}
                    {formatStoreStageLabel(storeStage) || "No Store Listing"}
                  </span>
                </div>
              </div>
              <button
                type="button"
                className="admin-mobile-publish-toggle"
                onClick={() => setPublishEnabled((prev) => !prev)}
                disabled={isSaving}

              >
                <span>
                  {publishEnabled ? "Move to Draft" : "Enable Publish"}
                </span>
                <FaStar  />
              </button>
            </div>
          </div>

          {/* Form Actions */}
          <div className="admin-mobile-editor-form-actions">
            <button
              type="button"
              className="admin-mobile-editor-save"
              onClick={handleSubmit}
              disabled={isSaving}

            >
              {isSaving ? (
                <>
                  <FaSpinner  />
                  <span>Updating...</span>
                </>
              ) : (
                <>
                  <FaSave />
                  <span>Update Mobile</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handlePreview}
              disabled={isSaving}

            >
              <FaEye />
              <span>Preview</span>
            </button>

            <button
              type="button"
              onClick={() => navigate(-1)}

            >
              Cancel
            </button>
          </div>
        </div>

        <aside className="admin-mobile-editor-sidebar">
          <EditorSidebarCard
            title="Product images"
            description="Manage the primary image and gallery."
            className="admin-mobile-image-card"
          >
            {formData.images.length ? (
              <div className="admin-mobile-image-preview">
                <img
                  src={formData.images[0]}
                  alt={`${formData.name || "Smartphone"} product`}
                />
                <span>
                  {formData.images.length === 1
                    ? "1 image saved"
                    : `${formData.images.length} images saved`}
                </span>
              </div>
            ) : (
              <div className="admin-mobile-image-empty">
                <FaCamera aria-hidden="true" />
                <span>Current product image</span>
                <small>Replace or add images</small>
              </div>
            )}
            <button
              className="admin-mobile-sidebar-action"
              type="button"
              onClick={() => openEditorSection("images")}
            >
              {formData.images.length ? "Manage images" : "Add images"}
              <FaChevronRight aria-hidden="true" />
            </button>
          </EditorSidebarCard>

          <EditorSidebarCard
            title="Listing summary"
            description="Preview how this product will be managed."
            className="admin-mobile-publication-card"
          >
            <div className="admin-mobile-listing-preview">
              {formData.images[0] ? (
                <img src={formData.images[0]} alt="" />
              ) : (
                <div
                  className="admin-mobile-listing-placeholder"
                  aria-hidden="true"
                >
                  <FaMobile />
                </div>
              )}
              <div className="admin-mobile-listing-copy">
                <strong>{formData.name || "New smartphone"}</strong>
                <span>
                  {formData.model ||
                    selectedBrandName ||
                    "No product image yet"}
                </span>
                <span className="admin-mobile-listing-status">
                  {formatLaunchStageLabel(effectiveLaunchStatus) || "Not set"}
                </span>
              </div>
            </div>
            <div className="admin-mobile-listing-completion">
              <div>
                <span>Completion</span>
                <strong>{completionPercent}%</strong>
              </div>
              <div
                className="admin-mobile-listing-completion-track"
                role="progressbar"
                aria-label="Listing completion"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={completionPercent}
              >
                <span style={{ width: `${completionPercent}%` }} />
              </div>
            </div>
            <EditorSidebarRow
              label="Status"
              value={
                <EditorStatusChip
                  label={publishEnabled ? "Published" : "Draft"}
                  tone={publishEnabled ? "success" : "warning"}
                />
              }
            />
            <label className="admin-mobile-visibility-control">
              <span>Visibility</span>
              <select
                aria-label="Product visibility"
                value={publishEnabled ? "published" : "draft"}
                onChange={(event) =>
                  setPublishEnabled(event.target.value === "published")
                }
                disabled={isSaving}
              >
                <option value="published">Published</option>
                <option value="draft">Draft</option>
              </select>
            </label>
          </EditorSidebarCard>

          <EditorSidebarCard
            title="Publish checklist"
            description="Complete these before publishing."
            className="admin-mobile-publish-checklist"
          >
            <ul className="admin-mobile-checklist">
              {editChecklistItems.map(([isComplete, label]) => {
                const ChecklistIcon = isComplete
                  ? FaCheckCircle
                  : FaTimesCircle;
                return (
                  <li
                    className={isComplete ? "is-complete" : ""}
                    key={label}
                  >
                    <ChecklistIcon aria-hidden="true" />
                    <span>{label}</span>
                  </li>
                );
              })}
            </ul>
          </EditorSidebarCard>

          {activeEditTab === "specs" && (
            <EditorSidebarCard title="Scores Overview">
              {specScoreItems.length ? (
                <div className="admin-mobile-scores-overview">
                  <div className="admin-mobile-score-grid">
                    {specScoreItems.slice(0, 6).map((item) => (
                      <EditorScorePill
                        key={item.label}
                        label={item.label}
                        value={item.value}
                        tone={item.tone}
                      />
                    ))}
                  </div>
                  <div>
                    <EditorSidebarRow
                      label="Overall Score"
                      value={
                        overallScore !== null ? overallScore : "Not scored"
                      }
                    />
                  </div>
                </div>
              ) : (
                <p>
                  Scores will appear here as you update specification sections.
                </p>
              )}
            </EditorSidebarCard>
          )}
        </aside>
      </div>
    </div>
  );
};

export default EditMobile;
