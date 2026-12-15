// components/EditHomeAppliance.js
import React, { useState, useEffect, useRef, createRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import Cookies from "js-cookie";
import { buildUrl } from "../api";
import {
  getTvImageSizes,
  uploadToCloudinary,
  uploadTvImage,
  deleteTvImage,
} from "../config/cloudinary";
import { formatImageSize, sumImageSizes } from "../utils/imageSize";
import useFormDraft from "../hooks/useFormDraft";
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
  FaEdit,
  FaEye,
} from "react-icons/fa";

const EditHomeAppliance = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    product: {
      name: "",
      brand_id: "",
    },
    home_appliance: {
      appliance_type: "television",
      model_number: "",
      manufacturer_model: "",
      launch_date: "",
      release_year: new Date().getFullYear(),
      country_of_origin: "",
      key_specs_json: {},
      basic_info_json: {},
      display_json: {},
      video_engine_json: {},
      audio_json: {},
      smart_tv_json: {},
      connectivity_json: {},
      ports_json: {},
      power_json: {},
      gaming_json: {},
      dimensions_json: {},
      design_json: {},
      physical_json: {},
      product_details_json: {},
      in_the_box_json: {},
      warranty_json: {},
      storage_json: {},
      rating_json: {},
      specifications: {},
      features: [],
      performance: {},
      physical_details: {},
      warranty: {},
    },
    images: [],
    variants: [],
    published: false,
  });
  const [tvSource, setTvSource] = useState({});

  const [isLoading, setIsLoading] = useState(false);
  const [isFetching, setIsFetching] = useState(true);
  const [imageUploadType, setImageUploadType] = useState("front");
  const [imageSizesByUrl, setImageSizesByUrl] = useState({});
  const [activeStep, setActiveStep] = useState(2);
  const { clearDraft } = useFormDraft({
    draftKey: `hooks-admin:edit-tv:${id}`,
    value: formData,
    setValue: setFormData,
    enabled: false,
  });
  const [activeSpecTab, setActiveSpecTab] = useState("key_specs_json");
  const [customJsonFields, setCustomJsonFields] = useState({});
  const [brandsList, setBrandsList] = useState([]);
  const [applianceOptions, setApplianceOptions] = useState([]);
  const [storesList, setStoresList] = useState([]);
  const [memoryOptions, setMemoryOptions] = useState({
    rams: [],
    storages: [],
  });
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
  const [showStorageDropdown, setShowStorageDropdown] = useState({});
  const [showStoreDropdown, setShowStoreDropdown] = useState({});
  const [brandSearch, setBrandSearch] = useState("");
  const [applianceSearch, setApplianceSearch] = useState("");
  const [storageSearch, setStorageSearch] = useState({});
  const [storeSearch, setStoreSearch] = useState({});

  // Refs for dropdown closing
  const brandDropdownRef = useRef(null);
  const applianceDropdownRef = useRef(null);
  const yearDropdownRef = useRef(null);
  const storageDropdownRefs = useRef({});
  const storeDropdownRefs = useRef({});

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
    "dimensions_json",
    "design_json",
    "physical_json",
    "product_details_json",
    "in_the_box_json",
    "warranty_json",
    "storage_json",
    "rating_json",
  ];

  const specTabs = [
    {
      id: "key_specs_json",
      label: "Key Specs",
      icon: FaBox,
      helpText:
        "Primary highlights like screen size, resolution, HDR, and smart support.",
    },
    {
      id: "display_json",
      label: "Display",
      icon: FaTv,
      helpText:
        "Panel, refresh rate, brightness, contrast, color and motion details.",
    },
    {
      id: "audio_json",
      label: "Audio",
      icon: FaBolt,
      helpText: "Speakers, output power, Dolby support, and sound features.",
    },
    {
      id: "smart_tv_json",
      label: "Smart TV",
      icon: FaHome,
      helpText: "OS, app ecosystem, assistants, mirroring, and smart features.",
    },
    {
      id: "connectivity_json",
      label: "Connectivity",
      icon: FaIndustry,
      helpText:
        "Wi-Fi, Bluetooth, Ethernet, casting, and platform connectivity.",
    },
    {
      id: "ports_json",
      label: "Ports",
      icon: FaTag,
      helpText:
        "HDMI, USB, optical, ARC/eARC, RF input, and physical I/O details.",
    },
    {
      id: "power_json",
      label: "Power",
      icon: FaBolt,
      helpText:
        "Power consumption, eco mode, supply details, and standby usage.",
    },
    {
      id: "gaming_json",
      label: "Gaming",
      icon: FaBolt,
      helpText:
        "ALLM, VRR, HDMI 2.1, input lag, and gaming readiness settings.",
    },
    {
      id: "dimensions_json",
      label: "Dimensions",
      icon: FaRuler,
      helpText:
        "Width, height, depth, weight, mount support, and stand information.",
    },
    {
      id: "design_json",
      label: "Design",
      icon: FaIndustry,
      helpText: "Bezel, body color, stand style/color, and material details.",
    },
    {
      id: "warranty_json",
      label: "Warranty",
      icon: FaShieldAlt,
      helpText: "Product/panel warranty, service type, and origin details.",
    },
    {
      id: "rating_json",
      label: "Ratings",
      icon: FaStar,
      helpText: "Overall, expert, and user ratings for the TV model.",
    },
    {
      id: "basic_info_json",
      label: "Basic Info",
      icon: FaInfoCircle,
      helpText: "Model identifier and launch year basics.",
    },
    {
      id: "video_engine_json",
      label: "Video Engine",
      icon: FaBolt,
      helpText:
        "Image processor and upscaling/video processing related settings.",
    },
    {
      id: "physical_json",
      label: "Physical",
      icon: FaRuler,
      helpText: "General physical attributes grouped under physical details.",
    },
    {
      id: "product_details_json",
      label: "Product Details",
      icon: FaCalendar,
      helpText:
        "Additional product details like launch timeline and origin metadata.",
    },
    {
      id: "in_the_box_json",
      label: "In The Box",
      icon: FaBox,
      helpText: "Box contents such as remote, cables, and documentation.",
    },
  ];

  const toObject = (value) =>
    value && typeof value === "object" && !Array.isArray(value) ? value : {};

  const normalizeFormScalar = (value) => {
    if (value === null || value === undefined) return "";
    if (Array.isArray(value)) return JSON.stringify(value);
    if (typeof value === "object") return JSON.stringify(value);
    return String(value);
  };

  const sectionToFormInputs = (section, prefix = "", output = {}) => {
    Object.entries(toObject(section)).forEach(([key, value]) => {
      const path = prefix ? `${prefix}.${key}` : key;
      if (value && typeof value === "object" && !Array.isArray(value)) {
        sectionToFormInputs(value, path, output);
      } else {
        output[path] = normalizeFormScalar(value);
      }
    });
    return output;
  };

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

  const sectionFromFormInputs = (section) => {
    const normalized = {};
    Object.entries(toObject(section)).forEach(([key, value]) => {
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

  const formatFieldLabel = (field) =>
    field
      .split(".")
      .map((part) => part.replace(/_/g, " "))
      .join(" / ");

  // Fetch appliance data by ID
  useEffect(() => {
    const fetchApplianceData = async () => {
      try {
        setIsFetching(true);
        const token = Cookies.get("authToken");
        const res = await fetch(buildUrl(`/api/tvs/${id}`), {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });

        if (!res.ok) {
          if (res.status === 404) {
            showToast("Not Found", "Television not found", "error");
            setIsFetching(false);
            return;
          }
          const errText = await res.text().catch(() => "");
          throw new Error(
            errText || `Failed to fetch appliance data (${res.status})`,
          );
        }

        const data = await res.json();

        // Support both legacy and tv response shapes.
        const ha = data.tv || data.home_appliance || data;
        setTvSource(ha);

        const applianceTypeValue = "television";

        const sourceWarranty = toObject(ha.warranty_json);
        const sourcePhysical = toObject(ha.physical_json);
        const sourceProductDetails = toObject(ha.product_details_json);
        const sourceBasicInfo = toObject(ha.basic_info_json);

        const rawDimensions =
          Object.keys(toObject(ha.dimensions_json)).length > 0
            ? toObject(ha.dimensions_json)
            : toObject(sourcePhysical.dimensions_json);

        const rawDesign =
          Object.keys(toObject(ha.design_json)).length > 0
            ? toObject(ha.design_json)
            : toObject(sourcePhysical.design_json);

        const rawRating =
          Object.keys(toObject(ha.rating_json)).length > 0
            ? toObject(ha.rating_json)
            : toObject(sourceWarranty.rating_json);

        const rawInTheBox =
          Object.keys(toObject(ha.in_the_box_json)).length > 0
            ? toObject(ha.in_the_box_json)
            : Array.isArray(sourceWarranty.in_the_box)
              ? { in_the_box: sourceWarranty.in_the_box }
              : {};

        const basicInfoSection = sectionToFormInputs({
          ...sourceBasicInfo,
          ...(ha.model_number || ha.model || ha.modelNumber
            ? {
                model_number:
                  ha.model_number || ha.model || ha.modelNumber || "",
              }
            : {}),
          ...(ha.release_year ||
          ha.releaseYear ||
          sourceProductDetails.launch_year ||
          sourceBasicInfo.launch_year
            ? {
                launch_year:
                  ha.release_year ||
                  ha.releaseYear ||
                  sourceProductDetails.launch_year ||
                  sourceBasicInfo.launch_year,
              }
            : {}),
        });

        const productDetailsSection = sectionToFormInputs({
          ...sourceProductDetails,
          ...(ha.country_of_origin ||
          ha.countryOfOrigin ||
          sourceWarranty.country_of_origin
            ? {
                country_of_origin:
                  ha.country_of_origin ||
                  ha.countryOfOrigin ||
                  sourceWarranty.country_of_origin,
              }
            : {}),
        });

        const tvSections = {
          key_specs_json: sectionToFormInputs({
            ...toObject(ha.key_specs_json),
            ...toObject(ha.specifications),
          }),
          basic_info_json: basicInfoSection,
          display_json: sectionToFormInputs(toObject(ha.display_json)),
          video_engine_json: sectionToFormInputs({
            ...toObject(ha.video_engine_json),
            ...toObject(ha.performance),
          }),
          audio_json: sectionToFormInputs(toObject(ha.audio_json)),
          smart_tv_json: sectionToFormInputs(toObject(ha.smart_tv_json)),
          connectivity_json: sectionToFormInputs(
            toObject(ha.connectivity_json),
          ),
          ports_json: sectionToFormInputs(toObject(ha.ports_json)),
          power_json: sectionToFormInputs(toObject(ha.power_json)),
          gaming_json: sectionToFormInputs(toObject(ha.gaming_json)),
          dimensions_json: sectionToFormInputs(rawDimensions),
          design_json: sectionToFormInputs(rawDesign),
          physical_json: sectionToFormInputs(sourcePhysical),
          product_details_json: productDetailsSection,
          in_the_box_json: sectionToFormInputs(rawInTheBox),
          warranty_json: sectionToFormInputs({
            ...sourceWarranty,
            ...toObject(ha.warranty),
          }),
          storage_json: sectionToFormInputs(toObject(ha.storage_json)),
          rating_json: sectionToFormInputs(rawRating),
        };

        const legacySpecificationSection = {
          ...tvSections.key_specs_json,
          ...tvSections.display_json,
        };
        const legacyPerformanceSection = {
          ...tvSections.video_engine_json,
          ...tvSections.audio_json,
          ...tvSections.smart_tv_json,
          ...tvSections.connectivity_json,
          ...tvSections.ports_json,
          ...tvSections.power_json,
          ...tvSections.gaming_json,
        };
        const legacyPhysicalSection = {
          ...tvSections.physical_json,
          ...tvSections.dimensions_json,
          ...tvSections.design_json,
        };
        const legacyWarrantySection = {
          ...tvSections.warranty_json,
          ...tvSections.rating_json,
        };

        const normalizedVariants = (
          Array.isArray(data.variants)
            ? data.variants
            : Array.isArray(data.variants_json)
              ? data.variants_json
              : []
        ).map((variant, index) => {
          const row = toObject(variant);
          const rawStores = Array.isArray(row.stores)
            ? row.stores
            : Array.isArray(row.store_prices)
              ? row.store_prices
              : [];
          const rawImages = Array.isArray(row.images)
            ? row.images
            : Array.isArray(row.images_json)
              ? row.images_json
              : [];

          return {
            variant_key:
              row.variant_key || row.screen_size || `tv_variant_${index + 1}`,
            screen_size: row.screen_size || row.size || row.variant_key || "",
            attributes: toObject(row.attributes),
            base_price:
              row.base_price !== undefined && row.base_price !== null
                ? String(row.base_price)
                : "",
            images: rawImages.filter(Boolean),
            stores: rawStores.map((store) => ({
              store_name: store?.store_name || store?.store || "",
              price:
                store?.price !== undefined && store?.price !== null
                  ? String(store.price)
                  : "",
              url: store?.url || "",
              offer_text: store?.offer_text || "",
              delivery_info: store?.delivery_info || "",
            })),
          };
        });

        const normalizedImages = Array.isArray(data.images)
          ? data.images
          : Array.isArray(data.images_json)
            ? data.images_json
            : Array.isArray(ha.images_json)
              ? ha.images_json
              : [];

        const featureList = Array.isArray(ha.features)
          ? ha.features
          : Array.isArray(ha.smart_tv_json?.smart_features)
            ? ha.smart_tv_json.smart_features
            : Array.isArray(ha.smart_tv_json?.supported_apps)
              ? ha.smart_tv_json.supported_apps
              : [];

        // Transform API response to match form structure
        setFormData({
          product: {
            name: data.product?.name || data.product_name || ha.name || "",
            brand_id:
              data.product?.brand_id ?? data.brand_id ?? ha.brand_id ?? "",
          },
          home_appliance: {
            appliance_type: "television",
            model_number:
              ha.model_number ||
              ha.modelNumber ||
              ha.model ||
              ha.basic_info_json?.model_number ||
              "",
            manufacturer_model: ha.manufacturer_model || "",
            launch_date: ha.launch_date
              ? String(ha.launch_date).slice(0, 10)
              : "",
            release_year:
              ha.release_year ||
              ha.releaseYear ||
              ha.product_details_json?.launch_year ||
              ha.basic_info_json?.launch_year ||
              new Date().getFullYear(),
            country_of_origin:
              ha.country_of_origin ||
              ha.countryOfOrigin ||
              ha.product_details_json?.country_of_origin ||
              ha.warranty_json?.country_of_origin ||
              "",
            key_specs_json: tvSections.key_specs_json,
            basic_info_json: tvSections.basic_info_json,
            display_json: tvSections.display_json,
            video_engine_json: tvSections.video_engine_json,
            audio_json: tvSections.audio_json,
            smart_tv_json: tvSections.smart_tv_json,
            connectivity_json: tvSections.connectivity_json,
            ports_json: tvSections.ports_json,
            power_json: tvSections.power_json,
            gaming_json: tvSections.gaming_json,
            dimensions_json: tvSections.dimensions_json,
            design_json: tvSections.design_json,
            physical_json: tvSections.physical_json,
            product_details_json: tvSections.product_details_json,
            in_the_box_json: tvSections.in_the_box_json,
            warranty_json: tvSections.warranty_json,
            rating_json: tvSections.rating_json,
            specifications: legacySpecificationSection,
            features: featureList,
            performance: legacyPerformanceSection,
            physical_details: legacyPhysicalSection,
            warranty: legacyWarrantySection,
          },
          images: normalizedImages,
          variants: normalizedVariants,
          published:
            data.published ?? data.is_published ?? data.publish ?? false,
        });
        try {
          const imageMetadata = await getTvImageSizes(id);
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
          console.error("Could not load TV image sizes:", sizeError);
          showToast(
            "Image sizes unavailable",
            sizeError.message || "Could not load saved image sizes.",
            "info",
          );
        }

        // Extract custom JSON fields
        const sectionMap = tvSectionKeys.reduce((acc, sectionKey) => {
          acc[sectionKey] = tvSections[sectionKey] || {};
          return acc;
        }, {});
        const customFields = {};
        Object.entries(sectionMap).forEach(([field, fieldData]) => {
          const defaultFields = getDefaultFields(field, applianceTypeValue);
          const custom = Object.keys(fieldData).filter(
            (key) => !defaultFields.includes(key),
          );
          if (custom.length) {
            customFields[field] = custom;
          }
        });
        setCustomJsonFields(customFields);
      } catch (error) {
        console.error("Error fetching appliance:", error);
        showToast("Error", "Failed to load television data", "error");
      } finally {
        setIsFetching(false);
      }
    };

    if (id) {
      fetchApplianceData();
    }
    // Fetch auxiliary data (stores & ram/storage options)
    const fetchAux = async () => {
      try {
        const token = Cookies.get("authToken");
        const storesEndpoint = token
          ? buildUrl("/api/online-stores")
          : buildUrl("/api/public/online-stores");
        const storesRes = await fetch(storesEndpoint, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
        if (storesRes.ok) {
          const d = await storesRes.json();
          const rows = (d && (d.data || d.rows || d)) || [];
          setStoresList((rows || []).map((r) => ({ id: r.id, name: r.name })));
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
    fetchAux();
  }, [id]);

  // Fetch brands
  useEffect(() => {
    const fetchBrands = async () => {
      try {
        const res = await fetch(buildUrl("/api/brands"));
        if (!res.ok) return;
        const data = await res.json();
        const brandsArray = data.brands || data || [];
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

  // Fetch appliance categories from API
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
  const filteredBrands = (brandsList || []).filter((brand) => {
    const name =
      typeof brand === "string"
        ? brand
        : brand?.name || brand?.label || brand?.value || "";
    return name.toLowerCase().includes((brandSearch || "").toLowerCase());
  });

  // Filter appliance types based on search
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

  // Handle brand selection from custom dropdown
  const handleBrandSelect = (brand) => {
    const brandId =
      brand && typeof brand === "object"
        ? (brand.id ?? brand._id ?? brand.value ?? brand.name ?? "")
        : (brand ?? "");
    const brandName =
      brand && typeof brand === "object"
        ? (brand.name ?? brand.label ?? brand.value ?? String(brandId))
        : String(brandId || "");

    setFormData((prev) => ({
      ...prev,
      product: {
        ...prev.product,
        brand_id: String(brandId),
      },
      home_appliance: {
        ...prev.home_appliance,
        brand: brandName,
      },
    }));
    setShowBrandDropdown(false);
    setBrandSearch("");
  };

  // Handle appliance type/category selection from custom dropdown
  const handleApplianceSelect = (appliance) => {
    const applianceValue =
      appliance && typeof appliance === "object"
        ? (appliance.value ?? appliance.id ?? appliance.name ?? "")
        : (appliance ?? "");

    setFormData((prev) => ({
      ...prev,
      home_appliance: {
        ...prev.home_appliance,
        appliance_type: String(applianceValue),
      },
    }));
    setShowApplianceDropdown(false);
    setApplianceSearch("");
  };

  // Handle image upload (centralized utility)
  const handleImageUpload = async (files) => {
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
    const productId = Number(id);
    if (!Number.isSafeInteger(productId) || productId <= 0) {
      showToast("Upload Failed", "Reload the TV before uploading images.", "error");
      return;
    }
    setIsLoading(true);

    try {
      const uploadedImages = [];
      for (const file of fileList) {
        const data = await uploadTvImage(productId, file, imageUploadType);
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
      setIsLoading(false);
    }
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

  const handleYearSelect = (year) => {
    setFormData((prev) => ({
      ...prev,
      home_appliance: {
        ...prev.home_appliance,
        release_year: year,
      },
    }));
    setShowYearDropdown(false);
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

  const handlePrimaryPriceChange = (value) => {
    setFormData((previous) => {
      const variants = [...(previous.variants || [])];
      if (!variants.length && value !== "") {
        variants.push({
          variant_key: "",
          screen_size: "",
          attributes: {},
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

  // Duplicate handler removed; using centralized S3 upload above

  // Remove image
  const removeImage = async (index) => {
    const imageUrl = formData.images[index];
    if (!imageUrl) return;
    setIsLoading(true);
    try {
      const result = await deleteTvImage(Number(id), imageUrl);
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
        result.cloudinary_deleted
          ? "Image removed from TV and Cloudinary."
          : "Image removed from the TV. Cloudinary deletion credentials are not configured.",
        result.cloudinary_deleted ? "success" : "info",
      );
    } catch (error) {
      console.error("TV image removal error:", error);
      showToast(
        "Remove Failed",
        error.message || "Failed to remove TV image.",
        "error",
      );
    } finally {
      setIsLoading(false);
    }
  };

  // Get appliance icon based on type
  const getApplianceIcon = (type) => {
    const appliance = applianceTypes.find((app) => app.value === type);
    return appliance ? appliance.icon : FaHome;
  };

  // Get selected brand name
  const getSelectedBrandName = () => {
    if (!formData?.product?.brand_id) return "";
    const bid = String(formData.product.brand_id);
    const selectedBrand = (brandsList || []).find((brand) => {
      if (!brand) return false;
      if (typeof brand === "string") return String(brand) === bid;
      return (
        String(brand.id) === bid ||
        String(brand._id) === bid ||
        String(brand.value) === bid ||
        String(brand.name) === bid
      );
    });
    if (selectedBrand)
      return typeof selectedBrand === "string"
        ? selectedBrand
        : selectedBrand.name ||
            selectedBrand.label ||
            selectedBrand.value ||
            "";
    const byName = (brandsList || []).find((b) => {
      const n = typeof b === "string" ? b : b?.name || b?.label || "";
      return n === formData.product.brand_id;
    });
    return byName ? (typeof byName === "string" ? byName : byName.name) : "";
  };

  // Get selected appliance label
  const getSelectedApplianceLabel = () => {
    const selectedAppliance = applianceTypes.find(
      (app) => app.value === formData.home_appliance.appliance_type,
    );
    return selectedAppliance ? selectedAppliance.label : "";
  };

  // Get default fields for each specification category based on appliance type
  const getDefaultFields = (category, applianceType) => {
    const type = (
      applianceType ||
      formData.home_appliance.appliance_type ||
      ""
    ).toLowerCase();

    const tvDefaults = {
      key_specs_json: [
        "screen_size",
        "resolution",
        "panel_type",
        "refresh_rate",
        "smart_tv",
        "operating_system",
        "hdr_support",
        "audio_output",
        "gaming_ready",
      ],
      basic_info_json: ["model_number", "launch_year", "title"],
      display_json: [
        "panel_type",
        "resolution",
        "refresh_rate",
        "brightness",
        "contrast",
        "color_technology",
        "viewing_angle",
        "hdr_formats",
        "motion_technology",
        "gaming_features",
      ],
      video_engine_json: [
        "processor",
        "upscaling",
        "picture_engine",
        "motion_processing",
      ],
      audio_json: [
        "speaker_type",
        "output_power",
        "dolby_audio",
        "dolby_atmos",
        "dts_support",
        "sound_modes",
        "audio_features",
      ],
      smart_tv_json: [
        "operating_system",
        "app_store",
        "voice_assistant",
        "chromecast",
        "screen_mirroring",
        "ai_recommendations",
        "supported_apps",
        "remote_features",
        "smart_features",
      ],
      connectivity_json: [
        "wifi",
        "bluetooth",
        "ethernet",
        "screen_cast",
        "mobile_connectivity",
        "airplay_support",
      ],
      ports_json: [
        "hdmi",
        "usb",
        "ethernet",
        "optical_audio",
        "audio_jack",
        "arc_earc",
        "rf_in",
      ],
      power_json: [
        "power_consumption",
        "energy_rating",
        "standby_power",
        "eco_mode",
        "power_supply",
      ],
      gaming_json: ["gaming_mode", "vr_r", "allm", "input_lag", "hdmi_2_1"],
      dimensions_json: [
        "width",
        "height",
        "depth",
        "weight",
        "wall_mount_support",
        "wall_mount_size",
        "stand_type",
      ],
      design_json: [
        "bezel_type",
        "body_color",
        "build_material",
        "stand_color",
      ],
      physical_json: [
        "width",
        "height",
        "depth",
        "weight",
        "installation_type",
      ],
      product_details_json: ["launch_year", "country_of_origin"],
      in_the_box_json: ["in_the_box"],
      warranty_json: [
        "product_warranty",
        "panel_warranty",
        "service_type",
        "country_of_origin",
        "in_the_box",
      ],
      rating_json: ["overall_rating", "expert_rating", "user_rating"],
      // Legacy grouped keys (for backward compatibility).
      specifications: [
        "screen_size",
        "resolution",
        "panel_type",
        "refresh_rate",
        "smart_tv",
        "hdr_support",
      ],
      performance: [
        "refresh_rate",
        "audio_output",
        "gaming_ready",
        "energy_rating",
        "power_consumption",
      ],
      physical_details: ["width", "height", "depth", "weight", "stand_type"],
      warranty: [
        "product_warranty",
        "panel_warranty",
        "service_type",
        "country_of_origin",
      ],
    };

    if (type === "television" || type === "tv") {
      return tvDefaults[category] || [];
    }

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
    const specificFields = applianceSpecificFields[type] || {};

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

  // Form submit handler for update
  const handleSubmit = async (e, saveAsDraft = false) => {
    e?.preventDefault();
    setIsLoading(true);
    const shouldPublish = saveAsDraft ? false : formData.published;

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
      const parsedBrandId = Number(formData.product.brand_id);
      const brandId = Number.isFinite(parsedBrandId) ? parsedBrandId : null;

      const parsedSections = tvSectionKeys.reduce((acc, sectionKey) => {
        acc[sectionKey] = sectionFromFormInputs(
          formData.home_appliance[sectionKey],
        );
        return acc;
      }, {});

      const sectionFeatures = Array.isArray(
        parsedSections.smart_tv_json?.smart_features,
      )
        ? parsedSections.smart_tv_json.smart_features.filter(Boolean)
        : Array.isArray(parsedSections.smart_tv_json?.supported_apps)
          ? parsedSections.smart_tv_json.supported_apps.filter(Boolean)
          : [];

      const features = (formData.home_appliance.features || [])
        .map((feature) => String(feature || "").trim())
        .filter(Boolean);

      const mergedFeatures = features.length ? features : sectionFeatures;

      const keySpecs = parsedSections.key_specs_json || {};
      const basicInfo = parsedSections.basic_info_json || {};
      const display = parsedSections.display_json || {};
      const videoEngine = parsedSections.video_engine_json || {};
      const audio = parsedSections.audio_json || {};
      const smartTv = parsedSections.smart_tv_json || {};
      const connectivity = parsedSections.connectivity_json || {};
      const ports = parsedSections.ports_json || {};
      const power = parsedSections.power_json || {};
      const gaming = parsedSections.gaming_json || {};
      const dimensions = parsedSections.dimensions_json || {};
      const design = parsedSections.design_json || {};
      const physical = parsedSections.physical_json || {};
      const productDetails = parsedSections.product_details_json || {};
      const inTheBox = parsedSections.in_the_box_json || {};
      const warranty = parsedSections.warranty_json || {};
      const rating = parsedSections.rating_json || {};

      const mergedBasicInfoJson = {
        ...toObject(tvSource.basic_info_json),
        ...basicInfo,
        model_number:
          formData.home_appliance.model_number ||
          basicInfo.model_number ||
          toObject(tvSource.basic_info_json).model_number ||
          null,
        launch_year:
          releaseYear ||
          basicInfo.launch_year ||
          toObject(tvSource.basic_info_json).launch_year ||
          null,
      };

      const mergedProductDetailsJson = {
        ...toObject(tvSource.product_details_json),
        ...productDetails,
        ...(releaseYear ? { launch_year: releaseYear } : {}),
        ...(countryOfOrigin ? { country_of_origin: countryOfOrigin } : {}),
      };

      const mergedSmartTvJson = {
        ...toObject(tvSource.smart_tv_json),
        ...smartTv,
        ...(mergedFeatures.length ? { smart_features: mergedFeatures } : {}),
      };

      const mergedPhysicalJson = {
        ...toObject(tvSource.physical_json),
        ...physical,
        ...(Object.keys(dimensions).length
          ? { dimensions_json: dimensions }
          : {}),
        ...(Object.keys(design).length ? { design_json: design } : {}),
      };

      const mergedWarrantyJson = {
        ...toObject(tvSource.warranty_json),
        ...warranty,
        ...(Object.keys(rating).length ? { rating_json: rating } : {}),
        ...(countryOfOrigin ? { country_of_origin: countryOfOrigin } : {}),
      };

      const mergedInTheBoxJson = {
        ...toObject(tvSource.in_the_box_json),
        ...inTheBox,
        ...(inTheBox.in_the_box
          ? {}
          : Array.isArray(mergedWarrantyJson.in_the_box)
            ? { in_the_box: mergedWarrantyJson.in_the_box }
            : {}),
      };

      const legacySpecifications = { ...keySpecs, ...display };
      const legacyPerformance = {
        ...videoEngine,
        ...audio,
        ...smartTv,
        ...connectivity,
        ...ports,
        ...power,
        ...gaming,
      };
      const legacyPhysicalDetails = {
        ...physical,
        ...dimensions,
        ...design,
      };
      const legacyWarranty = { ...warranty, ...rating };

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
          const stores = Array.isArray(variant?.stores)
            ? variant.stores
            : Array.isArray(variant?.store_prices)
              ? variant.store_prices
              : [];
          const screenSize = String(
            variant?.screen_size || variant?.variant_key || "",
          ).trim();
          const variantKey = String(
            variant?.variant_key || screenSize || `tv_variant_${index + 1}`,
          ).trim();
          const basePrice =
            variant?.base_price !== undefined &&
            variant?.base_price !== null &&
            variant?.base_price !== ""
              ? Number(variant.base_price)
              : null;
          const images = (Array.isArray(variant?.images) ? variant.images : [])
            .map((img) => String(img || "").trim())
            .filter(Boolean);

          if (!variantKey && !screenSize && !basePrice && !stores.length) {
            return null;
          }

          return {
            variant_key: variantKey,
            screen_size: screenSize || null,
            attributes: toObject(variant?.attributes),
            base_price: Number.isFinite(basePrice) ? basePrice : null,
            images,
            store_prices: normalizeTvStores(stores),
          };
        })
        .filter(Boolean);

      const submitData = {
        product: {
          name: formData.product.name,
          brand_id: brandId,
        },
        product_name: formData.product.name,
        brand_id: brandId,
        category: "television",
        model: formData.home_appliance.model_number,
        manufacturer_model: formData.home_appliance.manufacturer_model,
        launch_date: formData.home_appliance.launch_date || null,
        publish: Boolean(shouldPublish),
        key_specs_json: {
          ...toObject(tvSource.key_specs_json),
          ...keySpecs,
        },
        basic_info_json: mergedBasicInfoJson,
        display_json: {
          ...toObject(tvSource.display_json),
          ...display,
        },
        video_engine_json: {
          ...toObject(tvSource.video_engine_json),
          ...videoEngine,
        },
        audio_json: {
          ...toObject(tvSource.audio_json),
          ...audio,
        },
        smart_tv_json: mergedSmartTvJson,
        gaming_json: {
          ...toObject(tvSource.gaming_json),
          ...gaming,
        },
        ports_json: {
          ...toObject(tvSource.ports_json),
          ...ports,
        },
        connectivity_json: {
          ...toObject(tvSource.connectivity_json),
          ...connectivity,
        },
        power_json: {
          ...toObject(tvSource.power_json),
          ...power,
        },
        physical_json: mergedPhysicalJson,
        product_details_json: mergedProductDetailsJson,
        in_the_box_json: mergedInTheBoxJson,
        warranty_json: {
          ...mergedWarrantyJson,
        },
        storage_json: parsedSections.storage_json || {},
        dimensions_json: dimensions,
        design_json: design,
        rating_json: rating,
        images_json: formData.images,
        variants_json: tvVariants,
        // Backward compatibility for legacy transformer.
        home_appliance: {
          appliance_type: "television",
          model_number: formData.home_appliance.model_number,
          release_year: releaseYear,
          country_of_origin: countryOfOrigin,
          specifications: legacySpecifications,
          features: mergedFeatures,
          performance: legacyPerformance,
          physical_details: legacyPhysicalDetails,
          warranty: legacyWarranty,
        },
        images: formData.images,
        variants: tvVariants.map((v) => ({
          ...v,
          stores: v.store_prices,
        })),
        published: shouldPublish,
      };

      const res = await fetch(buildUrl(`/api/tvs/${id}`), {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(submitData),
      });

      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.message || "Failed to update appliance");
      }

      await res.json();

      showToast(
        "Success",
        `"${formData.product.name}" updated ${
          shouldPublish ? "and published" : "successfully"
        }!`,
        "success",
      );

      // Redirect after success to TV inventory view.
      clearDraft();
      setTimeout(() => {
        navigate("/products/tvs/inventory");
      }, 1500);
    } catch (error) {
      console.error("Update appliance error:", error);
      showToast(
        "Update Failed",
        `Error updating appliance: ${error.message}`,
        "error",
      );
    } finally {
      setIsLoading(false);
    }
  };

  // Toggle publish status
  const togglePublish = () => {
    setFormData((prev) => ({
      ...prev,
      published: !prev.published,
    }));
    showToast(
      "Status Changed",
      `Television set to ${!formData.published ? "published" : "draft"}`,
      "info",
    );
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
          <span >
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
                      {type === "appliance" && Icon && (
                        <Icon  />
                      )}
                      <span>{optLabel}</span>
                    </button>
                  );
                })
              ) : (
                <div >
                  No {type === "brand" ? "brands" : "appliances"} found
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    );
  };

  // Custom Year Dropdown Component
  const YearDropdown = () => {
    return (
      <div  ref={yearDropdownRef}>
        <button
          type="button"
          onClick={() => setShowYearDropdown(!showYearDropdown)}

        >
          <div >
            <FaCalendar  />
            <span

            >
              {formData.home_appliance.release_year || "Select Year"}
            </span>
          </div>
          <FaChevronDown

          />
        </button>

        {showYearDropdown && (
          <div >
            <div >
              {yearsList.map((year) => (
                <button
                  key={year}
                  type="button"
                  onClick={() => handleYearSelect(year)}

                >
                  {year}
                </button>
              ))}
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
          <p >Loading appliance data...</p>
        </div>
      </div>
    );
  }

  return (
    <main className={`create-tv-page edit-tv-page edit-tv-stage-${activeStep}`}>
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
            <h1>Edit television</h1>
            <p>Update the selected TV record, technical specifications and pricing.</p>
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
              onClick={handleSubmit}
              disabled={isLoading}
              className="create-tv-button create-tv-button--primary"
            >
              {isLoading ? <FaSpinner className="create-tv-spin" /> : <FaSave />}
              {isLoading ? "Saving..." : "Save changes"}
            </button>
          </div>
        </div>
      </header>

      <nav className="create-tv-stepper" aria-label="Television editing steps">
        {["Basic info", "Display & features", "Stores & pricing", "SEO & publish"].map(
          (step, index) => {
            const stepNumber = index + 1;
            return (
              <button
                key={step}
                type="button"
                className={`create-tv-step${activeStep === stepNumber ? " is-active" : ""}${
                  activeStep > stepNumber ? " is-complete" : ""
                }`}
                onClick={() => {
                  setActiveStep(stepNumber);
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                aria-current={activeStep === stepNumber ? "step" : undefined}
              >
                <span className="create-tv-step-number">
                  {activeStep > stepNumber ? "✓" : stepNumber}
                </span>
                <span>{step}</span>
              </button>
            );
          },
        )}
      </nav>

      <div className="create-tv-form-grid edit-tv-form-grid">
        <section className="create-tv-section edit-tv-information">
          <div className="create-tv-section-heading edit-tv-information-heading">
            <div>
              <h2>Television information</h2>
              <p>Existing television details.</p>
            </div>
          </div>
          <div className="create-tv-section-content create-tv-basic-fields">
            <div>
              <label>Brand</label>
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
              <label>Model name</label>
              <input
                type="text"
                name="name"
                value={formData.product.name}
                onChange={handleChange}
                placeholder="Television model name"
              />
            </div>
            <div>
              <label>Screen size</label>
              <input
                type="text"
                value={
                  formData.home_appliance.key_specs_json?.screen_size ||
                  formData.variants[0]?.screen_size ||
                  ""
                }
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
                onChange={(event) => handlePrimaryPriceChange(event.target.value)}
                placeholder="e.g., 189990"
              />
            </div>
          </div>
        </section>

        {/* Basic Information Section */}
        <div className="create-tv-section edit-tv-basic">
          <button
            type="button"
            onClick={() => toggleSection("basic")}
            className="create-tv-section-toggle"
          >
            <div >
              <div >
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
                    Manufacturer Model / SKU
                  </label>
                  <input
                    type="text"
                    name="manufacturer_model"
                    value={formData.home_appliance.manufacturer_model}
                    onChange={handleApplianceChange}

                    placeholder="Official manufacturer model"
                  />
                </div>

                <div>
                  <label >
                    Launch Date
                  </label>
                  <input
                    type="date"
                    name="launch_date"
                    value={formData.home_appliance.launch_date}
                    onChange={handleApplianceChange}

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
        </div>

        {/* Images Section */}
        <div className="create-tv-section edit-tv-images">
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
                <h2 >Current images</h2>
                <p >
                  Television media
                </p>
              </div>
            </div>
            {expandedSections.images ? <FaChevronDown /> : <FaChevronRight />}
          </button>

          {expandedSections.images && (
            <div className="create-tv-section-content create-tv-image-content">
              {formData.images.length > 0 && (
                <div >
                  <div >
                    {formData.images.map((src, idx) => {
                      const sizes = imageSizesByUrl[src] || {};
                      return (
                        <div key={idx}>
                          <div>
                            <img src={src} alt={`img-${idx}`} />
                            <small>
                            App received file:{" "}
                            {formatImageSize(sizes.source_size_bytes)}
                            <br />
                            Cloudinary stored:{" "}
                            {formatImageSize(sizes.cloudinary_size_bytes)}
                            {sizes.source_size_bytes != null &&
                              sizes.cloudinary_size_bytes != null &&
                              Number(sizes.source_size_bytes) !==
                                Number(sizes.cloudinary_size_bytes) && (
                                <>
                                  <br />
                                  Size difference: {formatImageSize(
                                    Math.abs(
                                      Number(sizes.source_size_bytes) -
                                        Number(sizes.cloudinary_size_bytes),
                                    ),
                                  )}
                                </>
                              )}
                            </small>
                          </div>
                          <button onClick={() => removeImage(idx)}>×</button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
              <p>
                App source total (recorded): {formatImageSize(sumImageSizes(
                  formData.images.map((url) => imageSizesByUrl[url] || {}),
                  "source_size_bytes",
                ))}
                {" | "}
                Cloudinary stored total (recorded): {formatImageSize(sumImageSizes(
                  formData.images.map((url) => imageSizesByUrl[url] || {}),
                  "cloudinary_size_bytes",
                ))}
                <br />
                Cloudinary size recorded for{" "}
                {formData.images.filter(
                  (url) => imageSizesByUrl[url]?.cloudinary_size_bytes != null,
                ).length}{" "}
                of {formData.images.length} images.
              </p>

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
        </div>

        <section className="create-tv-section edit-tv-status">
          <div className="create-tv-section-content edit-tv-status-content">
            <div>
              <h2>Status</h2>
              <p>Current publication state.</p>
            </div>
            <button
              type="button"
              onClick={togglePublish}
              className={`edit-tv-status-pill${formData.published ? " is-published" : ""}`}
            >
              {formData.published ? "Published" : "Draft"}
            </button>
          </div>
        </section>

        {/* Features Section */}
        <div className="create-tv-section edit-tv-features">
          <button
            type="button"
            onClick={() => toggleSection("features")}
            className="create-tv-section-toggle"
          >
            <div >
              <div >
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
        <div className="create-tv-section edit-tv-variants">
          <button
            type="button"
            onClick={() => toggleSection("variants")}
            className="create-tv-section-toggle"
          >
            <div >
              <div >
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
        <div className="create-tv-section edit-tv-specs">
          <button
            type="button"
            onClick={() => toggleSection("specs")}
            className="create-tv-section-toggle"
          >
            <div >
              <div >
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
                      {specTabs.find((tab) => tab.id === activeSpecTab)
                        ?.helpText ||
                        `Enter specification values for ${activeSpecTab.replace(
                          /_/g,
                          " ",
                        )}`}
                    </span>
                  </div>
                </div>

                <div >
                  {Array.from(
                    new Set([
                      ...getDefaultFields(activeSpecTab),
                      ...Object.keys(
                        toObject(formData.home_appliance[activeSpecTab]),
                      ),
                    ]),
                  ).map((field) => (
                    <div key={field}>
                      <label >
                        {formatFieldLabel(field)}
                      </label>
                      <input
                        type="text"
                        value={
                          formData.home_appliance[activeSpecTab]?.[field] ?? ""
                        }
                        onChange={(e) =>
                          handleJsonbChange(
                            activeSpecTab,
                            field,
                            e.target.value,
                          )
                        }

                        placeholder={`Enter ${formatFieldLabel(field)}`}
                      />
                    </div>
                  ))}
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

        <div className="edit-tv-news">
          <ProductNewsAssignments productId={id} productLabel="television" />
        </div>

        {/* Publish Toggle */}
        <div className="create-tv-section edit-tv-publish">
          <div >
            <div >
              <div >
                <div

                >
                  {formData.published ? (
                    <FaEye  />
                  ) : (
                    <FaStar  />
                  )}
                </div>
                <div>
                  <div >
                    Publish Status
                  </div>
                  <div >
                    {formData.published
                      ? "Television is currently published"
                      : "Television is saved as draft"}
                  </div>
                </div>
              </div>

              <button
                onClick={togglePublish}

              >
                {formData.published ? "Published" : "Draft"}
              </button>
            </div>
          </div>
        </div>

        {/* Form Actions */}
        <div className="create-tv-form-actions edit-tv-actions">
          <button
            type="button"
            onClick={() => setActiveStep((step) => Math.max(1, step - 1))}
            disabled={activeStep === 1 || isLoading}
            className="create-tv-button"
          >
            Previous
          </button>
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="create-tv-button"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={
              activeStep === 4
                ? handleSubmit
                : () => setActiveStep((step) => Math.min(4, step + 1))
            }
            disabled={isLoading}
            className="create-tv-button create-tv-button--primary"
          >
            {activeStep === 4 ? "Save changes" : "Continue"}
          </button>
          <button
            type="button"
            onClick={() => navigate("/products/tvs/inventory")}
            className="create-tv-button"
          >
            <FaEye />
            <span>View</span>
          </button>
        </div>
      </div>
    </main>
  );
};

export default EditHomeAppliance;
