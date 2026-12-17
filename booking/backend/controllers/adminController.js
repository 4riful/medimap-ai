import jwt from "jsonwebtoken";
import bcrypt from "bcrypt";
import validator from "validator";
import { v2 as cloudinary } from "cloudinary";
import { generateAvailableSlots } from "../utils/scheduleHelper.js";
import appointmentModel from "../models/appointmentModel.js";
import doctorModel from "../models/doctorModel.js";
import userModel from "../models/userModel.js";
import Admin from "../models/adminModel.js";
import Department from "../models/departmentModel.js";
import { removeAccountData } from "../utils/accountCleanup.js";

// Creates the first admin account; refused once any admin exists
export const registerAdmin = async (req, res) => {
  try {
    const { name, email, password } = req.body;

    const existingAnyAdmin = await Admin.findOne({});
    if (existingAnyAdmin) {
      return res
        .status(400)
        .json({ success: false, message: "Admin account already exists. Registration is disabled." });
    }

    if (!name || !email || !password) {
      return res.status(400).json({ success: false, message: "Missing details" });
    }
    if (password.length < 8) {
      return res.status(400).json({ success: false, message: "Please enter a strong password" });
    }
    const existingAdmin = await Admin.findOne({ email });
    if (existingAdmin) {
      return res.status(400).json({ success: false, message: "Admin already exists" });
    }

    // The Admin model hashes the password in its pre-save hook
    const admin = new Admin({ name, email, password });
    await admin.save();

    const payload = { id: admin._id, email: admin.email, role: "admin" };
    const token = jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: process.env.STAFF_TOKEN_EXPIRES_IN || "8h" });
    res.json({ success: true, role: "admin", token });
  } catch (error) {
    console.error("registerAdmin error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
};

export const addDoctor = async (req, res) => {
  try {
    const {
      name,
      email,
      password,
      speciality,
      degree,
      experience,
      about,
      fees,
      address,
      departmentId
    } = req.body;
    const imageFile = req.file;

    if (
      !name ||
      !email ||
      !password ||
      !speciality ||
      !degree ||
      !experience ||
      !about ||
      !fees ||
      !address ||
      !departmentId
    ) {
      return res.status(400).json({ success: false, message: "Missing required details" });
    }
    if (!validator.isEmail(email)) {
      return res.status(400).json({ success: false, message: "Invalid email format" });
    }
    if (password.length < 8) {
      return res.status(400).json({ success: false, message: "Password must be at least 8 characters" });
    }

    const department = await Department.findById(departmentId);
    if (!department) {
      return res.status(400).json({ success: false, message: "Invalid department" });
    }
    // A JSON array from multipart forms, or a single plain value
    let doctorSpecialities;
    try {
      doctorSpecialities = typeof speciality === "string" ? JSON.parse(speciality) : speciality;
      if (!Array.isArray(doctorSpecialities) || doctorSpecialities.length === 0) {
        return res.status(400).json({ success: false, message: "Please provide at least one speciality" });
      }
    } catch {
      doctorSpecialities = [speciality];
    }

    const invalidSpecs = doctorSpecialities.filter(spec => !department.specialities.includes(spec));
    if (invalidSpecs.length > 0) {
      return res.status(400).json({
        success: false,
        message: `The following specialities are invalid for the ${department.name} department: ${invalidSpecs.join(', ')}`
      });
    }

    // Unlike Admin, the doctor model has no pre-save hook, so hash here
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    let imageUrl = "";
    if (imageFile) {
      const imageUpload = await cloudinary.uploader.upload(imageFile.path, { resource_type: "image" });
      imageUrl = imageUpload.secure_url;
    } else {
      return res.status(400).json({ success: false, message: "Doctor image is required" });
    }

    let workingHours;
    if (req.body.workingHours) {
      workingHours = typeof req.body.workingHours === "string" ? JSON.parse(req.body.workingHours) : req.body.workingHours;
    } else {
      workingHours = {
        start: "09:00",
        end: "17:00",
        days: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"]
      };
    }

    const doctorData = {
      name,
      email,
      password: hashedPassword,
      image: imageUrl,
      speciality: doctorSpecialities,
      degree,
      experience,
      about,
      fees,
      department: departmentId,
      address: typeof address === "string" ? JSON.parse(address) : address,
      workingHours,
    };

    const slotDuration = req.body.slotDuration ? parseInt(req.body.slotDuration) : 30;
    doctorData.availableSlots = generateAvailableSlots(workingHours, slotDuration, 14);

    const newDoctor = new doctorModel(doctorData);
    await newDoctor.save();
    res.json({ success: true, message: "Doctor added successfully" });
  } catch (error) {
    console.error("addDoctor error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
};

export const allDoctors = async (req, res) => {
  try {
    const doctors = await doctorModel
      .find({})
      .populate("department", "name icon specialities")
      .select("-password");
    res.json({ success: true, doctors });
  } catch (error) {
    console.error("allDoctors error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
};

export const updateDoctor = async (req, res) => {
  try {
    const doctorId = req.params.id;
    const {
      name,
      speciality,
      degree,
      experience,
      about,
      fees,
      address,
      departmentId,
      password,
      workingHours,
      slotDuration
    } = req.body;

    const updateFields = {};
    if (name) updateFields.name = name;
    if (speciality) {
      let doctorSpecialities;
      try {
        doctorSpecialities = typeof speciality === "string" ? JSON.parse(speciality) : speciality;
        if (!Array.isArray(doctorSpecialities) || doctorSpecialities.length === 0) {
          return res.status(400).json({ success: false, message: "Please provide at least one speciality" });
        }
      } catch {
        doctorSpecialities = [speciality];
      }
      // Specialities are only checked against the department when one is sent with them
      const deptToCheck = departmentId ? await Department.findById(departmentId) : null;
      if (deptToCheck) {
        const invalidSpecs = doctorSpecialities.filter(spec => !deptToCheck.specialities.includes(spec));
        if (invalidSpecs.length > 0) {
          return res.status(400).json({
            success: false,
            message: `The following specialities are invalid for the ${deptToCheck.name} department: ${invalidSpecs.join(', ')}`
          });
        }
      }
      updateFields.speciality = doctorSpecialities;
    }
    if (degree) updateFields.degree = degree;
    if (experience) updateFields.experience = experience;
    if (about) updateFields.about = about;
    if (fees) updateFields.fees = fees;
    if (address) {
      updateFields.address = typeof address === "string" ? JSON.parse(address) : address;
    }

    if (departmentId) {
      const department = await Department.findById(departmentId);
      if (!department) {
        return res.status(400).json({ success: false, message: "Invalid department" });
      }
      updateFields.department = departmentId;
    }

    if (req.file) {
      const uploadResult = await cloudinary.uploader.upload(req.file.path, { resource_type: "image" });
      updateFields.image = uploadResult.secure_url;
    }

    if (password) {
      if (password.length < 8) {
        return res.status(400).json({ success: false, message: "Password must be at least 8 characters" });
      }
      const salt = await bcrypt.genSalt(10);
      updateFields.password = await bcrypt.hash(password, salt);
    }

    // New working hours regenerate the pre-computed slot list
    if (workingHours) {
      const dynamicWorkingHours = typeof workingHours === "string" ? JSON.parse(workingHours) : workingHours;
      if (!dynamicWorkingHours.start || !dynamicWorkingHours.end || !dynamicWorkingHours.days) {
        return res.status(400).json({ success: false, message: "Invalid workingHours format" });
      }
      updateFields.workingHours = dynamicWorkingHours;
      const duration = slotDuration ? parseInt(slotDuration) : 30;
      updateFields.availableSlots = generateAvailableSlots(dynamicWorkingHours, duration);
    }

    const updatedDoctor = await doctorModel.findByIdAndUpdate(doctorId, updateFields, { new: true });

    if (!updatedDoctor) {
      return res.status(404).json({ success: false, message: "Doctor not found" });
    }

    res.json({
      success: true,
      message: "Doctor updated successfully",
      doctor: updatedDoctor,
    });
  } catch (error) {
    console.error("updateDoctor error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
};

export const deleteDoctor = async (req, res) => {
  try {
    const { id } = req.params;
    const doctor = await doctorModel.findByIdAndDelete(id);
    if (!doctor) {
      return res.status(404).json({ success: false, message: "Doctor not found" });
    }
    const { cancelled } = await removeAccountData(doctor, "Doctor");
    res.json({ success: true, message: "Doctor deleted successfully", cancelledAppointments: cancelled });
  } catch (error) {
    console.error("deleteDoctor error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
};

export const adminDashboard = async (req, res) => {
  try {
    const doctorsCount      = await doctorModel.countDocuments();
    const patientsCount     = await userModel.countDocuments();
    const departmentsCount  = await Department.countDocuments();
    const appointmentsCount = await appointmentModel.countDocuments();

    const latestAppointments = await appointmentModel
      .find({})
      .sort({ createdAt: -1 })
      .limit(10)
      .populate("userId", "name")
      .populate({
        path: "docId",
        select: "name department",
        populate: {
          path: "department",
          select: "name"
        }
      })
      .lean();

    const dashData = {
      doctors:      doctorsCount,
      patients:     patientsCount,
      departments:  departmentsCount,
      appointments: appointmentsCount,
      latestAppointments: latestAppointments.map(appt => ({
        _id:           appt._id,
        slot:          appt.slot,
        status:        appt.status,
        createdAt:     appt.createdAt,
        patientName:   appt.userId?.name,
        doctorName:    appt.docId?.name,
        department:    appt.docId?.department?.name
      }))
    };

    return res.json({ success: true, dashData });
  } catch (error) {
    console.error("adminDashboard error:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const getUsers = async (req, res) => {
  try {
    const users = await userModel.find({}).select("-password");
    res.json({ success: true, users });
  } catch (error) {
    console.error("getUsers error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
};

export const getUserById = async (req, res) => {
  try {
    const { id } = req.params;
    const user = await userModel.findById(id).select("-password");
    if (!user) return res.status(404).json({ success: false, message: "User not found" });
    res.json({ success: true, user });
  } catch (error) {
    console.error("getUserById error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// Fields an admin may change on a patient. Anything else in the request (emailVerified,
// verification tokens, _id, timestamps) is ignored.
const USER_FIELDS = ["name", "email", "phone", "gender", "dob", "bloodtype"];
const ADDRESS_FIELDS = ["line1", "line2", "city", "state", "zipCode"];

export const updateUser = async (req, res) => {
  try {
    const { id } = req.params;
    const updates = {};
    for (const field of USER_FIELDS) {
      if (req.body[field] !== undefined) updates[field] = String(req.body[field]).trim();
    }
    if (updates.name === "") {
      return res.status(400).json({ success: false, message: "Name cannot be empty" });
    }
    if (updates.email !== undefined) {
      if (!validator.isEmail(updates.email)) {
        return res.status(400).json({ success: false, message: "Please enter a valid email" });
      }
      const taken = await userModel.exists({ email: updates.email, _id: { $ne: id } });
      if (taken) return res.status(400).json({ success: false, message: "Email is already in use" });
    }
    if (updates.dob === "") updates.dob = null;

    if (req.body.address !== undefined && req.body.address !== "") {
      let address = req.body.address;
      if (typeof address === "string") {
        try {
          address = JSON.parse(address);
        } catch {
          return res.status(400).json({ success: false, message: "Invalid address format" });
        }
      }
      if (!address || typeof address !== "object") {
        return res.status(400).json({ success: false, message: "Invalid address format" });
      }
      for (const field of ADDRESS_FIELDS) {
        if (address[field] !== undefined) updates[`address.${field}`] = String(address[field]);
      }
    }

    if (req.body.password) {
      if (String(req.body.password).length < 8) {
        return res
          .status(400)
          .json({ success: false, message: "Password must be at least 8 characters" });
      }
      updates.password = await bcrypt.hash(String(req.body.password), 10);
    }

    if (req.file) {
      const uploadResult = await cloudinary.uploader.upload(req.file.path, {
        resource_type: "image",
      });
      updates.image = uploadResult.secure_url;
    }

    const updatedUser = await userModel
      .findByIdAndUpdate(id, { $set: updates }, { new: true, runValidators: true })
      .select("-password");

    if (!updatedUser) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    res.json({ success: true, message: "User updated successfully", user: updatedUser });
  } catch (error) {
    console.error("updateUser error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
};

export const deleteUser = async (req, res) => {
  try {
    const { id } = req.params;
    const deletedUser = await userModel.findByIdAndDelete(id);
    if (!deletedUser) return res.status(404).json({ success: false, message: "User not found" });
    const { cancelled } = await removeAccountData(deletedUser, "User");
    res.json({ success: true, message: "User deleted successfully", cancelledAppointments: cancelled });
  } catch (error) {
    console.error("deleteUser error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
};

export const createUser = async (req, res) => {
  try {
    const { name, email, phone, address, gender, dob, password } = req.body;

    if (!name || !email || !password) {
      return res
        .status(400)
        .json({ success: false, message: "Missing required fields" });
    }

    const addressParsed =
      typeof address === "string" && address.trim()
        ? JSON.parse(address)
        : address || {};

    const existingUser = await userModel.findOne({ email });
    if (existingUser) {
      return res
        .status(400)
        .json({ success: false, message: "User already exists" });
    }

    // Without an image the sites show the user's initials
    let imageUrl = "";
    if (req.file) {
      const uploadResult = await cloudinary.uploader.upload(req.file.path, {
        resource_type: "image",
      });
      imageUrl = uploadResult.secure_url;
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const newUser = new userModel({
      name,
      email,
      phone,
      address: addressParsed,
      gender,
      dob,
      password: hashedPassword,
      image: imageUrl,
    });
    await newUser.save();

    res.json({
      success: true,
      message: "User created successfully",
      user: newUser,
    });
  } catch (error) {
    console.error("createUser error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
};
