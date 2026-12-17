import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    image: {
      type: String,
      default: "" // empty = the sites show the user's initials
    },
    phone: { type: String, default: "" },
    address: {
      type: new mongoose.Schema(
        {
          line1: { type: String, default: "" },
          line2: { type: String, default: "" },
          city: { type: String, default: "" },
          state: { type: String, default: "" },
          zipCode: { type: String, default: "" }
        },
        { _id: false }
      ),
      default: {}
    },
    gender: { type: String, default: "" },
    dob: { type: Date, default: null },
    bloodtype: { type: String, default: "" },
    password: { type: String, required: true, select: false },
    emailVerified: { type: Boolean, default: false },
    verificationToken: { type: String },
    verificationTokenExp: { type: Date }
  },
  { timestamps: true }
);

const User = mongoose.models.User || mongoose.model("User", userSchema);
export default User;
