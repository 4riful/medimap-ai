import mongoose from "mongoose";
import Appointment from "../models/appointmentModel.js";

const connectDB = async () => {
  mongoose.connection.on("connected", () => console.log("Database connected"));
  await mongoose.connect(`${process.env.MONGODB_URI}/prescripto`);

  // Older databases have a unique (docId, slot) index that also counted cancelled appointments,
  // which made cancelled slots unbookable. This only changes indexes, never documents.
  await Appointment.syncIndexes();
};

export default connectDB;
