
import { Router } from "express";
import StoreSettings from "../models/StoreSettings.js";
import Order from "../models/Order.js";
import Product from "../models/Product.js";

const router = Router();

// GET HOMEPAGE SETTINGS
router.get("/", async (req, res, next) => {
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

// GET REAL BEST SELLERS
router.get("/best-sellers", async (req, res, next) => {
  try {
    const sales = await Order.aggregate([
      {
        $match: {
          orderStatus: { $ne: "cancelled" },
          $or: [
            {
              paymentMethod: "Cashfree",
              paymentStatus: "paid"
            },
            {
              paymentMethod: "COD",
              orderStatus: "delivered"
            }
          ]
        }
      },
      { $unwind: "$items" },
      {
        $group: {
          _id: "$items.product",
          totalSold: { $sum: "$items.quantity" }
        }
      },
      { $sort: { totalSold: -1 } },
      { $limit: 8 }
    ]);

    if (!sales.length) {
      return res.json({
        success: true,
        products: []
      });
    }

    const ids = sales.map(item => item._id);

    const products = await Product.find({
      _id: { $in: ids },
      stock: { $gt: 0 }
    });

    const salesMap = new Map(
      sales.map(item => [
        String(item._id),
        item.totalSold
      ])
    );

    products.sort((a, b) => {
      return (
        (salesMap.get(String(b._id)) || 0) -
        (salesMap.get(String(a._id)) || 0)
      );
    });

    res.json({
      success: true,
      products: products.map(product => ({
        ...product.toObject(),
        totalSold: salesMap.get(String(product._id)) || 0
      }))
    });
  } catch (error) {
    next(error);
  }
});

export default router;
