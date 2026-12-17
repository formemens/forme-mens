import mongoose from "mongoose";
const productSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  description: { type: String, default: "" },
  price: { type: Number, required: true, min: 0 },
  compareAtPrice: { type: Number, default: 0 },
  category: { type: String, required: true },
  images: [{ type: String }],
  sizes: [{ type: String }],
  colors: [{ type: String }],
  reviews: [{
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    name: { type: String, default: "Customer" },
    rating: { type: Number, min: 1, max: 5, required: true },
    comment: { type: String, maxlength: 1000, default: "" }
  }],
  stock: { type: Number, default: 20, min: 0 },
  featured: { type: Boolean, default: false },
  gender: { type: String, default: "Men", enum: ["Men"] }
}, { timestamps: true });
export default mongoose.model("Product", productSchema);
