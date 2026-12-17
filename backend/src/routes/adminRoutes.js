
import { Router } from "express";
import Order from "../models/Order.js";
import StoreSettings from "../models/StoreSettings.js";
import { adminOnly } from "../middleware/auth.js";

import multer from "multer";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { randomUUID } from "crypto";

const router = Router();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const uploadDir = path.join(__dirname, "../../uploads");

fs.mkdirSync(uploadDir, { recursive: true });

const allowedTypes = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif"
];

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const extension = path.extname(file.originalname).toLowerCase();
    cb(null, `${randomUUID()}${extension}`);
  }
});

const upload = multer({
  storage,
  limits: {
    fileSize: 8 * 1024 * 1024,
    files: 10
  },
  fileFilter: (req, file, cb) => {
    if (!allowedTypes.includes(file.mimetype)) {
      return cb(new Error("Only JPG, PNG, WEBP and GIF images are allowed"));
    }
    cb(null, true);
  }
});

// UPLOAD PRODUCT AND BANNER IMAGES
router.post(
  "/upload",
  adminOnly,
  upload.array("images", 10),
  (req, res) => {
    const images = (req.files || []).map(
      file => `/uploads/${file.filename}`
    );

    res.status(201).json({
      success: true,
      images
    });
  }
);

// GET ALL ORDERS
router.get("/orders", adminOnly, async (req, res, next) => {
  try {
    const orders = await Order.find()
      .populate("user", "name email")
      .sort({ createdAt: -1 });

    res.json(orders);
  } catch (error) {
    next(error);
  }
});

// UPDATE ORDER STATUS
router.patch(
  "/orders/:id",
  adminOnly,
  async (req, res, next) => {
    try {
      const { orderStatus, paymentStatus, returnRequestStatus, returnAdminNote } = req.body;

      const allowedOrderStatuses = [
        "pending",
        "placed",
        "confirmed",
        "shipped",
        "delivered",
        "cancelled"
      ];

      const allowedPaymentStatuses = [
        "pending",
        "paid",
        "failed"
      ];

      const update = {};

      if (returnRequestStatus !== undefined) {
        const allowedReturnStatuses = ["approved", "rejected", "refunded"];
        if (!allowedReturnStatuses.includes(returnRequestStatus)) {
          return res.status(400).json({ message: "Invalid return request status" });
        }
        update["returnRequest.status"] = returnRequestStatus;
        update["returnRequest.adminNote"] = String(returnAdminNote || "").slice(0, 500);
      }

      if (orderStatus !== undefined) {
        if (!allowedOrderStatuses.includes(orderStatus)) {
          return res.status(400).json({
            message: "Invalid order status"
          });
        }
        update.orderStatus = orderStatus;
        if (orderStatus === "delivered") update.deliveredAt = new Date();
      }

      if (paymentStatus !== undefined) {
        if (!allowedPaymentStatuses.includes(paymentStatus)) {
          return res.status(400).json({
            message: "Invalid payment status"
          });
        }
        update.paymentStatus = paymentStatus;
      }

      const order = await Order.findByIdAndUpdate(
        req.params.id,
        { $set: update },
        { new: true, runValidators: true }
      ).populate("user", "name email");

      if (!order) {
        return res.status(404).json({
          message: "Order not found"
        });
      }

      res.json({
        success: true,
        order
      });
    } catch (error) {
      next(error);
    }
  }
);

// GET HOMEPAGE SETTINGS IN ADMIN
router.get("/store-settings", adminOnly, async (req, res, next) => {
  try {
    let settings = await StoreSettings.findOne({ key: "main" });

    if (!settings) {
      settings = await StoreSettings.create({ key: "main" });
    }

    res.json({
      success: true,
      settings
    });
  } catch (error) {
    next(error);
  }
});

// SAVE HOMEPAGE SETTINGS
router.put("/store-settings", adminOnly, async (req, res, next) => {
  try {
    const { heroImage, categoryBanners } = req.body;

    const update = {};

    if (typeof heroImage === "string") {
      update.heroImage = heroImage;
    }

    const allowedCategories = [
      "tshirts",
      "hoodies",
      "shirts",
      "bottomwear",
      "footwear"
    ];

    if (categoryBanners && typeof categoryBanners === "object") {
      for (const category of allowedCategories) {
        if (typeof categoryBanners[category] === "string") {
          update[`categoryBanners.${category}`] =
            categoryBanners[category];
        }
      }
    }

    const settings = await StoreSettings.findOneAndUpdate(
      { key: "main" },
      {
        $set: update,
        $setOnInsert: { key: "main" }
      },
      {
        new: true,
        upsert: true,
        runValidators: true
      }
    );

    res.json({
      success: true,
      message: "Homepage settings saved",
      settings
    });
  } catch (error) {
    next(error);
  }
});

export default router;
