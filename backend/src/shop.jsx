
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";

const API_URL = "https://forme-mens.vercel.app/api";

export default function Shop() {
  const [searchParams, setSearchParams] = useSearchParams();

  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");

  const category = searchParams.get("category") || "All";

  useEffect(() => {
    let ignore = false;

    async function fetchProducts() {
      try {
        setLoading(true);
        setError("");

        const params = new URLSearchParams();

        if (category !== "All") {
          params.set("category", category);
        }

        if (search.trim()) {
          params.set("search", search.trim());
        }

        const response = await fetch(
          `${API_URL}/products?${params.toString()}`
        );

        if (!response.ok) {
          throw new Error("Products load nahi ho paye.");
        }

        const data = await response.json();

        const productList = Array.isArray(data)
          ? data
          : data.products || data.data || [];

        if (!ignore) {
          setProducts(productList);
        }
      } catch (err) {
        if (!ignore) {
          setError(err.message);
          setProducts([]);
        }
      } finally {
        if (!ignore) {
          setLoading(false);
        }
      }
    }

    fetchProducts();

    return () => {
      ignore = true;
    };
  }, [category, search]);

  function handleCategoryChange(value) {
    setSearchParams((previous) => {
      const params = new URLSearchParams(previous);

      if (value === "All") {
        params.delete("category");
      } else {
        params.set("category", value);
      }

      return params;
    });
  }

  const categories = [
    "All",
    "T-Shirts",
    "Bottomwear",
    "Hoodies",
    "Shirts",
    "Footwear",
  ];

  return (
    <main
      style={{
        padding: "30px",
        maxWidth: "1400px",
        margin: "auto",
      }}
    >
      <h1>Shop All</h1>

      <input
        type="text"
        placeholder="Search products..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        style={{
          padding: "12px",
          width: "100%",
          maxWidth: "400px",
          marginBottom: "20px",
        }}
      />

      <div
        style={{
          display: "flex",
          gap: "10px",
          flexWrap: "wrap",
        }}
      >
        {categories.map((item) => (
          <button
            key={item}
            onClick={() => handleCategoryChange(item)}
            style={{
              padding: "10px 18px",
              cursor: "pointer",
              background: category === item ? "#111" : "#eee",
              color: category === item ? "#fff" : "#111",
              border: "none",
              borderRadius: "4px",
            }}
          >
            {item}
          </button>
        ))}
      </div>

      {loading && <p>Loading products...</p>}

      {error && (
        <p style={{ color: "red" }}>{error}</p>
      )}

      {!loading && !error && products.length === 0 && (
        <p>No products found.</p>
      )}

      <div
        style={{
          display: "grid",
          gridTemplateColumns:
            "repeat(auto-fill, minmax(220px, 1fr))",
          gap: "24px",
          marginTop: "30px",
        }}
      >
        {products.map((product) => (
          <article
            key={product._id}
            style={{
              border: "1px solid #ddd",
              padding: "12px",
              borderRadius: "8px",
            }}
          >
            <img
              src={product.images?.[0] || product.image}
              alt={product.name}
              style={{
                width: "100%",
                height: "260px",
                objectFit: "cover",
              }}
            />

            <h3>{product.name}</h3>

            <p>₹{product.price}</p>
          </article>
        ))}
      </div>
    </main>
  );
}
