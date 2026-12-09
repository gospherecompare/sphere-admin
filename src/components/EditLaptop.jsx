// components/EditLaptop.js
import React, {
  useState,
  useEffect,
  useRef,
  useCallback,
  createRef,
} from "react";
import { useParams, useNavigate } from "react-router-dom";
import Cookies from "js-cookie";
import { buildUrl } from "../api";
import { uploadToCloudinary } from "../config/cloudinary";
import useFormDraft from "../hooks/useFormDraft";
import ProductNewsAssignments from "./ProductNewsAssignments";
import {
  FaLaptop,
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
  FaBatteryFull,
  FaWeightHanging,
  FaMemory,
  FaHdd,
  FaPlug,
  FaCode,
  FaShieldAlt,
  FaSearch,
  FaCalendar,
  FaTag,
  FaPercent,
  FaEdit,
  FaHistory,
  FaCopy,
  FaEye,
} from "react-icons/fa";

const EditLaptop = () => {
  const { id } = useParams();
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    product: {
      name: "",
      brand_id: "",
    },
    laptop: {
      category: "",
      brand: "",
      model: "",
      launch_date: "",
      colors: [],
      cpu: {},
      display: {},
      memory: {},
      storage: {},
      battery: {},
      connectivity: {},
      physical: {},
      software: {},
      features: [],
      warranty: {},
    },
    images: [],
    variants: [],
  });

  const [originalData, setOriginalData] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  // UI-only mode: no API fetching
  const [isFetching, setIsFetching] = useState(false);
  const { clearDraft } = useFormDraft({
    draftKey: `hooks-admin:edit-laptop:${id}`,
    value: formData,
    setValue: setFormData,
    enabled: Boolean(id) && !isFetching && Boolean(originalData),
  });
  const [activeSpecTab, setActiveSpecTab] = useState("cpu");
  const [customJsonFields, setCustomJsonFields] = useState({});
  const [brandsList, setBrandsList] = useState([]);
  const [categoriesList, setCategoriesList] = useState([]);
  const [storesList, setStoresList] = useState([]);
  const [memoryOptions, setMemoryOptions] = useState({
    rams: [],
    storages: [],
  });
  const [publishEnabled, setPublishEnabled] = useState(false);
  const [toasts, setToasts] = useState([]);
  const [hasChanges, setHasChanges] = useState(false);
  const [isSavingDraft, setIsSavingDraft] = useState(false);

  const [expandedSections, setExpandedSections] = useState({
    basic: true,
    images: true,
    colors: true,
    features: true,
    variants: true,
    specs: true,
    warranty: true,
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

  // Refs for dropdown closing
  const brandDropdownRef = useRef(null);
  const categoryDropdownRef = useRef(null);
  const datePickerRef = useRef(null);
  const modelRef = useRef(null);

  // Filter categories based on search
  const filteredCategories = (categoriesList || []).filter((category) =>
    (category.label || "").toLowerCase().includes(categorySearch.toLowerCase()),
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

  const toObject = (value) =>
    value && typeof value === "object" && !Array.isArray(value) ? value : {};

  const toArray = (value) => (Array.isArray(value) ? value : []);

  const normalizeDateInput = (value) => {
    if (!value) return "";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return String(value).slice(0, 10);
    return date.toISOString().split("T")[0];
  };

  const normalizeColorRows = (colors) => {
    return toArray(colors)
      .map((color) => {
        if (color && typeof color === "object") {
          const name = String(
            color.name || color.label || color.value || "",
          ).trim();
          if (!name) return null;
          return {
            name,
            code: color.code || color.hex || color.color_code || "#cccccc",
          };
        }
        const name = String(color || "").trim();
        if (!name) return null;
        return { name, code: "#cccccc" };
      })
      .filter(Boolean);
  };

  const normalizeStoreRows = (stores) => {
    return toArray(stores).map((store) => {
      const s = toObject(store);
      return {
        ...s,
        store_name: s.store_name || s.store || "",
        price: s.price || "",
        url: s.url || "",
        offer_text: s.offer_text || s.offer || "",
        delivery_info: s.delivery_info || s.offers || "",
        offers: s.offers || s.delivery_info || "",
        discount: s.discount || "",
      };
    });
  };

  const normalizeVariantRows = (variants) => {
    return toArray(variants).map((variant) => {
      const v = toObject(variant);
      const attributes = toObject(v.attributes);
      const storeRows = Array.isArray(v.stores)
        ? v.stores
        : Array.isArray(v.store_prices)
          ? v.store_prices
          : [];
      return {
        ...v,
        ram: v.ram || attributes.ram || "",
        storage: v.storage || attributes.storage || "",
        base_price: v.base_price ?? v.price ?? "",
        stores: normalizeStoreRows(storeRows),
      };
    });
  };

  const pickFirstObject = (...values) => {
    for (const value of values) {
      const obj = toObject(value);
      if (Object.keys(obj).length > 0) return obj;
    }
    return {};
  };

  const pickFirstArray = (...values) => {
    for (const value of values) {
      if (Array.isArray(value)) return value;
    }
    return [];
  };

  const mapLaptopApiToForm = (apiData) => {
    const payload = toObject(apiData);
    const product = toObject(payload.product);
    const explicitLaptop = toObject(payload.laptop);
    const laptopRaw =
      Object.keys(explicitLaptop).length > 0 ? explicitLaptop : payload;
    const metadata = {
      ...toObject(laptopRaw.meta),
      ...pickFirstObject(laptopRaw.metadata, payload.metadata),
    };
    const specSections = {
      ...toObject(payload.spec_sections),
      ...toObject(laptopRaw.spec_sections),
    };

    const basicInfo = pickFirstObject(
      laptopRaw.basic_info,
      payload.basic_info,
      specSections.basic_info_json,
    );
    const multimediaObj = pickFirstObject(
      laptopRaw.multimedia,
      payload.multimedia,
      specSections.multimedia_json,
    );

    const images = pickFirstArray(
      payload.images,
      laptopRaw.images,
      metadata.images,
      specSections.images_json,
    );

    const variants = normalizeVariantRows(
      pickFirstArray(
        payload.variants,
        laptopRaw.variants,
        metadata.variants,
        specSections.variants_json,
      ),
    );

    const features = pickFirstArray(
      laptopRaw.features,
      payload.features,
      multimediaObj.features,
    );

    const category =
      laptopRaw.category ||
      payload.category ||
      basicInfo.category ||
      basicInfo.laptop_type ||
      "";
    const brand =
      laptopRaw.brand ||
      payload.brand ||
      basicInfo.brand_name ||
      basicInfo.brand ||
      laptopRaw.brand_name ||
      payload.brand_name ||
      "";
    const model = laptopRaw.model || payload.model || basicInfo.model || "";
    const launchDate = normalizeDateInput(
      laptopRaw.launch_date ||
        payload.launch_date ||
        basicInfo.launch_date ||
        "",
    );
    const colors = normalizeColorRows(
      (Array.isArray(laptopRaw.colors) && laptopRaw.colors.length > 0
        ? laptopRaw.colors
        : null) ||
        (Array.isArray(payload.colors) && payload.colors.length > 0
          ? payload.colors
          : null) ||
        basicInfo.colors,
    );

    return {
      product: {
        name:
          product.name ||
          laptopRaw.name ||
          payload.name ||
          basicInfo.product_name ||
          basicInfo.title ||
          "",
        brand_id: product.brand_id || laptopRaw.brand_id || payload.brand_id || "",
      },
      laptop: {
        category,
        brand,
        model,
        launch_date: launchDate,
        colors,
        cpu: pickFirstObject(
          laptopRaw.cpu,
          laptopRaw.performance,
          payload.cpu,
          payload.performance,
          specSections.performance_json,
        ),
        display: pickFirstObject(
          laptopRaw.display,
          payload.display,
          specSections.display_json,
        ),
        memory: pickFirstObject(
          laptopRaw.memory,
          payload.memory,
          specSections.memory_json,
        ),
        storage: pickFirstObject(
          laptopRaw.storage,
          payload.storage,
          specSections.storage_json,
        ),
        battery: pickFirstObject(
          laptopRaw.battery,
          payload.battery,
          specSections.battery_json,
        ),
        connectivity: pickFirstObject(
          laptopRaw.connectivity,
          payload.connectivity,
          metadata.connectivity,
          specSections.connectivity_json,
        ),
        physical: pickFirstObject(
          laptopRaw.physical,
          payload.physical,
          specSections.physical_json,
        ),
        software: pickFirstObject(
          laptopRaw.software,
          payload.software,
          specSections.software_json,
        ),
        features: toArray(features),
        warranty: pickFirstObject(
          laptopRaw.warranty,
          payload.warranty,
          metadata.warranty,
          specSections.warranty_json,
        ),
      },
      images: toArray(images),
      variants,
    };
  };

  // Fetch laptop data
  const fetchLaptopData = useCallback(async () => {
    try {
      setIsFetching(true);
      const token = Cookies.get("authToken");
      const res = await fetch(buildUrl(`/api/laptops/${id}`), {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });

      if (!res.ok) {
        if (res.status === 404) {
          showToast("Not Found", "Laptop not found", "error");
        }
        throw new Error("Failed to fetch laptop data");
      }

      const data = await res.json();
      const transformedData = mapLaptopApiToForm(data);
      setOriginalData(transformedData);

      setFormData(transformedData);
      setPublishEnabled(
        typeof data?.published === "boolean"
          ? data.published
          : Boolean(data?.is_published),
      );

      // Set date picker if launch date exists
      if (transformedData.laptop?.launch_date) {
        const date = new Date(transformedData.laptop.launch_date);
        setSelectedDate({
          year: date.getFullYear(),
          month: date.getMonth(),
          day: date.getDate(),
        });
      }

      // Extract custom JSON fields
      const customFields = {};
      const jsonFields = [
        "cpu",
        "display",
        "memory",
        "storage",
        "battery",
        "connectivity",
        "physical",
        "software",
        "warranty",
      ];
      jsonFields.forEach((field) => {
        if (transformedData.laptop?.[field]) {
          const defaultFields = getDefaultFields(field);
          const existingKeys = Object.keys(transformedData.laptop[field] || {});
          const customKeys = existingKeys.filter(
            (key) => !defaultFields.includes(key),
          );
          if (customKeys.length > 0) {
            customFields[field] = customKeys;
          }
        }
      });
      setCustomJsonFields(customFields);
    } catch (error) {
      console.error("Error fetching laptop:", error);
      showToast("Error", "Failed to load laptop data", "error");
    } finally {
      setIsFetching(false);
    }
  }, [id]);

  // Fetch brands
  useEffect(() => {
    const fetchBrands = async () => {
      try {
        const res = await fetch(buildUrl("/api/brands"));
        if (!res.ok) return;
        const data = await res.json();
        const brandsArray = data.brands || data || [];
        // normalize brands into { id, name }
        const normalized = (brandsArray || [])
          .map((b, idx) => {
            if (!b) return null;
            if (typeof b === "string") return { id: String(b), name: b };
            const id = b.id ?? b._id ?? b.value ?? b.name ?? String(idx);
            const name = b.name ?? b.label ?? b.value ?? String(id);
            return { id: String(id), name };
          })
          .filter(Boolean);
        setBrandsList(normalized);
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

        const laptopCats = rows
          .map((r) => ({
            value: r.name || r.title || `cat_${r.id}`,
            label: r.name || r.title || `Category ${r.id}`,
          }))
          .filter((c) => c.label);

        setCategoriesList(laptopCats);
      } catch (err) {
        console.error("Failed to fetch categories:", err);
        setCategoriesList([]);
      }
    };
    fetchCategories();
  }, []);

  // Fetch laptop data on mount
  useEffect(() => {
    if (id) {
      fetchLaptopData();
    }
  }, [id, fetchLaptopData]);

  // Check for changes
  useEffect(() => {
    if (originalData) {
      const originalComparable = {
        product: {
          name: originalData.product?.name || "",
          brand_id: originalData.product?.brand_id || "",
        },
        laptop: {
          category: originalData.laptop?.category || "",
          brand: originalData.laptop?.brand || "",
          model: originalData.laptop?.model || "",
          launch_date: originalData.laptop?.launch_date || "",
          colors: originalData.laptop?.colors || [],
          cpu: originalData.laptop?.cpu || {},
          display: originalData.laptop?.display || {},
          memory: originalData.laptop?.memory || {},
          storage: originalData.laptop?.storage || {},
          battery: originalData.laptop?.battery || {},
          connectivity: originalData.laptop?.connectivity || {},
          physical: originalData.laptop?.physical || {},
          software: originalData.laptop?.software || {},
          features: originalData.laptop?.features || [],
          warranty: originalData.laptop?.warranty || {},
        },
        images: originalData.images || [],
        variants: originalData.variants || [],
      };

      setHasChanges(!deepEqual(formData, originalComparable));
    }
  }, [formData, originalData]);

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
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Filter brands based on search (safe for strings or objects)
  const filteredBrands = (brandsList || []).filter((brand) => {
    const name =
      typeof brand === "string"
        ? brand
        : brand?.name || brand?.label || brand?.value || "";
    return name.toLowerCase().includes((brandSearch || "").toLowerCase());
  });

  // Deep equality for change detection
  const deepEqual = (a, b) => {
    if (a === b) return true;
    if (typeof a !== typeof b) return false;
    if (a && b && typeof a === "object") {
      if (Array.isArray(a) !== Array.isArray(b)) return false;
      if (Array.isArray(a)) {
        if (a.length !== b.length) return false;
        for (let i = 0; i < a.length; i++)
          if (!deepEqual(a[i], b[i])) return false;
        return true;
      }
      const aKeys = Object.keys(a).sort();
      const bKeys = Object.keys(b).sort();
      if (aKeys.length !== bKeys.length) return false;
      for (let k of aKeys) {
        if (!bKeys.includes(k)) return false;
        if (!deepEqual(a[k], b[k])) return false;
      }
      return true;
    }
    return false;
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

  // Handle laptop field changes
  const handleLaptopChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      laptop: {
        ...prev.laptop,
        [name]: value,
      },
    }));
  };

  // Handle brand selection (support multiple brand shapes)
  const handleBrandSelect = (brand) => {
    const id =
      brand && (brand.id ?? brand._id ?? brand.value ?? brand.name ?? brand);
    const name =
      brand && (brand.name ?? brand.label ?? brand.value ?? String(brand));
    setFormData((prev) => ({
      ...prev,
      product: {
        ...prev.product,
        brand_id: id !== undefined && id !== null ? String(id) : "",
      },
      laptop: {
        ...prev.laptop,
        brand: name || "",
      },
    }));
    setShowBrandDropdown(false);
    setBrandSearch("");
  };

  // Handle category selection
  const handleCategorySelect = (category) => {
    const value = category?.value ? category.value : category;
    setFormData((prev) => ({
      ...prev,
      laptop: {
        ...prev.laptop,
        category: value,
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
      laptop: {
        ...prev.laptop,
        launch_date: dateStr,
      },
    }));
    setShowDatePicker(false);
  };

  // Handle JSONB object changes
  const handleJsonbChange = (field, key, value) => {
    setFormData((prev) => {
      const prevField = prev.laptop?.[field] || {};
      return {
        ...prev,
        laptop: {
          ...prev.laptop,
          [field]: {
            ...prevField,
            [key]: value,
          },
        },
      };
    });
  };

  // Add color with name and code
  const addColor = () => {
    setFormData((prev) => ({
      ...prev,
      laptop: {
        ...prev.laptop,
        colors: [...prev.laptop.colors, { name: "", code: "#cccccc" }],
      },
    }));
    showToast("Color Added", "New color option added", "success");
  };

  // Add feature
  const addFeature = () => {
    setFormData((prev) => ({
      ...prev,
      laptop: {
        ...prev.laptop,
        features: [...prev.laptop.features, ""],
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
          ram: "",
          storage: "",
          base_price: "",
          stores: [],
        },
      ],
    }));
    showToast("Variant Added", "New variant added", "success");
  };

  // Add store to variant
  const addStoreToVariant = (variantIndex) => {
    setFormData((prev) => {
      const updatedVariants = (prev.variants || []).map((v, i) =>
        i === variantIndex
          ? {
              ...v,
              stores: [
                ...(v?.stores || []),
                {
                  store_name: "",
                  price: "",
                  url: "",
                  offer_text: "",
                  discount: "",
                  offers: "",
                },
              ],
            }
          : v,
      );
      return { ...prev, variants: updatedVariants };
    });
    showToast("Store Added", "New store added to variant", "success");
  };

  // Old inline upload handler removed; using centralized uploadToCloudinary below

  // Handle image upload (use shared utility)
  const handleImageUpload = async (files) => {
    if (!files || files.length === 0) return;
    const fileList = Array.from(files);
    setIsLoading(true);

    try {
      const uploadedImages = [];
      for (const file of fileList) {
        const data = await uploadToCloudinary(file, "laptops");
        if (data && data.secure_url) uploadedImages.push(data.secure_url);
      }

      setFormData((prev) => ({
        ...prev,
        images: [...prev.images, ...uploadedImages],
      }));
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

  const getSelectedBrandName = () => {
    const selectedBrand = brandsList.find(
      (brand) => brand.id === Number(formData.product.brand_id),
    );
    return selectedBrand ? selectedBrand.name : "Select Brand";
  };

  // Get default fields for each specification category
  const getDefaultFields = (category) => {
    const defaults = {
      cpu: [
        "brand",
        "model",
        "cores",
        "threads",
        "base_clock",
        "max_clock",
        "cache",
        "generation",
      ],
      display: [
        "size",
        "type",
        "resolution",
        "refresh_rate",
        "brightness",
        "color_gamut",
        "aspect_ratio",
        "touch_support",
      ],
      memory: [
        "type",
        "capacity",
        "speed",
        "slots",
        "max_capacity",
        "configurable",
      ],
      storage: [
        "type",
        "capacity",
        "interface",
        "read_speed",
        "write_speed",
        "extra_slot",
      ],
      battery: [
        "capacity",
        "type",
        "backup_time",
        "fast_charging",
        "wireless_charging",
        "replaceable",
      ],
      connectivity: [
        "wifi",
        "bluetooth",
        "ethernet",
        "hdmi",
        "usb_ports",
        "thunderbolt",
        "audio_jack",
        "card_reader",
      ],
      physical: [
        "weight",
        "height",
        "width",
        "depth",
        "material",
        "color",
        "keyboard",
        "touchpad",
      ],
      software: [
        "os",
        "os_version",
        "preinstalled_software",
        "bios",
        "recovery",
      ],
      warranty: [
        "years",
        "type",
        "onsite_service",
        "international_warranty",
        "extendable",
      ],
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
        laptop: {
          ...prev.laptop,
          [field]: {
            ...prev.laptop[field],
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
      const updatedField = { ...prev.laptop[field] };
      delete updatedField[fieldName];
      return {
        ...prev,
        laptop: {
          ...prev.laptop,
          [field]: updatedField,
        },
      };
    });
    showToast("Field Removed", `Custom field "${fieldName}" removed`, "info");
  };

  // Save as draft
  const saveAsDraft = async () => {
    if (!hasChanges) {
      showToast("No Changes", "No changes to save", "info");
      return;
    }
    setIsSavingDraft(true);
    try {
      await handleSubmit(false);
      showToast("Draft Saved", "Changes saved as draft", "success");
    } catch (error) {
      showToast("Save Failed", "Failed to save draft", "error");
    } finally {
      setIsSavingDraft(false);
    }
  };

  // Reset to original data
  const resetForm = () => {
    if (
      originalData &&
      window.confirm("Are you sure you want to discard all changes?")
    ) {
      // UI-only: reset to the stored originalData (if any) or clear
      if (originalData) {
        const transformed = {
          product: {
            name: originalData.product?.name || "",
            brand_id: originalData.product?.brand_id || "",
          },
          laptop: {
            category: originalData.laptop?.category || "",
            brand: originalData.laptop?.brand || "",
            model: originalData.laptop?.model || "",
            launch_date: originalData.laptop?.launch_date || "",
            colors: originalData.laptop?.colors || [],
            cpu: originalData.laptop?.cpu || {},
            display: originalData.laptop?.display || {},
            memory: originalData.laptop?.memory || {},
            storage: originalData.laptop?.storage || {},
            battery: originalData.laptop?.battery || {},
            connectivity: originalData.laptop?.connectivity || {},
            physical: originalData.laptop?.physical || {},
            software: originalData.laptop?.software || {},
            features: originalData.laptop?.features || [],
            warranty: originalData.laptop?.warranty || {},
          },
          images: originalData.images || [],
          variants: originalData.variants || [],
        };
        setFormData(transformed);
      } else {
        setFormData({
          product: { name: "", brand_id: "" },
          laptop: {
            category: "",
            brand: "",
            model: "",
            launch_date: "",
            colors: [],
            cpu: {},
            display: {},
            memory: {},
            storage: {},
            battery: {},
            connectivity: {},
            physical: {},
            software: {},
            features: [],
            warranty: {},
          },
          images: [],
          variants: [],
        });
      }
      setHasChanges(false);
      showToast("Form Reset", "All changes discarded", "info");
    }
  };

  // Form submit handler
  const handleSubmit = async (publish = publishEnabled) => {
    setIsLoading(true);

    // Read live DOM fallback via ref for fields that may be edited but not flushed to state yet
    const domModel = modelRef.current?.value;
    const modelValue =
      (domModel !== undefined && domModel !== null
        ? domModel
        : formData.laptop.model) || "";
    console.debug(
      "Model values -> domModel:",
      domModel,
      "stateModel:",
      formData.laptop.model,
    );
    const productName = (formData.product.name || "").trim();
    const brandId = formData.product.brand_id;
    console.debug(
      "brandId (before validation):",
      brandId,
      "formData.product.brand_id:",
      formData.product.brand_id,
    );

    // Basic validation (use DOM fallback for model)
    if (!productName) {
      console.debug(
        "Validation failed: product.name empty",
        formData.product.name,
      );
      showToast("Validation Error", "Laptop name is required", "error");
      setIsLoading(false);
      return;
    }

    if (!brandId) {
      console.debug(
        "Validation failed: brand_id empty",
        formData.product.brand_id,
      );
      showToast("Validation Error", "Brand is required", "error");
      setIsLoading(false);
      return;
    }

    if (!modelValue.trim()) {
      console.debug("Validation failed: model empty", modelValue);
      showToast("Validation Error", "Input model is required", "error");
      // Focus and highlight the model input so user sees the failure immediately
      if (modelRef && modelRef.current) {
        try {
          modelRef.current.focus();
          modelRef.current.scrollIntoView({
            behavior: "smooth",
            block: "center",
          });
          modelRef.current.classList.add("ring-2", "ring-red-500");
          setTimeout(() => {
            modelRef.current &&
              modelRef.current.classList.remove("ring-2", "ring-red-500");
          }, 1600);
        } catch (err) {
          console.debug("Focus highlight failed:", err);
        }
      } else {
        console.debug("modelRef not available at validation time", modelRef);
      }
      setIsLoading(false);
      return;
    }

    try {
      // Build a submit copy using live model value (to avoid stale state race)
      const effectiveForm = {
        ...formData,
        laptop: { ...formData.laptop, model: modelValue },
      };
      console.debug("Submitting effectiveForm:", effectiveForm);
      const token = Cookies.get("authToken");
      const submitData = {
        product: {
          name: effectiveForm.product.name,
          brand_id: Number(effectiveForm.product.brand_id),
        },
        laptop: {
          category: effectiveForm.laptop.category,
          brand: effectiveForm.laptop.brand,
          model: effectiveForm.laptop.model,
          launch_date: effectiveForm.laptop.launch_date || null,
          colors: (effectiveForm.laptop.colors || []).filter(
            (color) => color?.name && color?.code,
          ),
          cpu: effectiveForm.laptop.cpu,
          display: effectiveForm.laptop.display,
          memory: effectiveForm.laptop.memory,
          storage: effectiveForm.laptop.storage,
          battery: effectiveForm.laptop.battery,
          connectivity: effectiveForm.laptop.connectivity,
          physical: effectiveForm.laptop.physical,
          software: effectiveForm.laptop.software,
          features: (effectiveForm.laptop.features || []).filter(Boolean),
          warranty: effectiveForm.laptop.warranty,
        },
        images: formData.images,
        variants: (formData.variants || []).map((v) => ({
          ram: v.ram || null,
          storage: v.storage || null,
          base_price: v.base_price ? Number(v.base_price) : null,
          stores: (v.stores || []).map((s) => ({
            store_name: s.store_name || null,
            price: s.price ? Number(s.price) : null,
            url: s.url || null,
            offer_text: s.offer_text || null,
            // map frontend 'offers' / 'discount' into delivery_info so DB persists
            delivery_info: s.offers || s.delivery_info || null,
            // keep discount as-is in payload (DB doesn't have discount column for variant_store_prices)
            discount: s.discount || null,
          })),
        })),
        published: publish,
      };

      const res = await fetch(buildUrl(`/api/laptops/${id}`), {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(submitData),
      });

      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.message || "Failed to update laptop");
      }
      await res.json();
      // After successful update, re-fetch the persisted laptop to sync state
      await fetchLaptopData();
      clearDraft();
      setHasChanges(false);
      showToast(
        "Success",
        `Laptop "${formData.product.name}" updated ${
          publish ? "and published" : "successfully"
        }!`,
        "success",
      );
    } catch (error) {
      console.error("Update laptop error:", error);
      showToast(
        "Update Failed",
        `Error updating laptop: ${error.message}`,
        "error",
      );
    } finally {
      setIsLoading(false);
    }
  };

  // Laptop specification tabs
  const specTabs = [
    { id: "cpu", label: "Processor", icon: FaMicrochip },
    { id: "display", label: "Display", icon: FaDesktop },
    { id: "memory", label: "Memory", icon: FaMemory },
    { id: "storage", label: "Storage", icon: FaHdd },
    { id: "battery", label: "Battery", icon: FaBatteryFull },
    { id: "connectivity", label: "Connectivity", icon: FaWifi },
    { id: "physical", label: "Physical", icon: FaWeightHanging },
    { id: "software", label: "Software", icon: FaCode },
    { id: "warranty", label: "Warranty", icon: FaShieldAlt },
  ];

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
            <div >
              <div >
                <FaSearch  />
                <input
                  type="text"
                  value={searchValue}
                  onChange={(e) => setSearchValue(e.target.value)}

                  placeholder={`Search ${
                    type === "brand" ? "brands" : "categories"
                  }...`}
                  autoFocus
                />
              </div>
            </div>

            <div >
              {filteredOptions.length > 0 ? (
                filteredOptions.map((option, idx) => {
                  const optId = option?.id ?? option?.value ?? String(idx);
                  const optLabel =
                    option?.name ??
                    option?.label ??
                    option?.value ??
                    String(option);
                  const isSelected =
                    String(optId) === String(value) ||
                    String(optLabel) === String(value);
                  return (
                    <button
                      key={optId}
                      type="button"
                      onClick={() => onSelect(option)}

                    >
                      {optLabel}
                    </button>
                  );
                })
              ) : (
                <div >
                  {type === "brand" ? "No brands found" : "No categories found"}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    );
  };

  // Custom Date Picker Component
  const DatePicker = () => {
    const daysInMonth = getDaysInMonth(selectedDate.year, selectedDate.month);
    const daysArray = Array.from({ length: daysInMonth }, (_, i) => i + 1);
    const yearsArray = generateYears();

    return (
      <div  ref={datePickerRef}>
        <button
          type="button"
          onClick={() => setShowDatePicker(!showDatePicker)}

        >
          <div >
            <FaCalendar  />
            <span

            >
              {formData.laptop.launch_date
                ? new Date(formData.laptop.launch_date).toLocaleDateString(
                    "en-US",
                    {
                      year: "numeric",
                      month: "short",
                      day: "numeric",
                    },
                  )
                : "Select Launch Date"}
            </span>
          </div>
          <FaChevronDown

          />
        </button>

        {showDatePicker && (
          <div >
            <div >
              <h3 >Select Date</h3>
              <button
                type="button"
                onClick={() => setShowDatePicker(false)}

              >
                <FaTimes />
              </button>
            </div>

            <div >
              <div>
                <label >
                  Year
                </label>
                <div >
                  {yearsArray.map((year) => (
                    <button
                      key={year}
                      type="button"
                      onClick={() =>
                        setSelectedDate((prev) => ({ ...prev, year }))
                      }

                    >
                      {year}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label >
                  Month
                </label>
                <div >
                  {months.map((month, index) => (
                    <button
                      key={month}
                      type="button"
                      onClick={() =>
                        setSelectedDate((prev) => ({ ...prev, month: index }))
                      }

                    >
                      {month.substring(0, 3)}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label >
                  Day
                </label>
                <div >
                  {daysArray.map((day) => (
                    <button
                      key={day}
                      type="button"
                      onClick={() =>
                        setSelectedDate((prev) => ({ ...prev, day }))
                      }

                    >
                      {day}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div >
              <div >
                Selected: {selectedDate.day} {months[selectedDate.month]}{" "}
                {selectedDate.year}
              </div>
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

  // Show loading state while fetching
  if (isFetching) {
    return (
      <div >
        <div >
          <FaSpinner  />
          <p >Loading laptop data...</p>
        </div>
      </div>
    );
  }

  return (
    <div >
      {/* Toast Container */}
      <div >
        {toasts.map((toast) => (
          <Toast key={toast.id} toast={toast} />
        ))}
      </div>

      {/* Header */}
      <div >
        <div >
          <div>
            <div >
              <h1 >
                Edit Laptop
              </h1>
              {hasChanges && (
                <span >
                  Unsaved Changes
                </span>
              )}
            </div>
            <p >
              Editing: {originalData?.product?.name || "Laptop"}
            </p>
          </div>

          <div >
            {hasChanges && (
              <>
                <button
                  onClick={resetForm}

                >
                  <FaHistory />
                  Discard Changes
                </button>
                <button
                  onClick={saveAsDraft}
                  disabled={isSavingDraft}

                >
                  {isSavingDraft ? (
                    <FaSpinner  />
                  ) : (
                    <FaSave />
                  )}
                  {isSavingDraft ? "Saving..." : "Save Draft"}
                </button>
              </>
            )}
            <button
              onClick={() => navigate(`/laptops/${id}`)}

            >
              <FaEye />
              View
            </button>
            <button
              onClick={() => navigate("/laptops")}

            >
              Cancel
            </button>
            <button
              onClick={() => handleSubmit()}
              disabled={isLoading || !hasChanges}

            >
              {isLoading ? <FaSpinner  /> : <FaSave />}
              {isLoading ? "Updating..." : "Update Laptop"}
            </button>
          </div>
        </div>

        {/* Quick Stats */}
        <div >
          <div >
            <div >Images</div>
            <div >
              {formData.images.length}
            </div>
          </div>
          <div >
            <div >Variants</div>
            <div >
              {formData.variants.length}
            </div>
          </div>
          <div >
            <div >Colors</div>
            <div >
              {formData.laptop.colors.length}
            </div>
          </div>
          <div >
            <div >Status</div>
            <div

            >
              {publishEnabled ? "Published" : "Draft"}
            </div>
          </div>
        </div>
      </div>

      <div >
        {/* Basic Information Section */}
        <div >
          <button
            onClick={() => toggleSection("basic")}

          >
            <div >
              <div >
                <FaLaptop  />
              </div>
              <div >
                <h2 >
                  Basic Information
                </h2>
                <p >
                  Name, brand, model and category
                </p>
              </div>
            </div>
            {expandedSections.basic ? <FaChevronDown /> : <FaChevronRight />}
          </button>

          {expandedSections.basic && (
            <div >
              <div >
                <div>
                  <label >
                    Laptop Name *
                  </label>
                  <input
                    type="text"
                    name="name"
                    value={formData.product.name}
                    onChange={handleChange}
                    required

                    placeholder="e.g., HP Pavilion 13"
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
                    Model *
                  </label>
                  <input
                    type="text"
                    id="laptop-model-input"
                    name="model"
                    ref={modelRef}
                    value={formData.laptop.model}
                    onChange={(e) => {
                      const v = e.target.value;
                      setFormData((prev) => ({
                        ...prev,
                        laptop: { ...prev.laptop, model: v },
                      }));
                    }}
                    required

                    placeholder="e.g., 14-dv2056TU"
                  />
                </div>

                <div>
                  <label >
                    Category *
                  </label>
                  <CustomDropdown
                    value={formData.laptop.category}
                    placeholder="Select Category"
                    isOpen={showCategoryDropdown}
                    setIsOpen={setShowCategoryDropdown}
                    searchValue={categorySearch}
                    setSearchValue={setCategorySearch}
                    filteredOptions={filteredCategories}
                    onSelect={handleCategorySelect}
                    selectedLabel={(() => {
                      const sel = categoriesList.find(
                        (c) => c.value === formData.laptop.category,
                      );
                      return sel ? sel.label : formData.laptop.category;
                    })()}
                    dropdownRef={categoryDropdownRef}
                    type="category"
                  />
                </div>

                <div >
                  <label >
                    Launch Date
                  </label>
                  <DatePicker />
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Images Section */}
        <div >
          <button
            onClick={() => toggleSection("images")}

          >
            <div >
              <div >
                <FaCamera  />
              </div>
              <div >
                <h2 >Images</h2>
                <p >
                  {formData.images.length} images uploaded
                </p>
              </div>
            </div>
            {expandedSections.images ? <FaChevronDown /> : <FaChevronRight />}
          </button>

          {expandedSections.images && (
            <div >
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

              <div >
                <input
                  type="file"
                  accept="image/*"
                  multiple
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
        </div>

        {/* Colors Section */}
        <div >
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
                  {formData.laptop.colors.length} colors added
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

              {formData.laptop.colors.map((color, index) => (
                <div
                  key={index}

                >
                  <div >
                    <h4 >
                      Color #{index + 1}
                    </h4>
                    <button
                      onClick={() => {
                        setFormData((prev) => {
                          const newColors = (prev.laptop.colors || []).filter(
                            (_, i) => i !== index,
                          );
                          return {
                            ...prev,
                            laptop: { ...prev.laptop, colors: newColors },
                          };
                        });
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
                          const v = e.target.value;
                          setFormData((prev) => {
                            const newColors = (prev.laptop.colors || []).map(
                              (c, i) => (i === index ? { ...c, name: v } : c),
                            );
                            return {
                              ...prev,
                              laptop: { ...prev.laptop, colors: newColors },
                            };
                          });
                        }}
                        placeholder="e.g., Natural Silver, Space Gray"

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
                            const v = e.target.value;
                            setFormData((prev) => {
                              const newColors = (prev.laptop.colors || []).map(
                                (c, i) => (i === index ? { ...c, code: v } : c),
                              );
                              return {
                                ...prev,
                                laptop: { ...prev.laptop, colors: newColors },
                              };
                            });
                          }}

                        />
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Features Section */}
        <div >
          <button
            onClick={() => toggleSection("features")}

          >
            <div >
              <div >
                <FaStar  />
              </div>
              <div >
                <h2 >Features</h2>
                <p >
                  {formData.laptop.features.length} features added
                </p>
              </div>
            </div>
            {expandedSections.features ? <FaChevronDown /> : <FaChevronRight />}
          </button>

          {expandedSections.features && (
            <div >
              <button
                onClick={addFeature}

              >
                <FaPlus  />
                <span>Add Feature</span>
              </button>

              {formData.laptop.features.map((feature, index) => (
                <div
                  key={index}

                >
                  <input
                    type="text"
                    value={feature}
                    onChange={(e) => {
                      const v = e.target.value;
                      setFormData((prev) => {
                        const newFeatures = (prev.laptop.features || []).map(
                          (f, i) => (i === index ? v : f),
                        );
                        return {
                          ...prev,
                          laptop: { ...prev.laptop, features: newFeatures },
                        };
                      });
                    }}
                    placeholder="e.g., Backlit Keyboard"

                  />
                  <button
                    onClick={() => {
                      setFormData((prev) => {
                        const newFeatures = (prev.laptop.features || []).filter(
                          (_, i) => i !== index,
                        );
                        return {
                          ...prev,
                          laptop: { ...prev.laptop, features: newFeatures },
                        };
                      });
                    }}

                  >
                    <FaTrash />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Variants & Stores Section */}
        <div >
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
                        setFormData((prev) => {
                          const newVariants = (prev.variants || []).filter(
                            (_, i) => i !== index,
                          );
                          return { ...prev, variants: newVariants };
                        });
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
                          const v = opt.name;
                          setFormData((prev) => {
                            const newVariants = (prev.variants || []).map(
                              (vt, i) => (i === index ? { ...vt, ram: v } : vt),
                            );
                            return { ...prev, variants: newVariants };
                          });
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
                          const v = opt.name;
                          setFormData((prev) => {
                            const newVariants = (prev.variants || []).map(
                              (vt, i) =>
                                i === index ? { ...vt, storage: v } : vt,
                            );
                            return { ...prev, variants: newVariants };
                          });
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
                          const v = e.target.value;
                          setFormData((prev) => {
                            const newVariants = (prev.variants || []).map(
                              (vt, i) =>
                                i === index ? { ...vt, base_price: v } : vt,
                            );
                            return { ...prev, variants: newVariants };
                          });
                        }}
                        placeholder="e.g., 65999"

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
                                const v = opt.name;
                                setFormData((prev) => {
                                  const newVariants = (prev.variants || []).map(
                                    (vt, vi) =>
                                      vi === index
                                        ? {
                                            ...vt,
                                            stores: (vt.stores || []).map(
                                              (st, si) =>
                                                si === storeIndex
                                                  ? { ...st, store_name: v }
                                                  : st,
                                            ),
                                          }
                                        : vt,
                                  );
                                  return { ...prev, variants: newVariants };
                                });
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
                                const v = e.target.value;
                                setFormData((prev) => {
                                  const newVariants = (prev.variants || []).map(
                                    (vt, vi) =>
                                      vi === index
                                        ? {
                                            ...vt,
                                            stores: (vt.stores || []).map(
                                              (st, si) =>
                                                si === storeIndex
                                                  ? { ...st, price: v }
                                                  : st,
                                            ),
                                          }
                                        : vt,
                                  );
                                  return { ...prev, variants: newVariants };
                                });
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
                                const v = e.target.value;
                                setFormData((prev) => {
                                  const newVariants = (prev.variants || []).map(
                                    (vt, vi) =>
                                      vi === index
                                        ? {
                                            ...vt,
                                            stores: (vt.stores || []).map(
                                              (st, si) =>
                                                si === storeIndex
                                                  ? { ...st, discount: v }
                                                  : st,
                                            ),
                                          }
                                        : vt,
                                  );
                                  return { ...prev, variants: newVariants };
                                });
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
                                const v = e.target.value;
                                setFormData((prev) => {
                                  const newVariants = (prev.variants || []).map(
                                    (vt, vi) =>
                                      vi === index
                                        ? {
                                            ...vt,
                                            stores: (vt.stores || []).map(
                                              (st, si) =>
                                                si === storeIndex
                                                  ? { ...st, offers: v }
                                                  : st,
                                            ),
                                          }
                                        : vt,
                                  );
                                  return { ...prev, variants: newVariants };
                                });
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
                                const v = e.target.value;
                                setFormData((prev) => {
                                  const newVariants = (prev.variants || []).map(
                                    (vt, vi) =>
                                      vi === index
                                        ? {
                                            ...vt,
                                            stores: (vt.stores || []).map(
                                              (st, si) =>
                                                si === storeIndex
                                                  ? { ...st, url: v }
                                                  : st,
                                            ),
                                          }
                                        : vt,
                                  );
                                  return { ...prev, variants: newVariants };
                                });
                              }}
                              placeholder="https://store.com/product"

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
                                const v = e.target.value;
                                setFormData((prev) => {
                                  const newVariants = (prev.variants || []).map(
                                    (vt, vi) =>
                                      vi === index
                                        ? {
                                            ...vt,
                                            stores: (vt.stores || []).map(
                                              (st, si) =>
                                                si === storeIndex
                                                  ? { ...st, offer_text: v }
                                                  : st,
                                            ),
                                          }
                                        : vt,
                                  );
                                  return { ...prev, variants: newVariants };
                                });
                              }}
                              placeholder="e.g., Limited time offer"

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

        {/* Specifications Section */}
        <div >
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

              <div >
                <div >
                  {getDefaultFields(activeSpecTab).map((field) => (
                    <div key={field}>
                      <label >
                        {field.replace(/_/g, " ")}
                      </label>
                      <input
                        type="text"
                        value={formData.laptop[activeSpecTab]?.[field] || ""}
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
                            formData.laptop[activeSpecTab]?.[customField] || ""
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

        {/* Warranty Section */}
        <div >
          <button
            onClick={() => toggleSection("warranty")}

          >
            <div >
              <div >
                <FaShieldAlt  />
              </div>
              <div >
                <h2 >
                  Warranty Details
                </h2>
                <p >
                  Warranty information and support
                </p>
              </div>
            </div>
            {expandedSections.warranty ? <FaChevronDown /> : <FaChevronRight />}
          </button>

          {expandedSections.warranty && (
            <div >
              <div >
                <div>
                  <label >
                    Warranty Years
                  </label>
                  <input
                    type="text"
                    value={formData.laptop.warranty.years || ""}
                    onChange={(e) =>
                      handleJsonbChange("warranty", "years", e.target.value)
                    }

                    placeholder="e.g., 1 year"
                  />
                </div>
                <div>
                  <label >
                    Warranty Type
                  </label>
                  <input
                    type="text"
                    value={formData.laptop.warranty.type || ""}
                    onChange={(e) =>
                      handleJsonbChange("warranty", "type", e.target.value)
                    }

                    placeholder="e.g., Onsite, Carry-in"
                  />
                </div>
                <div>
                  <label >
                    Onsite Service
                  </label>
                  <select
                    value={formData.laptop.warranty.onsite_service || ""}
                    onChange={(e) =>
                      handleJsonbChange(
                        "warranty",
                        "onsite_service",
                        e.target.value,
                      )
                    }

                  >
                    <option value="">Select</option>
                    <option value="Yes">Yes</option>
                    <option value="No">No</option>
                  </select>
                </div>
                <div>
                  <label >
                    International Warranty
                  </label>
                  <select
                    value={
                      formData.laptop.warranty.international_warranty || ""
                    }
                    onChange={(e) =>
                      handleJsonbChange(
                        "warranty",
                        "international_warranty",
                        e.target.value,
                      )
                    }

                  >
                    <option value="">Select</option>
                    <option value="Yes">Yes</option>
                    <option value="No">No</option>
                  </select>
                </div>
                <div>
                  <label >
                    Extendable
                  </label>
                  <select
                    value={formData.laptop.warranty.extendable || ""}
                    onChange={(e) =>
                      handleJsonbChange(
                        "warranty",
                        "extendable",
                        e.target.value,
                      )
                    }

                  >
                    <option value="">Select</option>
                    <option value="Yes">Yes</option>
                    <option value="No">No</option>
                  </select>
                </div>
              </div>
            </div>
          )}
        </div>

        <ProductNewsAssignments productId={id} productLabel="laptop" />

        {/* Publish & Actions Section */}
        <div >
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
                      ? "Laptop is published and visible to users"
                      : "Laptop is saved as draft"}
                  </div>
                </div>
              </div>

              <div >
                <button
                  onClick={() => setPublishEnabled(!publishEnabled)}

                >
                  {publishEnabled ? "Published" : "Draft"}
                </button>

                <button
                  onClick={() => {
                    if (window.confirm("Duplicate this laptop?")) {
                      navigate(`/laptops/create?duplicate=${id}`);
                    }
                  }}

                >
                  <FaCopy />
                  Duplicate
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Final Actions */}
        <div >
          <button
            onClick={() => handleSubmit()}
            disabled={isLoading || !hasChanges}

          >
            {isLoading ? (
              <>
                <FaSpinner  />
                <span>Updating...</span>
              </>
            ) : (
              <>
                <FaSave />
                <span>Update Laptop</span>
              </>
            )}
          </button>

          <button
            onClick={() => navigate("/laptops")}

          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
};

export default EditLaptop;




