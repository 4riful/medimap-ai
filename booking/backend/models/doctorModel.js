import mongoose from "mongoose";

const doctorSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    password: { type: String, required: true },
    image: { type: String, default: "" }, // empty = the sites show the doctor's initials
    speciality: { type: [String], required: true },
    degree: { type: String, required: true },
    // Free text such as "10 years"
    experience: { type: String, required: true },
    about: { type: String, required: true },
    available: { type: Boolean, default: true },
    fees: { type: Number, required: true },
    earnings: { type: Number, default: 0 },
    availableSlots: { type: [Date], default: [] },
    blockedSlots: { type: [Date], default: [] },
    workingHours: {
      start: { type: String, default: "09:00" }, // Format: "HH:mm"
      end: { type: String, default: "17:00" },   // Format: "HH:mm"
      days: { type: [String], default: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"] }
    },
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
    department: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Department",
      required: true
    }
  },
  {
    minimize: false,
    timestamps: true
  }
);

const Doctor = mongoose.models.Doctor || mongoose.model("Doctor", doctorSchema);
export default Doctor;
