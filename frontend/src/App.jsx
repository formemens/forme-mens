
import React, { useEffect, useMemo, useState } from "react";
import {
  Routes, Route, Link, useNavigate,
  useParams, useLocation
} from "react-router-dom";
import axios from "axios";
import {
  Search, ShoppingBag, UserRound, Heart, Menu, X,
  ArrowRight, ArrowLeft, Plus, Minus, Check, Instagram,
  Truck, ShieldCheck, RefreshCw, ChevronRight
} from "lucide-react";
import Admin from "./Admin";
import Checkout from "./Checkout";
import "./App.css";

const API = import.meta.env.VITE_API_URL || `${window.location.protocol}//${window.location.hostname}:5000/api`;
const SERVER = API.replace(/\/api\/?$/, "");

const categories = [
  { name: "T-Shirts", key: "tshirts" },
  { name: "Hoodies", key: "hoodies" },
  { name: "Shirts", key: "shirts" },
  { name: "Bottomwear", key: "bottomwear" },
  { name: "Footwear", key: "footwear" }
];

const fallbackImage = "https://images.unsplash.com/photo-1523398002811-999ca8dec234?w=900&q=85";

const imageUrl = (src) => {
  if (!src) return fallbackImage;
  if (src.startsWith("http")) return src;
  return `${SERVER}${src.startsWith("/") ? "" : "/"}${src}`;
};

const money = value => `₹${Number(value || 0).toLocaleString("en-IN")}`;

function readStorage(key, fallback) {
  try {
    const value = localStorage.getItem(key);
    return value ? JSON.parse(value) : fallback;
  } catch {
    return fallback;
  }
}

function Header({ cartCount, wishlistCount, onOpenCart, onOpenProfile }) {
  const [searchOpen, setSearchOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [mobileMenu, setMobileMenu] = useState(false);
  const navigate = useNavigate();

  const submitSearch = e => {
    e.preventDefault();
    window.dispatchEvent(new CustomEvent("forme-search", { detail: search }));
    navigate("/shop");
    setSearchOpen(false);
    setMobileMenu(false);
  };

  return (
    <>
      <div className="announcement">
        COMPLIMENTARY SHIPPING ON ORDERS ABOVE ₹1999
        <span> · </span> USE CODE FORME10 FOR 10% OFF
      </div>

      <header className="site-header">
        <button className="mobile-menu-button" onClick={() => setMobileMenu(!mobileMenu)} aria-label="Menu">
          {mobileMenu ? <X /> : <Menu />}
        </button>

        <Link to="/" className="brand-mark">FORME<span> MENS</span></Link>

        <nav className={`desktop-nav ${mobileMenu ? "mobile-nav-open" : ""}`}>
          <Link to="/" onClick={() => setMobileMenu(false)}>Home</Link>
          <Link to="/shop" onClick={() => setMobileMenu(false)}>Shop</Link>
          <a href="/#collections" onClick={() => setMobileMenu(false)}>Collections</a>
          <Link to="/about" onClick={() => setMobileMenu(false)}>Our Story</Link>
          <Link to="/contact" onClick={() => setMobileMenu(false)}>Contact</Link>
        </nav>

        <div className="header-actions">
          <button onClick={() => setSearchOpen(!searchOpen)} aria-label="Search"><Search /></button>
          <button onClick={onOpenProfile} aria-label="Account"><UserRound /></button>
          <Link to="/wishlist" className="header-wishlist" aria-label="Wishlist">
            <Heart />
            {wishlistCount > 0 && <span className="icon-count">{wishlistCount}</span>}
          </Link>
          <button onClick={onOpenCart} aria-label="Shopping bag" className="bag-button">
            <ShoppingBag />
            {cartCount > 0 && <span className="icon-count">{cartCount}</span>}
          </button>
        </div>
      </header>

      {searchOpen && (
        <form className="search-panel" onSubmit={submitSearch}>
          <Search size={18} />
          <input autoFocus value={search} onChange={e => setSearch(e.target.value)} placeholder="Search the collection..." />
          <button type="submit">Search</button>
          <button type="button" onClick={() => setSearchOpen(false)} aria-label="Close"><X /></button>
        </form>
      )}
    </>
  );
}

function ProductCard({ product, onAdd, isWishlisted, onWishlist }) {
  const [imageError, setImageError] = useState(false);
  const image = product.images?.[0];

  const discount = product.compareAtPrice > product.price
    ? Math.round((1 - product.price / product.compareAtPrice) * 100)
    : 0;

  return (
    <article className="product-card">
      <div className="product-image-wrap">
        <Link to={`/product/${product._id}`} className="product-image-link">
          <img
            src={imageError ? fallbackImage : imageUrl(image)}
            alt={product.name}
            loading="lazy"
            onError={() => setImageError(true)}
          />
        </Link>
        {product.featured && <span className="product-tag">TRENDING</span>}
        {discount > 0 && <span className="discount-tag">{discount}% OFF</span>}
        <button className={`wishlist-button ${isWishlisted ? "wish-active" : ""}`} onClick={() => onWishlist(product)} aria-label="Wishlist">
          <Heart size={18} fill={isWishlisted ? "currentColor" : "none"} />
        </button>
        <button className="quick-add" onClick={() => onAdd(product)}>QUICK ADD <Plus size={15} /></button>
      </div>
      <div className="product-card-info">
        <p className="product-category">{product.category}</p>
        <Link to={`/product/${product._id}`} className="product-name">{product.name}</Link>
        <div className="product-prices">
          <strong>{money(product.price)}</strong>
          {product.compareAtPrice > product.price && <del>{money(product.compareAtPrice)}</del>}
        </div>
      </div>
    </article>
  );
}

function ProductGrid({ products, onAdd, wishlist, onWishlist, emptyText }) {
  if (!products.length) return <div className="empty-products">{emptyText || "New pieces are coming soon."}</div>;

  return (
    <div className="product-grid">
      {products.map(product => (
        <ProductCard
          key={product._id}
          product={product}
          onAdd={onAdd}
          isWishlisted={wishlist.some(item => item._id === product._id)}
          onWishlist={onWishlist}
        />
      ))}
    </div>
  );
}

function SectionHeading({ eyebrow, title, link, to = "/shop" }) {
  return (
    <div className="section-heading">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h2>{title}</h2>
      </div>
      {link && <Link to={to} className="text-link">{link} <ArrowRight size={16} /></Link>}
    </div>
  );
}

function Home({ products, bestSellers, settings, onAdd, wishlist, onWishlist }) {
  const [category, setCategory] = useState("All");

  const trending = products.filter(p => p.featured).slice(0, 4);
  const latest = [...products].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, 4);

  const visibleProducts = category === "All"
    ? products
    : products.filter(p => p.category?.toLowerCase() === category.toLowerCase());

  const categoryImage = key => settings?.categoryBanners?.[key];

  return (
    <main>
      <section className="hero-section">
        <img
          className="hero-image"
          src={imageUrl(settings?.heroImage)}
          alt="FORME MENS new collection"
        />
        <div className="hero-overlay" />
        <div className="hero-content">
          <p className="hero-kicker">THE NEW SEASON / 2026</p>
          <h1>Defined by<br /><em>the details.</em></h1>
          <p>Modern essentials. Considered fits. Made for every day.</p>
          <Link to="/shop" className="button-light">DISCOVER THE COLLECTION <ArrowRight size={16} /></Link>
        </div>
        <div className="hero-side-note">FORME MENS — EST. 2026</div>
      </section>

      <section className="trust-strip">
        <div><Truck /><span>Complimentary shipping above ₹1999</span></div>
        <div><ShieldCheck /><span>Secure payments</span></div>
        <div><RefreshCw /><span>Easy 3-day return request window*</span></div>
      </section>

      <section className="collection-section page-section" id="collections">
        <SectionHeading eyebrow="CURATED FOR YOU" title="Shop the collection" />
        <div className="category-filter">
          {["All", ...categories.map(c => c.name)].map(item => (
            <button key={item} className={category === item ? "active" : ""} onClick={() => setCategory(item)}>{item}</button>
          ))}
        </div>
        <ProductGrid products={visibleProducts.slice(0, 8)} onAdd={onAdd} wishlist={wishlist} onWishlist={onWishlist} />
        <div className="center-action"><Link to="/shop" className="button-outline">VIEW ALL PRODUCTS <ArrowRight size={16} /></Link></div>
      </section>

      <section className="editorial-section page-section">
        <SectionHeading eyebrow="EXPLORE THE EDIT" title="Made to move with you" />
        <div className="category-editorial-grid">
          {categories.map((item, index) => (
            <Link to={`/shop?category=${encodeURIComponent(item.name)}`} className={`category-editorial category-editorial-${index + 1}`} key={item.key}>
              <img src={categoryImage(item.key) ? imageUrl(categoryImage(item.key)) : fallbackImage} alt={item.name} loading="lazy" />
              <div className="category-editorial-overlay" />
              <div className="category-editorial-text"><span>EXPLORE</span><h3>{item.name}</h3><b>SHOP NOW <ArrowRight size={15} /></b></div>
            </Link>
          ))}
        </div>
      </section>

      {trending.length > 0 && (
        <section className="page-section product-section">
          <SectionHeading eyebrow="THE CURRENT EDIT" title="Trending now" link="Shop trending" />
          <ProductGrid products={trending} onAdd={onAdd} wishlist={wishlist} onWishlist={onWishlist} />
        </section>
      )}

      <section className="statement-banner">
        <div>
          <p className="eyebrow">LESS, BUT BETTER</p>
          <h2>Style is a way<br />to say who you are.</h2>
          <Link to="/about" className="button-light">OUR PHILOSOPHY <ArrowRight size={16} /></Link>
        </div>
      </section>

      {bestSellers.length > 0 && (
        <section className="page-section product-section">
          <SectionHeading eyebrow="CUSTOMER FAVOURITES" title="Best sellers" />
          <ProductGrid products={bestSellers.slice(0, 4)} onAdd={onAdd} wishlist={wishlist} onWishlist={onWishlist} />
        </section>
      )}

      <section className="page-section product-section">
        <SectionHeading eyebrow="JUST LANDED" title="New arrivals" link="View all" />
        <ProductGrid products={latest} onAdd={onAdd} wishlist={wishlist} onWishlist={onWishlist} />
      </section>

      <section className="newsletter-section">
        <p className="eyebrow">STAY IN THE KNOW</p>
        <h2>Good things are<br /><em>worth discovering.</em></h2>
        <p>Follow our journey and be first to know about new drops.</p>
        <a href="https://www.instagram.com/" target="_blank" rel="noreferrer" className="button-dark"><Instagram size={17} /> FOLLOW FORME</a>
      </section>
    </main>
  );
}

function Shop({ products, onAdd, wishlist, onWishlist }) {
  const [filter, setFilter] = useState("All");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("newest");
  const [size, setSize] = useState("All");
  const [color, setColor] = useState("All");
  const [maxPrice, setMaxPrice] = useState("All");
  const location = useLocation();

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    setFilter(params.get("category") || "All");
  }, [location.search]);

  useEffect(() => {
    const handler = event => setQuery(event.detail || "");
    window.addEventListener("forme-search", handler);
    return () => window.removeEventListener("forme-search", handler);
  }, []);

  const filtered = products.filter(product => {
    const categoryMatch = filter === "All" || product.category?.toLowerCase() === filter.toLowerCase();
    const searchMatch = `${product.name} ${product.category} ${product.description}`.toLowerCase().includes(query.toLowerCase());
    const sizeMatch = size === "All" || (product.sizes || []).includes(size);
    const colorMatch = color === "All" || (product.colors || []).some(value => value.toLowerCase() === color.toLowerCase());
    const priceMatch = maxPrice === "All" || Number(product.price) <= Number(maxPrice);
    return categoryMatch && searchMatch && sizeMatch && colorMatch && priceMatch;
  }).sort((a,b) => sort === "price_low" ? a.price-b.price : sort === "price_high" ? b.price-a.price : sort === "name" ? a.name.localeCompare(b.name) : new Date(b.createdAt || 0)-new Date(a.createdAt || 0));

  const availableSizes = [...new Set(products.flatMap(product => product.sizes || []))].sort();
  const availableColors = [...new Set(products.flatMap(product => product.colors || []))].sort();

  return (
    <main className="inner-page">
      <div className="page-intro">
        <p className="eyebrow">THE FORME COLLECTION</p>
        <h1>Shop all.</h1>
        <p>Thoughtfully selected essentials for the modern wardrobe.</p>
      </div>
      <div className="shop-toolbar">
        <div className="category-filter">
          {["All", ...categories.map(c => c.name)].map(item => (
            <button key={item} className={filter === item ? "active" : ""} onClick={() => setFilter(item)}>{item}</button>
          ))}
        </div>
        <div className="shop-controls">
          <select aria-label="Filter by size" value={size} onChange={e => setSize(e.target.value)}><option value="All">All sizes</option>{availableSizes.map(value => <option key={value}>{value}</option>)}</select>
          <select aria-label="Filter by color" value={color} onChange={e => setColor(e.target.value)}><option value="All">All colors</option>{availableColors.map(value => <option key={value}>{value}</option>)}</select>
          <select aria-label="Filter by maximum price" value={maxPrice} onChange={e => setMaxPrice(e.target.value)}><option value="All">Any price</option><option value="999">Under ₹999</option><option value="1499">Under ₹1,499</option><option value="1999">Under ₹1,999</option><option value="2999">Under ₹2,999</option></select>
          <select aria-label="Sort products" value={sort} onChange={e => setSort(e.target.value)}><option value="newest">Newest</option><option value="price_low">Price: low to high</option><option value="price_high">Price: high to low</option><option value="name">Name</option></select>
          <span>{filtered.length} PRODUCTS</span>
        </div>
      </div>
      <ProductGrid products={filtered} onAdd={onAdd} wishlist={wishlist} onWishlist={onWishlist} emptyText="No products match your search." />
    </main>
  );
}

function ProductDetails({ products, onAdd, wishlist, onWishlist }) {
  const { id } = useParams();
  const product = products.find(item => item._id === id);
  const [size, setSize] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [activeImage, setActiveImage] = useState(0);
  const [zoomed, setZoomed] = useState(false);
  const [notice, setNotice] = useState("");
  const [reviewList, setReviewList] = useState([]);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState("");
  const [reviewMessage, setReviewMessage] = useState("");

  useEffect(() => {
    setReviewList(product?.reviews || []);
    setSize("");
    setQuantity(1);
    setActiveImage(0);
    setZoomed(false);
  }, [id]);

  if (!product) {
    return (
      <main className="inner-page product-not-found">
        <p className="eyebrow">COLLECTION</p>
        <h1>Product not found.</h1>
        <Link to="/shop" className="button-dark">BACK TO SHOP</Link>
      </main>
    );
  }

  const images = product.images?.length ? product.images : [fallbackImage];

  const submitReview = async event => {
    event.preventDefault();
    const token = localStorage.getItem("forme_token");
    if (!token) { setReviewMessage("Please sign in at checkout before submitting a review."); return; }
    try {
      const response = await axios.post(`${API}/products/${product._id}/reviews`, { rating: reviewRating, comment: reviewComment }, { headers: { Authorization: `Bearer ${token}` } });
      setReviewList(response.data.reviews || []);
      setReviewComment("");
      setReviewMessage("Thank you. Your review has been submitted.");
    } catch (error) {
      setReviewMessage(error.response?.data?.message || "Unable to submit your review.");
    }
  };

  const add = () => {
    if (product.sizes?.length && !size) {
      setNotice("Please select your size.");
      return;
    }
    onAdd(product, quantity, size);
    setNotice("Added to your bag.");
    window.setTimeout(() => setNotice(""), 2500);
  };

  return (
    <main className="product-detail-page">
      <div className="breadcrumbs"><Link to="/">Home</Link><ChevronRight size={13} /><Link to="/shop">Shop</Link><ChevronRight size={13} /><span>{product.name}</span></div>
      <div className="product-detail-layout">
        <div className="detail-gallery">
          <button type="button" className={`detail-main-image ${zoomed ? "zoomed" : ""}`} onClick={() => setZoomed(value => !value)} aria-label="Toggle product image zoom"><img src={imageUrl(images[activeImage])} alt={product.name} /><span>{zoomed ? "−" : "+"} ZOOM</span></button>
          {images.length > 1 && <div className="detail-thumbnails">{images.map((src, index) => <button className={activeImage === index ? "active" : ""} key={src + index} onClick={() => setActiveImage(index)}><img src={imageUrl(src)} alt="" /></button>)}</div>}
        </div>
        <div className="detail-information">
          <p className="eyebrow">{product.category}</p>
          <h1>{product.name}</h1>
          <div className="detail-price"><strong>{money(product.price)}</strong>{product.compareAtPrice > product.price && <del>{money(product.compareAtPrice)}</del>}</div>
          <p className="detail-description">{product.description || "A considered essential, designed for comfort and everyday style."}</p>
          <div className="detail-rule" />
          {product.sizes?.length > 0 && (
            <div className="size-picker">
              <div className="size-heading"><b>SELECT SIZE</b><span>Size guide</span></div>
              <div className="size-options">{product.sizes.map(item => <button className={size === item ? "active" : ""} key={item} onClick={() => setSize(item)}>{item}</button>)}</div>
            </div>
          )}
          <div className="quantity-picker"><b>QUANTITY</b><div><button onClick={() => setQuantity(Math.max(1, quantity - 1))}><Minus size={15} /></button><span>{quantity}</span><button onClick={() => setQuantity(Math.min(10, quantity + 1))}><Plus size={15} /></button></div></div>
          <button className="button-dark detail-add-button" disabled={Number(product.stock) <= 0} onClick={add}>{Number(product.stock) <= 0 ? "OUT OF STOCK" : "ADD TO BAG"} <ShoppingBag size={17} /></button>
          <button className="detail-wishlist" onClick={() => onWishlist(product)}><Heart size={17} fill={wishlist.some(item => item._id === product._id) ? "currentColor" : "none"} /> {wishlist.some(item => item._id === product._id) ? "SAVED TO WISHLIST" : "ADD TO WISHLIST"}</button>
          {notice && <p className="detail-notice">{notice}</p>}
          <div className="detail-perks"><p><Truck size={17} /> Complimentary shipping above ₹1999</p><p><ShieldCheck size={17} /> Secure checkout</p><p><RefreshCw size={17} /> Return request within 3 days of delivery*</p></div>
        </div>
      </div>
    </main>
  );
}

function Wishlist({ wishlist, onAdd, onWishlist }) {
  return (
    <main className="inner-page">
      <div className="page-intro"><p className="eyebrow">YOUR EDIT</p><h1>Wishlist.</h1></div>
      <ProductGrid products={wishlist} onAdd={onAdd} wishlist={wishlist} onWishlist={onWishlist} emptyText="Your wishlist is waiting for something special." />
    </main>
  );
}

function AccountPage() {
  const navigate = useNavigate();
  const token = localStorage.getItem("forme_token") || "";
  const [orders, setOrders] = useState([]);
  const [loadingOrders, setLoadingOrders] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState("");

  useEffect(() => {
    if (!token) { setLoadingOrders(false); return; }
    axios.get(`${API}/orders/my`, { headers: { Authorization: `Bearer ${token}` } })
      .then(response => setOrders(Array.isArray(response.data) ? response.data : []))
      .catch(err => setError(err.response?.data?.message || "Unable to load your orders."))
      .finally(() => setLoadingOrders(false));
  }, [token]);

  const updateOrder = async (id, action, payload = {}) => {
    setBusyId(id); setError("");
    try {
      const response = action === "cancel"
        ? await axios.patch(`${API}/orders/${id}/cancel`, {}, { headers: { Authorization: `Bearer ${token}` } })
        : await axios.post(`${API}/orders/${id}/return`, payload, { headers: { Authorization: `Bearer ${token}` } });
      setOrders(current => current.map(order => order._id === id ? response.data.order : order));
    } catch (err) {
      setError(err.response?.data?.message || "That request could not be completed.");
    } finally { setBusyId(""); }
  };

  if (!token) return <main className="inner-page account-page"><div className="page-intro"><p className="eyebrow">YOUR FORME ACCOUNT</p><h1>Welcome back.</h1><p>Sign in to view your orders, track deliveries and manage returns.</p><button className="button-dark" onClick={() => navigate("/checkout")}>SIGN IN / CREATE ACCOUNT</button></div></main>;

  return <main className="inner-page account-page">
    <div className="page-intro"><p className="eyebrow">YOUR FORME ACCOUNT</p><h1>My orders.</h1><p>Track your purchases and manage eligible order requests.</p></div>
    {error && <p className="account-alert">{error}</p>}
    {loadingOrders ? <p className="empty-products">Loading your orders…</p> : !orders.length ? <div className="empty-products"><h3>No orders yet.</h3><Link className="button-dark" to="/shop">DISCOVER THE COLLECTION</Link></div> :
      <div className="account-order-list">{orders.map(order => <article className="account-order" key={order._id}>
        <div className="account-order-head"><div><span className="eyebrow">ORDER</span><h3>{order._id.slice(-10).toUpperCase()}</h3><small>{new Date(order.createdAt).toLocaleDateString("en-IN")}</small></div><div className="account-order-status">{String(order.orderStatus || "pending").replaceAll("_"," ").toUpperCase()}</div></div>
        <div className="account-order-items">{(order.items || []).map((item, index) => <div className="account-order-item" key={`${item.product}-${index}`}><img src={imageUrl(item.image)} alt={item.name}/><div><b>{item.name}</b><small>Size: {item.size || "One size"} · Qty: {item.quantity}</small></div><strong>{money(item.price * item.quantity)}</strong></div>)}</div>
        <div className="account-order-foot"><div><small>{order.paymentMethod} · {order.paymentStatus}</small><strong>{money(order.total)}</strong></div><div className="account-order-actions">
          <button className="button-outline" onClick={() => window.print()}>PRINT / INVOICE</button>
          {["pending","placed","confirmed"].includes(order.orderStatus) && order.paymentStatus !== "paid" && <button disabled={busyId === order._id} className="button-outline" onClick={() => { if (window.confirm("Cancel this order?")) updateOrder(order._id,"cancel"); }}>CANCEL ORDER</button>}
          {order.orderStatus === "delivered" && (!order.returnRequest || order.returnRequest.status === "none") && <button disabled={busyId === order._id} className="button-dark" onClick={() => { const reason = window.prompt("Please enter your return reason:"); if (reason?.trim()) updateOrder(order._id,"return",{ reason }); }}>REQUEST RETURN</button>}
          {order.returnRequest?.status && order.returnRequest.status !== "none" && <span className="return-state">RETURN: {order.returnRequest.status.toUpperCase()}</span>}
        </div></div>
      </article>)}</div>}
  </main>;
}

function InfoPage({ title, eyebrow, children }) {
  return <main className="info-page"><p className="eyebrow">{eyebrow}</p><h1>{title}</h1><div className="info-copy">{children}</div></main>;
}

function Footer() {
  return (
    <footer className="site-footer">
      <div className="footer-main">
        <div className="footer-brand-block"><Link to="/" className="brand-mark footer-brand">FORME<span> MENS</span></Link><p>Modern essentials. Considered fits.<br />Made for every day.</p></div>
        <div><h4>EXPLORE</h4><Link to="/shop">Shop all</Link><Link to="/about">Our story</Link><Link to="/contact">Contact</Link></div>
        <div><h4>HELP</h4><Link to="/shipping">Shipping policy</Link><Link to="/returns">Returns & refunds</Link><Link to="/privacy">Privacy policy</Link><Link to="/terms">Terms & conditions</Link></div>
        <div><h4>GET IN TOUCH</h4><a href="mailto:fromemens@gmail.com">fromemens@gmail.com</a><a href="https://wa.me/918949096361" target="_blank" rel="noreferrer">WhatsApp: 8949096361</a></div>
      </div>
      <div className="footer-bottom"><span>© {new Date().getFullYear()} FORME MENS. ALL RIGHTS RESERVED.</span><span>DESIGNED FOR THE EVERYDAY.</span></div>
    </footer>
  );
}

function CartDrawer({ open, onClose, cart, onQuantity, onRemove, total }) {
  const navigate = useNavigate();

  return (
    <>
      {open && <button className="drawer-backdrop" onClick={onClose} aria-label="Close cart" />}
      <aside className={`side-drawer ${open ? "drawer-open" : ""}`}>
        <div className="drawer-heading"><div><p className="eyebrow">YOUR SELECTION</p><h2>Shopping bag</h2></div><button onClick={onClose}><X /></button></div>
        <div className="drawer-items">
          {cart.map(item => (
            <div className="drawer-product" key={`${item._id}-${item.size}`}>
              <img src={imageUrl(item.images?.[0])} alt={item.name} />
              <div className="drawer-product-info">
                <b>{item.name}</b><p>{item.size ? `Size: ${item.size}` : "One size"}</p><strong>{money(item.price)}</strong>
                <div className="drawer-quantity"><button onClick={() => onQuantity(item, item.quantity - 1)}><Minus size={13} /></button><span>{item.quantity}</span><button onClick={() => onQuantity(item, item.quantity + 1)}><Plus size={13} /></button><button className="remove-item" onClick={() => onRemove(item)}>Remove</button></div>
              </div>
            </div>
          ))}
          {!cart.length && <div className="empty-cart"><ShoppingBag size={35} /><h3>Your bag is empty.</h3><p>Discover pieces made for your everyday.</p><button className="button-dark" onClick={() => { onClose(); navigate("/shop"); }}>EXPLORE SHOP</button></div>}
        </div>
        {cart.length > 0 && <div className="drawer-footer"><div><span>Subtotal</span><strong>{money(total)}</strong></div><p>Shipping and discounts calculated at checkout.</p><button className="button-dark" onClick={() => { onClose(); navigate("/checkout"); }}>PROCEED TO CHECKOUT <ArrowRight size={16} /></button></div>}
      </aside>
    </>
  );
}

function ProfileDrawer({ open, onClose }) {
  const navigate = useNavigate();
  return (
    <>
      {open && <button className="drawer-backdrop" onClick={onClose} aria-label="Close account" />}
      <aside className={`side-drawer profile-drawer ${open ? "drawer-open" : ""}`}>
        <div className="drawer-heading"><div><p className="eyebrow">WELCOME TO FORME</p><h2>Your account</h2></div><button onClick={onClose}><X /></button></div>
        <p className="profile-drawer-copy">Sign in or create an account to manage your orders and deliveries.</p>
        <button className="button-dark" onClick={() => { onClose(); navigate("/account"); }}>MY ACCOUNT & ORDERS</button>
        <button className="button-outline account-signin" onClick={() => { onClose(); navigate("/checkout"); }}>SIGN IN / CHECKOUT</button>
        <a href="mailto:fromemens@gmail.com" className="profile-help">Need help? Contact us</a>
      </aside>
    </>
  );
}

function AppShell() {
  const [products, setProducts] = useState([]);
  const [bestSellers, setBestSellers] = useState([]);
  const [settings, setSettings] = useState(null);
  const [loading, setLoading] = useState(true);
  const [cart, setCart] = useState(() => readStorage("forme_cart", []));
  const [wishlist, setWishlist] = useState(() => readStorage("forme_wishlist", []));
  const [cartOpen, setCartOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    let alive = true;

    const load = async () => {
      try {
        const [productResponse, bestResponse, settingsResponse] = await Promise.all([
          axios.get(`${API}/products/`),
          axios.get(`${API}/store-settings/best-sellers`),
          axios.get(`${API}/store-settings`)
        ]);

        if (!alive) return;

        const productList = Array.isArray(productResponse.data)
          ? productResponse.data
          : productResponse.data.products || [];

        setProducts(productList);
        setBestSellers(bestResponse.data?.products || []);
        setSettings(settingsResponse.data?.settings || null);
      } catch (error) {
        console.error("Store data could not be loaded:", error);
      } finally {
        if (alive) setLoading(false);
      }
    };

    load();
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    localStorage.setItem("forme_cart", JSON.stringify(cart));
  }, [cart]);

  useEffect(() => {
    localStorage.setItem("forme_wishlist", JSON.stringify(wishlist));
  }, [wishlist]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
    setCartOpen(false);
    setProfileOpen(false);
  }, [location.pathname]);

  const cartTotal = useMemo(
    () => cart.reduce((sum, item) => sum + Number(item.price) * item.quantity, 0),
    [cart]
  );

  const addToCart = (product, quantity = 1, size = "") => {
    if (Number(product.stock) <= 0) {
      window.alert("This product is out of stock.");
      return;
    }

    setCart(current => {
      const found = current.find(item => item._id === product._id && item.size === size);

      if (found) {
        return current.map(item =>
          item._id === product._id && item.size === size
            ? { ...item, quantity: Math.min(10, item.quantity + quantity) }
            : item
        );
      }

      return [...current, { ...product, quantity: Math.min(10, quantity), size }];
    });

    setCartOpen(true);
  };

  const updateQuantity = (item, quantity) => {
    if (quantity <= 0) {
      setCart(current => current.filter(p => !(p._id === item._id && p.size === item.size)));
      return;
    }

    setCart(current => current.map(p =>
      p._id === item._id && p.size === item.size
        ? { ...p, quantity: Math.min(10, quantity, Number(p.stock) || 10) }
        : p
    ));
  };

  const removeFromCart = item => {
    setCart(current => current.filter(p => !(p._id === item._id && p.size === item.size)));
  };

  const toggleWishlist = product => {
    setWishlist(current =>
      current.some(item => item._id === product._id)
        ? current.filter(item => item._id !== product._id)
        : [...current, product]
    );
  };

  const clearCart = () => setCart([]);

  return (
    <>
      <Header
        cartCount={cart.reduce((sum, item) => sum + item.quantity, 0)}
        wishlistCount={wishlist.length}
        onOpenCart={() => setCartOpen(true)}
        onOpenProfile={() => setProfileOpen(true)}
      />

      {loading ? (
        <div className="loading-screen"><span className="loading-mark">FORME</span><p>Preparing your experience...</p></div>
      ) : (
        <Routes>
          <Route path="/" element={<Home products={products} bestSellers={bestSellers} settings={settings} onAdd={addToCart} wishlist={wishlist} onWishlist={toggleWishlist} />} />
          <Route path="/shop" element={<Shop products={products} onAdd={addToCart} wishlist={wishlist} onWishlist={toggleWishlist} />} />
          <Route path="/product/:id" element={<ProductDetails products={products} onAdd={addToCart} wishlist={wishlist} onWishlist={toggleWishlist} />} />
          <Route path="/wishlist" element={<Wishlist wishlist={wishlist} onAdd={addToCart} onWishlist={toggleWishlist} />} />
          <Route path="/account" element={<AccountPage />} />
          <Route path="/checkout" element={<Checkout cart={cart} cartTotal={cartTotal} onClearCart={clearCart} />} />
          <Route path="/about" element={<InfoPage eyebrow="THE FORME PHILOSOPHY" title="Less, but better."><p>FORME MENS is built around modern essentials, considered fits and everyday confidence.</p><p>We believe personal style is not about having more. It is about choosing pieces that feel right, wear well and make getting dressed effortless.</p></InfoPage>} />
          <Route path="/contact" element={<InfoPage eyebrow="WE ARE HERE TO HELP" title="Get in touch."><p>Email: <a href="mailto:fromemens@gmail.com">fromemens@gmail.com</a></p><p>WhatsApp: <a href="https://wa.me/918949096361">8949096361</a></p><p>For order support, please include your order ID in your message.</p></InfoPage>} />
          <Route path="/shipping" element={<InfoPage eyebrow="THE DETAILS" title="Shipping policy."><p>Shipping charges and estimated delivery details will be shown during checkout. Orders are processed after successful payment or COD confirmation.</p></InfoPage>} />
          <Route path="/returns" element={<InfoPage eyebrow="THE DETAILS" title="Returns & refunds."><p>Return requests must be raised within 3 days after delivery. Please contact our support team with your order details. Return approval and refund processing are subject to product condition and verification.</p></InfoPage>} />
          <Route path="/privacy" element={<InfoPage eyebrow="THE DETAILS" title="Privacy policy."><p>Customer information is used to process orders, provide support and improve the shopping experience. We do not display private customer information publicly.</p></InfoPage>} />
          <Route path="/terms" element={<InfoPage eyebrow="THE DETAILS" title="Terms & conditions."><p>By placing an order, you confirm that the information provided is accurate. Product availability, pricing and order acceptance are subject to confirmation by FORME MENS.</p></InfoPage>} />
          <Route path="*" element={<InfoPage eyebrow="404" title="Page not found."><Link to="/" className="button-dark">BACK TO HOME</Link></InfoPage>} />
        </Routes>
      )}

      <Footer />

      <CartDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        cart={cart}
        onQuantity={updateQuantity}
        onRemove={removeFromCart}
        total={cartTotal}
      />
      <ProfileDrawer open={profileOpen} onClose={() => setProfileOpen(false)} />

      <nav className="mobile-bottom-nav">
        <Link to="/"><span>⌂</span>Home</Link>
        <Link to="/shop"><Search size={19} />Shop</Link>
        <button onClick={() => setCartOpen(true)}><ShoppingBag size={19} />Bag</button>
        <Link to="/wishlist"><Heart size={19} />Saved</Link>
      </nav>
    </>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/admin" element={<Admin />} />
      <Route path="*" element={<AppShell />} />
    </Routes>
  );
}
