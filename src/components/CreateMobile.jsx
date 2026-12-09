import React, { useState, useEffect, useRef, createRef } from "react";
import { useNavigate } from "react-router-dom";
import Cookies from "js-cookie";
import { buildUrl } from "../api";
import { uploadToCloudinary } from "../config/cloudinary";
import DynamicForm from "./DynamicForm";
import useFormDraft from "../hooks/useFormDraft";
import {
  clearSmartphonePreviewSnapshot,
  getSmartphonePreviewPath,
  readSmartphonePreviewState,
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
import { saveProductNewsLinks } from "../utils/productNewsLinks";
import { buildMobileSubmitPayload } from "../utils/mobileEditorLogic";
import ProductNewsAssignments from "./ProductNewsAssignments";
import "./CreateMobile.css";
import {
  FaMobile,
  FaSave,
  FaTimes,
  FaUpload,
  FaPlus,
  FaSpinner,
  FaCamera,
  FaMicrochip,
  FaDesktop,
  FaWifi,
  FaTrash,
  FaPalette,
  FaBoxOpen,
  FaCog,
  FaCheckCircle,
  FaExclamationCircle,
  FaInfoCircle,
  FaTimesCircle,
  FaChevronDown,
  FaChevronRight,
  FaStar,
  FaEye,
  FaSearch,
  FaCalendar,
  FaTag,
  FaPercent,
  FaSimCard,
} from "react-icons/fa";

const createDefaultSmartphoneSpecs = () => ({
  build_design: {
    score: "",
    height: "",
    width: "",
    thickness: "",
    weight: "",
    material: "",
    ip_rating: "",
    colors: [],
    water_dust_resistance: "",
    durability: "",
    liquid_resistance: "",
    monsoon_ready: "",
    ai_features: [],
  },
  display: {
    score: "",
    size: "",
    resolution: "",
    type: "",
    panel: "",
    refresh_rate: "",
    touch_sampling_rate: "",
    screen_to_body_ratio: "",
    pixel_density: "",
    brightness: "",
    color_depth: "",
    protection: "",
    cover_glass: "",
    wet_touch: "",
    glove_mode: "",
    ai_features: [],
  },
  performance: {
    score: "",
    operating_system: "",
    os: "",
    processor: "",
    chipset: "",
    cpu: "",
    cpu_cores: "",
    gpu: "",
    benchmark_score: "",
    antutu_score: "",
    ram_boost: "",
    ram_type: "",
    storage: "",
    storage_type: "",
    network_boost: "",
    ai_features: [],
  },
  camera: {
    score: "",
    rear_camera: {},
    front_camera: {},
    underwater_photography: "",
    ai_features: [],
  },
  battery: {
    score: "",
    capacity: "",
    rated_capacity: "",
    type: "",
    charging: "",
    fast_charging: "",
    wireless_charging: "",
    ai_features: [],
  },
  connectivity: {
    score: "",
    wifi: [],
    bluetooth: "",
    usb: "",
    audio: "",
    nfc: "",
    sim_type: "",
    sim_slots: "",
    esim_support: "",
    dual_standby: "",
    ai_features: [],
  },
  network: {
    score: "",
    sim: "",
    "5g_bands": [],
    network_types: "",
    "5g_support": "",
    network_bands: "",
  },
  ports: {
    usb_type: "",
    headphone_jack: "",
    charging_port: "",
  },
  audio: {
    speakers: "",
    audio_jack: "",
    microphone: "",
    speaker_type: "",
    speaker_count: "",
    max_volume: "",
    microphone_count: "",
    microphone_features: "",
  },
  multimedia: {
    video_formats: "",
    audio_formats: "",
    fm_radio: "",
    rear_video: {},
    front_video: {},
    ai_features: [],
  },
});

const createInitialMobileFormData = () => ({
  product: {
    name: "",
    brand_id: "",
  },
  smartphone: {
    segment: "Smart Phone",
    brand: "",
    model: "",
    launch_date: "",
    launch_status_override: "upcoming",
    sale_status_override: "sale_tbd",
    store_stage_override: "none",
    launch_date_type: "confirmed",
    price_confidence: "medium",
    expected_price: "",
    spec_confidence: "expected",
    official_preorder_url: "",
    create_ai_summary: true,
    colors: [],
    is_foldable: false,
    ...createDefaultSmartphoneSpecs(),
    sensors: "",
  },
  images: [],
  variants: [],
});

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

const CreateMobile = () => {
  const navigate = useNavigate();
  const [formData, setFormData] = useState(createInitialMobileFormData);

  const [isLoading, setIsLoading] = useState(false);
  const [activeSpecTab, setActiveSpecTab] = useState("build_design");
  const [brandsList, setBrandsList] = useState([]);
  const [storesList, setStoresList] = useState([]);
  const [memoryOptions, setMemoryOptions] = useState({
    rams: [],
    storages: [],
  });
  const [publishEnabled, setPublishEnabled] = useState(false);
  const [linkedArticleIds, setLinkedArticleIds] = useState([]);
  const [toasts, setToasts] = useState([]);
  const [activeCreateTab, setActiveCreateTab] = useState("basic");
  const createSteps = ["basic", "specs", "stores", "publish"];
  const [expandedSections, setExpandedSections] = useState({
    basic: true,
    images: true,
    colors: true,
    variants: true,
    specs: true,
    sensors: true,
  });

  // Custom dropdown states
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

  // Date picker states
  const [selectedDate, setSelectedDate] = useState({
    year: new Date().getFullYear(),
    month: new Date().getMonth(),
    day: new Date().getDate(),
  });

  const autoLifecycleState = getSmartphoneLifecycle({
    launchDate: formData.smartphone.launch_date,
    launchStatus: formData.smartphone.launch_status_override,
    saleStage: formData.smartphone.sale_status_override,
    storeStage: formData.smartphone.store_stage_override,
    variants: formData.variants,
  });
  const launchStatusAuto = autoLifecycleState.launchStage;
  const effectiveLaunchStatus =
    formData.smartphone.launch_status_override ||
    autoLifecycleState.launchStage;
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

  // Refs for dropdown closing
  const brandDropdownRef = useRef(null);
  const categoryDropdownRef = useRef(null);
  const datePickerRef = useRef(null);

  // Categories for dropdown (fetched from API)
  const [categoriesList, setCategoriesList] = useState([]);

  const { clearDraft } = useFormDraft({
    draftKey: "hooks-admin:create-mobile:draft",
    value: formData,
    setValue: setFormData,
  });

  useEffect(() => {
    const previewState = readSmartphonePreviewState();
    if (previewState && typeof previewState.publishEnabled === "boolean") {
      setPublishEnabled(previewState.publishEnabled);
    }
  }, []);

  // Filter categories based on search
  const filteredCategories = categoriesList.filter((category) =>
    category.label.toLowerCase().includes(categorySearch.toLowerCase()),
  );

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

  // Generate years for dropdown (2000 to current year + 2)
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

  // Fetch categories (use auth token when present)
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

  // Fetch online stores and ram/storage options for dropdowns
  useEffect(() => {
    const fetchAuxiliary = async () => {
      try {
        const token = Cookies.get("authToken");

        // Online stores - prefer authenticated endpoint when token present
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
    fetchAuxiliary();
  }, []);

  // Initialize date from form data
  useEffect(() => {
    if (formData.smartphone.launch_date) {
      const date = new Date(formData.smartphone.launch_date);
      setSelectedDate({
        year: date.getFullYear(),
        month: date.getMonth(),
        day: date.getDate(),
      });
    }
  }, [formData.smartphone.launch_date]);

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

  // Filter brands based on search
  const filteredBrands = brandsList.filter((brand) =>
    brand.name.toLowerCase().includes(brandSearch.toLowerCase()),
  );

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

  // Handle basic input changes
  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      product: {
        ...prev.product,
        [name]: value,
      },
    }));
  };

  // Handle smartphone field changes
  const handleSmartphoneChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      smartphone: {
        ...prev.smartphone,
        [name]: value,
      },
    }));
  };

  // Handle brand selection
  const handleBrandSelect = (brand) => {
    setFormData((prev) => ({
      ...prev,
      product: {
        ...prev.product,
        brand_id: brand.id,
      },
      smartphone: {
        ...prev.smartphone,
        brand: brand.name,
      },
    }));
    setShowBrandDropdown(false);
    setBrandSearch("");
  };

  // Handle category selection
  const handleCategorySelect = (category) => {
    setFormData((prev) => ({
      ...prev,
      smartphone: {
        ...prev.smartphone,
        segment: category.value,
      },
    }));
    setShowCategoryDropdown(false);
    setCategorySearch("");
  };

  // Handle date selection
  const handleDateSelect = () => {
    const dateStr = `${selectedDate.year}-${(selectedDate.month + 1)
      .toString()
      .padStart(2, "0")}-${selectedDate.day.toString().padStart(2, "0")}`;
    setFormData((prev) => ({
      ...prev,
      smartphone: {
        ...prev.smartphone,
        launch_date: dateStr,
      },
    }));
    setShowDatePicker(false);
  };

  // Handle JSONB object changes
  const handleJsonbChange = (field, key, value, group = null) => {
    setFormData((prev) => {
      // If group provided (e.g., 'fold'|'flip'), write into nested object
      if (group) {
        return {
          ...prev,
          smartphone: {
            ...prev.smartphone,
            [field]: {
              ...((prev.smartphone && prev.smartphone[field]) || {}),
              [group]: {
                ...(((prev.smartphone || {})[field] || {})[group] || {}),
                [key]: value,
              },
            },
          },
        };
      }

      return {
        ...prev,
        smartphone: {
          ...prev.smartphone,
          [field]: {
            ...((prev.smartphone && prev.smartphone[field]) || {}),
            [key]: value,
          },
        },
      };
    });
  };

  const specEditorHiddenKeys = [
    "score",
    "sphere_score",
    "sphere_description",
    "sphere_images",
  ];

  const setSpecSection = (specKey, nextValue) => {
    setFormData((prev) => ({
      ...prev,
      smartphone: {
        ...prev.smartphone,
        [specKey]: nextValue,
      },
    }));
  };

  const setFoldableSpecSectionSide = (specKey, side, nextValue) => {
    setFormData((prev) => {
      const current =
        prev.smartphone &&
        prev.smartphone[specKey] &&
        typeof prev.smartphone[specKey] === "object"
          ? prev.smartphone[specKey]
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
        smartphone: {
          ...prev.smartphone,
          [specKey]: {
            ...current,
            fold: foldValue,
            flip: flipValue,
          },
        },
      };
    });
  };

  // Add color with name and code
  const addColor = () => {
    setFormData((prev) => ({
      ...prev,
      smartphone: {
        ...prev.smartphone,
        colors: [...prev.smartphone.colors, { name: "", code: "#cccccc" }],
      },
    }));
    showToast("Color Added", "New color option added", "success");
  };

  // Add variant
  const addVariant = () => {
    setFormData((prev) => ({
      ...prev,
      variants: [
        ...prev.variants,
        {
          ram: "",
          storage: "",
          base_price: "",
          stores: [],
        },
      ],
    }));
    showToast("Variant Added", "New variant added", "success");
  };

  // Add store to variant with offers and discount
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

  // Handle image upload (uses central upload utility)

  const handleImageUpload = async (files) => {
    if (!files || files.length === 0) return;
    const fileList = Array.from(files);
    setIsLoading(true);

    try {
      const uploadedImages = [];
      for (const file of fileList) {
        const data = await uploadToCloudinary(file, "smartphones");
        if (data && data.secure_url) uploadedImages.push(data.secure_url);
      }

      setFormData((prev) => ({
        ...prev,
        images: [...prev.images, ...uploadedImages],
      }));

      showToast(
        "Upload Successful",
        `${uploadedImages.length} image(s) uploaded`,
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
      setIsLoading(false);
    }
  };

  // Handle sphere images upload per spec tab (Cloudinary)
  const handleSphereImagesUpload = async (spec, files) => {
    if (!files || files.length === 0) return;
    const fileList = Array.from(files);
    setIsLoading(true);
    try {
      const uploaded = [];
      for (const file of fileList) {
        const data = await uploadToCloudinary(file, "smartphones");
        if (data && data.secure_url) uploaded.push(data.secure_url);
      }

      setFormData((prev) => ({
        ...prev,
        smartphone: {
          ...prev.smartphone,
          [spec]: {
            ...((prev.smartphone || {})[spec] || {}),
            sphere_images: [
              ...(((prev.smartphone || {})[spec] || {}).sphere_images || []),
              ...uploaded,
            ],
          },
        },
      }));

      showToast(
        "Upload Successful",
        `${uploaded.length} image(s) uploaded`,
        "success",
      );
    } catch (error) {
      console.error("Sphere image upload error:", error);
      showToast(
        "Upload Failed",
        error.message || "Error uploading images",
        "error",
      );
    } finally {
      setIsLoading(false);
    }
  };

  const removeSphereImage = (spec, index) => {
    setFormData((prev) => ({
      ...prev,
      smartphone: {
        ...prev.smartphone,
        [spec]: {
          ...((prev.smartphone || {})[spec] || {}),
          sphere_images: ((prev.smartphone || {})[spec] || {}).sphere_images
            ? ((prev.smartphone || {})[spec] || {}).sphere_images.filter(
                (_, i) => i !== index,
              )
            : [],
        },
      },
    }));
    showToast("Image Removed", "Sphere image removed", "info");
  };

  // Remove image
  const removeImage = (index) => {
    setFormData((prev) => ({
      ...prev,
      images: prev.images.filter((_, i) => i !== index),
    }));
    showToast("Image Removed", "Image removed successfully", "info");
  };

  // Get selected brand name
  const getSelectedBrandName = () => {
    const selectedBrand = brandsList.find(
      (brand) => brand.id === Number(formData.product.brand_id),
    );
    return selectedBrand ? selectedBrand.name : "";
  };

  // Get selected category label
  const getSelectedCategoryLabel = () => {
    const selectedCategory = categoriesList.find(
      (cat) => cat.value === formData.smartphone.segment,
    );
    return selectedCategory ? selectedCategory.label : "";
  };

  // Specification tabs - updated with SIM icon for connectivity
  const specTabs = [
    { id: "build_design", label: "Build & Design", icon: FaMobile },
    { id: "display", label: "Display", icon: FaDesktop },
    { id: "performance", label: "Performance", icon: FaMicrochip },
    { id: "camera", label: "Camera", icon: FaCamera },
    { id: "battery", label: "Battery", icon: FaMicrochip },
    { id: "connectivity", label: "Connectivity", icon: FaSimCard },
    { id: "network", label: "Network", icon: FaWifi },
    { id: "ports", label: "Ports", icon: FaCog },
    { id: "audio", label: "Audio", icon: FaCog },
    { id: "multimedia", label: "Multimedia", icon: FaDesktop },
  ];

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

  // Form submit handler
  const handleSubmit = async (e, options = {}) => {
    e.preventDefault();
    setIsLoading(true);
    const shouldPublish = options.publishEnabled ?? publishEnabled;

    // Basic validation
    if (!formData.product.name.trim()) {
      showToast("Validation Error", "Mobile name is required", "error");
      setIsLoading(false);
      return;
    }

    if (!formData.product.brand_id) {
      showToast("Validation Error", "Brand is required", "error");
      setIsLoading(false);
      return;
    }

    if (!formData.smartphone.model.trim()) {
      showToast("Validation Error", "Model is required", "error");
      setIsLoading(false);
      return;
    }

    try {
      const token = Cookies.get("authToken");
      const submitData = buildMobileSubmitPayload({
        formData,
        mode: "create",
        isUpcomingDevice,
        publishEnabled: shouldPublish,
      });

      const res = await fetch(buildUrl("/api/smartphones"), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(submitData),
      });

      const responseData = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(responseData?.message || "Failed to create mobile");
      }

      const createdProductId =
        Number(
          responseData?.product_id ??
            responseData?.productId ??
            responseData?.data?.product_id ??
            responseData?.data?.productId ??
            responseData?.product?.id,
        ) || null;
      let linkedNewsError = "";

      if (linkedArticleIds.length && !createdProductId) {
        linkedNewsError =
          "Created mobile response did not include the product id needed for news linking";
      }

      if (createdProductId && linkedArticleIds.length) {
        try {
          await saveProductNewsLinks(createdProductId, linkedArticleIds);
        } catch (linkError) {
          console.error("Link mobile news error:", linkError);
          linkedNewsError =
            linkError?.message || "Failed to save linked news articles";
        }
      }

      showToast(
        "Success",
        `Mobile "${formData.product.name}" created ${
          shouldPublish ? "and published" : "as draft"
        } successfully${
          linkedArticleIds.length && !linkedNewsError
            ? ", and linked news was saved too."
            : "!"
        }`,
        "success",
      );

      if (linkedNewsError) {
        showToast(
          "News Linking Pending",
          `The mobile was created, but linked news could not be saved. Open the product edit screen to retry. (${linkedNewsError})`,
          "info",
        );
      }

      // Reset form
      clearDraft();
      clearSmartphonePreviewSnapshot();
      setFormData(createInitialMobileFormData());
      setPublishEnabled(false);
      setLinkedArticleIds([]);
    } catch (error) {
      console.error("Create mobile error:", error);
      showToast(
        "Creation Failed",
        `Error creating mobile: ${error.message}`,
        "error",
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handlePreview = () => {
    const previewState = saveSmartphonePreviewSnapshot({
      formData,
      publishEnabled,
    });
    navigate(getSmartphonePreviewPath(previewState || formData), {
      state: { previewState },
    });
  };

  const continueCreateStep = () => {
    if (activeCreateTab === "publish") {
      handleSubmit({ preventDefault() {} });
      return;
    }

    if (activeCreateTab === "basic") {
      if (!formData.product.name.trim()) {
        showToast("Validation Error", "Mobile name is required", "error");
        return;
      }
      if (!formData.product.brand_id) {
        showToast("Validation Error", "Brand is required", "error");
        return;
      }
      if (!formData.smartphone.model.trim()) {
        showToast("Validation Error", "Model is required", "error");
        return;
      }
    }

    const stepIndex = createSteps.indexOf(activeCreateTab);
    if (stepIndex < createSteps.length - 1) {
      setActiveCreateTab(createSteps[stepIndex + 1]);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  // Toast Component
  const Toast = ({ toast }) => {
    const bgColor = {
      success: "bg-green-50 border-green-200",
      error: "bg-red-50 border-red-200",
      warning: "bg-yellow-50 border-yellow-200",
      info: "bg-blue-50 border-blue-200",
    };

    const icon = {
      success: <FaCheckCircle  />,
      error: <FaExclamationCircle  />,
      warning: <FaExclamationCircle  />,
      info: <FaInfoCircle  />,
    };

    return (
      <div

      >
        {icon[toast.type]}
        <div >
          <p >{toast.title}</p>
          <p >{toast.message}</p>
        </div>
        <button
          onClick={() => removeToast(toast.id)}

        >
          <FaTimesCircle  />
        </button>
      </div>
    );
  };

  const specUi = getSpecUiHints(activeSpecTab);

  // Custom Dropdown Component - FIXED VERSION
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
    // Get the appropriate label and value keys based on type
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
      <div  ref={dropdownRef}>
        <button
          type="button"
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
          <div >
            {/* Search input */}
            {showSearch && (
              <div >
                <div >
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

            {/* Options list */}
            <div >
              {filteredOptions.length > 0 ? (
                filteredOptions.map((option, idx) => (
                  <button
                    key={option[valueKey]}
                    type="button"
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

  // Custom Date Picker Component with Calendar Grid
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
    // Add empty cells for days before month starts
    for (let i = 0; i < firstDay; i++) {
      calendarDays.push(null);
    }
    // Add days of current month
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

    return (
      <div  ref={datePickerRef}>
        <button
          type="button"
          onClick={() => setShowDatePicker(!showDatePicker)}

        >
          <div >
            <FaCalendar

            />
            <div>
              <span

              >
                {formData.smartphone.launch_date
                  ? new Date(
                      formData.smartphone.launch_date,
                    ).toLocaleDateString("en-US", {
                      year: "numeric",
                      month: "long",
                      day: "numeric",
                    })
                  : "Select Launch Date"}
              </span>
              {formData.smartphone.launch_date && (
                <span >
                  {new Date(formData.smartphone.launch_date).toLocaleDateString(
                    "en-US",
                    {
                      weekday: "short",
                    },
                  )}
                </span>
              )}
            </div>
          </div>
          <FaChevronDown

          />
        </button>

        {showDatePicker && (
          <div >
            {/* Header */}
            <div >
              <h3 >
                {months[selectedDate.month]} {selectedDate.year}
              </h3>
              <p >
                {selectedDate.day
                  ? `${selectedDate.day} ${months[selectedDate.month]} ${selectedDate.year}`
                  : "Pick a date"}
              </p>
            </div>

            {/* Month/Year Navigation */}
            <div >
              <button
                type="button"
                onClick={handlePrevMonth}

              >
                <FaChevronDown  />
              </button>

              <div >
                <select
                  value={selectedDate.month}
                  onChange={(e) =>
                    setSelectedDate((prev) => ({
                      ...prev,
                      month: parseInt(e.target.value),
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
                  value={selectedDate.year}
                  onChange={(e) =>
                    setSelectedDate((prev) => ({
                      ...prev,
                      year: parseInt(e.target.value),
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

              >
                <FaChevronDown  />
              </button>
            </div>

            {/* Weekday Headers */}
            <div >
              {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => (
                <div
                  key={day}

                >
                  {day}
                </div>
              ))}
            </div>

            {/* Calendar Grid */}
            <div >
              {calendarDays.map((day, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleDaySelect(day)}
                  disabled={!day}

                >
                  {day}
                </button>
              ))}
            </div>

            {/* Today & Action Buttons */}
            <div >
              <button
                type="button"
                onClick={handleToday}

              >
                Today
              </button>
              <div >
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

  return (
    <div className="create-mobile-page">
      {/* Toast Container */}
      <div className="create-mobile-toasts">
        {toasts.map((toast) => (
          <Toast key={toast.id} toast={toast} />
        ))}
      </div>

      {/* Header */}
      <div className="create-mobile-header">
        <div className="create-mobile-header-inner">
          <div className="create-mobile-title-copy">
            <p className="create-mobile-mobile-breadcrumb">Admin / Products / Smartphones / Create</p>
            <h1>Create smartphone</h1>
            <p className="create-mobile-subtitle">Add a new smartphone listing to the MobilesX catalogue.</p>
          </div>

          <div className="create-mobile-header-actions">
            <button
              type="button"
              onClick={() => handleSubmit({ preventDefault() {} }, { publishEnabled: false })}
              className="create-mobile-save-draft admin-action-button"
            >
              Save as draft
            </button>
            <button
              type="button"
              onClick={continueCreateStep}
              disabled={isLoading}
              className="create-mobile-continue admin-action-button is-primary"
            >
              {isLoading ? <FaSpinner aria-hidden="true" /> : <FaCheckCircle aria-hidden="true" />}
              {activeCreateTab === "publish" ? "Create smartphone" : "Continue"}
            </button>
          </div>
        </div>
      </div>

      <nav className="create-mobile-tools-nav admin-tab-nav" aria-label="Smartphone tools">
        <button type="button" onClick={() => navigate("/products/smartphones/inventory")}>Inventory</button>
        <button className="is-active" type="button" aria-current="page">Create Product</button>
        <button type="button" onClick={() => navigate("/products/smartphones/upcoming")}>Upcoming</button>
        <button type="button" onClick={() => navigate("/products/smartphones/inventory")}>Import / Export</button>
        <button type="button" onClick={() => navigate("/merchant-product-sync")}>Merchant Sync</button>
        <button type="button" onClick={() => navigate("/smartphonesrating")}>Ratings</button>
        <button type="button" onClick={() => navigate("/reports/productpublishstatus")}>Publish Status</button>
      </nav>

      <nav className="create-mobile-stepper admin-stepper" aria-label="Product creation steps">
        {[
          ["basic", "Basic info"],
          ["specs", "Specifications"],
          ["stores", "Stores & pricing"],
          ["publish", "SEO & publish"],
        ].map(([step, label], index) => (
          <button
            className={activeCreateTab === step ? "is-active" : createSteps.indexOf(activeCreateTab) > index ? "is-complete" : ""}
            key={step}
            type="button"
            onClick={() => setActiveCreateTab(step)}
            aria-current={activeCreateTab === step ? "step" : undefined}
          >
            <span>{index + 1}</span>{label}
          </button>
        ))}
      </nav>

      <div className={`create-mobile-form-grid create-mobile-stage-${activeCreateTab}`}>
        {/* Basic Information Section */}
        <div className="create-mobile-section admin-surface-card create-mobile-basic">
          <button
            onClick={() => toggleSection("basic")}

          >
            <div className="create-mobile-section-heading">
              <div >
                <FaMobile  />
              </div>
              <div >
                <h2 >
                  Basic Information
                </h2>
                <p >
                  Name, brand, model and segment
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
            <div className="create-mobile-section-content">
              <div className="create-mobile-basic-fields">
                <div>
                  <label >
                    Mobile Name *
                  </label>
                  <input
                    type="text"
                    name="name"
                    value={formData.product.name}
                    onChange={handleChange}
                    required

                    placeholder="e.g., iPhone 15 Pro Max"
                  />
                </div>

                <div>
                  <label >
                    Brand *
                  </label>
                  <CustomDropdown
                    value={formData.product.brand_id}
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

                <div>
                  <label >
                    Model *
                  </label>
                  <input
                    type="text"
                    name="model"
                    value={formData.smartphone.model}
                    onChange={handleSmartphoneChange}
                    required

                    placeholder="e.g., A3103"
                  />
                </div>

                <div>
                  <label >
                    Segment *
                  </label>
                  <CustomDropdown
                    value={formData.smartphone.segment}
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

                <div >
                  <label >
                    Launch Date
                  </label>
                  <DatePicker />
                </div>

                <div >
                  <label >
                    Official Preorder URL
                  </label>
                  <input
                    type="url"
                    name="official_preorder_url"
                    value={formData.smartphone.official_preorder_url || ""}
                    onChange={handleSmartphoneChange}

                    placeholder="https://brand.com/product/preorder"
                  />
                </div>

                <div >
                  <div >
                    <p >
                      Market Lifecycle
                    </p>
                    <p >
                      Controls where this phone appears before and after sale
                      goes live.
                    </p>
                  </div>

                  <div >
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
                        "Spec Confidence",
                        SPEC_CONFIDENCE_OPTIONS,
                      ],
                    ].map(([name, label, options]) => (
                      <label key={name} >
                        <span >
                          {label}
                        </span>
                        <select
                          name={name}
                          value={formData.smartphone[name] || ""}
                          onChange={handleSmartphoneChange}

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

                  <label >
                    <span >
                      Expected Price
                    </span>
                    <input
                      type="number"
                      min="0"
                      name="expected_price"
                      value={formData.smartphone.expected_price || ""}
                      onChange={handleSmartphoneChange}

                      placeholder="Optional, e.g. 15999"
                    />
                    <p >
                      Used only when no confirmed variant/store price exists.
                    </p>
                  </label>

                  <label >
                    <input
                      type="checkbox"
                      name="create_ai_summary"
                      checked={formData.smartphone.create_ai_summary !== false}
                      onChange={(event) =>
                        setFormData((previous) => ({
                          ...previous,
                          smartphone: {
                            ...previous.smartphone,
                            create_ai_summary: event.target.checked,
                          },
                        }))
                      }

                    />
                    <span>
                      <span >
                        Create AI summary automatically
                      </span>
                      <span >
                        Enabled by default. Generation runs in the background
                        after saving.
                      </span>
                    </span>
                  </label>

                  <div >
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
                    <p >
                      Render Result:{" "}
                      {renderState.renderType === "available"
                        ? "All Smartphones"
                        : "Upcoming"}
                    </p>
                    <p >
                      Display Status: {renderState.displayStatus}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Images Section */}
        <div className="create-mobile-section admin-surface-card create-mobile-images">
          <button
            onClick={() => toggleSection("images")}

          >
            <div >
              <div >
                <FaCamera  />
              </div>
              <div >
                <h2 >
                  Product images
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
            <div className="create-mobile-section-content create-mobile-image-content">
              {formData.images.length > 0 && (
                <div >
                  <div >
                    {formData.images.map((src, idx) => (
                      <div key={idx} >
                        <div >
                          <img
                            src={src}
                            alt={`img-${idx}`}

                          />
                        </div>
                        <button
                          onClick={() => removeImage(idx)}

                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="create-mobile-dropzone admin-dropzone">
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  title="Upload mobile images"
                  aria-label="Upload mobile images"
                  onChange={(e) => {
                    const files = Array.from(e.target.files || []);
                    if (files.length) handleImageUpload(files);
                  }}
                  className="create-mobile-image-input"
                />
                <div className="create-mobile-dropzone-content admin-dropzone-content">
                  <FaCamera  />
                  <p >
                    {isLoading ? "Uploading..." : "Upload product images"}
                  </p>
                  <p >
                    PNG, JPG or WebP, up to 10 images
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Colors Section with name and color picker */}
        <div className="create-mobile-section admin-surface-card create-mobile-colors">
          <button
            onClick={() => toggleSection("colors")}

          >
            <div >
              <div >
                <FaPalette  />
              </div>
              <div >
                <h2 >Colors</h2>
                <p >
                  {formData.smartphone.colors.length} colors added
                </p>
              </div>
            </div>
            {expandedSections.colors ? <FaChevronDown /> : <FaChevronRight />}
          </button>

          {expandedSections.colors && (
            <div >
              <button
                onClick={addColor}

              >
                <FaPlus  />
                <span>Add Color</span>
              </button>

              {formData.smartphone.colors.map((color, index) => (
                <div
                  key={index}

                >
                  <div >
                    <h4 >
                      Color #{index + 1}
                    </h4>
                    <button
                      onClick={() => {
                        const newColors = formData.smartphone.colors.filter(
                          (_, i) => i !== index,
                        );
                        setFormData((prev) => ({
                          ...prev,
                          smartphone: { ...prev.smartphone, colors: newColors },
                        }));
                      }}

                    >
                      <FaTrash />
                    </button>
                  </div>

                  <div >
                    <div>
                      <label >
                        Color Name
                      </label>
                      <input
                        type="text"
                        value={color.name}
                        onChange={(e) => {
                          const newColors = [...formData.smartphone.colors];
                          newColors[index] = {
                            ...newColors[index],
                            name: e.target.value,
                          };
                          setFormData((prev) => ({
                            ...prev,
                            smartphone: {
                              ...prev.smartphone,
                              colors: newColors,
                            },
                          }));
                        }}
                        placeholder="e.g., Midnight Black, Alpine Green"

                      />
                    </div>
                    <div>
                      <label >
                        Color Code
                      </label>
                      <div >
                        <div


                        />
                        <input
                          type="color"
                          value={color.code}
                          onChange={(e) => {
                            const newColors = [...formData.smartphone.colors];
                            newColors[index] = {
                              ...newColors[index],
                              code: e.target.value,
                            };
                            setFormData((prev) => ({
                              ...prev,
                              smartphone: {
                                ...prev.smartphone,
                                colors: newColors,
                              },
                            }));
                          }}
                          title="Pick a color"
                          aria-label={`Color code${color.name ? ` for ${color.name}` : ""}`}

                        />
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Variants Section with updated store fields */}
        <div className="create-mobile-section admin-surface-card create-mobile-variants">
          <button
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
            {expandedSections.variants ? <FaChevronDown /> : <FaChevronRight />}
          </button>

          {expandedSections.variants && (
            <div >
              <button
                onClick={addVariant}

              >
                <FaPlus  />
                <span>Add Variant</span>
              </button>

              {formData.variants.map((variant, index) => (
                <div
                  key={index}

                >
                  <div >
                    <h3 >
                      Variant #{index + 1}
                    </h3>
                    <button
                      onClick={() => {
                        const newVariants = formData.variants.filter(
                          (_, i) => i !== index,
                        );
                        setFormData((prev) => ({
                          ...prev,
                          variants: newVariants,
                        }));
                      }}

                    >
                      <FaTrash />
                    </button>
                  </div>

                  <div >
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
                              .includes((ramSearch[index] || "").toLowerCase()),
                        )}
                        onSelect={(opt) => {
                          const newVariants = [...formData.variants];
                          newVariants[index] = {
                            ...newVariants[index],
                            ram: opt.name,
                          };
                          setFormData((prev) => ({
                            ...prev,
                            variants: newVariants,
                          }));
                          setShowRamDropdown((prev) => ({
                            ...prev,
                            [index]: false,
                          }));
                        }}
                        selectedLabel={
                          memoryOptions.rams?.find(
                            (r) => r.name === variant.ram,
                          )?.name || ""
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
                        filteredOptions={(memoryOptions.storages || []).filter(
                          (opt) =>
                            opt.name
                              .toLowerCase()
                              .includes(
                                (storageSearch[index] || "").toLowerCase(),
                              ),
                        )}
                        onSelect={(opt) => {
                          const newVariants = [...formData.variants];
                          newVariants[index] = {
                            ...newVariants[index],
                            storage: opt.name,
                          };
                          setFormData((prev) => ({
                            ...prev,
                            variants: newVariants,
                          }));
                          setShowStorageDropdown((prev) => ({
                            ...prev,
                            [index]: false,
                          }));
                        }}
                        selectedLabel={
                          memoryOptions.storages?.find(
                            (s) => s.name === variant.storage,
                          )?.name || ""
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
                        value={variant.base_price}
                        onChange={(e) => {
                          const newVariants = [...formData.variants];
                          newVariants[index] = {
                            ...newVariants[index],
                            base_price: e.target.value,
                          };
                          setFormData((prev) => ({
                            ...prev,
                            variants: newVariants,
                          }));
                        }}
                        placeholder="e.g., 59999"

                      />
                    </div>
                  </div>

                  <div >
                    <div >
                      <h4 >
                        Stores
                      </h4>
                      <button
                        onClick={() => addStoreToVariant(index)}

                      >
                        <FaPlus  />
                        Add Store
                      </button>
                    </div>

                    {variant.stores.map((store, storeIndex) => (
                      <div
                        key={storeIndex}

                      >
                        <div >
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
                                        storeSearch[`${index}-${storeIndex}`] ||
                                        ""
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
                              value={store.price}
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

                        <div >
                          <div>
                            <label >
                              <FaTag  />
                              Discount (%)
                            </label>
                            <input
                              type="number"
                              min="0"
                              max="100"
                              value={store.discount}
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
                          <div >
                            <label >
                              <FaPercent  />
                              Special Offers
                            </label>
                            <input
                              type="text"
                              value={store.offers}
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
                              value={store.url}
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
                            <input
                              type="text"
                              value={store.offer_text}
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
                          </div>
                          <div>
                            <label >
                              Sale Start Date
                            </label>
                            <input
                              type="date"
                              value={store.sale_start_date || ""}
                              onChange={(e) => {
                                const newVariants = [...formData.variants];
                                newVariants[index].stores[storeIndex] = {
                                  ...newVariants[index].stores[storeIndex],
                                  sale_start_date: e.target.value,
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
        <div className="create-mobile-section admin-surface-card create-mobile-specs">
          <button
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
            {expandedSections.specs ? <FaChevronDown /> : <FaChevronRight />}
          </button>

          {expandedSections.specs && (
            <div >
              {/* Specification Tabs */}
              <div >
                <div >
                  {specTabs.map((tab) => {
                    const Icon = tab.icon;
                    return (
                      <button
                        key={tab.id}
                        onClick={() => setActiveSpecTab(tab.id)}

                      >
                        <Icon  />
                        <span >{tab.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Specification Fields */}
              <div >
                {/* Foldable toggle - device level */}
                <div >
                  <label >
                    <input
                      type="checkbox"
                      checked={!!formData.smartphone.is_foldable}
                      onChange={(e) => {
                        const enabled = e.target.checked;
                        setFormData((prev) => {
                          const cur = prev.smartphone || {};
                          const updated = { ...cur, is_foldable: enabled };
                          // If enabling, for current active tab, move current flat values into 'flip' group
                          if (
                            enabled &&
                            cur[activeSpecTab] &&
                            typeof cur[activeSpecTab] === "object"
                          ) {
                            const existing = cur[activeSpecTab];
                            // if already has fold/flip, keep as is
                            if (!existing.fold && !existing.flip) {
                              updated[activeSpecTab] = {
                                fold: {},
                                flip: { ...existing },
                              };
                            }
                          }
                          // If disabling, flatten current flip into plain object for active tab
                          if (
                            !enabled &&
                            cur[activeSpecTab] &&
                            cur[activeSpecTab].flip
                          ) {
                            updated[activeSpecTab] = {
                              ...cur[activeSpecTab].flip,
                            };
                          }
                          return { ...prev, smartphone: updated };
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
                {activeSpecTab === "connectivity" && (
                  <div >
                    <div >
                      <FaSimCard  />
                      <span >
                        Enter SIM details like SIM type, slots, eSIM support,
                        etc.
                      </span>
                    </div>
                  </div>
                )}

                {formData.smartphone.is_foldable ? (
                  <div >
                    <div>
                      <h4 >Fold</h4>
                      <DynamicForm
                        data={formData.smartphone[activeSpecTab]?.fold || {}}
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

                    <div>
                      <h4 >Flip</h4>
                      <DynamicForm
                        data={formData.smartphone[activeSpecTab]?.flip || {}}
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
                ) : (
                  <DynamicForm
                    data={formData.smartphone[activeSpecTab] || {}}
                    onChange={(next) => setSpecSection(activeSpecTab, next)}
                    hiddenKeys={specEditorHiddenKeys}
                    labelOverrides={specUi.labelOverrides}
                    helpText={specUi.helpText}
                    placeholderOverrides={specUi.placeholderOverrides}
                    arrayItemPlaceholderOverrides={
                      specUi.arrayItemPlaceholderOverrides
                    }
                  />
                )}
              </div>
            </div>
          )}
        </div>

        {/* Sensors Section */}
        <div className="create-mobile-section admin-surface-card create-mobile-sensors">
          <button
            onClick={() => toggleSection("sensors")}

          >
            <div >
              <div >
                <FaMicrochip  />
              </div>
              <div >
                <h2 >Sensors</h2>
                <p >Add sensor information</p>
              </div>
            </div>
            {expandedSections.sensors ? <FaChevronDown /> : <FaChevronRight />}
          </button>

          {expandedSections.sensors && (
            <div >
              <textarea
                name="sensors"
                value={formData.smartphone.sensors}
                onChange={handleSmartphoneChange}
                placeholder="Enter sensors (comma-separated or JSON array)..."

                rows="4"
              />
              <p >
                Example: Fingerprint, Accelerometer, Gyroscope, Compass
              </p>
            </div>
          )}
        </div>

        <div className="create-mobile-section admin-surface-card create-mobile-news">
          <ProductNewsAssignments
            productLabel="mobile"
            selectedArticleIds={linkedArticleIds}
            onSelectedArticleIdsChange={setLinkedArticleIds}
          />
        </div>

        {/* Publish Toggle */}
        <div className="create-mobile-section admin-surface-card create-mobile-visibility">
          <div >
            <div >
              <div >
                <div

                >
                  <FaStar

                  />
                </div>
                <div >
                  <div >
                    Visibility
                  </div>
                  <div >
                    {publishEnabled
                      ? "Mobile will be published immediately"
                      : "Save as draft"}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setPublishEnabled(!publishEnabled)}
                className="admin-action-button"

              >
                {publishEnabled ? "Published" : "Draft"}
              </button>
            </div>
          </div>
        </div>

        {/* Form Actions */}
        <div className="create-mobile-section admin-surface-card create-mobile-form-actions">
          <button
            onClick={handleSubmit}
            disabled={isLoading}
            className="admin-action-button is-primary"

          >
            {isLoading ? (
              <>
                <FaSpinner  />
                <span>Creating...</span>
              </>
            ) : (
              <>
                <FaSave />
                <span>Create Mobile</span>
              </>
            )}
          </button>

          <button
            onClick={handlePreview}
            disabled={isLoading}
            className="admin-action-button"

          >
            <FaEye />
            <span>Preview</span>
          </button>

          <button
            onClick={() => window.history.back()}
            className="admin-action-button"

          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
};

export default CreateMobile;
