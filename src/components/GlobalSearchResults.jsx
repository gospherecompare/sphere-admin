import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { FaArrowRight, FaBuilding, FaMobileAlt, FaSearch, FaSpinner } from "react-icons/fa";
import { buildUrl, getAuthToken } from "../api";
import { getSearchNavigationTarget } from "../utils/searchNavigation";

const formatProductType = (value) => {
  if (!value) return "Product";
  return String(value)
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\b\w/g, (char) => char.toUpperCase());
};

const GlobalSearchResults = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const query = (searchParams.get("q") || "").trim();
  const [inputValue, setInputValue] = useState(query);
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setInputValue(query);
  }, [query]);

  useEffect(() => {
    const controller = new AbortController();

    if (!query) {
      setResults([]);
      setLoading(false);
      setError("");
      return () => controller.abort();
    }

    const fetchResults = async () => {
      try {
        setLoading(true);
        setError("");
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
        if (!response.ok) {
          throw new Error(`Search failed (${response.status})`);
        }

        const data = await response.json();
        const nextResults = Array.isArray(data?.results)
          ? data.results
          : Array.isArray(data)
            ? data
            : [];
        setResults(nextResults);
      } catch (err) {
        if (err.name === "AbortError") return;
        setResults([]);
        setError(err.message || "Unable to fetch search results");
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    };

    fetchResults();
    return () => controller.abort();
  }, [query]);

  const { productResults, brandResults } = useMemo(() => {
    const products = results.filter((item) => item?.type === "product");
    const brands = results.filter((item) => item?.type === "brand");
    return {
      productResults: products,
      brandResults: brands,
    };
  }, [results]);

  const handleSearchSubmit = useCallback(
    (event) => {
      event.preventDefault();
      const nextQuery = inputValue.trim();
      if (!nextQuery) {
        setSearchParams({});
        return;
      }
      setSearchParams({ q: nextQuery });
    },
    [inputValue, setSearchParams],
  );

  const openResult = useCallback(
    (item) => {
      const target = getSearchNavigationTarget(item, query);
      navigate(target.path, target.state ? { state: target.state } : undefined);
    },
    [navigate, query],
  );

  return (
    <div >
      <div >
        <p >Global Search</p>
        <h1 >
          Search Results
        </h1>
        <p >
          Search across products and brands from the admin workspace.
        </p>
        <form onSubmit={handleSearchSubmit} >
          <div >
            <FaSearch  />
            <input
              type="text"
              value={inputValue}
              onChange={(event) => setInputValue(event.target.value)}
              placeholder="Search products or brands"

            />
          </div>
        </form>
      </div>

      {!query && (
        <div >
          Enter a keyword to find products and brands.
        </div>
      )}

      {query && loading && (
        <div >
          <FaSpinner  />
          <p >Searching for "{query}"...</p>
        </div>
      )}

      {query && !loading && error && (
        <div >
          {error}
        </div>
      )}

      {query && !loading && !error && results.length === 0 && (
        <div >
          No results found for "{query}".
        </div>
      )}

      {query && !loading && !error && results.length > 0 && (
        <div >
          {productResults.length > 0 && (
            <section >
              <h2 >
                Products ({productResults.length})
              </h2>
              <div >
                {productResults.map((item) => (
                  <button
                    key={`product-${item.id}`}
                    type="button"
                    onClick={() => openResult(item)}

                  >
                    <div >
                      <div >
                        {item.image_url ? (
                          <img
                            src={item.image_url}
                            alt={item.name}

                          />
                        ) : (
                          <FaMobileAlt  />
                        )}
                      </div>
                      <div >
                        <p >
                          {item.name}
                        </p>
                        <p >
                          {item.brand_name || "Unknown brand"} |{" "}
                          {formatProductType(item.product_type)}
                        </p>
                      </div>
                      <FaArrowRight  />
                    </div>
                  </button>
                ))}
              </div>
            </section>
          )}

          {brandResults.length > 0 && (
            <section >
              <h2 >
                Brands ({brandResults.length})
              </h2>
              <div >
                {brandResults.map((item) => (
                  <button
                    key={`brand-${item.id}`}
                    type="button"
                    onClick={() => openResult(item)}

                  >
                    <div >
                      <div >
                        <FaBuilding  />
                      </div>
                      <div >
                        <p >
                          {item.name}
                        </p>
                        <p >
                          Open brand management
                        </p>
                      </div>
                      <FaArrowRight  />
                    </div>
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
};

export default GlobalSearchResults;


