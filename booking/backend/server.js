import express from "express";
import cors from "cors";
import "dotenv/config";
import path from "path";
import connectDB from "./config/mongodb.js";
import connectCloudinary from "./config/cloudinary.js";
import userRouter from "./routes/userRoute.js";
import doctorRouter from "./routes/doctorRoute.js";
import adminRouter from "./routes/adminRoute.js";
import departmentRouter from "./routes/departmentRoute.js";
import notificationRouter from "./routes/notificationRoute.js";
import statisticsRouter from "./routes/statisticsRoute.js";
import appointmentRouter from "./routes/appointmentRoute.js";
import authRouter from "./routes/authRoute.js";

const app = express();
const port = process.env.PORT || 4000;
connectDB();
connectCloudinary();

app.use(express.json());
app.use(cors());

app.use("/api/user", userRouter);
app.use("/api/admin", adminRouter);
app.use("/api/doctor", doctorRouter);
app.use("/api/departments", departmentRouter);
app.use("/api/notifications", notificationRouter);
app.use("/api/statistics", statisticsRouter);
app.use("/api/appointments", appointmentRouter);
app.use("/api/auth", authRouter);
app.use("/uploads", express.static(path.join(process.cwd(), "uploads")));

app.get("/", (req, res) => {
  res.send("API Working");
});

// Errors passed to next() by the controllers end up here, so every API error has the same shape
app.use((err, req, res, next) => {
  console.error(`${req.method} ${req.originalUrl} error:`, err);
  res.status(err.status || 500).json({ success: false, message: err.message || "Server error" });
});

app.listen(port, () => console.log(`Server started on port ${port}`));
