import React, { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import axios from "axios";
import {
  ArrowLeft,
  Lock,
  MapPin,
  CheckCircle,
  LoaderCircle
} from "lucide-react";

const API = import.meta.env.VITE_API_URL || `${window.location.protocol}//${window.location.hostname}:5000/api`;
const SERVER = API.replace(/\/api\/?$/, "");
const TOKEN_KEY = "forme_token";

const emptyAddress = {
  fullName: "",
  phone: "",
  address: "",
  city: "",
  state: "",
  pincode: ""
};

function loadCashfreeSDK() {
  return new Promise((resolve, reject) => {
    if (window.Cashfree) {
      resolve();
      return;
    }

    const existing = document.querySelector(
      'script[src="https://sdk.cashfree.com/js/v3/cashfree.js"]'
    );

    if (existing) {
      existing.addEventListener("load", resolve, { once: true });
      existing.addEventListener("error", reject, { once: true });
      return;
    }

    const script = document.createElement("script");
    script.src = "https://sdk.cashfree.com/js/v3/cashfree.js";
    script.onload = resolve;
    script.onerror = reject;
    document.body.appendChild(script);
  });
}

export default function Checkout({
  cart = [],
  cartTotal = 0,
  onClearCart
}) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [token, setToken] = useState(
    localStorage.getItem(TOKEN_KEY) || ""
  );

  const [user, setUser] = useState(null);
  const [mode, setMode] = useState("login");

  const [authForm, setAuthForm] = useState({
    name: "",
    email: "",
    password: ""
  });

  const [address, setAddress] = useState(emptyAddress);

  const [suggestions, setSuggestions] = useState([]);
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);

  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [success, setSuccess] = useState(false);
  const [verifiedOrder, setVerifiedOrder] = useState(null);

  const [codEligible, setCodEligible] = useState(true);
  const [checkingCod, setCheckingCod] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState("Cashfree");

  const cashfreeOrderId = searchParams.get("cashfree_order_id");

  // CHECK EXISTING LOGIN

  useEffect(() => {
    if (!token) return;

    axios.get(`${API}/auth/me`, {
      headers: {
        Authorization: `Bearer ${token}`
      }
    })
      .then(res => {
        setUser(res.data.user);

        setAddress(old => ({
          ...old,
          fullName: old.fullName || res.data.user.name || ""
        }));
      })
      .catch(() => {
        localStorage.removeItem(TOKEN_KEY);
        setToken("");
        setUser(null);
      });
  }, [token]);

  // CHECK COD ELIGIBILITY

  useEffect(() => {
    if (!token || !user) {
      setCodEligible(false);
      return;
    }

    let active = true;

    async function checkCOD() {
      setCheckingCod(true);

      try {
        const res = await axios.get(
          `${API}/orders/cod-eligibility`,
          {
            headers: {
              Authorization: `Bearer ${token}`
            }
          }
        );

        if (active) {
          setCodEligible(Boolean(res.data.codEligible));
        }
      } catch (error) {
        if (active) {
          setCodEligible(false);
          console.error("COD eligibility error:", error);
        }
      } finally {
        if (active) {
          setCheckingCod(false);
        }
      }
    }

    checkCOD();

    return () => {
      active = false;
    };
  }, [token, user]);

  // VERIFY PAYMENT AFTER CASHFREE REDIRECT

  useEffect(() => {
    if (!token || !cashfreeOrderId) return;

    let active = true;

    async function verifyPayment() {
      setLoading(true);
      setMessage("Verifying your payment...");

      try {
        const res = await axios.get(
          `${API}/orders/verify/${encodeURIComponent(cashfreeOrderId)}`,
          {
            headers: {
              Authorization: `Bearer ${token}`
            }
          }
        );

        if (!active) return;

        if (res.data.paid) {
          setSuccess(true);
          setVerifiedOrder(res.data.order);
          setMessage("");
          onClearCart?.();
        } else {
          setMessage(
            "Payment is not confirmed yet. Please wait a moment and try verification again."
          );
        }
      } catch (error) {
        if (active) {
          setMessage(
            error.response?.data?.message ||
            "Payment verification failed."
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    verifyPayment();

    return () => {
      active = false;
    };
  }, [token, cashfreeOrderId]);

  // INDIA ONLY ADDRESS AUTOCOMPLETE - BACKEND PROXY

  useEffect(() => {
    const query = address.address.trim();

    if (query.length < 3) {
      setSuggestions([]);
      setLoadingSuggestions(false);
      return;
    }

    const controller = new AbortController();
    let active = true;

    const timer = setTimeout(async () => {
      setLoadingSuggestions(true);

      try {
        const response = await fetch(
          `${API}/address/search?q=${encodeURIComponent(query)}`,
          {
            signal: controller.signal,
            headers: {
              Accept: "application/json"
            }
          }
        );

        if (!response.ok) {
          throw new Error(`Address API Error: ${response.status}`);
        }

        const data = await response.json();

        const results = (data.features || [])
          .map(feature => {
            const p = feature.properties || {};

            if (
              p.countrycode &&
              p.countrycode.toLowerCase() !== "in"
            ) {
              return null;
            }

            if (
              p.country &&
              p.country.toLowerCase() !== "india"
            ) {
              return null;
            }

            const street = [
              p.housenumber,
              p.street
            ].filter(Boolean).join(" ");

            const city =
              p.city ||
              p.district ||
              (p.type === "city" ? p.name : "") ||
              p.county ||
              "";

            const display = [
              street || p.name,
              p.locality || city,
              p.state,
              p.postcode,
              "India"
            ]
              .filter(Boolean)
              .filter((value, index, array) =>
                array.indexOf(value) === index
              )
              .join(", ");

            if (!display) return null;

            return {
              display,
              address: street || p.name || "",
              city,
              state: p.state || "",
              pincode: p.postcode || ""
            };
          })
          .filter(Boolean);

        results.sort((a, b) => {
          const aExact = a.display
            .toLowerCase()
            .startsWith(query.toLowerCase()) ? 1 : 0;

          const bExact = b.display
            .toLowerCase()
            .startsWith(query.toLowerCase()) ? 1 : 0;

          return bExact - aExact;
        });

        if (active) {
          setSuggestions(results);
        }

      } catch (error) {
        if (error.name !== "AbortError") {
          console.error("Address suggestions error:", error);

          if (active) {
            setSuggestions([]);
          }
        }
      } finally {
        if (active) {
          setLoadingSuggestions(false);
        }
      }
    }, 500);

    return () => {
      active = false;
      clearTimeout(timer);
      controller.abort();
    };
  }, [address.address]);

  function updateAddress(e) {
    setAddress(old => ({
      ...old,
      [e.target.name]: e.target.value
    }));
  }

  function chooseSuggestion(item) {
    setAddress(old => ({
      ...old,
      address: item.address || item.display,
      city: item.city || old.city,
      state: item.state || old.state,
      pincode: item.pincode || old.pincode
    }));

    setSuggestions([]);
  }

  // LOGIN AND REGISTER

  async function submitAuth(e) {
    e.preventDefault();

    setLoading(true);
    setMessage("");

    try {
      const endpoint = mode === "register"
        ? "/auth/register"
        : "/auth/login";

      const payload = mode === "register"
        ? authForm
        : {
            email: authForm.email,
            password: authForm.password
          };

      const res = await axios.post(
        `${API}${endpoint}`,
        payload
      );

      localStorage.setItem(TOKEN_KEY, res.data.token);

      setToken(res.data.token);
      setUser(res.data.user);

      setAddress(old => ({
        ...old,
        fullName: old.fullName || res.data.user.name || ""
      }));

      setMessage("");
    } catch (error) {
      setMessage(
        error.response?.data?.message ||
        "Login failed. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  // VALIDATE CHECKOUT

  function validateCheckout() {
    if (!token || !user) {
      setMessage("Please login first.");
      return false;
    }

    if (!cart.length) {
      setMessage("Your shopping bag is empty.");
      return false;
    }

    const phone = address.phone.replace(/\D/g, "");

    if (!/^[6-9]\d{9}$/.test(phone)) {
      setMessage("Please enter a valid 10 digit mobile number.");
      return false;
    }

    if (!/^\d{6}$/.test(address.pincode.trim())) {
      setMessage("Please enter a valid 6 digit PIN code.");
      return false;
    }

    if (
      !address.fullName.trim() ||
      !address.address.trim() ||
      !address.city.trim() ||
      !address.state.trim()
    ) {
      setMessage("Please complete your shipping address.");
      return false;
    }

    return true;
  }

  function getOrderPayload() {
    const phone = address.phone.replace(/\D/g, "");

    return {
      items: cart.map(item => ({
        productId: item._id,
        quantity: item.quantity,
        size: item.size || ""
      })),

      shippingAddress: {
        ...address,
        phone
      }
    };
  }

  // START CASHFREE PAYMENT

  async function startPayment() {
    if (!validateCheckout()) return;

    setLoading(true);
    setMessage("Creating secure payment...");

    try {
      const res = await axios.post(
        `${API}/orders/create-payment`,
        getOrderPayload(),
        {
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      );

      if (!res.data.paymentSessionId) {
        throw new Error(
          "Cashfree payment session was not received."
        );
      }

      await loadCashfreeSDK();

      const paymentMode =
        res.data.paymentMode === "production"
          ? "production"
          : "sandbox";

      const cashfree = window.Cashfree({
        mode: paymentMode
      });

      setMessage("Opening Cashfree secure payment...");

      await cashfree.checkout({
        paymentSessionId: res.data.paymentSessionId,
        redirectTarget: "_self"
      });

    } catch (error) {
      console.error("Checkout error:", error);

      setMessage(
        error.response?.data?.message ||
        error.message ||
        "Unable to start payment. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }  // PLACE COD ORDER

  async function placeCODOrder() {
    if (!validateCheckout()) return;

    setLoading(true);
    setMessage("Placing your Cash on Delivery order...");

    try {
      const res = await axios.post(
        `${API}/orders/create-cod`,
        getOrderPayload(),
        {
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      );

      if (!res.data.success || !res.data.order) {
        throw new Error(
          "Unable to place COD order."
        );
      }

      setVerifiedOrder(res.data.order);
      setSuccess(true);
      setMessage("");

      onClearCart?.();

    } catch (error) {
      console.error("COD order error:", error);

      if (error.response?.status === 403) {
        setCodEligible(false);
      }

      setMessage(
        error.response?.data?.message ||
        error.message ||
        "Unable to place COD order. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  // PLACE ORDER

  async function handlePlaceOrder(e) {
    e.preventDefault();

    if (paymentMethod === "COD") {
      await placeCODOrder();
    } else {
      await startPayment();
    }
  }

  // LOGOUT

  function logout() {
    localStorage.removeItem(TOKEN_KEY);

    setToken("");
    setUser(null);
    setAddress(emptyAddress);
    setCodEligible(false);
    setPaymentMethod("Cashfree");
    setMessage("");
  }

  const inputStyle = {
    width: "100%",
    padding: "15px",
    border: "1px solid #dedbd5",
    background: "#fff",
    fontSize: "14px",
    outline: "none",
    borderRadius: "2px",
    color: "#171717",
    boxSizing: "border-box"
  };

  const labelStyle = {
    display: "block",
    fontSize: "11px",
    letterSpacing: "1.2px",
    fontWeight: "700",
    marginBottom: "8px"
  };

  // ORDER SUCCESS SCREEN

  if (success) {
    const isCOD = verifiedOrder?.paymentMethod === "COD";

    return (
      <div style={{
        minHeight: "75vh",
        display: "grid",
        placeItems: "center",
        padding: "30px",
        background: "#f6f4ef"
      }}>
        <div style={{
          maxWidth: "500px",
          width: "100%",
          textAlign: "center",
          background: "#fff",
          padding: "45px 25px",
          boxSizing: "border-box"
        }}>
          <CheckCircle size={65} color="#23844d" />

          <h1 style={{
            fontSize: "30px",
            margin: "20px 0 10px"
          }}>
            ORDER CONFIRMED
          </h1>

          <p>
            {isCOD
              ? "Your Cash on Delivery order has been placed successfully. Pay when your order is delivered."
              : "Your payment was successful. Thank you for shopping with FORME."}
          </p>

          <p style={{
            marginTop: "15px",
            fontWeight: "700",
            overflowWrap: "anywhere"
          }}>
            Order ID: {
              verifiedOrder?.cashfreeOrderId ||
              verifiedOrder?._id ||
              cashfreeOrderId
            }
          </p>

          <p style={{
            fontSize: "13px",
            color: "#666"
          }}>
            Payment Method: {verifiedOrder?.paymentMethod || "Cashfree"}
          </p>

          <button
            onClick={() => navigate("/")}
            className="primary-btn"
            style={{
              marginTop: "25px",
              border: 0,
              cursor: "pointer"
            }}
          >
            CONTINUE SHOPPING
          </button>
        </div>
      </div>
    );
  }

  // MAIN CHECKOUT

  return (
    <div style={{
      minHeight: "80vh",
      background: "#f6f4ef",
      padding: "35px 5%",
      color: "#171717",
      boxSizing: "border-box"
    }}>
      <div style={{
        maxWidth: "1100px",
        margin: "auto"
      }}>

        <Link
          to="/"
          style={{
            color: "#171717",
            textDecoration: "none",
            display: "inline-flex",
            alignItems: "center",
            gap: "8px",
            marginBottom: "30px",
            fontSize: "12px",
            letterSpacing: "1px"
          }}
        >
          <ArrowLeft size={16} />
          CONTINUE SHOPPING
        </Link>

        <div
          className="forme-checkout-layout"
          style={{
            display: "grid",
            gridTemplateColumns: "minmax(0, 1.5fr) minmax(280px, .8fr)",
            gap: "30px",
            alignItems: "start"
          }}
        >

          {/* LEFT CHECKOUT SECTION */}

          <div style={{
            background: "#fff",
            padding: "28px",
            minWidth: 0,
            boxSizing: "border-box"
          }}>

            <p style={{
              fontSize: "11px",
              letterSpacing: "2px",
              fontWeight: "700"
            }}>
              FORME MENS / SECURE CHECKOUT
            </p>

            {/* LOGIN / REGISTER */}

            {!token || !user ? (
              <>
                <h1 style={{
                  fontSize: "27px",
                  margin: "20px 0"
                }}>
                  {mode === "login"
                    ? "WELCOME BACK."
                    : "CREATE ACCOUNT."}
                </h1>

                <div style={{
                  display: "flex",
                  gap: "20px",
                  borderBottom: "1px solid #ddd",
                  marginBottom: "25px"
                }}>

                  <button
                    type="button"
                    onClick={() => {
                      setMode("login");
                      setMessage("");
                    }}
                    style={{
                      padding: "12px 0",
                      background: "none",
                      border: 0,
                      borderBottom: mode === "login"
                        ? "2px solid #171717"
                        : "2px solid transparent",
                      fontWeight: "700",
                      cursor: "pointer"
                    }}
                  >
                    LOGIN
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setMode("register");
                      setMessage("");
                    }}
                    style={{
                      padding: "12px 0",
                      background: "none",
                      border: 0,
                      borderBottom: mode === "register"
                        ? "2px solid #171717"
                        : "2px solid transparent",
                      fontWeight: "700",
                      cursor: "pointer"
                    }}
                  >
                    SIGN UP
                  </button>
                </div>

                <form onSubmit={submitAuth}>

                  {mode === "register" && (
                    <div style={{ marginBottom: "18px" }}>
                      <label style={labelStyle}>
                        FULL NAME
                      </label>

                      <input
                        style={inputStyle}
                        required
                        minLength={2}
                        placeholder="Your name"
                        value={authForm.name}
                        onChange={e => setAuthForm({
                          ...authForm,
                          name: e.target.value
                        })}
                      />
                    </div>
                  )}

                  <div style={{ marginBottom: "18px" }}>
                    <label style={labelStyle}>
                      EMAIL ADDRESS
                    </label>

                    <input
                      style={inputStyle}
                      type="email"
                      required
                      placeholder="you@example.com"
                      value={authForm.email}
                      onChange={e => setAuthForm({
                        ...authForm,
                        email: e.target.value
                      })}
                    />
                  </div>

                  <div style={{ marginBottom: "20px" }}>
                    <label style={labelStyle}>
                      PASSWORD
                    </label>

                    <input
                      style={inputStyle}
                      type="password"
                      required
                      minLength={8}
                      placeholder="Minimum 8 characters"
                      value={authForm.password}
                      onChange={e => setAuthForm({
                        ...authForm,
                        password: e.target.value
                      })}
                    />
                  </div>

                  <button
                    disabled={loading}
                    className="add-detail-btn"
                    style={{
                      width: "100%",
                      opacity: loading ? .6 : 1
                    }}
                  >
                    {loading
                      ? "PLEASE WAIT..."
                      : mode === "login"
                        ? "LOGIN & CONTINUE"
                        : "CREATE ACCOUNT"}
                  </button>
                </form>
              </>
            ) : (

              /* SHIPPING DETAILS */

              <>
                <h1 style={{
                  fontSize: "27px",
                  margin: "20px 0"
                }}>
                  SHIPPING DETAILS.
                </h1>

                <div style={{
                  padding: "15px",
                  background: "#f5f4f0",
                  marginBottom: "25px",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: "10px",
                  flexWrap: "wrap"
                }}>
                  <div>
                    <strong>{user.name}</strong>

                    <p style={{
                      margin: "5px 0 0",
                      fontSize: "13px"
                    }}>
                      {user.email}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={logout}
                    style={{
                      border: 0,
                      background: "transparent",
                      textDecoration: "underline",
                      cursor: "pointer",
                      fontSize: "12px"
                    }}
                  >
                    LOGOUT
                  </button>
                </div>

                <form onSubmit={handlePlaceOrder}>

                  <div style={{
                    display: "grid",
                    gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)",
                    gap: "16px"
                  }}>

                    <div style={{
                      gridColumn: "1 / -1"
                    }}>
                      <label style={labelStyle}>
                        FULL NAME
                      </label>

                      <input
                        style={inputStyle}
                        name="fullName"
                        required
                        value={address.fullName}
                        onChange={updateAddress}
                        placeholder="Full name"
                      />
                    </div>

                    <div style={{
                      gridColumn: "1 / -1"
                    }}>
                      <label style={labelStyle}>
                        MOBILE NUMBER
                      </label>

                      <input
                        style={inputStyle}
                        name="phone"
                        required
                        inputMode="numeric"
                        maxLength={10}
                        value={address.phone}
                        onChange={updateAddress}
                        placeholder="10 digit mobile number"
                      />
                    </div>                    {/* ADDRESS AUTOCOMPLETE */}

                    <div style={{
                      gridColumn: "1 / -1",
                      position: "relative"
                    }}>
                      <label style={labelStyle}>
                        <MapPin
                          size={13}
                          style={{ verticalAlign: "middle" }}
                        />
                        {" "}DELIVERY ADDRESS
                      </label>

                      <input
                        style={inputStyle}
                        name="address"
                        required
                        autoComplete="off"
                        value={address.address}
                        onChange={updateAddress}
                        placeholder="Start typing house, street, area..."
                      />

                      {loadingSuggestions && (
                        <p style={{
                          fontSize: "12px",
                          color: "#777"
                        }}>
                          Finding address suggestions...
                        </p>
                      )}

                      {!loadingSuggestions &&
                        address.address.trim().length >= 3 &&
                        suggestions.length === 0 && (
                          <p style={{
                            fontSize: "12px",
                            color: "#777"
                          }}>
                            No suggestions found. Please enter your address manually.
                          </p>
                        )}

                      {suggestions.length > 0 && (
                        <div style={{
                          position: "absolute",
                          top: "100%",
                          left: 0,
                          right: 0,
                          background: "#fff",
                          zIndex: 20,
                          border: "1px solid #ddd",
                          boxShadow: "0 8px 20px #0001",
                          maxHeight: "250px",
                          overflowY: "auto"
                        }}>
                          {suggestions.map((item, i) => (
                            <button
                              type="button"
                              key={`${item.display}-${i}`}
                              onClick={() => chooseSuggestion(item)}
                              style={{
                                display: "block",
                                width: "100%",
                                padding: "13px",
                                textAlign: "left",
                                border: 0,
                                borderBottom: "1px solid #eee",
                                background: "#fff",
                                cursor: "pointer",
                                fontSize: "13px"
                              }}
                            >
                              <MapPin
                                size={13}
                                style={{
                                  marginRight: "8px",
                                  verticalAlign: "middle"
                                }}
                              />
                              {item.display}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    <div>
                      <label style={labelStyle}>
                        CITY
                      </label>

                      <input
                        style={inputStyle}
                        name="city"
                        required
                        value={address.city}
                        onChange={updateAddress}
                        placeholder="City"
                      />
                    </div>

                    <div>
                      <label style={labelStyle}>
                        STATE
                      </label>

                      <input
                        style={inputStyle}
                        name="state"
                        required
                        value={address.state}
                        onChange={updateAddress}
                        placeholder="State"
                      />
                    </div>

                    <div style={{
                      gridColumn: "1 / -1"
                    }}>
                      <label style={labelStyle}>
                        PIN CODE
                      </label>

                      <input
                        style={inputStyle}
                        name="pincode"
                        required
                        inputMode="numeric"
                        maxLength={6}
                        value={address.pincode}
                        onChange={updateAddress}
                        placeholder="6 digit PIN code"
                      />
                    </div>
                  </div>

                  {/* PAYMENT METHOD */}

                  <div style={{
                    marginTop: "25px"
                  }}>
                    <h3 style={{
                      fontSize: "14px",
                      letterSpacing: "1px",
                      marginBottom: "14px"
                    }}>
                      SELECT PAYMENT METHOD
                    </h3>

                    {/* CASHFREE OPTION */}

                    <label style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "12px",
                      padding: "16px",
                      border: paymentMethod === "Cashfree"
                        ? "2px solid #171717"
                        : "1px solid #ddd",
                      marginBottom: "10px",
                      cursor: "pointer"
                    }}>
                      <input
                        type="radio"
                        name="paymentMethod"
                        value="Cashfree"
                        checked={paymentMethod === "Cashfree"}
                        onChange={() => setPaymentMethod("Cashfree")}
                      />

                      <div>
                        <strong style={{ fontSize: "13px" }}>
                          Online Payment
                        </strong>

                        <p style={{
                          fontSize: "12px",
                          margin: "4px 0 0",
                          color: "#777"
                        }}>
                          UPI, Cards and other Cashfree options
                        </p>
                      </div>

                      <Lock size={18} style={{ marginLeft: "auto" }} />
                    </label>

                    {/* COD OPTION */}

                    {true ? (
                      <label style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "12px",
                        padding: "16px",
                        border: paymentMethod === "COD"
                          ? "2px solid #171717"
                          : "1px solid #ddd",
                        cursor: "pointer"
                      }}>
                        <input
                          type="radio"
                          name="paymentMethod"
                          value="COD"
                          checked={paymentMethod === "COD"}
                          onChange={() => setPaymentMethod("COD")}
                        />

                        <div>
                          <strong style={{ fontSize: "13px" }}>
                            Cash on Delivery (COD)
                          </strong>

                          <p style={{
                            fontSize: "12px",
                            margin: "4px 0 0",
                            color: "#777"
                          }}>
                            Pay when your order is delivered
                          </p>
                        </div>
                      </label>
                    ) : (
                      <div style={{
                        padding: "15px",
                        background: "#f5f4f0",
                        fontSize: "12px",
                        color: "#666",
                        lineHeight: 1.6
                      }}>
                        {checkingCod
                          ? "Checking COD availability..."
                          : "COD is locked. Complete your first online order and wait until it is delivered to unlock Cash on Delivery."}
                      </div>
                    )}
                  </div>

                  {/* PLACE ORDER BUTTON */}

                  <button
                    type="submit"
                    disabled={loading || !cart.length}
                    className="add-detail-btn"
                    style={{
                      width: "100%",
                      marginTop: "22px",
                      opacity: loading || !cart.length ? .6 : 1,
                      cursor: loading || !cart.length
                        ? "not-allowed"
                        : "pointer"
                    }}
                  >
                    {loading
                      ? "PLEASE WAIT..."
                      : paymentMethod === "COD"
                        ? `PLACE COD ORDER - ₹${cartTotal}`
                        : `PAY ₹${cartTotal} SECURELY`}
                  </button>
                </form>
              </>
            )}

            {/* ERROR / STATUS MESSAGE */}

            {message && (
              <p style={{
                marginTop: "18px",
                padding: "13px",
                background: "#fff2e9",
                color: "#8a3d16",
                fontSize: "13px",
                overflowWrap: "anywhere"
              }}>
                {loading && (
                  <LoaderCircle
                    size={14}
                    style={{
                      verticalAlign: "middle",
                      marginRight: "6px"
                    }}
                  />
                )}
                {message}
              </p>
            )}
          </div>

          {/* RIGHT ORDER SUMMARY */}

          <div style={{
            background: "#fff",
            padding: "25px",
            position: "sticky",
            top: "20px",
            minWidth: 0,
            boxSizing: "border-box"
          }}>
            <h2 style={{
              fontSize: "20px",
              marginBottom: "22px"
            }}>
              YOUR ORDER
            </h2>

            {cart.map(item => (
              <div
                key={`${item._id}-${item.size}`}
                style={{
                  display: "flex",
                  gap: "13px",
                  paddingBottom: "16px",
                  marginBottom: "16px",
                  borderBottom: "1px solid #eee"
                }}
              >
                <img
                  src={
                    item.images?.[0]?.startsWith("http")
                      ? item.images[0]
                      : `${SERVER}${item.images?.[0] || ""}`
                  }
                  alt={item.name}
                  style={{
                    width: "65px",
                    height: "78px",
                    objectFit: "cover",
                    background: "#eee",
                    flexShrink: 0
                  }}
                />

                <div style={{
                  flex: 1,
                  minWidth: 0
                }}>
                  <strong style={{
                    fontSize: "13px"
                  }}>
                    {item.name}
                  </strong>

                  {item.size && (
                    <p style={{
                      fontSize: "12px",
                      margin: "5px 0"
                    }}>
                      Size: {item.size}
                    </p>
                  )}

                  <p style={{
                    fontSize: "12px",
                    margin: "5px 0"
                  }}>
                    Qty: {item.quantity}
                  </p>

                  <strong>
                    ₹{item.price * item.quantity}
                  </strong>
                </div>
              </div>
            ))}

            {cart.length === 0 && (
              <p style={{
                fontSize: "13px",
                color: "#777"
              }}>
                Your bag is empty.
              </p>
            )}

            <div style={{
              display: "flex",
              justifyContent: "space-between",
              marginTop: "20px",
              fontSize: "17px",
              fontWeight: "700",
              gap: "10px"
            }}>
              <span>TOTAL</span>
              <span>₹{cartTotal}</span>
            </div>

            <p style={{
              fontSize: "11px",
              color: "#777",
              lineHeight: 1.6,
              marginTop: "15px"
            }}>
              Online payments are processed securely by Cashfree.
              COD orders are payable at delivery.
            </p>
          </div>

        </div>
      </div>

      {/* MOBILE RESPONSIVE CSS */}

      <style>{`
        @media (max-width: 768px) {
          .forme-checkout-layout {
            grid-template-columns: minmax(0, 1fr) !important;
            gap: 18px !important;
          }

          .forme-checkout-layout > div {
            padding: 20px !important;
          }

          .forme-checkout-layout > div:last-child {
            position: static !important;
          }
        }

        @media (max-width: 480px) {
          .forme-checkout-layout > div {
            padding: 16px !important;
          }
        }
      `}</style>
    </div>
  );
}