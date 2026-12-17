
import React, { useEffect, useState } from "react";
import axios from "axios";
import {
  LayoutDashboard, Package, ShoppingBag, Image as ImageIcon,
  Plus, Pencil, Trash2, Upload, Save, LogOut, RefreshCw,
  CheckCircle, AlertCircle, X, Menu
} from "lucide-react";

const API = import.meta.env.VITE_API_URL || `${window.location.protocol}//${window.location.hostname}:5000/api`;
const SERVER = API.replace(/\/api\/?$/, "");

const emptyProduct = {
  name: "",
  description: "",
  price: "",
  compareAtPrice: "",
  category: "T-Shirts",
  sizes: "S, M, L, XL",
  colors: "Black, White",
  stock: 20,
  featured: false
};

const categories = [
  "T-Shirts", "Hoodies", "Shirts", "Bottomwear", "Footwear"
];

export default function Admin() {
  const [key, setKey] = useState(
    sessionStorage.getItem("forme_admin_key") || ""
  );
  const [connected, setConnected] = useState(false);
  const [tab, setTab] = useState("dashboard");
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [settings, setSettings] = useState({
    heroImage: "",
    categoryBanners: {
      tshirts: "",
      hoodies: "",
      shirts: "",
      bottomwear: "",
      footwear: ""
    }
  });
  const [form, setForm] = useState(emptyProduct);
  const [editingId, setEditingId] = useState(null);
  const [existingImages, setExistingImages] = useState([]);
  const [newImages, setNewImages] = useState([]);
  const [previews, setPreviews] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");

  const headers = {
    "x-admin-key": key.trim()
  };

  const imageUrl = (src) => {
    if (!src) return "";
    if (src.startsWith("http")) return src;
    return `${SERVER}${src.startsWith("/") ? "" : "/"}${src}`;
  };

  const notify = (text) => {
    setMessage(text);
    setError("");
    window.setTimeout(() => setMessage(""), 3500);
  };

  const fail = (text) => {
    setError(text);
    setMessage("");
    window.setTimeout(() => setError(""), 5000);
  };

  const loadData = async () => {
    if (!key.trim()) {
      fail("Please enter your Admin Key.");
      return;
    }

    setLoading(true);

    try {
      const [productRes, orderRes, settingsRes] = await Promise.all([
        axios.get(`${API}/products/`),
        axios.get(`${API}/admin/orders`, { headers }),
        axios.get(`${API}/admin/store-settings`, { headers })
      ]);

      const productList = Array.isArray(productRes.data)
        ? productRes.data
        : productRes.data.products || [];

      setProducts(productList);
      setOrders(Array.isArray(orderRes.data) ? orderRes.data : []);

      if (settingsRes.data?.settings) {
        setSettings(settingsRes.data.settings);
      }

      setConnected(true);
      sessionStorage.setItem("forme_admin_key", key.trim());
      setError("");
    } catch (err) {
      setConnected(false);
      fail(err.response?.data?.message || "Admin connection failed. Check Admin Key and server.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (key.trim()) loadData();
    // Initial saved admin session only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const resetProductForm = () => {
    setForm(emptyProduct);
    setEditingId(null);
    setExistingImages([]);
    setNewImages([]);
    setPreviews([]);
  };

  const startEdit = (product) => {
    setForm({
      name: product.name || "",
      description: product.description || "",
      price: product.price ?? "",
      compareAtPrice: product.compareAtPrice ?? "",
      category: product.category || "T-Shirts",
      sizes: (product.sizes || []).join(", "),
      colors: (product.colors || []).join(", "),
      stock: product.stock ?? 0,
      featured: Boolean(product.featured)
    });
    setExistingImages(product.images || []);
    setNewImages([]);
    setPreviews([]);
    setEditingId(product._id);
    setTab("products");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const chooseImages = (files) => {
    const selected = Array.from(files || []);
    if (!selected.length) return;

    const valid = selected.filter(file => {
      const allowed = ["image/jpeg", "image/png", "image/webp", "image/gif"].includes(file.type);
      if (!allowed) fail(`${file.name}: unsupported image format`);
      if (file.size > 8 * 1024 * 1024) {
        fail(`${file.name}: image must be under 8 MB`);
        return false;
      }
      return allowed;
    });

    const combined = [...newImages, ...valid].slice(0, 10);
    setNewImages(combined);
    setPreviews(combined.map(file => URL.createObjectURL(file)));
  };

  const uploadFiles = async (files) => {
    if (!files.length) return [];

    const data = new FormData();
    files.forEach(file => data.append("images", file));

    const response = await axios.post(`${API}/admin/upload`, data, {
      headers: {
        ...headers,
        "Content-Type": "multipart/form-data"
      }
    });

    return response.data.images || [];
  };

  const saveProduct = async (event) => {
    event.preventDefault();

    if (!form.name.trim() || !form.price || !form.category) {
      fail("Please complete product name, price and category.");
      return;
    }

    setSaving(true);

    try {
      const uploaded = await uploadFiles(newImages);
      const images = [...existingImages, ...uploaded];

      const payload = {
        ...form,
        name: form.name.trim(),
        price: Number(form.price),
        compareAtPrice: Number(form.compareAtPrice || 0),
        stock: Number(form.stock || 0),
        sizes: form.sizes.split(",").map(s => s.trim()).filter(Boolean),
        colors: form.colors.split(",").map(s => s.trim()).filter(Boolean),
        images,
        gender: "Men"
      };

      if (editingId) {
        await axios.put(`${API}/products/${editingId}`, payload, { headers });
        notify("Product updated successfully.");
      } else {
        await axios.post(`${API}/products`, payload, { headers });
        notify("Product added successfully.");
      }

      resetProductForm();
      await loadData();
    } catch (err) {
      fail(err.response?.data?.message || "Could not save product.");
    } finally {
      setSaving(false);
    }
  };

  const deleteProduct = async (id) => {
    if (!window.confirm("Are you sure you want to delete this product?")) return;

    try {
      await axios.delete(`${API}/products/${id}`, { headers });
      setProducts(prev => prev.filter(item => item._id !== id));
      notify("Product deleted.");
    } catch (err) {
      fail(err.response?.data?.message || "Delete failed.");
    }
  };

  const updateOrder = async (id, orderStatus) => {
    try {
      await axios.patch(
        `${API}/admin/orders/${id}`,
        { orderStatus },
        { headers }
      );
      setOrders(prev => prev.map(order =>
        order._id === id ? { ...order, orderStatus } : order
      ));
      notify("Order status updated.");
    } catch (err) {
      fail(err.response?.data?.message || "Order update failed.");
    }
  };

  const updateReturnRequest = async (id, returnRequestStatus) => {
    try {
      const response = await axios.patch(`${API}/admin/orders/${id}`, { returnRequestStatus }, { headers });
      setOrders(prev => prev.map(order => order._id === id ? response.data.order : order));
      notify("Return request updated.");
    } catch (err) {
      fail(err.response?.data?.message || "Return request update failed.");
    }
  };

  const updateBanner = (name, value) => {
    if (name === "heroImage") {
      setSettings(prev => ({ ...prev, heroImage: value }));
    } else {
      setSettings(prev => ({
        ...prev,
        categoryBanners: {
          ...prev.categoryBanners,
          [name]: value
        }
      }));
    }
  };

  const uploadBanner = async (name, file) => {
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp", "image/gif"].includes(file.type)) {
      fail("Please choose JPG, PNG, WEBP or GIF.");
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      fail("Banner image must be under 8 MB.");
      return;
    }

    setSaving(true);
    try {
      const uploaded = await uploadFiles([file]);
      if (uploaded[0]) updateBanner(name, uploaded[0]);
      notify("Image uploaded. Click Save Homepage to publish it.");
    } catch (err) {
      fail(err.response?.data?.message || "Banner upload failed.");
    } finally {
      setSaving(false);
    }
  };

  const saveSettings = async () => {
    setSaving(true);
    try {
      const response = await axios.put(
        `${API}/admin/store-settings`,
        settings,
        { headers }
      );
      setSettings(response.data.settings);
      notify("Homepage banners saved successfully.");
    } catch (err) {
      fail(err.response?.data?.message || "Could not save homepage settings.");
    } finally {
      setSaving(false);
    }
  };

  const logout = () => {
    sessionStorage.removeItem("forme_admin_key");
    setKey("");
    setConnected(false);
    setProducts([]);
    setOrders([]);
  };

  const filteredProducts = products.filter(product =>
    `${product.name} ${product.category}`.toLowerCase().includes(search.toLowerCase())
  );

  const totalRevenue = orders
    .filter(order => order.paymentStatus === "paid" || (order.paymentMethod === "COD" && order.orderStatus === "delivered"))
    .reduce((sum, order) => sum + Number(order.total || 0), 0);

  const stats = [
    { label: "Total Products", value: products.length, icon: Package },
    { label: "Total Orders", value: orders.length, icon: ShoppingBag },
    { label: "Delivered", value: orders.filter(o => o.orderStatus === "delivered").length, icon: CheckCircle },
    { label: "Paid Revenue", value: `₹${totalRevenue.toLocaleString("en-IN")}`, icon: LayoutDashboard }
  ];

  const bannerFields = [
    { key: "heroImage", label: "Homepage Hero Banner", hint: "Main campaign image" },
    { key: "tshirts", label: "T-Shirts Category", hint: "T-Shirts collection banner" },
    { key: "hoodies", label: "Hoodies Category", hint: "Hoodies collection banner" },
    { key: "shirts", label: "Shirts Category", hint: "Shirts collection banner" },
    { key: "bottomwear", label: "Bottomwear Category", hint: "Bottomwear collection banner" },
    { key: "footwear", label: "Footwear Category", hint: "Footwear collection banner" }
  ];

  if (!connected) {
    return (
      <div className="admin-login-page">
        <form className="admin-login-card" onSubmit={e => { e.preventDefault(); loadData(); }}>
          <div className="admin-brand">FORME<span> MENS</span></div>
          <p className="admin-eyebrow">SECURE ADMIN ACCESS</p>
          <h1>Welcome back.</h1>
          <p className="admin-muted">Enter your Admin Key to manage your store.</p>
          <input
            type="password"
            value={key}
            onChange={e => setKey(e.target.value)}
            placeholder="Enter Admin Key"
            required
          />
          {error && <p className="admin-error">{error}</p>}
          <button className="admin-primary" disabled={loading}>
            {loading ? "Connecting..." : "Open Dashboard"}
          </button>
          <a className="admin-back-link" href="/">← Back to store</a>
        </form>
      </div>
    );
  }

  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">
        <div className="admin-brand">FORME<span> MENS</span></div>
        <p className="admin-sidebar-caption">STORE MANAGEMENT</p>

        {[
          ["dashboard", LayoutDashboard, "Overview"],
          ["products", Package, "Products"],
          ["orders", ShoppingBag, "Orders"],
          ["homepage", ImageIcon, "Homepage banners"]
        ].map(([id, Icon, label]) => (
          <button
            key={id}
            className={`admin-nav-item ${tab === id ? "active" : ""}`}
            onClick={() => setTab(id)}
          >
            <Icon size={18} /> {label}
          </button>
        ))}

        <div className="admin-sidebar-bottom">
          <button className="admin-nav-item" onClick={loadData}>
            <RefreshCw size={18} /> Refresh data
          </button>
          <button className="admin-nav-item admin-logout" onClick={logout}>
            <LogOut size={18} /> Logout
          </button>
          <a href="/" className="admin-store-link">← View store</a>
        </div>
      </aside>

      <main className="admin-main">
        <header className="admin-topbar">
          <div>
            <p className="admin-eyebrow">FORME MENS / ADMIN</p>
            <h1>
              {tab === "dashboard" ? "Overview" :
                tab === "products" ? "Products" :
                  tab === "orders" ? "Orders" : "Homepage banners"}
            </h1>
          </div>
          <button className="admin-refresh" onClick={loadData}>
            <RefreshCw size={16} /> Refresh
          </button>
        </header>

        {message && <div className="admin-alert success"><CheckCircle size={17} />{message}</div>}
        {error && <div className="admin-alert error"><AlertCircle size={17} />{error}</div>}

        {tab === "dashboard" && (
          <>
            <section className="admin-stat-grid">
              {stats.map(({ label, value, icon: Icon }) => (
                <div className="admin-stat-card" key={label}>
                  <div className="admin-stat-icon"><Icon size={20} /></div>
                  <p>{label}</p>
                  <strong>{value}</strong>
                </div>
              ))}
            </section>

            <section className="admin-panel">
              <div className="admin-panel-heading">
                <div><p className="admin-eyebrow">STORE ACTIVITY</p><h2>Recent orders</h2></div>
                <button className="admin-text-button" onClick={() => setTab("orders")}>View all →</button>
              </div>
              {orders.slice(0, 5).map(order => (
                <div className="admin-recent-order" key={order._id}>
                  <div>
                    <strong>#{String(order._id).slice(-8).toUpperCase()}</strong>
                    <p>{order.shippingAddress?.fullName || "Customer"} · {new Date(order.createdAt).toLocaleDateString("en-IN")}</p>
                  </div>
                  <strong>₹{Number(order.total || 0).toLocaleString("en-IN")}</strong>
                  <span className={`admin-status ${order.orderStatus}`}>{order.orderStatus}</span>
                </div>
              ))}
              {!orders.length && <p className="admin-empty">No orders received yet.</p>}
            </section>
          </>
        )}

        {tab === "products" && (
          <div className="admin-products-layout">
            <section className="admin-panel admin-product-form-panel">
              <div className="admin-panel-heading">
                <div><p className="admin-eyebrow">{editingId ? "EDIT ITEM" : "NEW ITEM"}</p><h2>{editingId ? "Update product" : "Add product"}</h2></div>
                {editingId && <button className="admin-icon-button" onClick={resetProductForm}><X size={18} /></button>}
              </div>

              <form onSubmit={saveProduct} className="admin-product-form">
                <label>Product name<input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} required /></label>
                <label>Description<textarea rows="3" value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} /></label>
                <div className="admin-form-two">
                  <label>Price (₹)<input type="number" min="1" value={form.price} onChange={e => setForm({ ...form, price: e.target.value })} required /></label>
                  <label>Compare price (₹)<input type="number" min="0" value={form.compareAtPrice} onChange={e => setForm({ ...form, compareAtPrice: e.target.value })} /></label>
                </div>
                <div className="admin-form-two">
                  <label>Category<select value={form.category} onChange={e => setForm({ ...form, category: e.target.value })}>{categories.map(c => <option key={c}>{c}</option>)}</select></label>
                  <label>Stock<input type="number" min="0" value={form.stock} onChange={e => setForm({ ...form, stock: e.target.value })} /></label>
                </div>
                <label>Sizes (comma separated)<input value={form.sizes} onChange={e => setForm({ ...form, sizes: e.target.value })} placeholder="S, M, L, XL" /></label>
                <label>Colors (comma separated)<input value={form.colors} onChange={e => setForm({ ...form, colors: e.target.value })} placeholder="Black, White, Beige" /></label>

                <label className="admin-upload-label">
                  <Upload size={18} /> Choose product photos from device
                  <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" multiple onChange={e => chooseImages(e.target.files)} />
                </label>

                <div className="admin-image-preview-grid">
                  {existingImages.map((src, index) => (
                    <div className="admin-preview-image" key={`${src}-${index}`}>
                      <img src={imageUrl(src)} alt="Product" />
                      <button type="button" onClick={() => setExistingImages(prev => prev.filter((_, i) => i !== index))}><X size={14} /></button>
                    </div>
                  ))}
                  {previews.map((src, index) => (
                    <div className="admin-preview-image" key={src}>
                      <img src={src} alt="New product" />
                      <button type="button" onClick={() => {
                        setNewImages(prev => prev.filter((_, i) => i !== index));
                        setPreviews(prev => prev.filter((_, i) => i !== index));
                      }}><X size={14} /></button>
                    </div>
                  ))}
                </div>

                <label className="admin-check-row">
                  <input type="checkbox" checked={form.featured} onChange={e => setForm({ ...form, featured: e.target.checked })} />
                  Show in Trending collection
                </label>

                <button className="admin-primary" disabled={saving}>
                  {saving ? "Saving..." : <><Save size={17} /> {editingId ? "Update product" : "Publish product"}</>}
                </button>
              </form>
            </section>

            <section className="admin-panel">
              <div className="admin-panel-heading">
                <div><p className="admin-eyebrow">YOUR CATALOGUE</p><h2>All products ({products.length})</h2></div>
              </div>
              <input className="admin-search" value={search} onChange={e => setSearch(e.target.value)} placeholder="Search products..." />
              <div className="admin-product-list">
                {filteredProducts.map(product => (
                  <div className="admin-product-row" key={product._id}>
                    <img src={imageUrl(product.images?.[0]) || "https://placehold.co/100x120?text=FORME"} alt={product.name} />
                    <div className="admin-product-info">
                      <strong>{product.name}</strong>
                      <p>{product.category} · Stock: {product.stock}</p>
                      <b>₹{Number(product.price).toLocaleString("en-IN")}</b>
                      {product.featured && <small>Trending</small>}
                    </div>
                    <div className="admin-row-actions">
                      <button onClick={() => startEdit(product)} title="Edit"><Pencil size={16} /></button>
                      <button onClick={() => deleteProduct(product._id)} title="Delete"><Trash2 size={16} /></button>
                    </div>
                  </div>
                ))}
                {!filteredProducts.length && <p className="admin-empty">No products found.</p>}
              </div>
            </section>
          </div>
        )}

        {tab === "orders" && (
          <section className="admin-panel">
            <div className="admin-panel-heading">
              <div><p className="admin-eyebrow">FULFILMENT</p><h2>Customer orders ({orders.length})</h2></div>
            </div>
            {!orders.length && <p className="admin-empty">No orders yet.</p>}
            {orders.map(order => (
              <div className="admin-order-card" key={order._id}>
                <div className="admin-order-top">
                  <div>
                    <strong>ORDER #{String(order._id).slice(-8).toUpperCase()}</strong>
                    <p>{new Date(order.createdAt).toLocaleString("en-IN")}</p>
                  </div>
                  <strong>₹{Number(order.total || 0).toLocaleString("en-IN")}</strong>
                </div>
                <div className="admin-order-details">
                  <p><b>Customer:</b> {order.shippingAddress?.fullName}</p>
                  <p><b>Phone:</b> {order.shippingAddress?.phone}</p>
                  <p><b>Address:</b> {order.shippingAddress?.address}, {order.shippingAddress?.city}, {order.shippingAddress?.state} - {order.shippingAddress?.pincode}</p>
                  <p><b>Payment:</b> {order.paymentMethod} · {order.paymentStatus}</p>
                  <p><b>Items:</b> {(order.items || []).map(item => `${item.name} (${item.size || "—"}) × ${item.quantity}`).join(", ")}</p>
                </div>
                <div className="admin-order-controls">
                  <label>Order status
                    <select value={order.orderStatus} onChange={e => updateOrder(order._id, e.target.value)}>
                      {["pending", "placed", "confirmed", "shipped", "delivered", "cancelled"].map(status => <option key={status} value={status}>{status}</option>)}
                    </select>
                  </label>
                  <span className={`admin-status ${order.orderStatus}`}>{order.orderStatus}</span>
                </div>
                {order.returnRequest?.status && order.returnRequest.status !== "none" && <div className="admin-order-controls">
                  <label>Return request
                    <select value={order.returnRequest.status} onChange={e => updateReturnRequest(order._id, e.target.value)} disabled={order.returnRequest.status === "refunded" || order.returnRequest.status === "rejected"}>
                      {["requested", "approved", "rejected", "refunded"].map(status => <option key={status} value={status} disabled={status === "requested"}>{status}</option>)}
                    </select>
                  </label>
                  <span className="admin-status">{order.returnRequest.status}</span>
                </div>}
              </div>
            ))}
          </section>
        )}

        {tab === "homepage" && (
          <section className="admin-panel">
            <div className="admin-panel-heading">
              <div><p className="admin-eyebrow">VISUAL MERCHANDISING</p><h2>Homepage banners</h2><p className="admin-muted">Upload images from your device gallery. Save to publish them on your store.</p></div>
            </div>

            <div className="admin-banner-grid">
              {bannerFields.map(field => {
                const current = field.key === "heroImage"
                  ? settings.heroImage
                  : settings.categoryBanners?.[field.key];

                return (
                  <div className="admin-banner-card" key={field.key}>
                    <div className="admin-banner-preview">
                      {current
                        ? <img src={imageUrl(current)} alt={field.label} />
                        : <div className="admin-banner-placeholder"><ImageIcon size={30} /><span>No image selected</span></div>}
                    </div>
                    <h3>{field.label}</h3>
                    <p>{field.hint}</p>
                    <label className="admin-upload-label">
                      <Upload size={16} /> Choose image
                      <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={e => uploadBanner(field.key, e.target.files?.[0])} />
                    </label>
                    {current && <button className="admin-remove-banner" onClick={() => updateBanner(field.key, "")}>Remove image</button>}
                  </div>
                );
              })}
            </div>

            <button className="admin-primary admin-save-settings" onClick={saveSettings} disabled={saving}>
              <Save size={17} /> {saving ? "Saving..." : "Save Homepage"}
            </button>
          </section>
        )}
      </main>
    </div>
  );
}
