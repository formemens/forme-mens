
import { Router } from "express";
import Order from "../models/Order.js";
import Product from "../models/Product.js";
import { protect } from "../middleware/auth.js";
import { randomUUID } from "crypto";

const router = Router();

const CASHFREE_VERSION = "2025-01-01";

// =====================================
// CASHFREE CONFIGURATION
// =====================================

function cashfreeConfig() {
  const appId = process.env.CASHFREE_APP_ID?.trim();
  const secret = process.env.CASHFREE_SECRET_KEY?.trim();
  const env = process.env.CASHFREE_ENV?.trim().toLowerCase();

  if (!appId || !secret) {
    throw new Error(
      "Cashfree API keys are missing in backend .env"
    );
  }

  if (env !== "production" && env !== "sandbox") {
    throw new Error(
      "CASHFREE_ENV must be production or sandbox"
    );
  }

  return {
    appId,
    secret,
    env,
    baseUrl:
      env === "production"
        ? "https://api.cashfree.com/pg"
        : "https://sandbox.cashfree.com/pg"
  };
}

// =====================================
// CASHFREE API REQUEST
// =====================================

async function cashfreeRequest(path, options = {}) {
  const config = cashfreeConfig();

  const response = await fetch(
    `${config.baseUrl}${path}`,
    {
      ...options,
      headers: {
        "x-client-id": config.appId,
        "x-client-secret": config.secret,
        "x-api-version": CASHFREE_VERSION,
        "Content-Type": "application/json",
        Accept: "application/json",
        ...(options.headers || {})
      }
    }
  );

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    console.error("Cashfree API error:", data);

    throw new Error(
      data.message ||
      data.type ||
      "Cashfree payment request failed"
    );
  }

  return data;
}

// =====================================
// FRONTEND RETURN URL
// =====================================

function getFrontendReturnUrl(req) {
  const config = cashfreeConfig();

  const allowedClientUrls = (
    process.env.CLIENT_URL || ""
  )
    .split(",")
    .map(url => url.trim().replace(/\/+$/, ""))
    .filter(Boolean);

  const requestOrigin = req.get("origin")
    ?.trim()
    .replace(/\/+$/, "");

  // Prefer the exact website origin that started checkout.
  // This avoids redirecting a phone to localhost when localhost
  // happens to be first in CLIENT_URL.
  const isLocalNetworkOrigin = value =>
    /^https?:\/\/(localhost|127\.0\.0\.1|192\.168\.\d{1,3}\.\d{1,3}|10\.\d{1,3}\.\d{1,3}\.\d{1,3}|172\.(1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3})(:\d+)?$/.test(value || "");

  const requestOriginIsAllowed =
    requestOrigin &&
    (allowedClientUrls.includes(requestOrigin) ||
      isLocalNetworkOrigin(requestOrigin));

  const clientUrl = requestOriginIsAllowed
    ? requestOrigin
    : allowedClientUrls.find(url => url.startsWith("https://")) ||
      allowedClientUrls[0];

  if (!clientUrl) {
    throw new Error("Frontend CLIENT_URL is not configured");
  }

  if (
    config.env === "production" &&
    !clientUrl.startsWith("https://")
  ) {
    throw new Error(
      "Production Cashfree requires a live HTTPS website in CLIENT_URL"
    );
  }

  console.log("Cashfree return URL origin:", clientUrl);

  return `${clientUrl}/checkout?cashfree_order_id={order_id}`;
}

// =====================================
// VALIDATE SHIPPING ADDRESS
// =====================================

function validateShippingAddress(shippingAddress) {
  const required = [
    "fullName",
    "phone",
    "address",
    "city",
    "state",
    "pincode"
  ];

  if (
    !shippingAddress ||
    required.some(key =>
      !String(shippingAddress[key] || "").trim()
    )
  ) {
    return {
      error: "Please complete your shipping address"
    };
  }

  const phone = String(
    shippingAddress.phone
  ).replace(/\D/g, "");

  if (!/^[6-9]\d{9}$/.test(phone)) {
    return {
      error:
        "Please enter a valid 10 digit Indian mobile number"
    };
  }

  return { phone };
}

// =====================================
// PREPARE PRODUCTS AND TOTAL
// =====================================

async function prepareOrderItems(items) {
  if (!Array.isArray(items) || !items.length) {
    return {
      error: "Your cart is empty"
    };
  }

  const normalized = [];
  let total = 0;

  for (const item of items) {
    const product = await Product.findById(
      item.productId
    );

    if (!product) {
      return {
        error: "A product in your cart is unavailable"
      };
    }

    if (Number(product.stock) <= 0) {
      return {
        error: `${product.name} is out of stock`
      };
    }

    const quantity = Math.max(
      1,
      Math.min(10, Number(item.quantity) || 1)
    );

    if (quantity > Number(product.stock)) {
      return {
        error:
          `Only ${product.stock} units of ${product.name} are available`
      };
    }

    const price = Number(product.price);

    if (!Number.isFinite(price) || price <= 0) {
      return {
        error: "Invalid product price"
      };
    }

    total += price * quantity;

    normalized.push({
      product: product._id,
      name: product.name,
      image: product.images?.[0] || "",
      size: String(item.size || ""),
      quantity,
      price
    });
  }

  return {
    normalized,
    total: Number(total.toFixed(2))
  };
}

// =====================================
// CHECK COD ELIGIBILITY
// =====================================

async function checkCodEligibility(userId) {
  const deliveredOnlineOrder = await Order.findOne({
    user: userId,
    paymentMethod: "Cashfree",
    paymentStatus: "paid",
    orderStatus: "delivered"
  }).select("_id");

  return Boolean(deliveredOnlineOrder);
}

// =====================================
// CHECK COD STATUS
// =====================================

router.get(
  "/cod-eligibility",
  protect,
  async (req, res, next) => {
    try {
      const eligible = true;

      return res.json({
        success: true,
        codEligible: eligible,
        message: eligible
          ? "Cash on Delivery is available"
          : "Complete your first online order and wait until it is delivered to unlock COD"
      });

    } catch (error) {
      next(error);
    }
  }
);

// =====================================
// CREATE CASHFREE PAYMENT
// =====================================

router.post(
  "/create-payment",
  protect,
  async (req, res, next) => {
    let localOrder;

    try {
      const config = cashfreeConfig();

      const { items, shippingAddress } = req.body;

      const addressCheck = validateShippingAddress(
        shippingAddress
      );

      if (addressCheck.error) {
        return res.status(400).json({
          message: addressCheck.error
        });
      }

      const productData = await prepareOrderItems(items);

      if (productData.error) {
        return res.status(400).json({
          message: productData.error
        });
      }

      const { normalized, total } = productData;
      const phone = addressCheck.phone;

      const cashfreeOrderId =
        `FORME_${Date.now()}_${randomUUID()
          .replace(/-/g, "")
          .slice(0, 10)}`;

      // SAVE PENDING ORDER
      localOrder = await Order.create({
        user: req.user._id,
        items: normalized,

        shippingAddress: {
          fullName: String(
            shippingAddress.fullName
          ).trim(),

          phone,

          address: String(
            shippingAddress.address
          ).trim(),

          city: String(
            shippingAddress.city
          ).trim(),

          state: String(
            shippingAddress.state
          ).trim(),

          pincode: String(
            shippingAddress.pincode
          ).trim()
        },

        total,
        paymentMethod: "Cashfree",
        paymentStatus: "pending",
        orderStatus: "pending",
        cashfreeOrderId
      });

      const returnUrl = getFrontendReturnUrl(req);

      // CREATE CASHFREE ORDER
      const cashfreeOrder = await cashfreeRequest(
        "/orders",
        {
          method: "POST",

          body: JSON.stringify({
            order_id: cashfreeOrderId,
            order_amount: total,
            order_currency: "INR",

            customer_details: {
              customer_id:
                `user_${String(req.user._id)}`,

              customer_name: String(
                shippingAddress.fullName
              ).trim(),

              customer_email:
                req.user.email ||
                "customer@example.com",

              customer_phone: phone
            },

            order_meta: {
              return_url: returnUrl
            },

            order_note: "FORME MENS Store Order"
          })
        }
      );

      if (!cashfreeOrder.payment_session_id) {
        throw new Error(
          "Cashfree did not return a payment session"
        );
      }

      return res.status(201).json({
        success: true,
        orderId: cashfreeOrderId,

        paymentSessionId:
          cashfreeOrder.payment_session_id,

        paymentMode: config.env
      });

    } catch (error) {
      if (localOrder?._id) {
        await Order.findByIdAndDelete(
          localOrder._id
        ).catch(() => {});
      }

      next(error);
    }
  }
);

// =====================================
// CREATE COD ORDER
// =====================================

router.post(
  "/create-cod",
  protect,
  async (req, res, next) => {
    try {
      // CHECK CUSTOMER COD ELIGIBILITY ON SERVER
      const eligible = await checkCodEligibility(
        req.user._id
      );

      if (!eligible) {
        return res.status(403).json({
          success: false,
          codEligible: false,
          message:
            "COD is locked. Complete your first Cashfree order and wait until it is delivered."
        });
      }

      const { items, shippingAddress } = req.body;

      const addressCheck = validateShippingAddress(
        shippingAddress
      );

      if (addressCheck.error) {
        return res.status(400).json({
          message: addressCheck.error
        });
      }

      const productData = await prepareOrderItems(items);

      if (productData.error) {
        return res.status(400).json({
          message: productData.error
        });
      }

      const { normalized, total } = productData;
      const phone = addressCheck.phone;

      // SAVE COD ORDER
      const order = await Order.create({
        user: req.user._id,

        items: normalized,

        shippingAddress: {
          fullName: String(
            shippingAddress.fullName
          ).trim(),

          phone,

          address: String(
            shippingAddress.address
          ).trim(),

          city: String(
            shippingAddress.city
          ).trim(),

          state: String(
            shippingAddress.state
          ).trim(),

          pincode: String(
            shippingAddress.pincode
          ).trim()
        },

        total,

        paymentMethod: "COD",
        paymentStatus: "pending",
        orderStatus: "placed"
      });

      return res.status(201).json({
        success: true,
        message: "COD order placed successfully",
        order
      });

    } catch (error) {
      next(error);
    }
  }
);

// =====================================
// VERIFY PAYMENT WITH CASHFREE
// =====================================

router.get(
  "/verify/:cashfreeOrderId",
  protect,
  async (req, res, next) => {
    try {
      const cashfreeOrderId =
        req.params.cashfreeOrderId;

      const order = await Order.findOne({
        cashfreeOrderId,
        user: req.user._id,
        paymentMethod: "Cashfree"
      });

      if (!order) {
        return res.status(404).json({
          message: "Order not found"
        });
      }

      if (order.paymentStatus === "paid") {
        return res.json({
          success: true,
          paid: true,
          order
        });
      }

      const [
        cashfreeOrder,
        paymentsResponse
      ] = await Promise.all([
        cashfreeRequest(
          `/orders/${encodeURIComponent(
            cashfreeOrderId
          )}`
        ),

        cashfreeRequest(
          `/orders/${encodeURIComponent(
            cashfreeOrderId
          )}/payments`
        )
      ]);

      const payments = Array.isArray(
        paymentsResponse
      )
        ? paymentsResponse
        : Array.isArray(paymentsResponse.payments)
          ? paymentsResponse.payments
          : [];

      const successfulPayment = payments.find(
        payment =>
          payment.payment_status === "SUCCESS"
      );

      const paymentAmountMatches =
        successfulPayment &&
        Number(successfulPayment.payment_amount) ===
          Number(order.total);

      // CONFIRM ONLY VERIFIED SUCCESSFUL PAYMENT
      if (
        successfulPayment &&
        paymentAmountMatches &&
        cashfreeOrder.order_status === "PAID" &&
        Number(cashfreeOrder.order_amount) ===
          Number(order.total) &&
        cashfreeOrder.order_currency === "INR"
      ) {
        order.paymentStatus = "paid";
        order.orderStatus = "placed";

        order.cfPaymentId = String(
          successfulPayment.cf_payment_id || ""
        );

        await order.save();

        return res.json({
          success: true,
          paid: true,
          order
        });
      }

      const failedPayment = payments.some(
        payment =>
          payment.payment_status === "FAILED"
      );

      if (
        cashfreeOrder.order_status === "EXPIRED" ||
        failedPayment
      ) {
        order.paymentStatus = "failed";
        order.orderStatus = "pending";

        await order.save();
      }

      return res.json({
        success: true,
        paid: false,
        message:
          "Payment is not successful yet",
        paymentStatus: order.paymentStatus
      });

    } catch (error) {
      next(error);
    }
  }
);

// =====================================
// CUSTOMER ORDER ACTIONS
// =====================================

router.patch("/:id/cancel", protect, async (req, res, next) => {
  try {
    const order = await Order.findOne({ _id: req.params.id, user: req.user._id });
    if (!order) return res.status(404).json({ message: "Order not found" });
    if (["shipped", "delivered", "cancelled"].includes(order.orderStatus)) {
      return res.status(400).json({ message: "This order can no longer be cancelled online. Please contact support." });
    }
    if (order.paymentStatus === "paid") {
      return res.status(400).json({ message: "This paid order needs support-assisted cancellation and refund." });
    }
    order.orderStatus = "cancelled";
    order.cancelledAt = new Date();
    await order.save();
    return res.json({ success: true, order });
  } catch (error) { next(error); }
});

router.post("/:id/return", protect, async (req, res, next) => {
  try {
    const order = await Order.findOne({ _id: req.params.id, user: req.user._id });
    if (!order) return res.status(404).json({ message: "Order not found" });
    if (order.orderStatus !== "delivered") {
      return res.status(400).json({ message: "A return can only be requested after delivery." });
    }
    if (order.returnRequest?.status && order.returnRequest.status !== "none") {
      return res.status(409).json({ message: "A return request already exists for this order." });
    }
    const reason = String(req.body.reason || "").trim().slice(0, 500);
    if (!reason) return res.status(400).json({ message: "Please provide a return reason." });
    const deliveredAt = order.deliveredAt;
    if (!deliveredAt) return res.status(400).json({ message: "Delivery date is not recorded. Please contact support." });
    const daysSinceDelivery = (Date.now() - new Date(deliveredAt).getTime()) / 86400000;
    if (daysSinceDelivery > 7) {
      return res.status(400).json({ message: "The 7-day return request window has ended." });
    }
    order.returnRequest = { status: "requested", reason, requestedAt: new Date() };
    await order.save();
    return res.status(201).json({ success: true, order });
  } catch (error) { next(error); }
});

// =====================================
// MY ORDERS
// =====================================

router.get(
  "/my",
  protect,
  async (req, res, next) => {
    try {
      // Show both Cashfree and COD orders
      const orders = await Order.find({
        user: req.user._id
      }).sort({
        createdAt: -1
      });

      return res.json(orders);

    } catch (error) {
      next(error);
    }
  }
);

export default router;
