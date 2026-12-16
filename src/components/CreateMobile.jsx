import React, { useState, useEffect, useRef, createRef } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import Cookies from "js-cookie";
import { buildUrl } from "../api";
import {
  uploadSmartphoneImage,
  uploadToCloudinary,
} from "../config/cloudinary";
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
  getSmartphoneLifecycle,
  getSmartphoneRenderState,
  isUpcomingLaunchStage,
} from "../utils/smartphoneLifecycle";
import { saveProductNewsLinks } from "../utils/productNewsLinks";
import { buildMobileSubmitPayload } from "../utils/mobileEditorLogic";
import { formatImageSize, sumImageSizes } from "../utils/imageSize";
import {
  EditorSpecTabs,
  EditorStepper,
  MobileEditorHeader,
  MobileEditorToolsNav,
} from "./MobileEditorUi";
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
  const [pendingImageUploads, setPendingImageUploads] = useState([]);
  const pendingImageObjectUrlsRef = useRef(new Set());

  useEffect(
    () => () => {
      pendingImageObjectUrlsRef.current.forEach((url) =>
        URL.revokeObjectURL(url),
      );
    },
    [],
  );

  const [isLoading, setIsLoading] = useState(false);
  const [activeSpecTab, setActiveSpecTab] = useState("build_design");
  const [customSpecName, setCustomSpecName] = useState("");
  const [customSpecType, setCustomSpecType] = useState("string");
  const [newAiFeature, setNewAiFeature] = useState("");
  const [brandsList, setBrandsList] = useState([]);
  const [storesList, setStoresList] = useState([]);
  const [storeTargetVariant, setStoreTargetVariant] = useState(0);
  const [memoryOptions, setMemoryOptions] = useState({
    rams: [],
    storages: [],
  });
  const [publishEnabled, setPublishEnabled] = useState(false);
  const [linkedArticleIds, setLinkedArticleIds] = useState([]);
  const [seoTitle, setSeoTitle] = useState(null);
  const [seoSlug, setSeoSlug] = useState(null);
  const [seoDescription, setSeoDescription] = useState("");
  const [toasts, setToasts] = useState([]);
  const toastIdRef = useRef(0);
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
    const id = ++toastIdRef.current;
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
    "ai_features",
    "colors",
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

  const addCustomSpec = () => {
    const key = customSpecName.trim();
    if (!key) return;

    const currentSection = formData.smartphone[activeSpecTab] || {};
    if (Object.prototype.hasOwnProperty.call(currentSection, key)) {
      showToast("Duplicate field", "A specification with this name already exists.", "warning");
      return;
    }

    const defaults = {
      string: "",
      number: 0,
      boolean: false,
      object: {},
      array: [],
      null: null,
    };
    setSpecSection(activeSpecTab, {
      ...currentSection,
      [key]: defaults[customSpecType],
    });
    setCustomSpecName("");
  };

  const addAiFeature = () => {
    const feature = newAiFeature.trim();
    if (!feature) return;
    const currentSection = formData.smartphone[activeSpecTab] || {};
    const currentFeatures = Array.isArray(currentSection.ai_features)
      ? currentSection.ai_features
      : [];
    setSpecSection(activeSpecTab, {
      ...currentSection,
      ai_features: [...currentFeatures, feature],
    });
    setNewAiFeature("");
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

  const updateVariantField = (variantIndex, field, value) => {
    setFormData((prev) => ({
      ...prev,
      variants: prev.variants.map((variant, index) =>
        index === variantIndex ? { ...variant, [field]: value } : variant,
      ),
    }));
  };

  const updateStoreField = (variantIndex, storeIndex, field, value) => {
    setFormData((prev) => ({
      ...prev,
      variants: prev.variants.map((variant, index) =>
        index === variantIndex
          ? {
              ...variant,
              stores: (variant.stores || []).map((store, index) =>
                index === storeIndex ? { ...store, [field]: value } : store,
              ),
            }
          : variant,
      ),
    }));
  };

  const removeStoreFromVariant = (variantIndex, storeIndex) => {
    setFormData((prev) => ({
      ...prev,
      variants: prev.variants.map((variant, index) =>
        index === variantIndex
          ? {
              ...variant,
              stores: (variant.stores || []).filter(
                (_, index) => index !== storeIndex,
              ),
            }
          : variant,
      ),
    }));
  };

  // Handle image upload (uses central upload utility)

  const handleImageUpload = (files) => {
    if (!files || files.length === 0) return;
    let fileList = Array.from(files);
    const remainingSlots =
      10 - formData.images.length - pendingImageUploads.length;
    if (remainingSlots <= 0) {
      showToast("Image Limit Reached", "You can add up to 10 images.", "error");
      return;
    }
    if (fileList.length > remainingSlots) fileList = fileList.slice(0, remainingSlots);

    const pending = fileList.map((file) => {
      const previewUrl = URL.createObjectURL(file);
      pendingImageObjectUrlsRef.current.add(previewUrl);
      return { file, previewUrl };
    });
    setPendingImageUploads((previous) => [...previous, ...pending]);
    showToast(
      "Images Ready",
      "Images will upload into the product folder when you save the smartphone.",
      "info",
    );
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
    if (index < formData.images.length) {
      setFormData((prev) => ({
        ...prev,
        images: prev.images.filter((_, i) => i !== index),
      }));
    } else {
      const pendingIndex = index - formData.images.length;
      const removed = pendingImageUploads[pendingIndex];
      if (!removed) return;
      URL.revokeObjectURL(removed.previewUrl);
      pendingImageObjectUrlsRef.current.delete(removed.previewUrl);
      setPendingImageUploads((previous) =>
        previous.filter((_, i) => i !== pendingIndex),
      );
    }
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
      const imagesToUpload = [...pendingImageUploads];
      const savedImageUrls = Array.isArray(formData.images) ? formData.images : [];
      submitData.images = savedImageUrls;
      submitData.images_json = savedImageUrls;
      submitData.smartphone.images = savedImageUrls;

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
      const imageUploadErrors = [];
      const uploadedImageResults = [];
      if (imagesToUpload.length && !createdProductId) {
        imageUploadErrors.push(
          "The product was created, but its ID was missing, so images could not be uploaded.",
        );
      } else {
        for (const image of imagesToUpload) {
          try {
            const uploadedImage = await uploadSmartphoneImage(
              createdProductId,
              image.file,
            );
            uploadedImageResults.push({
              ...uploadedImage,
              file_name: image.file.name,
            });
          } catch (uploadError) {
            console.error("Smartphone image upload error:", uploadError);
            imageUploadErrors.push(
              `${image.file.name}: ${uploadError.message || "upload failed"}`,
            );
          }
        }
      }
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
        shouldPublish ? "Mobile published" : "Draft created",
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
      if (imageUploadErrors.length) {
        showToast(
          "Image Upload Incomplete",
          `The smartphone was created, but these images did not upload: ${imageUploadErrors.join("; ")}. Retry them from the product edit page.`,
          "error",
        );
      }
      if (uploadedImageResults.length) {
        const perImageSizes = uploadedImageResults
          .map((image) =>
            `${image.file_name || image.image_type}: app ${formatImageSize(image.source_size_bytes)}, Cloudinary ${formatImageSize(image.cloudinary_size_bytes)}`,
          )
          .join("; ");
        const sizeMismatchCount = uploadedImageResults.filter(
          (image) =>
            image.cloudinary_size_bytes != null &&
            Number(image.source_size_bytes) !==
              Number(image.cloudinary_size_bytes),
        ).length;
        showToast(
          "Image sizes",
          `${uploadedImageResults.length} image(s). App source total: ${formatImageSize(sumImageSizes(uploadedImageResults, "source_size_bytes"))}. Cloudinary stored total: ${formatImageSize(sumImageSizes(uploadedImageResults, "cloudinary_size_bytes"))}. Per image: ${perImageSizes}.${sizeMismatchCount ? ` ${sizeMismatchCount} image(s) differ in size.` : ""}`,
          "success",
        );
      }

      // Reset form
      pendingImageUploads.forEach(({ previewUrl }) => {
        URL.revokeObjectURL(previewUrl);
        pendingImageObjectUrlsRef.current.delete(previewUrl);
      });
      setPendingImageUploads([]);
      clearDraft();
      clearSmartphonePreviewSnapshot();
      setFormData(createInitialMobileFormData());
      setPublishEnabled(false);
      setLinkedArticleIds([]);
      setSeoTitle(null);
      setSeoSlug(null);
      setSeoDescription("");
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

  const listingName = formData.product.name.trim() || "New smartphone";
  const displayImages = [
    ...formData.images,
    ...pendingImageUploads.map((image) => image.previewUrl),
  ];
  const listingBrand = getSelectedBrandName() || "No brand selected";
  const seoTitleValue =
    seoTitle ??
    (formData.product.name.trim()
      ? `${formData.product.name.trim()} - Specifications and Price`
      : "");
  const seoSlugValue =
    seoSlug ??
    formData.product.name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
  const listingStatus =
    formatLaunchStageLabel(effectiveLaunchStatus) ||
    (isUpcomingDevice ? "Upcoming" : "Released");
  const hasCoreDetails = Boolean(
    formData.product.name.trim() &&
      formData.product.brand_id &&
      formData.smartphone.model.trim(),
  );
  const hasTechnicalSpecs = Boolean(
    formData.smartphone.display?.size ||
      formData.smartphone.performance?.processor ||
      formData.smartphone.camera?.rear_camera?.count,
  );
  const completionItems = [
    formData.product.name.trim(),
    formData.product.brand_id,
    formData.smartphone.model.trim(),
    formData.smartphone.launch_date,
    formData.smartphone.official_preorder_url,
    formData.images.length + pendingImageUploads.length > 0,
  ];
  const completionPercent = Math.round(
    (completionItems.filter(Boolean).length / completionItems.length) * 100,
  );
  const storeListings = formData.variants.flatMap((variant, variantIndex) =>
    (variant.stores || []).map((store, storeIndex) => ({
      store,
      variant,
      variantIndex,
      storeIndex,
    })),
  );
  const hasConfiguredVariant =
    formData.variants.length > 0 &&
    formData.variants.every((variant) => variant.ram && variant.storage);
  const hasValidRetailerUrl =
    storeListings.length > 0 &&
    storeListings.every(({ store }) => {
      try {
        const url = new URL(store.url);
        return url.protocol === "http:" || url.protocol === "https:";
      } catch {
        return false;
      }
    });
  const hasValidRetailerPrice =
    storeListings.length > 0 &&
    storeListings.every(({ store }) => Number(store.price) > 0);
  const priceValidation = [
    [hasConfiguredVariant, "Variants have storage and RAM"],
    [hasValidRetailerUrl, "Retailer URL is valid"],
    [hasValidRetailerPrice, "Price is in INR"],
    [Boolean(formData.smartphone.sale_status_override), "Availability is selected"],
  ];
  const activeAiFeatures = Array.isArray(
    formData.smartphone[activeSpecTab]?.ai_features,
  )
    ? formData.smartphone[activeSpecTab].ai_features
    : [];
  const hasSpecValue = (value) => {
    if (value === null || value === undefined || value === "") return false;
    if (Array.isArray(value)) return value.some(hasSpecValue);
    if (typeof value === "object") return Object.values(value).some(hasSpecValue);
    return true;
  };
  const specCoverage = [
    { key: "build_design", label: "Build & design" },
    { key: "display", label: "Display" },
    { key: "performance", label: "Performance" },
    { key: "camera", label: "Camera" },
  ].map(({ key, label }) => {
    const fields = Object.entries(formData.smartphone[key] || {}).filter(
      ([field]) => !["score", "ai_features", "colors"].includes(field),
    );
    const completed = fields.filter(([, value]) => hasSpecValue(value)).length;
    return {
      label,
      percent: fields.length ? Math.round((completed / fields.length) * 100) : 0,
    };
  });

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
        className={`create-mobile-toast create-mobile-toast--${type}`}
        role={type === "error" ? "alert" : "status"}
        aria-live={type === "error" ? "assertive" : "polite"}
        aria-atomic="true"
      >
        <span className="create-mobile-toast-icon" aria-hidden="true">
          {icon[type]}
        </span>
        <div className="create-mobile-toast-copy">
          <p className="create-mobile-toast-title">{toast.title}</p>
          <p className="create-mobile-toast-message">{toast.message}</p>
        </div>
        <button
          type="button"
          className="create-mobile-toast-close"
          onClick={() => removeToast(toast.id)}
          aria-label="Dismiss notification"
        >
          <FaTimesCircle aria-hidden="true" />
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
      <div className="create-mobile-custom-dropdown" ref={dropdownRef}>
        <button
          type="button"
          className="create-mobile-custom-dropdown-trigger"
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
          <div className="create-mobile-custom-dropdown-menu">
            {/* Search input */}
            {showSearch && (
              <div className="create-mobile-custom-dropdown-search">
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

            {/* Options list */}
            <div className="create-mobile-custom-dropdown-options">
              {filteredOptions.length > 0 ? (
                filteredOptions.map((option, idx) => (
                  <button
                    key={option[valueKey]}
                    type="button"
                    className="create-mobile-custom-dropdown-option"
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
                <div className="create-mobile-custom-dropdown-empty">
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
      <div className="create-mobile-date-picker" ref={datePickerRef}>
        <button
          type="button"
          className="create-mobile-date-trigger"
          onClick={() => setShowDatePicker(!showDatePicker)}

        >
          <div className="create-mobile-date-copy">
            <FaCalendar aria-hidden="true" />
            <div>
              <span className="create-mobile-date-value">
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
                <span className="create-mobile-date-weekday">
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
          <div className="create-mobile-date-popover">
            {/* Header */}
            <div className="create-mobile-date-header">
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
            <div className="create-mobile-date-calendar-heading">
              <button
                type="button"
                onClick={handlePrevMonth}

                title="Previous month"
              >
                <FaChevronDown  />
              </button>

              <div className="create-mobile-date-month-selects">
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

                title="Next month"
              >
                <FaChevronDown  />
              </button>
            </div>

            {/* Weekday Headers */}
            <div className="create-mobile-date-weekdays">
              {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => (
                <div key={day}>
                  {day}
                </div>
              ))}
            </div>

            {/* Calendar Grid */}
            <div className="create-mobile-date-days">
              {calendarDays.map((day, idx) => (
                <button
                  key={idx}
                  type="button"
                  className={day === selectedDate.day ? "is-selected" : ""}
                  onClick={() => handleDaySelect(day)}
                  disabled={!day}

                >
                  {day}
                </button>
              ))}
            </div>

            {/* Today & Action Buttons */}
            <div className="create-mobile-date-actions">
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
    <div className="mobile-editor-page create-mobile-page">
      {/* Toast Container */}
      {toasts.length > 0 &&
        createPortal(
          <div className="create-mobile-toasts">
            {toasts.map((toast) => (
              <Toast key={toast.id} toast={toast} />
            ))}
          </div>,
          document.body,
        )}

      <MobileEditorHeader
        title="Create smartphone"
        description="Add a new smartphone listing to the MobilesX catalogue."
        actions={
          <>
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
          </>
        }
      />

      <MobileEditorToolsNav navigate={navigate} activeTab="create" />
      <EditorStepper
        steps={[
          { id: "basic", label: "Basic info" },
          { id: "specs", label: "Specifications" },
          { id: "stores", label: "Stores & pricing" },
          { id: "publish", label: "SEO & publish" },
        ]}
        activeStep={activeCreateTab}
        onSelect={setActiveCreateTab}
        ariaLabel="Product creation steps"
      />

      <div className={`create-mobile-form-grid create-mobile-stage-${activeCreateTab}`}>
        <div className="create-mobile-basic-layout">
          <div className="create-mobile-primary-column">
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
                  Basic information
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

                    placeholder="e.g. vivo X500 Pro"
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
                    Model number *
                  </label>
                  <input
                    type="text"
                    name="model"
                    value={formData.smartphone.model}
                    onChange={handleSmartphoneChange}
                    required

                    placeholder="e.g. V2511"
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
              </div>
            </div>
          )}
        </div>

        <div className="create-mobile-lifecycle-stack">
          <section className="create-mobile-section admin-surface-card create-mobile-lifecycle">
            <header className="create-mobile-lifecycle-heading">
              <h2>Market lifecycle</h2>
              <p>Control visibility across the product lifecycle.</p>
            </header>
            <div className="create-mobile-lifecycle-fields">
              {[
                ["launch_status_override", "Launch status", LAUNCH_STATUS_OPTIONS],
                ["sale_status_override", "Sale status", SALE_STATUS_OPTIONS],
                ["store_stage_override", "Store stage", STORE_STAGE_OPTIONS],
                ["launch_date_type", "Launch date type", LAUNCH_DATE_TYPE_OPTIONS],
                ["price_confidence", "Price confidence", CONFIDENCE_OPTIONS],
                ["spec_confidence", "Specification confidence", SPEC_CONFIDENCE_OPTIONS],
              ].map(([name, label, options]) => (
                <label key={name}>
                  <span>{label}</span>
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
              <label className="create-mobile-expected-price">
                <span>Expected price (₹)</span>
                <input
                  type="number"
                  min="0"
                  name="expected_price"
                  value={formData.smartphone.expected_price || ""}
                  onChange={handleSmartphoneChange}
                  placeholder="Optional, e.g. 15999"
                />
                <small>Used only when no confirmed variant/store price exists.</small>
              </label>
            </div>
          </section>

          <section className="create-mobile-section admin-surface-card create-mobile-ai-summary">
            <div className="create-mobile-ai-summary-copy">
              <h2>AI summary</h2>
              <p>Optional automated product summary</p>
            </div>
            <label className="create-mobile-ai-summary-toggle">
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
                <strong>Create AI summary automatically</strong>
                <small>Generation runs in the background after saving.</small>
              </span>
            </label>
          </section>
        </div>
          </div>

          <div className="create-mobile-aside-column">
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
                  {formData.images.length + pendingImageUploads.length} images selected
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
              {displayImages.length > 0 && (
                <div className="create-mobile-image-gallery">
                  <div className="create-mobile-image-grid">
                    {displayImages.map((src, idx) => (
                      <article key={idx} className="create-mobile-image-item">
                        <div className="create-mobile-image-preview">
                          <img
                            src={src}
                            alt={`Product image ${idx + 1}`}
                            className="create-mobile-image-thumb"
                          />
                        </div>
                        {idx >= formData.images.length && (
                          <small className="create-mobile-image-size">
                            Selected file: {formatImageSize(
                              pendingImageUploads[idx - formData.images.length]?.file?.size,
                            )}
                          </small>
                        )}
                        <button
                          type="button"
                          className="create-mobile-image-remove"
                          onClick={() => removeImage(idx)}
                          aria-label={`Remove product image ${idx + 1}`}
                        >
                          ×
                        </button>
                      </article>
                    ))}
                  </div>
                </div>
              )}
              {pendingImageUploads.length > 0 && (
                <p className="create-mobile-image-total" aria-live="polite">
                  Selected-file total: {formatImageSize(sumImageSizes(
                    pendingImageUploads.map((image) => ({
                      source_size_bytes: image.file.size,
                    })),
                    "source_size_bytes",
                  ))}
                </p>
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
                    e.target.value = "";
                  }}
                  className="create-mobile-image-input"
                />
                <div className="create-mobile-dropzone-content admin-dropzone-content">
                  <FaCamera  />
                  <p >
                    {isLoading ? "Saving..." : "Choose product images"}
                  </p>
                  <p >
                    Images get unique random names automatically and upload when you save.
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="create-mobile-sidebar">
          <section className="create-mobile-section admin-surface-card create-mobile-visibility">
            <header className="create-mobile-preview-heading">
              <h2>Listing summary</h2>
              <p>Preview how this product will be managed</p>
            </header>
            <div className="create-mobile-listing-preview">
              {displayImages[0] ? (
                <img src={displayImages[0]} alt="" />
              ) : (
                <div className="create-mobile-phone-placeholder" aria-hidden="true">
                  <span />
                </div>
              )}
              <div className="create-mobile-listing-copy">
                <strong>{listingName}</strong>
                <span>
                  {displayImages[0]
                    ? formData.smartphone.model || listingBrand
                    : "No product image yet"}
                </span>
                <span className="create-mobile-listing-status">{listingStatus}</span>
              </div>
            </div>
            <div className="create-mobile-completion">
              <div>
                <span>Completion</span>
                <strong>{completionPercent}%</strong>
              </div>
              <div
                className="create-mobile-completion-track"
                role="progressbar"
                aria-label="Listing completion"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={completionPercent}
              >
                <span style={{ width: `${completionPercent}%` }} />
              </div>
            </div>
          </section>

          <section className="admin-surface-card create-mobile-price-validation">
            <header className="create-mobile-pricing-heading">
              <div>
                <h2>Price validation</h2>
                <p>Check listings before publishing</p>
              </div>
            </header>
            <ul>
              {priceValidation.map(([isValid, label]) => {
                const ValidationIcon = isValid ? FaCheckCircle : FaTimesCircle;
                return (
                  <li className={isValid ? "is-valid" : ""} key={label}>
                    <ValidationIcon aria-hidden="true" />
                    <span>{label}</span>
                  </li>
                );
              })}
            </ul>
          </section>

          <section className="create-mobile-section admin-surface-card create-mobile-spec-coverage">
            <header className="create-mobile-preview-heading">
              <h2>Specification coverage</h2>
              <p>Recommended minimum coverage</p>
            </header>
            <ul>
              {specCoverage.map(({ key, label, percent }) => (
                <li key={key}>
                  <div>
                    <span>{label}</span>
                    <strong>{percent}%</strong>
                  </div>
                  <div
                    className="create-mobile-coverage-track"
                    role="progressbar"
                    aria-label={`${label} coverage`}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={percent}
                  >
                    <span style={{ width: `${percent}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          </section>

          <section className="create-mobile-section admin-surface-card create-mobile-checklist">
            <header className="create-mobile-preview-heading">
              <h2>SEO checklist</h2>
              <p>Recommended details before publishing.</p>
            </header>
            <ul>
              {[
                [Boolean(seoTitleValue.trim()), "SEO title added"],
                [Boolean(seoSlugValue.trim()), "Readable URL slug"],
                [Boolean(seoDescription.trim()), "Meta description added"],
                [linkedArticleIds.length > 0, "Linked news articles"],
                [hasCoreDetails && hasTechnicalSpecs, "Product details reviewed"],
              ].map(([isComplete, label]) => {
                const ChecklistIcon = isComplete ? FaCheckCircle : FaTimesCircle;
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
          </section>
        </div>
          </div>
        </div>

        <div className="create-mobile-spec-primary-column">
        {/* Colors Section with name and color picker */}
        <div className="create-mobile-section admin-surface-card create-mobile-colors">
          <div className="create-mobile-colors-heading">
            <button
              type="button"
              className="create-mobile-colors-toggle"
              onClick={() => toggleSection("colors")}
              aria-expanded={expandedSections.colors}
            >
              <span>
                <strong>Product colours</strong>
                <small>Add every official colour variant available for this device</small>
              </span>
              {expandedSections.colors ? <FaChevronDown /> : <FaChevronRight />}
            </button>
            <button
              type="button"
              className="admin-action-button create-mobile-add-color"
              onClick={addColor}
            >
              <FaPlus aria-hidden="true" />
              <span>Add colour</span>
            </button>
          </div>

          {expandedSections.colors && (
            <div className="create-mobile-colors-content">
              {formData.smartphone.colors.length === 0 && (
                <p className="create-mobile-colors-empty">No colours added yet</p>
              )}

              {formData.smartphone.colors.map((color, index) => (
                <div
                  key={index}
                  className="create-mobile-color-item"
                >
                  <div className="create-mobile-color-item-heading">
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
                      <FaTrash aria-hidden="true" />
                    </button>
                  </div>

                  <div className="create-mobile-color-fields">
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

        <section className="admin-surface-card create-mobile-pricing-variants">
          <header className="create-mobile-pricing-heading">
            <div>
              <h2>Variants &amp; pricing</h2>
              <p>Add RAM/storage configurations and set base prices</p>
            </div>
            <button
              type="button"
              className="admin-action-button is-primary"
              onClick={addVariant}
            >
              <FaPlus aria-hidden="true" />
              <span>Add variant</span>
            </button>
          </header>
          {formData.variants.length === 0 ? (
            <p className="create-mobile-pricing-empty">No variants added yet</p>
          ) : (
            <div className="create-mobile-variant-list">
              {formData.variants.map((variant, index) => (
                <article className="create-mobile-variant-card" key={`variant-${index}`}>
                  <header>
                    <strong>Variant #{index + 1}</strong>
                    <button
                      type="button"
                      className="create-mobile-pricing-remove"
                      onClick={() =>
                        setFormData((previous) => ({
                          ...previous,
                          variants: previous.variants.filter(
                            (_, variantIndex) => variantIndex !== index,
                          ),
                        }))
                      }
                      aria-label={`Remove variant ${index + 1}`}
                    >
                      <FaTrash aria-hidden="true" />
                    </button>
                  </header>
                  <div className="create-mobile-variant-fields">
                    <label>
                      <span>RAM</span>
                      <select
                        value={variant.ram || ""}
                        onChange={(event) =>
                          updateVariantField(index, "ram", event.target.value)
                        }
                      >
                        <option value="">Select RAM</option>
                        {(memoryOptions.rams || []).map((option) => (
                          <option key={option.id || option.name} value={option.name}>
                            {option.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      <span>Storage</span>
                      <select
                        value={variant.storage || ""}
                        onChange={(event) =>
                          updateVariantField(index, "storage", event.target.value)
                        }
                      >
                        <option value="">Select storage</option>
                        {(memoryOptions.storages || []).map((option) => (
                          <option key={option.id || option.name} value={option.name}>
                            {option.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      <span>Base price (₹)</span>
                      <input
                        type="number"
                        min="0"
                        value={variant.base_price || ""}
                        onChange={(event) =>
                          updateVariantField(index, "base_price", event.target.value)
                        }
                        placeholder="e.g., 79999"
                      />
                    </label>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        <section className="admin-surface-card create-mobile-store-listings">
          <header className="create-mobile-pricing-heading">
            <div>
              <h2>Store listings</h2>
              <p>Link retailer prices and availability to a product variant</p>
            </div>
            <div className="create-mobile-store-listing-actions">
              {formData.variants.length > 1 && (
                <label>
                  <span className="sr-only">Variant for new store listing</span>
                  <select
                    value={Math.min(storeTargetVariant, formData.variants.length - 1)}
                    onChange={(event) =>
                      setStoreTargetVariant(Number(event.target.value))
                    }
                    aria-label="Variant for new store listing"
                  >
                    {formData.variants.map((variant, index) => (
                      <option key={`store-variant-${index}`} value={index}>
                        {variant.ram || "RAM"} / {variant.storage || "Storage"}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <button
                type="button"
                className="admin-action-button"
                onClick={() =>
                  formData.variants.length > 0 &&
                  addStoreToVariant(
                    Math.min(storeTargetVariant, formData.variants.length - 1),
                  )
                }
                disabled={formData.variants.length === 0}
              >
                <FaPlus aria-hidden="true" />
                <span>Add store</span>
              </button>
            </div>
          </header>

          {storeListings.length === 0 ? (
            <p className="create-mobile-pricing-empty">
              {formData.variants.length
                ? "No store listings yet. Add a retailer to show its price and product URL."
                : "Add a variant before creating store listings."}
            </p>
          ) : (
            <>
              <div className="create-mobile-store-table-header" aria-hidden="true">
                <span>Store</span>
                <span>Variant</span>
                <span>Price</span>
                <span>Product URL</span>
                <span>Status</span>
              </div>
              <div className="create-mobile-store-list">
                {storeListings.map(
                  ({ store, variant, variantIndex, storeIndex }) => {
                    const rowKey = `${variantIndex}-${storeIndex}`;
                    const listingStatus = store.price
                      ? formData.smartphone.sale_status_override === "preorder"
                        ? "Preorder"
                        : "In stock"
                      : "Price needed";
                    return (
                      <article className="create-mobile-store-row" key={rowKey}>
                        <label className="create-mobile-store-name">
                          <span>Store</span>
                          <CustomDropdown
                            value={store.store_name || ""}
                            placeholder="Select store"
                            isOpen={showStoreDropdown[rowKey] || false}
                            setIsOpen={(value) =>
                              setShowStoreDropdown((previous) => ({
                                ...previous,
                                [rowKey]: value,
                              }))
                            }
                            searchValue={storeSearch[rowKey] || ""}
                            setSearchValue={(value) =>
                              setStoreSearch((previous) => ({
                                ...previous,
                                [rowKey]: value,
                              }))
                            }
                            filteredOptions={storesList.filter((option) =>
                              option.name
                                .toLowerCase()
                                .includes((storeSearch[rowKey] || "").toLowerCase()),
                            )}
                            onSelect={(option) => {
                              updateStoreField(
                                variantIndex,
                                storeIndex,
                                "store_name",
                                option.name,
                              );
                              setShowStoreDropdown((previous) => ({
                                ...previous,
                                [rowKey]: false,
                              }));
                            }}
                            selectedLabel={
                              storesList.find(
                                (option) => option.name === store.store_name,
                              )?.name || ""
                            }
                            dropdownRef={
                              storeDropdownRefs.current[rowKey] ||
                              (storeDropdownRefs.current[rowKey] = createRef())
                            }
                            type="store"
                            showSearch
                          />
                        </label>
                        <div className="create-mobile-store-variant">
                          <span>Variant</span>
                          <strong>
                            {variant.ram || "RAM"} / {variant.storage || "Storage"}
                          </strong>
                        </div>
                        <label className="create-mobile-store-price">
                          <span>Price (₹)</span>
                          <input
                            type="number"
                            min="0"
                            value={store.price || ""}
                            onChange={(event) =>
                              updateStoreField(
                                variantIndex,
                                storeIndex,
                                "price",
                                event.target.value,
                              )
                            }
                            placeholder="Retail price"
                          />
                        </label>
                        <label className="create-mobile-store-url">
                          <span>Product URL</span>
                          <input
                            type="url"
                            value={store.url || ""}
                            onChange={(event) =>
                              updateStoreField(
                                variantIndex,
                                storeIndex,
                                "url",
                                event.target.value,
                              )
                            }
                            placeholder="https://retailer.com/product"
                          />
                        </label>
                        <div className="create-mobile-store-status-cell">
                          <span>Status</span>
                          <strong
                            className={`create-mobile-store-status${
                              listingStatus === "Price needed"
                                ? " is-pending"
                                : listingStatus === "Preorder"
                                  ? " is-preorder"
                                  : ""
                            }`}
                          >
                            {listingStatus}
                          </strong>
                          <button
                            type="button"
                            className="create-mobile-pricing-remove"
                            onClick={() =>
                              removeStoreFromVariant(variantIndex, storeIndex)
                            }
                            aria-label={`Remove ${store.store_name || "store"} listing`}
                          >
                            <FaTrash aria-hidden="true" />
                          </button>
                        </div>
                        <details className="create-mobile-store-extra">
                          <summary>More pricing details</summary>
                          <div>
                            <label>
                              <span>Discount (%)</span>
                              <input
                                type="number"
                                min="0"
                                max="100"
                                value={store.discount || ""}
                                onChange={(event) =>
                                  updateStoreField(
                                    variantIndex,
                                    storeIndex,
                                    "discount",
                                    event.target.value,
                                  )
                                }
                              />
                            </label>
                            <label>
                              <span>Special offers</span>
                              <input
                                type="text"
                                value={store.offers || ""}
                                onChange={(event) =>
                                  updateStoreField(
                                    variantIndex,
                                    storeIndex,
                                    "offers",
                                    event.target.value,
                                  )
                                }
                              />
                            </label>
                            <label>
                              <span>Offer text</span>
                              <input
                                type="text"
                                value={store.offer_text || ""}
                                onChange={(event) =>
                                  updateStoreField(
                                    variantIndex,
                                    storeIndex,
                                    "offer_text",
                                    event.target.value,
                                  )
                                }
                              />
                            </label>
                            <label>
                              <span>Sale start date</span>
                              <input
                                type="date"
                                value={store.sale_start_date || ""}
                                onChange={(event) =>
                                  updateStoreField(
                                    variantIndex,
                                    storeIndex,
                                    "sale_start_date",
                                    event.target.value,
                                  )
                                }
                              />
                            </label>
                          </div>
                        </details>
                      </article>
                    );
                  },
                )}
              </div>
            </>
          )}
        </section>

        {/* Specifications Section with updated connectivity fields */}
        <div className="create-mobile-section admin-surface-card create-mobile-specs">
          <button
            type="button"
            className="create-mobile-section-toggle"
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
                  Choose a category and add specification values
                </p>
              </div>
            </div>
            {expandedSections.specs ? <FaChevronDown /> : <FaChevronRight />}
          </button>

          {expandedSections.specs && (
            <div className="create-mobile-section-content create-mobile-specs-content">
              <EditorSpecTabs
                tabs={specTabs}
                activeTab={activeSpecTab}
                onSelect={setActiveSpecTab}
              />

              {/* Specification Fields */}
              <div className="create-mobile-spec-fields mobile-editor-spec-fields">
                {/* Foldable toggle - device level */}
                <div className="create-mobile-foldable-control">
                  <label>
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
                    <span>Foldable device</span>
                  </label>
                </div>
                {activeSpecTab === "connectivity" && (
                  <div className="create-mobile-sim-note">
                    <div>
                      <FaSimCard aria-hidden="true" />
                      <span>
                        Enter SIM details like SIM type, slots, eSIM support,
                        etc.
                      </span>
                    </div>
                  </div>
                )}

                {formData.smartphone.is_foldable ? (
                  <div className="create-mobile-foldable-groups">
                    <div className="create-mobile-foldable-group">
                      <h4>Fold</h4>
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

                    <div className="create-mobile-foldable-group">
                      <h4>Flip</h4>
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
                  <div className="create-mobile-dynamic-form">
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
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        <section className="create-mobile-section admin-surface-card create-mobile-custom-specifications">
          <header className="create-mobile-preview-heading">
            <h2>Custom specifications</h2>
            <p>Add a field when a device has a specification not listed above</p>
          </header>
          <div className="create-mobile-custom-spec-fields">
            <label>
              <span>Field name</span>
              <input
                type="text"
                value={customSpecName}
                onChange={(event) => setCustomSpecName(event.target.value)}
                placeholder="e.g. Satellite connectivity"
              />
            </label>
            <label>
              <span>Value type</span>
              <select
                value={customSpecType}
                onChange={(event) => setCustomSpecType(event.target.value)}
              >
                <option value="string">Text</option>
                <option value="number">Number</option>
                <option value="boolean">Toggle</option>
                <option value="object">Group</option>
                <option value="array">List</option>
                <option value="null">Null</option>
              </select>
            </label>
            <button
              type="button"
              className="admin-action-button is-primary"
              onClick={addCustomSpec}
              disabled={!customSpecName.trim()}
            >
              <FaPlus aria-hidden="true" />
              <span>Add field</span>
            </button>
          </div>
        </section>

        <section className="create-mobile-section admin-surface-card create-mobile-ai-features">
          <header className="create-mobile-preview-heading">
            <h2>AI features</h2>
            <p>Manage ordered feature highlights shown on the product page</p>
          </header>
          <div className="create-mobile-ai-feature-content">
            {activeAiFeatures.length > 0 && (
              <ul>
                {activeAiFeatures.map((feature, index) => (
                  <li key={`${feature}-${index}`}>
                    <span>{feature}</span>
                    <button
                      type="button"
                      className="create-mobile-feature-remove"
                      onClick={() =>
                        setSpecSection(activeSpecTab, {
                          ...(formData.smartphone[activeSpecTab] || {}),
                          ai_features: activeAiFeatures.filter(
                            (_, featureIndex) => featureIndex !== index,
                          ),
                        })
                      }
                      aria-label={`Remove ${feature}`}
                    >
                      <FaTimes aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <label>
              <span>Feature item</span>
              <div className="create-mobile-feature-input-row">
                <input
                  type="text"
                  value={newAiFeature}
                  onChange={(event) => setNewAiFeature(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault();
                      addAiFeature();
                    }
                  }}
                  placeholder="e.g. AI Unblur"
                />
                <button
                  type="button"
                  className="create-mobile-add-feature"
                  onClick={addAiFeature}
                  disabled={!newAiFeature.trim()}
                >
                  <FaPlus aria-hidden="true" />
                  <span>Add feature</span>
                </button>
              </div>
            </label>
          </div>
        </section>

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
                <h2 >Sensors &amp; additional details</h2>
                <p >Add sensor information or structured text</p>
              </div>
            </div>
            {expandedSections.sensors ? <FaChevronDown /> : <FaChevronRight />}
          </button>

          {expandedSections.sensors && (
            <div className="create-mobile-section-content create-mobile-sensors-content">
              <label htmlFor="create-mobile-sensors">Sensors</label>
              <input
                id="create-mobile-sensors"
                name="sensors"
                value={formData.smartphone.sensors}
                onChange={handleSmartphoneChange}
                placeholder="e.g., Accelerometer, Gyroscope, Compass"
              />
            </div>
          )}
        </div>
        </div>

        <section className="create-mobile-section admin-surface-card create-mobile-seo">
          <header className="create-mobile-publish-heading">
            <h2>SEO details</h2>
            <p>Improve search visibility for this product page.</p>
          </header>
          <div className="create-mobile-seo-fields">
            <label>
              <span>SEO title</span>
              <input
                type="text"
                maxLength={60}
                value={seoTitleValue}
                onChange={(event) => setSeoTitle(event.target.value)}
                placeholder="Add a title for search results"
              />
              <small>{seoTitleValue.length} / 60 characters</small>
            </label>
            <label>
              <span>URL slug</span>
              <input
                type="text"
                value={seoSlugValue}
                onChange={(event) => setSeoSlug(event.target.value)}
                placeholder="product-url-slug"
              />
              <small>Used in the product page URL.</small>
            </label>
            <label className="create-mobile-seo-description">
              <span>Meta description</span>
              <textarea
                maxLength={160}
                rows={3}
                value={seoDescription}
                onChange={(event) => setSeoDescription(event.target.value)}
                placeholder="Summarize the product in a sentence for search results."
              />
              <small>{seoDescription.length} / 160 characters</small>
            </label>
          </div>
        </section>

        <div className="create-mobile-section admin-surface-card create-mobile-news">
          <ProductNewsAssignments
            productLabel="mobile"
            selectedArticleIds={linkedArticleIds}
            onSelectedArticleIdsChange={setLinkedArticleIds}
          />
        </div>

        <section className="create-mobile-section admin-surface-card create-mobile-publish-settings">
          <header className="create-mobile-publish-heading">
            <h2>Publishing settings</h2>
            <p>Choose catalogue visibility.</p>
          </header>
          <label>
            <span>Visibility</span>
            <select
              value={publishEnabled ? "published" : "draft"}
              onChange={(event) =>
                setPublishEnabled(event.target.value === "published")
              }
            >
              <option value="draft">Draft</option>
              <option value="published">Publish immediately</option>
            </select>
            <small>
              {publishEnabled
                ? "This smartphone will be visible in the catalogue after creation."
                : "Save as a draft and publish when the listing is ready."}
            </small>
          </label>
        </section>

        {/* Form Actions */}
        <div className="create-mobile-section admin-surface-card create-mobile-form-actions">
          <button
            type="button"
            onClick={() => window.history.back()}
            className="admin-action-button create-mobile-cancel-action"
          >
            Cancel
          </button>

          <button
            type="button"
            onClick={() =>
              handleSubmit({ preventDefault() {} }, { publishEnabled: false })
            }
            disabled={isLoading}
            className="admin-action-button create-mobile-save-action"
          >
            Save draft
          </button>

          <button
            type="button"
            onClick={() =>
              activeCreateTab === "publish"
                ? handleSubmit({ preventDefault() {} })
                : continueCreateStep()
            }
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
                {activeCreateTab === "publish" ? <FaSave /> : <FaChevronRight />}
                <span>
                  {activeCreateTab === "publish" ? "Create smartphone" : "Continue"}
                </span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handlePreview}
            disabled={isLoading}
            className="admin-action-button create-mobile-preview-action"
          >
            <FaEye />
            <span>Preview</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default CreateMobile;
