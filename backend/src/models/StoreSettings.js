
import mongoose from "mongoose";

const storeSettingsSchema = new mongoose.Schema({
  key: {
    type: String,
    default: "main",
    unique: true
  },
  heroImage: {
    type: String,
    default: ""
  },
  categoryBanners: {
    tshirts: { type: String, default: "" },
    hoodies: { type: String, default: "" },
    shirts: { type: String, default: "" },
    bottomwear: { type: String, default: "" },
    footwear: { type: String, default: "" }
  }
}, {
  timestamps: true
});

export default mongoose.model("StoreSettings", storeSettingsSchema);
