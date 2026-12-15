// components/CreateHomeAppliance.js
import React, { useState, useEffect, useRef, createRef } from "react";
import Cookies from "js-cookie";
import { buildUrl } from "../api";
import {
  uploadToCloudinary,
  uploadTvImage,
} from "../config/cloudinary";
import useFormDraft from "../hooks/useFormDraft";
import { saveProductNewsLinks } from "../utils/productNewsLinks";
import { formatImageSize, sumImageSizes } from "../utils/imageSize";
import ProductNewsAssignments from "./ProductNewsAssignments";
import "./CreateAppliance.css";
import {
  FaSave,
  FaTimes,
  FaUpload,
  FaPlus,
  FaSpinner,
  FaCamera,
  FaTrash,
  FaCheckCircle,
  FaExclamationCircle,
  FaInfoCircle,
  FaTimesCircle,
  FaChevronDown,
  FaChevronRight,
  FaStar,
  FaHome,
  FaTv,
  FaSnowflake,
  FaTemperatureHigh,
  FaBlender,
  FaFan,
  FaWater,
  FaBox,
  FaShieldAlt,
  FaBolt,
  FaWeightHanging,
  FaRuler,
  FaTag,
  FaIndustry,
  FaSearch,
  FaCalendar,
} from "react-icons/fa";

const createInitialApplianceFormData = () => ({
  product: {
    name: "",
    brand_id: "",
  },
  home_appliance: {
    appliance_type: "television",
    model_number: "",
    release_year: new Date().getFullYear(),
    release_date: "",
    country_of_origin: "",
    specifications: {},
    features: [],
    performance: {},
    physical_details: {},
    warranty: {},
  },
  images: [],
  variants: [],
});

const CREATE_STEPS = [
  "Basic info",
  "Display & features",
  "Stores & pricing",
  "SEO & publish",
];

const CreateHomeAppliance = () => {
  const [formData, setFormData] = useState(createInitialApplianceFormData);

  const [isLoading, setIsLoading] = useState(false);
  const [activeStep, setActiveStep] = useState(1);
  const [activeSpecTab, setActiveSpecTab] = useState("specifications");
  const [customJsonFields, setCustomJsonFields] = useState({});
  const [brandsList, setBrandsList] = useState([]);
  const [applianceOptions, setApplianceOptions] = useState([]);
  const [storesList, setStoresList] = useState([]);
  const [memoryOptions, setMemoryOptions] = useState({
    rams: [],
    storages: [],
  });
  const [publishEnabled, setPublishEnabled] = useState(false);
  const [linkedArticleIds, setLinkedArticleIds] = useState([]);
  const [imageUploadType, setImageUploadType] = useState("front");
  const [pendingImageUploads, setPendingImageUploads] = useState([]);
  const pendingImageObjectUrlsRef = useRef(new Set());
  const [toasts, setToasts] = useState([]);
  const [expandedSections, setExpandedSections] = useState({
    basic: true,
    images: true,
    features: true,
    variants: true,
    specs: true,
    performance: true,
    physical: true,
    warranty: true,
  });

  // Custom dropdown states
  const [showBrandDropdown, setShowBrandDropdown] = useState(false);
  const [showApplianceDropdown, setShowApplianceDropdown] = useState(false);
  const [showYearDropdown, setShowYearDropdown] = useState(false);
  const [brandSearch, setBrandSearch] = useState("");
  const [applianceSearch, setApplianceSearch] = useState("");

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

  // Date picker state for year selection
  const [selectedDate, setSelectedDate] = useState({
    year: new Date().getFullYear(),
    month: 0,
    day: 1,
  });

  // Refs for dropdown closing
  const brandDropdownRef = useRef(null);
  const applianceDropdownRef = useRef(null);
  const yearDropdownRef = useRef(null);

  const { clearDraft } = useFormDraft({
    draftKey: "hooks-admin:create-tv:draft",
    value: formData,
    setValue: setFormData,
  });

  // Television catalog type
  const applianceTypes = [
    { value: "television", label: "Television", icon: FaTv },
  ];

  // Generate years for dropdown (2000 to current year + 1)
  const generateYears = () => {
    const currentYear = new Date().getFullYear();
    const years = [];
    for (let year = 2000; year <= currentYear + 1; year++) {
      years.push(year);
    }
    return years.reverse();
  };

  const yearsList = generateYears();

  const tvSectionKeys = [
    "key_specs_json",
    "basic_info_json",
    "display_json",
    "video_engine_json",
    "audio_json",
    "smart_tv_json",
    "connectivity_json",
    "ports_json",
    "power_json",
    "gaming_json",
    "physical_json",
    "product_details_json",
    "in_the_box_json",
    "warranty_json",
    "storage_json",
  ];

  const parseMaybeJsonValue = (value) => {
    if (value === null || value === undefined) return null;
    if (typeof value !== "string") return value;
    const trimmed = value.trim();
    if (!trimmed) return null;
    if (trimmed === "true") return true;
    if (trimmed === "false") return false;
    if (/^-?\d+(\.\d+)?$/.test(trimmed)) return Number(trimmed);
    const isJsonLike =
      (trimmed.startsWith("{") && trimmed.endsWith("}")) ||
      (trimmed.startsWith("[") && trimmed.endsWith("]"));
    if (isJsonLike) {
      try {
        return JSON.parse(trimmed);
      } catch {
        return value;
      }
    }
    return value;
  };

  const sectionFromFormInputs = (section = {}) => {
    const normalized = {};
    Object.entries(section || {}).forEach(([key, value]) => {
      const parsed = parseMaybeJsonValue(value);
      if (parsed !== null && parsed !== undefined && parsed !== "") {
        const path = key.split(".");
        let target = normalized;
        path.forEach((part, index) => {
          if (index === path.length - 1) {
            target[part] = parsed;
          } else {
            target[part] = target[part] || {};
            target = target[part];
          }
        });
      }
    });
    return normalized;
  };

  // Helper function to get days in month
  const getDaysInMonth = (year, month) => {
    return new Date(year, month + 1, 0).getDate();
  };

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

  // Fetch online stores and ram/storage options for dropdowns
  useEffect(() => {
    const fetchAuxiliary = async () => {
      try {
        const token = Cookies.get("authToken");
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

  // Close dropdowns when clicking outside
  // Initialize date from form data
  useEffect(() => {
    if (formData.home_appliance.release_date) {
      const d = new Date(formData.home_appliance.release_date);
      setSelectedDate({
        year: d.getFullYear(),
        month: d.getMonth(),
        day: d.getDate(),
      });
    }
  }, [formData.home_appliance.release_date]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (
        brandDropdownRef.current &&
        !brandDropdownRef.current.contains(event.target)
      ) {
        setShowBrandDropdown(false);
      }
      if (
        applianceDropdownRef.current &&
        !applianceDropdownRef.current.contains(event.target)
      ) {
        setShowApplianceDropdown(false);
      }
      if (
        yearDropdownRef.current &&
        !yearDropdownRef.current.contains(event.target)
      ) {
        setShowYearDropdown(false);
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

  // Filter appliance types based on search (use API-backed options when available)
  const filteredApplianceTypes = (
    applianceOptions && applianceOptions.length
      ? applianceOptions
      : applianceTypes.map((a) => ({
          value: a.value,
          label: a.label,
          icon: a.icon,
        }))
  ).filter((appliance) =>
    appliance.label.toLowerCase().includes(applianceSearch.toLowerCase()),
  );

  // Fetch appliance categories from API (use auth token)
  useEffect(() => {
    const fetchApplianceCategories = async () => {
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
              pt === "tv" ||
              pt === "television" ||
              pt === "appliance" ||
              pt === "home_appliance" ||
              pt === "home-appliance" ||
              pt.includes("appliance")
            );
          })
          .map((r) => ({
            value: r.name || r.value || `cat_${r.id}`,
            label: r.name || r.title || r.value || `TV ${r.id}`,
          }));

        if (opts.length) setApplianceOptions(opts);
      } catch (err) {
        console.error("Failed to fetch appliance categories:", err);
      }
    };
    fetchApplianceCategories();
  }, []);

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

  // Handle home appliance field changes
  const handleApplianceChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      home_appliance: {
        ...prev.home_appliance,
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
      home_appliance: {
        ...prev.home_appliance,
        brand: brand.name,
      },
    }));
    setShowBrandDropdown(false);
    setBrandSearch("");
  };

  // Handle appliance type selection
  const handleApplianceSelect = (appliance) => {
    setFormData((prev) => ({
      ...prev,
      home_appliance: {
        ...prev.home_appliance,
        appliance_type: appliance.value,
      },
    }));
    setShowApplianceDropdown(false);
    setApplianceSearch("");
  };

  // Handle JSONB object changes
  const handleJsonbChange = (field, key, value) => {
    setFormData((prev) => ({
      ...prev,
      home_appliance: {
        ...prev.home_appliance,
        [field]: {
          ...prev.home_appliance[field],
          [key]: value,
        },
      },
    }));
  };

  const handleBasePriceChange = (value) => {
    setFormData((previous) => {
      const variants = [...(previous.variants || [])];
      if (!variants.length && value !== "") {
        variants.push({
          screen_size: "",
          variant_key: "",
          base_price: value,
          images: [],
          stores: [],
        });
      } else if (variants.length) {
        variants[0] = { ...variants[0], base_price: value };
      }
      return { ...previous, variants };
    });
  };

  // Add feature
  const addFeature = () => {
    setFormData((prev) => ({
      ...prev,
      home_appliance: {
        ...prev.home_appliance,
        features: [...prev.home_appliance.features, ""],
      },
    }));
    showToast("Feature Added", "New feature added", "success");
  };

  // Add variant
  const addVariant = () => {
    setFormData((prev) => ({
      ...prev,
      variants: [
        ...prev.variants,
        {
          screen_size: "",
          variant_key: "",
          base_price: "",
          images: [],
          stores: [],
        },
      ],
    }));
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
            delivery_info: "",
          },
        ],
      };
      return { ...prev, variants: updatedVariants };
    });
    showToast("Store Added", "New store added to variant", "success");
  };

  // Handle image upload
  const handleImageUpload = (files) => {
    if (!files || files.length === 0) return;
    let fileList = Array.from(files);
    if (imageUploadType !== "gallery" && fileList.length > 1) {
      fileList = fileList.slice(0, 1);
      showToast(
        "One Image Per Type",
        "Front, back, and display types accept one image each.",
        "info",
      );
    }
    const remainingSlots =
      10 - formData.images.length - pendingImageUploads.length;
    if (remainingSlots <= 0) {
      showToast("Image Limit Reached", "You can add up to 10 images.", "error");
      return;
    }
    if (fileList.length > remainingSlots) {
      fileList = fileList.slice(0, remainingSlots);
    }
    const pending = fileList.map((file) => {
      const previewUrl = URL.createObjectURL(file);
      pendingImageObjectUrlsRef.current.add(previewUrl);
      return { file, imageType: imageUploadType, previewUrl };
    });
    setPendingImageUploads((previous) => [...previous, ...pending]);
    showToast(
      "Images Ready",
      "Images will upload into the TV folder when you save.",
      "info",
    );
  };

  const handleVariantImageUpload = async (variantIndex, files) => {
    if (!files || files.length === 0) return;
    const fileList = Array.from(files);
    setIsLoading(true);
    try {
      const uploadedImages = [];
      for (const file of fileList) {
        const data = await uploadToCloudinary(file, "appliances");
        if (data && data.secure_url) uploadedImages.push(data.secure_url);
      }

      setFormData((prev) => {
        const updatedVariants = [...(prev.variants || [])];
        const target = updatedVariants[variantIndex] || {};
        const existingImages = Array.isArray(target.images)
          ? target.images
          : [];
        updatedVariants[variantIndex] = {
          ...target,
          images: [...existingImages, ...uploadedImages],
        };
        return { ...prev, variants: updatedVariants };
      });
      showToast(
        "Upload Successful",
        `${uploadedImages.length} variant image(s) uploaded`,
        "success",
      );
    } catch (error) {
      console.error("Variant image upload error:", error);
      showToast(
        "Upload Failed",
        error.message || "Error uploading variant images",
        "error",
      );
    } finally {
      setIsLoading(false);
    }
  };

  const removeVariantImage = (variantIndex, imageIndex) => {
    setFormData((prev) => {
      const updatedVariants = [...(prev.variants || [])];
      const target = updatedVariants[variantIndex] || {};
      const existingImages = Array.isArray(target.images) ? target.images : [];
      updatedVariants[variantIndex] = {
        ...target,
        images: existingImages.filter((_, idx) => idx !== imageIndex),
      };
      return { ...prev, variants: updatedVariants };
    });
    showToast("Image Removed", "Variant image removed successfully", "info");
  };

  // Remove image
  const removeImage = (index) => {
    setFormData((prev) => ({
      ...prev,
      images: prev.images.filter((_, i) => i !== index),
    }));
    showToast("Image Removed", "Image removed successfully", "info");
  };

  // Get appliance icon based on type
  const getApplianceIcon = (type) => {
    const appliance = applianceTypes.find((app) => app.value === type);
    return appliance ? appliance.icon : FaHome;
  };

  // Get selected brand name
  const getSelectedBrandName = () => {
    const selectedBrand = brandsList.find(
      (brand) => brand.id === Number(formData.product.brand_id),
    );
    return selectedBrand ? selectedBrand.name : "";
  };

  // Get selected appliance label
  const getSelectedApplianceLabel = () => {
    const selectedAppliance = applianceTypes.find(
      (app) => app.value === formData.home_appliance.appliance_type,
    );
    return selectedAppliance ? selectedAppliance.label : "";
  };

  // Specification tabs for home appliances
  const specTabs = [
    { id: "specifications", label: "Specifications", icon: FaBox },
    { id: "performance", label: "Performance", icon: FaBolt },
    { id: "physical_details", label: "Physical Details", icon: FaRuler },
    { id: "warranty", label: "Warranty", icon: FaShieldAlt },
  ];

  // Get default fields for each specification category based on appliance type
  const getDefaultFields = (category) => {
    const { appliance_type } = formData.home_appliance;

    // Common fields for all appliances
    const commonSpecs = [
      "capacity",
      "type",
      "color",
      "material",
      "control_type",
    ];
    const commonPerformance = [
      "energy_rating",
      "power_consumption",
      "noise_level",
    ];
    const commonPhysical = [
      "width",
      "height",
      "depth",
      "weight",
      "installation_type",
    ];
    const commonWarranty = ["product", "installation", "extended_warranty"];

    // Appliance-specific fields
    const applianceSpecificFields = {
      washing_machine: {
        specifications: [
          ...commonSpecs,
          "wash_programs",
          "motor_type",
          "spin_speed",
          "water_level",
        ],
        performance: [
          ...commonPerformance,
          "water_consumption",
          "wash_technology",
          "dry_function",
        ],
      },
      refrigerator: {
        specifications: [
          ...commonSpecs,
          "cooling_system",
          "star_rating",
          "defrost_system",
          "shelves",
        ],
        performance: [
          ...commonPerformance,
          "refrigerant_type",
          "temperature_range",
          "fast_cooling",
        ],
      },
      air_conditioner: {
        specifications: [
          ...commonSpecs,
          "tonnage",
          "cooling_capacity",
          "type",
          "remote_control",
        ],
        performance: [
          ...commonPerformance,
          "iseer_rating",
          "cooling_power",
          "air_flow",
        ],
      },
      television: {
        specifications: [
          ...commonSpecs,
          "screen_size",
          "resolution",
          "smart_tv",
          "hdr_support",
        ],
        performance: [
          ...commonPerformance,
          "refresh_rate",
          "sound_output",
          "connectivity",
        ],
      },
      microwave: {
        specifications: [
          ...commonSpecs,
          "capacity_liters",
          "power_watts",
          "cooking_modes",
        ],
        performance: [
          ...commonPerformance,
          "heating_time",
          "preset_programs",
          "safety_features",
        ],
      },
      dishwasher: {
        specifications: [
          ...commonSpecs,
          "place_settings",
          "wash_programs",
          "drying_system",
        ],
        performance: [
          ...commonPerformance,
          "water_consumption",
          "energy_consumption",
          "noise_level",
        ],
      },
    };

    // Get fields based on appliance type, fallback to common
    const specificFields = applianceSpecificFields[appliance_type] || {};

    const defaults = {
      specifications: specificFields.specifications || commonSpecs,
      performance: specificFields.performance || commonPerformance,
      physical_details: commonPhysical,
      warranty: commonWarranty,
    };

    return defaults[category] || [];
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
      setFormData((prev) => ({
        ...prev,
        home_appliance: {
          ...prev.home_appliance,
          [field]: {
            ...prev.home_appliance[field],
            [cleanFieldName]: "",
          },
        },
      }));
      showToast(
        "Field Added",
        `Custom field "${cleanFieldName}" added`,
        "success",
      );
    }
  };

  // Remove custom field
  const removeCustomJsonField = (field, fieldName) => {
    setCustomJsonFields((prev) => ({
      ...prev,
      [field]: (prev[field] || []).filter((name) => name !== fieldName),
    }));
    setFormData((prev) => {
      const updatedField = { ...prev.home_appliance[field] };
      delete updatedField[fieldName];
      return {
        ...prev,
        home_appliance: {
          ...prev.home_appliance,
          [field]: updatedField,
        },
      };
    });
    showToast("Field Removed", `Custom field "${fieldName}" removed`, "info");
  };

  // Form submit handler
  const handleSubmit = async (e, saveAsDraft = false) => {
    e?.preventDefault();
    setIsLoading(true);
    const shouldPublish = saveAsDraft ? false : publishEnabled;

    // Basic validation
    if (!formData.product.name.trim()) {
      showToast("Validation Error", "Television name is required", "error");
      setIsLoading(false);
      return;
    }

    if (!formData.product.brand_id) {
      showToast("Validation Error", "Brand is required", "error");
      setIsLoading(false);
      return;
    }

    if (!formData.home_appliance.appliance_type) {
      showToast("Validation Error", "Television type is required", "error");
      setIsLoading(false);
      return;
    }

    if (!formData.home_appliance.model_number.trim()) {
      showToast("Validation Error", "Model number is required", "error");
      setIsLoading(false);
      return;
    }

    try {
      const token = Cookies.get("authToken");
      const releaseYear = formData.home_appliance.release_year
        ? Number(formData.home_appliance.release_year)
        : new Date().getFullYear();
      const countryOfOrigin = formData.home_appliance.country_of_origin || null;

      const normalizeTvStores = (stores = []) => {
        const byStore = new Map();
        (Array.isArray(stores) ? stores : []).forEach((store) => {
          const storeName = String(
            store?.store_name || store?.store || "",
          ).trim();
          if (!storeName) return;
          const normalizedRow = {
            store_name: storeName,
            price:
              store?.price !== undefined &&
              store?.price !== null &&
              store?.price !== ""
                ? Number(store.price)
                : null,
            url: store?.url || null,
            offer_text: store?.offer_text || null,
            delivery_info: store?.delivery_info || null,
          };
          const mapKey = storeName.toLowerCase();
          const previous = byStore.get(mapKey);
          if (!previous) {
            byStore.set(mapKey, normalizedRow);
            return;
          }
          const prevPrice =
            typeof previous.price === "number" ? previous.price : null;
          const nextPrice =
            typeof normalizedRow.price === "number"
              ? normalizedRow.price
              : null;
          const shouldReplace =
            (nextPrice !== null && prevPrice === null) ||
            (nextPrice !== null && prevPrice !== null && nextPrice < prevPrice);
          if (shouldReplace) byStore.set(mapKey, normalizedRow);
        });
        return Array.from(byStore.values()).sort((a, b) => {
          const pa = typeof a.price === "number" ? a.price : null;
          const pb = typeof b.price === "number" ? b.price : null;
          if (pa !== null && pb !== null && pa !== pb) return pa - pb;
          if (pa !== null && pb === null) return -1;
          if (pa === null && pb !== null) return 1;
          return String(a.store_name || "").localeCompare(
            String(b.store_name || ""),
          );
        });
      };

      const tvVariants = (formData.variants || [])
        .map((variant, index) => {
          const screenSize = String(
            variant?.screen_size || variant?.variant_key || "",
          ).trim();
          const variantKey = String(
            variant?.variant_key || screenSize || `tv_variant_${index + 1}`,
          ).trim();
          const images = (Array.isArray(variant?.images) ? variant.images : [])
            .map((img) => String(img || "").trim())
            .filter(Boolean);
          const storePrices = normalizeTvStores(
            Array.isArray(variant?.stores)
              ? variant.stores
              : Array.isArray(variant?.store_prices)
                ? variant.store_prices
                : [],
          );
          const basePrice =
            variant?.base_price !== undefined &&
            variant?.base_price !== null &&
            variant?.base_price !== ""
              ? Number(variant.base_price)
              : null;

          if (!variantKey && !screenSize && !basePrice && !storePrices.length) {
            return null;
          }

          return {
            variant_key: variantKey,
            screen_size: screenSize || null,
            attributes: variant?.attributes || {},
            base_price: Number.isFinite(basePrice) ? basePrice : null,
            images,
            store_prices: storePrices,
          };
        })
        .filter(Boolean);

      const parsedSections = tvSectionKeys.reduce((acc, sectionKey) => {
        const rawSection = formData.home_appliance[sectionKey] || {};
        acc[sectionKey] = sectionFromFormInputs(rawSection);
        return acc;
      }, {});

      const keySpecs = parsedSections.key_specs_json || {};
      const display = parsedSections.display_json || {};
      const videoEngine = parsedSections.video_engine_json || {};
      const audio = parsedSections.audio_json || {};
      const smartTv = parsedSections.smart_tv_json || {};
      const connectivity = parsedSections.connectivity_json || {};
      const ports = parsedSections.ports_json || {};
      const power = parsedSections.power_json || {};
      const gaming = parsedSections.gaming_json || {};
      const physical = parsedSections.physical_json || {};
      const productDetails = parsedSections.product_details_json || {};
      const inTheBox = parsedSections.in_the_box_json || {};
      const warrantyJson = parsedSections.warranty_json || {};
      const storage = parsedSections.storage_json || {};
      const features = (formData.home_appliance.features || [])
        .map((feature) => String(feature || "").trim())
        .filter(Boolean);

      const mergedSmartTvJson = {
        ...smartTv,
        ...(features.length ? { smart_features: features } : {}),
      };

      const submitData = {
        product: {
          name: formData.product.name,
          brand_id: Number(formData.product.brand_id),
        },
        product_name: formData.product.name,
        brand_id: Number(formData.product.brand_id),
        category: "television",
        model: formData.home_appliance.model_number,
        manufacturer_model: formData.home_appliance.model_number || null,
        launch_date: formData.home_appliance.release_year || null,
        publish: Boolean(shouldPublish),
        key_specs_json: keySpecs,
        basic_info_json: {
          model_number: formData.home_appliance.model_number || null,
          launch_year: releaseYear || null,
        },
        display_json: display,
        video_engine_json: videoEngine,
        audio_json: audio,
        smart_tv_json: mergedSmartTvJson,
        gaming_json: gaming,
        ports_json: ports,
        connectivity_json: connectivity,
        power_json: power,
        physical_json: physical,
        product_details_json: {
          ...productDetails,
          country_of_origin: countryOfOrigin,
          launch_year: releaseYear || null,
        },
        in_the_box_json: inTheBox,
        warranty_json: warrantyJson,
        storage_json: storage,
        images_json: formData.images,
        variants_json: tvVariants,
        home_appliance: {
          appliance_type: "television",
          model_number: formData.home_appliance.model_number,
          release_year: releaseYear,
          country_of_origin: countryOfOrigin,
          specifications: keySpecs,
          features,
          performance: {
            ...videoEngine,
            ...audio,
            ...connectivity,
            ...ports,
            ...power,
            ...gaming,
          },
          physical_details: {
            ...physical,
            ...display,
          },
          warranty: warrantyJson,
        },
        images: formData.images,
        variants: tvVariants.map((v) => ({
          ...v,
          stores: v.store_prices,
        })),
        published: shouldPublish,
      };

      const res = await fetch(buildUrl("/api/tvs"), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(submitData),
      });

      const responseData = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(responseData.message || "Failed to create television");
      }

      const createdProductId = Number(responseData?.product_id) || null;
      const imageUploadErrors = [];
      const uploadedImageResults = [];
      if (pendingImageUploads.length && !createdProductId) {
        imageUploadErrors.push(
          "The TV was created, but its ID was missing, so images could not be uploaded.",
        );
      } else {
        for (const image of pendingImageUploads) {
          try {
            const uploadedImage = await uploadTvImage(
              createdProductId,
              image.file,
              image.imageType,
            );
            uploadedImageResults.push({
              ...uploadedImage,
              file_name: image.file.name,
            });
          } catch (uploadError) {
            console.error("TV image upload error:", uploadError);
            imageUploadErrors.push(
              `${image.imageType}: ${uploadError.message || "upload failed"}`,
            );
          }
        }
      }
      let linkedNewsError = "";

      if (createdProductId && linkedArticleIds.length) {
        try {
          await saveProductNewsLinks(createdProductId, linkedArticleIds);
        } catch (linkError) {
          console.error("Link television news error:", linkError);
          linkedNewsError =
            linkError?.message || "Failed to save linked news articles";
        }
      }

      showToast(
        "Success",
        `"${formData.product.name}" created ${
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
          `The television was created, but linked news could not be saved. Open the product edit screen to retry. (${linkedNewsError})`,
          "info",
        );
      }
      if (imageUploadErrors.length) {
        showToast(
          "Image Upload Incomplete",
          `The TV was created, but these images did not upload: ${imageUploadErrors.join("; ")}. Retry them from the edit page.`,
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
      setFormData(createInitialApplianceFormData());
      setCustomJsonFields({});
      setPublishEnabled(false);
      setLinkedArticleIds([]);
      setActiveStep(1);
    } catch (error) {
      console.error("Create appliance error:", error);
      showToast(
        "Creation Failed",
        `Error creating appliance: ${error.message}`,
        "error",
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleContinue = () => {
    if (activeStep === 1) {
      if (!formData.product.name.trim()) {
        showToast("Validation Error", "Television name is required", "error");
        return;
      }
      if (!formData.product.brand_id) {
        showToast("Validation Error", "Please select a brand", "error");
        return;
      }
    }

    if (activeStep < 4) {
      setActiveStep((step) => Math.min(4, step + 1));
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    handleSubmit();
  };

  const navigateToStep = (step) => {
    setActiveStep(step);
    window.scrollTo({ top: 0, behavior: "smooth" });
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

  // Custom Dropdown Component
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
  }) => {
    return (
      <div  ref={dropdownRef}>
        <button
          type="button"
          onClick={() => {
            setIsOpen(!isOpen);
            if (type === "brand") setSearchValue("");
            if (type === "appliance") setSearchValue("");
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
            <div >
              <div >
                <FaSearch  />
                <input
                  type="text"
                  value={searchValue}
                  onChange={(e) => setSearchValue(e.target.value)}

                  placeholder={`Search ${
                    type === "brand" ? "brands" : "appliances"
                  }...`}
                  autoFocus
                />
              </div>
            </div>

            {/* Options list */}
            <div >
              {filteredOptions.length > 0 ? (
                filteredOptions.map((option, idx) => {
                  const Icon = option.icon;
                  return (
                    <button
                      key={type === "brand" ? option.id : option.value}
                      type="button"
                      onClick={() => onSelect(option)}

                    >
                      {type === "appliance" && Icon && (
                        <Icon

                        />
                      )}
                      <span >
                        {type === "brand" ? option.name : option.label}
                      </span>
                      {(type === "brand"
                        ? option.id === value
                        : option.value === value) && (
                        <span >
                          <FaCheckCircle  />
                        </span>
                      )}
                    </button>
                  );
                })
              ) : (
                <div >
                  <p>No {type === "brand" ? "brands" : "appliances"} found</p>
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

  // Custom Date Picker Component (Calendar) for Release Year
  const YearDropdown = () => {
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

    const handleApply = () => {
      const date = new Date(
        selectedDate.year,
        selectedDate.month,
        selectedDate.day,
      );

      setFormData((prev) => ({
        ...prev,
        home_appliance: {
          ...prev.home_appliance,
          release_year: date.getFullYear(),
          release_date: date.toISOString().split("T")[0],
        },
      }));

      setShowYearDropdown(false);
    };

    return (
      <div  ref={yearDropdownRef}>
        <button
          type="button"
          onClick={() => setShowYearDropdown(!showYearDropdown)}

        >
          <div >
            <FaCalendar

            />
            <div>
              <span

              >
                {formData.home_appliance.release_date
                  ? new Date(
                      formData.home_appliance.release_date,
                    ).toLocaleDateString("en-US", {
                      year: "numeric",
                      month: "long",
                      day: "numeric",
                    })
                  : "Select Release Date"}
              </span>
              {formData.home_appliance.release_date && (
                <span >
                  {new Date(
                    formData.home_appliance.release_date,
                  ).toLocaleDateString("en-US", {
                    weekday: "short",
                  })}
                </span>
              )}
            </div>
          </div>
          <FaChevronDown

          />
        </button>

        {showYearDropdown && (
          <div >
            {/* Header */}
            <div >
              <h3 >
                {months[selectedDate.month]} {selectedDate.year}
              </h3>
              <p >
                Release Year: {selectedDate.year}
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
                  {yearsList.map((year) => (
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
                  onClick={() => setShowYearDropdown(false)}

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

  return (
    <main className={`create-tv-page create-tv-stage-${activeStep}`}>
      {/* Toast Container */}
      <div className="create-tv-toasts" aria-live="polite">
        {toasts.map((toast) => (
          <Toast key={toast.id} toast={toast} />
        ))}
      </div>

      {/* Header */}
      <header className="create-tv-header">
        <div className="create-tv-header-inner">
          <div className="create-tv-title-copy">
            <h1>Create television</h1>
            <p>Add a television with display technology, size, resolution and retailer prices.</p>
          </div>

          <div className="create-tv-header-actions">
            <button
              type="button"
              onClick={(event) => handleSubmit(event, true)}
              disabled={isLoading}
              className="create-tv-button"
            >
              Save as draft
            </button>
            <button
              type="button"
              onClick={handleContinue}
              disabled={isLoading}
              className="create-tv-button create-tv-button--primary"
            >
              {isLoading ? <FaSpinner className="create-tv-spin" /> : null}
              {activeStep === 4 ? "Create television" : "Continue"}
            </button>
          </div>
        </div>
      </header>

      <nav className="create-tv-stepper" aria-label="Television creation steps">
        {CREATE_STEPS.map((step, index) => {
          const stepNumber = index + 1;
          return (
            <button
              key={step}
              type="button"
              className={`create-tv-step${activeStep === stepNumber ? " is-active" : ""}${
                activeStep > stepNumber ? " is-complete" : ""
              }`}
              onClick={() => navigateToStep(stepNumber)}
              aria-current={activeStep === stepNumber ? "step" : undefined}
            >
              <span className="create-tv-step-number">{stepNumber}</span>
              <span>{step}</span>
            </button>
          );
        })}
      </nav>

      <div className="create-tv-form-grid">
        {/* Basic Information Section */}
        <section className="create-tv-section create-tv-basic">
          <button
            type="button"
            onClick={() => toggleSection("basic")}
            className="create-tv-section-toggle"
          >
            <div className="create-tv-section-heading">
              <div className="create-tv-section-icon">
                <FaHome  />
              </div>
              <div >
                <h2 >
                  Basic Information
                </h2>
                <p >
                  Name, brand, model and television details
                </p>
              </div>
            </div>
            {expandedSections.basic ? <FaChevronDown /> : <FaChevronRight />}
          </button>

          {expandedSections.basic && (
            <div className="create-tv-section-content">
              <div className="create-tv-basic-fields">
                <div>
                  <label >
                    Television Name *
                  </label>
                  <input
                    type="text"
                    name="name"
                    value={formData.product.name}
                    onChange={handleChange}
                    required

                    placeholder="e.g., Samsung OLED 4K Smart TV"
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
                  />
                </div>

                <div>
                  <label >
                    Product Type
                  </label>
                  <input
                    type="text"
                    value="Television"
                    readOnly

                  />
                </div>

                <div>
                  <label >
                    Model Number *
                  </label>
                  <input
                    type="text"
                    name="model_number"
                    value={formData.home_appliance.model_number}
                    onChange={handleApplianceChange}
                    required

                    placeholder="e.g., FHM1207"
                  />
                </div>

                <div>
                  <label >
                    Release Year
                  </label>
                  <YearDropdown />
                </div>

                <div>
                  <label >
                    Country of Origin
                  </label>
                  <input
                    type="text"
                    name="country_of_origin"
                    value={formData.home_appliance.country_of_origin}
                    onChange={handleApplianceChange}

                    placeholder="e.g., India"
                  />
                </div>
                <div>
                  <label>Screen size</label>
                  <input
                    type="text"
                    value={formData.home_appliance.key_specs_json?.screen_size || ""}
                    onChange={(event) =>
                      handleJsonbChange("key_specs_json", "screen_size", event.target.value)
                    }
                    placeholder="e.g., 65 inch"
                  />
                </div>
                <div>
                  <label>Display technology</label>
                  <input
                    type="text"
                    value={formData.home_appliance.display_json?.display_technology || ""}
                    onChange={(event) =>
                      handleJsonbChange(
                        "display_json",
                        "display_technology",
                        event.target.value,
                      )
                    }
                    placeholder="e.g., Mini LED"
                  />
                </div>
                <div>
                  <label>Resolution</label>
                  <input
                    type="text"
                    value={formData.home_appliance.display_json?.resolution || ""}
                    onChange={(event) =>
                      handleJsonbChange("display_json", "resolution", event.target.value)
                    }
                    placeholder="e.g., 4K UHD"
                  />
                </div>
                <div>
                  <label>Refresh rate</label>
                  <input
                    type="text"
                    value={formData.home_appliance.display_json?.refresh_rate || ""}
                    onChange={(event) =>
                      handleJsonbChange("display_json", "refresh_rate", event.target.value)
                    }
                    placeholder="e.g., 120 Hz"
                  />
                </div>
                <div>
                  <label>Smart platform</label>
                  <input
                    type="text"
                    value={formData.home_appliance.smart_tv_json?.smart_platform || ""}
                    onChange={(event) =>
                      handleJsonbChange("smart_tv_json", "smart_platform", event.target.value)
                    }
                    placeholder="e.g., Google TV"
                  />
                </div>
                <div>
                  <label>Price (₹)</label>
                  <input
                    type="number"
                    min="0"
                    value={formData.variants[0]?.base_price || ""}
                    onChange={(event) => handleBasePriceChange(event.target.value)}
                    placeholder="e.g., 189990"
                  />
                </div>
              </div>

              {formData.home_appliance.appliance_type && (
                <div >
                  <div >
                    <div >
                      {React.createElement(
                        getApplianceIcon(
                          formData.home_appliance.appliance_type,
                        ),
                        { className: "text-blue-600 text-lg" },
                      )}
                    </div>
                    <div>
                      <p >
                        {getSelectedApplianceLabel()}
                      </p>
                      <p >
                        {formData.home_appliance.appliance_type ===
                        "washing_machine"
                          ? "Enter capacity, wash programs, spin speed, etc."
                          : formData.home_appliance.appliance_type ===
                              "refrigerator"
                            ? "Enter capacity, star rating, cooling system, etc."
                            : formData.home_appliance.appliance_type ===
                                "air_conditioner"
                              ? "Enter tonnage, cooling capacity, ISEER rating, etc."
                              : "Enter the display, audio, smart TV, connectivity, and physical specifications."}
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </section>

        {/* Images Section */}
        <section className="create-tv-section create-tv-images">
          <button
            type="button"
            onClick={() => toggleSection("images")}
            className="create-tv-section-toggle"
          >
            <div className="create-tv-section-heading">
              <div className="create-tv-section-icon">
                <FaCamera  />
              </div>
              <div >
                <h2 >Images</h2>
                <p >
                  {formData.images.length + pendingImageUploads.length} images selected
                </p>
              </div>
            </div>
            {expandedSections.images ? <FaChevronDown /> : <FaChevronRight />}
          </button>

          {expandedSections.images && (
            <div className="create-tv-section-content create-tv-image-content">
              {(formData.images.length > 0 || pendingImageUploads.length > 0) && (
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
                    {pendingImageUploads.map((image, idx) => (
                      <div key={image.previewUrl}>
                        <div>
                          <img src={image.previewUrl} alt={`pending-${idx}`} />
                          <small>
                            Selected file: {formatImageSize(image.file.size)}
                          </small>
                        </div>
                        <button
                          onClick={() => {
                            URL.revokeObjectURL(image.previewUrl);
                            pendingImageObjectUrlsRef.current.delete(image.previewUrl);
                            setPendingImageUploads((previous) =>
                              previous.filter((_, index) => index !== idx),
                            );
                          }}
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {pendingImageUploads.length > 0 && (
                <p>
                  Selected-file total: {formatImageSize(sumImageSizes(
                    pendingImageUploads.map((image) => ({
                      source_size_bytes: image.file.size,
                    })),
                    "source_size_bytes",
                  ))}
                </p>
              )}

              <label>
                Image type
                <select
                  value={imageUploadType}
                  onChange={(event) => setImageUploadType(event.target.value)}
                  disabled={isLoading}
                >
                  <option value="front">Front</option>
                  <option value="back">Back</option>
                  <option value="display">Display</option>
                  <option value="gallery">Gallery</option>
                </select>
              </label>
              <div >
                <input
                  type="file"
                  accept="image/*"
                  multiple={imageUploadType === "gallery"}
                  onChange={(e) => {
                    const files = Array.from(e.target.files || []);
                    if (files.length) handleImageUpload(files);
                  }}

                />
                <div >
                  <FaCamera  />
                  <p >
                    {isLoading ? "Uploading..." : "Click to upload images"}
                  </p>
                  <p >
                    PNG, JPG, GIF up to 10MB each
                  </p>
                </div>
              </div>
            </div>
          )}
        </section>

        {/* Features Section */}
        <div className="create-tv-section create-tv-features">
          <button
            type="button"
            onClick={() => toggleSection("features")}
            className="create-tv-section-toggle"
          >
            <div className="create-tv-section-heading">
              <div className="create-tv-section-icon">
                <FaStar  />
              </div>
              <div >
                <h2 >Features</h2>
                <p >
                  {formData.home_appliance.features.length} features added
                </p>
              </div>
            </div>
            {expandedSections.features ? <FaChevronDown /> : <FaChevronRight />}
          </button>

          {expandedSections.features && (
            <div className="create-tv-section-content">
              <button
                onClick={addFeature}

              >
                <FaPlus  />
                <span>Add Feature</span>
              </button>

              {formData.home_appliance.features.map((feature, index) => (
                <div
                  key={index}

                >
                  <input
                    type="text"
                    value={feature}
                    onChange={(e) => {
                      const newFeatures = [...formData.home_appliance.features];
                      newFeatures[index] = e.target.value;
                      setFormData((prev) => ({
                        ...prev,
                        home_appliance: {
                          ...prev.home_appliance,
                          features: newFeatures,
                        },
                      }));
                    }}
                    placeholder="e.g., Steam Wash, Child Lock, Smart Diagnosis"

                  />
                  <button
                    onClick={() => {
                      const newFeatures =
                        formData.home_appliance.features.filter(
                          (_, i) => i !== index,
                        );
                      setFormData((prev) => ({
                        ...prev,
                        home_appliance: {
                          ...prev.home_appliance,
                          features: newFeatures,
                        },
                      }));
                    }}

                  >
                    <FaTrash />
                  </button>
                </div>
              ))}
              <p >
                Tip: Add key features like "Steam Wash", "Child Lock", "Energy
                Saving Mode", "Auto Clean", etc.
              </p>
            </div>
          )}
        </div>

        {/* Variants Section */}
        <div className="create-tv-section create-tv-variants">
          <button
            type="button"
            onClick={() => toggleSection("variants")}
            className="create-tv-section-toggle"
          >
            <div className="create-tv-section-heading">
              <div className="create-tv-section-icon">
                <FaTag  />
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
            <div className="create-tv-section-content">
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
                        Screen Size
                      </label>
                      <input
                        type="text"
                        value={variant.screen_size || ""}
                        onChange={(e) => {
                          const newVariants = [...formData.variants];
                          newVariants[index] = {
                            ...newVariants[index],
                            screen_size: e.target.value,
                          };
                          setFormData((prev) => ({
                            ...prev,
                            variants: newVariants,
                          }));
                        }}
                        placeholder="e.g., 43 inch, 55 inch"

                      />
                    </div>
                    <div>
                      <label >
                        Variant Key (optional)
                      </label>
                      <input
                        type="text"
                        value={variant.variant_key}
                        onChange={(e) => {
                          const newVariants = [...formData.variants];
                          newVariants[index] = {
                            ...newVariants[index],
                            variant_key: e.target.value,
                          };
                          setFormData((prev) => ({
                            ...prev,
                            variants: newVariants,
                          }));
                        }}
                        placeholder="e.g., 7kg, 500L, 1.5 Ton"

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
                        placeholder="e.g., 28999"

                      />
                    </div>
                  </div>

                  <div >
                    <div >
                      <h4 >
                        Variant Images
                      </h4>
                      <label >
                        + Upload
                        <input
                          type="file"
                          accept="image/*"
                          multiple

                          onChange={(e) => {
                            const files = Array.from(e.target.files || []);
                            if (files.length)
                              handleVariantImageUpload(index, files);
                            e.target.value = "";
                          }}
                        />
                      </label>
                    </div>
                    {Array.isArray(variant.images) &&
                    variant.images.length > 0 ? (
                      <div >
                        {variant.images.map((img, imageIndex) => (
                          <div
                            key={`${index}-variant-image-${imageIndex}`}

                          >
                            <img
                              src={img}
                              alt={`Variant ${index + 1} ${imageIndex + 1}`}

                            />
                            <button
                              type="button"
                              onClick={() =>
                                removeVariantImage(index, imageIndex)
                              }

                              title="Remove image"
                            >
                              ×
                            </button>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p >
                        No variant images added
                      </p>
                    )}
                  </div>

                  <div >
                    <div >
                      <h4 >
                        Stores
                      </h4>
                      <button
                        onClick={() => addStoreToVariant(index)}

                      >
                        + Add Store
                      </button>
                    </div>

                    {variant.stores.map((store, storeIndex) => (
                      <div
                        key={storeIndex}

                      >
                        <div >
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
                            filteredOptions={(storesList || []).filter((opt) =>
                              opt.name
                                .toLowerCase()
                                .includes(
                                  (
                                    storeSearch[`${index}-${storeIndex}`] || ""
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
                            placeholder="Price"

                          />
                        </div>
                        <div >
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
                            placeholder="Offer text"

                          />
                        </div>
                        <div >
                          <input
                            type="text"
                            value={store.delivery_info || ""}
                            onChange={(e) => {
                              const newVariants = [...formData.variants];
                              newVariants[index].stores[storeIndex] = {
                                ...newVariants[index].stores[storeIndex],
                                delivery_info: e.target.value,
                              };
                              setFormData((prev) => ({
                                ...prev,
                                variants: newVariants,
                              }));
                            }}
                            placeholder="Delivery info (optional)"

                          />
                          <button
                            type="button"
                            onClick={() => {
                              const newVariants = [...formData.variants];
                              newVariants[index].stores = (
                                newVariants[index].stores || []
                              ).filter((_, idx) => idx !== storeIndex);
                              setFormData((prev) => ({
                                ...prev,
                                variants: newVariants,
                              }));
                            }}

                          >
                            Remove Store
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Specifications Section */}
        <div className="create-tv-section create-tv-specs">
          <button
            type="button"
            onClick={() => toggleSection("specs")}
            className="create-tv-section-toggle"
          >
            <div className="create-tv-section-heading">
              <div className="create-tv-section-icon">
                <FaBox  />
              </div>
              <div >
                <h2 >Specifications</h2>
                <p >
                  Configure all technical specifications
                </p>
              </div>
            </div>
            {expandedSections.specs ? <FaChevronDown /> : <FaChevronRight />}
          </button>

          {expandedSections.specs && (
            <div className="create-tv-section-content">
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
                        <span>{tab.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Specification Fields */}
              <div >
                <div >
                  <div >
                    <FaInfoCircle  />
                    <span >
                      {activeSpecTab === "specifications" &&
                        "Enter key specifications like capacity, type, motor, etc."}
                      {activeSpecTab === "performance" &&
                        "Enter performance metrics like energy rating, power consumption, etc."}
                      {activeSpecTab === "physical_details" &&
                        "Enter physical dimensions and weight"}
                      {activeSpecTab === "warranty" &&
                        "Enter warranty details for product and components"}
                    </span>
                  </div>
                </div>

                <div >
                  {getDefaultFields(activeSpecTab).map((field) => (
                    <div key={field}>
                      <label >
                        {field.replace(/_/g, " ")}
                      </label>
                      <input
                        type="text"
                        value={
                          formData.home_appliance[activeSpecTab]?.[field] || ""
                        }
                        onChange={(e) =>
                          handleJsonbChange(
                            activeSpecTab,
                            field,
                            e.target.value,
                          )
                        }

                        placeholder={`Enter ${field.replace(/_/g, " ")}`}
                      />
                    </div>
                  ))}

                  {(customJsonFields[activeSpecTab] || []).map(
                    (customField) => (
                      <div key={customField} >
                        <label >
                          {customField.replace(/_/g, " ")}
                        </label>
                        <input
                          type="text"
                          value={
                            formData.home_appliance[activeSpecTab]?.[
                              customField
                            ] || ""
                          }
                          onChange={(e) =>
                            handleJsonbChange(
                              activeSpecTab,
                              customField,
                              e.target.value,
                            )
                          }

                          placeholder={`Enter ${customField.replace(
                            /_/g,
                            " ",
                          )}`}
                        />
                        <button
                          onClick={() =>
                            removeCustomJsonField(activeSpecTab, customField)
                          }

                        >
                          <FaTrash  />
                        </button>
                      </div>
                    ),
                  )}
                </div>

                <button
                  onClick={() => addCustomJsonField(activeSpecTab)}

                >
                  <FaPlus  />
                  <span>Add Custom Field</span>
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="create-tv-news">
          <ProductNewsAssignments
            productLabel="television"
            selectedArticleIds={linkedArticleIds}
            onSelectedArticleIdsChange={setLinkedArticleIds}
          />
        </div>

        {/* Publish Toggle */}
        <div className="create-tv-section create-tv-publish">
          <div >
            <div >
              <div >
                <div

                >
                  <FaStar

                  />
                </div>
                <div>
                  <div >
                    Publish Status
                  </div>
                  <div >
                    {publishEnabled
                      ? "Television will be published immediately"
                      : "Save as draft"}
                  </div>
                </div>
              </div>

              <button
                onClick={() => setPublishEnabled(!publishEnabled)}

              >
                {publishEnabled ? "Published" : "Draft"}
              </button>
            </div>
          </div>
        </div>

        {/* Form Actions */}
        <div className="create-tv-form-actions">
          <button
            type="button"
            onClick={() => navigateToStep(Math.max(1, activeStep - 1))}
            disabled={activeStep === 1 || isLoading}
            className="create-tv-button"
          >
            Previous
          </button>
          <button
            type="button"
            onClick={() => window.history.back()}
            className="create-tv-button"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleContinue}
            disabled={isLoading}
            className="create-tv-button create-tv-button--primary"
          >
            {isLoading ? <FaSpinner className="create-tv-spin" /> : null}
            {activeStep === 4 ? "Create television" : "Continue"}
          </button>
        </div>
      </div>
    </main>
  );
};

export default CreateHomeAppliance;
