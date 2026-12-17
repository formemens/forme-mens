
import mongoose from "mongoose";
import dotenv from "dotenv";
import Product from "./src/models/Product.js";

dotenv.config();

const products = [
  {
    name: "Afterhours Oversized Tee",
    description: "Heavyweight cotton oversized t-shirt.",
    price: 899,
    compareAtPrice: 1299,
    category: "T-Shirts",
    images: [
      "https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=1000"
    ],
    sizes: ["S", "M", "L", "XL"],
    stock: 30,
    featured: true
  },
  {
    name: "Concrete Cargo Pants",
    description: "Utility inspired relaxed cargo pants.",
    price: 1799,
    compareAtPrice: 2299,
    category: "Bottomwear",
    images: [
      "https://images.unsplash.com/photo-1517438476312-10d79c077509?w=1000"
    ],
    sizes: ["28", "30", "32", "34", "36"],
    stock: 18,
    featured: true
  },
  {
    name: "No Signal Hoodie",
    description: "Premium heavyweight streetwear hoodie.",
    price: 1899,
    compareAtPrice: 2499,
    category: "Hoodies",
    images: [
      "https://images.unsplash.com/photo-1556821840-3a63f95609a7?w=1000"
    ],
    sizes: ["S", "M", "L", "XL"],
    stock: 22,
    featured: true
  },
  {
    name: "Daily Uniform Shirt",
    description: "Minimal relaxed fit everyday shirt.",
    price: 1499,
    compareAtPrice: 0,
    category: "Shirts",
    images: [
      "https://images.unsplash.com/photo-1598033129183-c4f50c736f10?w=1000"
    ],
    sizes: ["S", "M", "L", "XL"],
    stock: 16
  },
  {
    name: "Mono Street Sneakers",
    description: "Clean streetwear sneakers.",
    price: 2299,
    compareAtPrice: 2799,
    category: "Footwear",
    images: [
      "https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=1000"
    ],
    sizes: ["7", "8", "9", "10", "11"],
    stock: 12
  },
  {
    name: "Core Relaxed Jeans",
    description: "Relaxed fit everyday denim jeans.",
    price: 1699,
    compareAtPrice: 1999,
    category: "Bottomwear",
    images: [
      "https://images.unsplash.com/photo-1542272604-787c3835535d?w=1000"
    ],
    sizes: ["28", "30", "32", "34", "36"],
    stock: 20
  }
];

async function seedProducts() {
  try {
    await mongoose.connect(process.env.MONGO_URI);

    console.log("MongoDB Connected!");

    // Existing products will be replaced
    await Product.deleteMany({});

    await Product.insertMany(products);

    console.log("6 Demo Products Added Successfully!");

  } catch (error) {
    console.error("Seed Error:", error.message);
  } finally {
    await mongoose.disconnect();
  }
}

seedProducts();
