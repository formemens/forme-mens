import { Router } from "express";
import Product from "../models/Product.js";
import { adminOnly, protect } from "../middleware/auth.js";
const router = Router();
router.get("/", async (req, res, next) => {
  try {
    const filter = { gender: "Men" };
    if (req.query.category && req.query.category !== "All") filter.category = req.query.category;
    if (req.query.featured === "true") filter.featured = true;
    if (req.query.search) filter.name = { $regex: req.query.search, $options: "i" };
    if (req.query.size) filter.sizes = req.query.size;
    if (req.query.color) filter.colors = req.query.color;
    if (req.query.minPrice || req.query.maxPrice) {
      filter.price = {};
      if (req.query.minPrice) filter.price.$gte = Math.max(0, Number(req.query.minPrice) || 0);
      if (req.query.maxPrice) filter.price.$lte = Math.max(0, Number(req.query.maxPrice) || 0);
    }
    const sortMap = { newest: { createdAt: -1 }, price_low: { price: 1 }, price_high: { price: -1 }, name: { name: 1 } };
    res.json(await Product.find(filter).sort(sortMap[req.query.sort] || { createdAt: -1 }));
  } catch (e) { next(e); }
});
router.get("/:id", async (req, res, next) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) return res.status(404).json({ message: "Product not found" });
    res.json(product);
  } catch (e) { next(e); }
});
router.post("/", adminOnly, async (req, res, next) => {
  try { res.status(201).json(await Product.create({ ...req.body, gender: "Men" })); }
  catch (e) { next(e); }
});
router.put("/:id", adminOnly, async (req, res, next) => {
  try {
    const p = await Product.findByIdAndUpdate(req.params.id, { ...req.body, gender: "Men" }, { new: true, runValidators: true });
    if (!p) return res.status(404).json({ message: "Product not found" });
    res.json(p);
  } catch (e) { next(e); }
});
router.delete("/:id", adminOnly, async (req, res, next) => {
  try {
    const p = await Product.findByIdAndDelete(req.params.id);
    if (!p) return res.status(404).json({ message: "Product not found" });
    res.json({ message: "Product deleted" });
  } catch (e) { next(e); }
});

router.post("/:id/reviews", protect, async (req, res, next) => {
  try {
    const rating = Number(req.body.rating);
    const comment = String(req.body.comment || "").trim().slice(0, 1000);
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      return res.status(400).json({ message: "Please choose a rating from 1 to 5." });
    }
    const product = await Product.findById(req.params.id);
    if (!product) return res.status(404).json({ message: "Product not found" });
    if (product.reviews.some(review => String(review.user) === String(req.user._id))) {
      return res.status(409).json({ message: "You have already reviewed this product." });
    }
    product.reviews.push({ user: req.user._id, name: req.user.name, rating, comment });
    await product.save();
    return res.status(201).json({ success: true, reviews: product.reviews });
  } catch (error) { next(error); }
});

export default router;
