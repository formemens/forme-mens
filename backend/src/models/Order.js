
import mongoose from "mongoose";

const orderSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true
  },

  items: [{
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Product",
      required: true
    },
    name: String,
    image: String,
    size: String,
    quantity: {
      type: Number,
      min: 1
    },
    price: Number
  }],

  shippingAddress: {
    fullName: String,
    phone: String,
    address: String,
    city: String,
    state: String,
    pincode: String
  },

  total: {
    type: Number,
    required: true
  },

  paymentMethod: {
    type: String,
    enum: ["Cashfree", "COD"],
    default: "Cashfree"
  },

  paymentStatus: {
    type: String,
    enum: ["pending", "paid", "failed"],
    default: "pending"
  },

  orderStatus: {
    type: String,
    enum: [
      "pending",
      "placed",
      "confirmed",
      "shipped",
      "delivered",
      "cancelled"
    ],
    default: "pending"
  },

  cashfreeOrderId: {
    type: String,
    unique: true,
    sparse: true
  },

  cfPaymentId: String,

  returnRequest: {
    status: { type: String, enum: ["none", "requested", "approved", "rejected", "refunded"], default: "none" },
    reason: { type: String, default: "" },
    requestedAt: Date,
    adminNote: { type: String, default: "" }
  },

  cancelledAt: Date,
  deliveredAt: Date

}, {
  timestamps: true
});

export default mongoose.model("Order", orderSchema);
