import mongoose from "mongoose";

const departmentSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true },
    specialities: { type: [String], required: true },
    icon: { type: String, default: "" },
    description: { type: String, default: "" }
  },
  { timestamps: true }
);

const Department = mongoose.models.Department || mongoose.model("Department", departmentSchema);
export default Department;
