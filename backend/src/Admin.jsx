
import React, { useEffect, useState } from "react";
import axios from "axios";

const API = `${window.location.protocol}//${window.location.hostname}:5000/api`;

const emptyForm = {
  name: "",
  description: "",
  price: "",
  compareAtPrice: "",
  category: "T-Shirts",
  images: "",
  sizes: "S, M, L, XL",
  stock: 20,
  featured: false
};

export default function Admin() {
  const [key, setKey] = useState("");
  const [connected, setConnected] = useState(false);
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [tab, setTab] = useState("products");
  const [form, setForm] = useState(emptyForm);
  const [editing, setEditing] = useState(null);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const headers = { "x-admin-key": key };

  async function loadData() {
    setLoading(true);
    setMessage("");

    try {
      const [p, o] = await Promise.all([
        axios.get(`${API}/products`),
        axios.get(`${API}/admin/orders`, { headers })
      ]);

      setProducts(Array.isArray(p.data) ? p.data : p.data.products || []);
      setOrders(Array.isArray(o.data) ? o.data : []);
      setConnected(true);
    } catch (error) {
      setConnected(false);
      setMessage(error.response?.data?.message || "Admin connection failed");
    } finally {
      setLoading(false);
    }
  }

  async function connect(e) {
    e.preventDefault();
    if (!key.trim()) return;
    await loadData();
  }

  function change(e) {
    const { name, value, type, checked } = e.target;
    setForm(old => ({
      ...old,
      [name]: type === "checkbox" ? checked : value
    }));
  }

  function editProduct(p) {
    setEditing(p._id);
    setForm({
      name: p.name || "",
      description: p.description || "",
      price: p.price ?? "",
      compareAtPrice: p.compareAtPrice ?? "",
      category: p.category || "T-Shirts",
      images: (p.images || []).join(", "),
      sizes: (p.sizes || []).join(", "),
      stock: p.stock ?? 20,
      featured: !!p.featured
    });
    setTab("products");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function saveProduct(e) {
    e.preventDefault();
    setMessage("");

    const payload = {
      name: form.name.trim(),
      description: form.description,
      price: Number(form.price),
      compareAtPrice: Number(form.compareAtPrice || 0),
      category: form.category,
      images: form.images.split(",").map(x => x.trim()).filter(Boolean),
      sizes: form.sizes.split(",").map(x => x.trim()).filter(Boolean),
      stock: Number(form.stock),
      featured: form.featured
    };

    if (!payload.name || !payload.price || !payload.images.length) {
      setMessage("Name, price and at least one image URL are required.");
      return;
    }

    try {
      if (editing) {
        await axios.put(`${API}/products/${editing}`, payload, { headers });
        setMessage("Product updated successfully.");
      } else {
        await axios.post(`${API}/products`, payload, { headers });
        setMessage("Product added successfully.");
      }

      setForm(emptyForm);
      setEditing(null);
      await loadData();
    } catch (error) {
      setMessage(error.response?.data?.message || "Could not save product.");
    }
  }

  async function deleteProduct(id) {
    if (!window.confirm("Are you sure you want to delete this product?")) return;

    try {
      await axios.delete(`${API}/products/${id}`, { headers });
      setMessage("Product deleted.");
      await loadData();
    } catch (error) {
      setMessage(error.response?.data?.message || "Delete failed.");
    }
  }

  async function updateOrder(id, field, value) {
    try {
      await axios.patch(
        `${API}/admin/orders/${id}`,
        { [field]: value },
        { headers }
      );
      setMessage("Order updated.");
      await loadData();
    } catch (error) {
      setMessage(error.response?.data?.message || "Order update failed.");
    }
  }

  function logout() {
    setConnected(false);
    setKey("");
    setProducts([]);
    setOrders([]);
    setMessage("");
  }

  const card = {
    background: "#fff",
    border: "1px solid #ddd",
    borderRadius: 10,
    padding: 16,
    marginBottom: 14
  };

  const input = {
    width: "100%",
    padding: 12,
    margin: "7px 0 14px",
    border: "1px solid #ccc",
    borderRadius: 6,
    boxSizing: "border-box"
  };

  const button = {
    padding: "11px 17px",
    background: "#111",
    color: "#fff",
    border: 0,
    borderRadius: 6,
    cursor: "pointer"
  };

  if (!connected) {
    return (
      <main style={{ maxWidth: 420, margin: "70px auto", padding: 20 }}>
        <h1>FORME ADMIN</h1>
        <p>Enter your private admin key to continue.</p>

        <form onSubmit={connect}>
          <input
            style={input}
            type="password"
            placeholder="Admin Key"
            value={key}
            onChange={e => setKey(e.target.value)}
            required
          />
          <button style={button} disabled={loading}>
            {loading ? "CONNECTING..." : "LOGIN TO ADMIN"}
          </button>
        </form>

        {message && <p style={{ color: "red" }}>{message}</p>}
      </main>
    );
  }

  return (
    <main style={{
      maxWidth: 1150,
      margin: "25px auto",
      padding: 16,
      color: "#111"
    }}>
      <header style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        flexWrap: "wrap",
        gap: 12
      }}>
        <div>
          <h1>FORME ADMIN</h1>
          <p>Store Management Dashboard</p>
        </div>

        <button style={button} onClick={logout}>LOGOUT</button>
      </header>

      {message && (
        <p style={{ padding: 12, background: "#eee", borderRadius: 6 }}>
          {message}
        </p>
      )}

      <section style={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit,minmax(150px,1fr))",
        gap: 12,
        margin: "20px 0"
      }}>
        <div style={card}>
          <h2>{products.length}</h2>
          <p>Total Products</p>
        </div>
        <div style={card}>
          <h2>{orders.length}</h2>
          <p>Total Orders</p>
        </div>
      </section>

      <nav style={{ display: "flex", gap: 10, marginBottom: 20 }}>
        <button style={button} onClick={() => setTab("products")}>
          PRODUCTS
        </button>
        <button style={button} onClick={() => setTab("orders")}>
          ORDERS
        </button>
      </nav>

      {tab === "products" && (
        <>
          <section style={card}>
            <h2>{editing ? "Edit Product" : "Add New Product"}</h2>

            <form onSubmit={saveProduct}>
              <label>Product Name</label>
              <input style={input} name="name" value={form.name} onChange={change} required />

              <label>Description</label>
              <textarea style={input} name="description" value={form.description} onChange={change} />

              <label>Price</label>
              <input style={input} type="number" min="0" name="price" value={form.price} onChange={change} required />

              <label>Compare Price</label>
              <input style={input} type="number" min="0" name="compareAtPrice" value={form.compareAtPrice} onChange={change} />

              <label>Category</label>
              <select style={input} name="category" value={form.category} onChange={change}>
                {["T-Shirts", "Hoodies", "Shirts", "Bottomwear", "Footwear"].map(c => (
                  <option key={c}>{c}</option>
                ))}
              </select>

              <label>Image URLs (comma separated)</label>
              <textarea
                style={input}
                name="images"
                value={form.images}
                onChange={change}
                placeholder="https://image1.jpg, https://image2.jpg"
                required
              />

              <label>Sizes (comma separated)</label>
              <input style={input} name="sizes" value={form.sizes} onChange={change} />

              <label>Stock</label>
              <input style={input} type="number" min="0" name="stock" value={form.stock} onChange={change} />

              <label>
                <input type="checkbox" name="featured" checked={form.featured} onChange={change} />
                {" "}Featured Product
              </label>

              <br /><br />

              <button style={button}>
                {editing ? "UPDATE PRODUCT" : "ADD PRODUCT"}
              </button>

              {editing && (
                <button
                  type="button"
                  style={{ ...button, marginLeft: 10, background: "#777" }}
                  onClick={() => {
                    setEditing(null);
                    setForm(emptyForm);
                  }}
                >
                  CANCEL
                </button>
              )}
            </form>
          </section>

          <h2>All Products ({products.length})</h2>

          {products.map(p => (
            <article key={p._id} style={{
              ...card,
              display: "flex",
              alignItems: "center",
              gap: 14,
              flexWrap: "wrap"
            }}>
              <img
                src={p.images?.[0]}
                alt={p.name}
                style={{ width: 75, height: 85, objectFit: "cover" }}
              />

              <div style={{ flex: 1, minWidth: 140 }}>
                <b>{p.name}</b>
                <p>{p.category} · ₹{p.price} · Stock: {p.stock}</p>
              </div>

              <button style={button} onClick={() => editProduct(p)}>EDIT</button>
              <button
                style={{ ...button, background: "#b42318" }}
                onClick={() => deleteProduct(p._id)}
              >
                DELETE
              </button>
            </article>
          ))}
        </>
      )}

      {tab === "orders" && (
        <>
          <h2>Customer Orders ({orders.length})</h2>

          {orders.map(o => (
            <article key={o._id} style={card}>
              <h3>ORDER #{o._id.slice(-7).toUpperCase()}</h3>
              <p><b>Customer:</b> {o.shippingAddress?.fullName}</p>
              <p><b>Phone:</b> {o.shippingAddress?.phone}</p>
              <p><b>Address:</b> {o.shippingAddress?.address}, {o.shippingAddress?.city}, {o.shippingAddress?.state} - {o.shippingAddress?.pincode}</p>
              <p><b>Total:</b> ₹{o.total}</p>
              <p><b>Date:</b> {new Date(o.createdAt).toLocaleString("en-IN")}</p>

              <p><b>Items:</b></p>
              {o.items?.map((item, i) => (
                <p key={i}>
                  {item.name} · {item.size} · Qty {item.quantity}
                </p>
              ))}

              <label>Order Status</label>
              <select
                style={input}
                value={o.orderStatus}
                onChange={e => updateOrder(o._id, "orderStatus", e.target.value)}
              >
                {["placed", "confirmed", "shipped", "delivered", "cancelled"].map(x => (
                  <option key={x}>{x}</option>
                ))}
              </select>

              <label>Payment Status</label>
              <select
                style={input}
                value={o.paymentStatus}
                onChange={e => updateOrder(o._id, "paymentStatus", e.target.value)}
              >
                {["pending", "paid", "failed", "refunded"].map(x => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </article>
          ))}

          {!orders.length && <p>No orders found.</p>}
        </>
      )}
    </main>
  );
}
