import "dotenv/config";
import app from "./app.js";
import connectDB from "./config/mongodb.js";
import connectCloudinary from "./config/cloudinary.js";
import { startReminderJob } from "./utils/reminders.js";

const port = process.env.PORT || 4000;

await connectDB();
connectCloudinary();
startReminderJob();

app.listen(port, () => console.log(`Server started on port ${port}`));
