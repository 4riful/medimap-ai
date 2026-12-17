import { v2 as cloudinary } from "cloudinary";
import Department from "../models/departmentModel.js";

// Icons are resized to at most 200x200 PNG on upload
export const addDepartment = async (req, res) => {
  try {
    const { name, specialities, description } = req.body;
    if (!name || !specialities) {
      return res
        .status(400)
        .json({ success: false, message: "Missing required fields" });
    }

    // Multipart forms send the list as a JSON string
    const parsedSpecialities = Array.isArray(specialities)
      ? specialities
      : JSON.parse(specialities);

    let iconUrl = "";
    if (req.file) {
      const uploadResult = await cloudinary.uploader.upload(req.file.path, {
        transformation: [{ width: 200, height: 200, crop: "limit", format: "png" }]
      });
      iconUrl = uploadResult.secure_url;
    }

    const existingDepartment = await Department.findOne({ name });
    if (existingDepartment) {
      return res
        .status(400)
        .json({ success: false, message: "Department already exists" });
    }

    const newDepartment = new Department({
      name,
      specialities: parsedSpecialities,
      icon: iconUrl,
      description: description || ""
    });

    await newDepartment.save();

    return res.status(201).json({
      success: true,
      message: "Department created successfully",
      department: newDepartment
    });
  } catch (error) {
    console.error("addDepartment error:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const getAllDepartments = async (req, res) => {
  try {
    const departments = await Department.find({});
    return res.status(200).json({ success: true, departments });
  } catch (error) {
    console.error("getAllDepartments error:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const getDepartmentById = async (req, res) => {
  try {
    const { id } = req.params;
    const department = await Department.findById(id);
    if (!department) {
      return res
        .status(404)
        .json({ success: false, message: "Department not found" });
    }
    return res.status(200).json({ success: true, department });
  } catch (error) {
    console.error("getDepartmentById error:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const updateDepartment = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, specialities, description } = req.body;

    const updateData = {};
    if (name) updateData.name = name;
    if (specialities) {
      updateData.specialities = Array.isArray(specialities)
        ? specialities
        : JSON.parse(specialities);
    }
    if (description) updateData.description = description;

    if (req.file) {
      const uploadResult = await cloudinary.uploader.upload(req.file.path, {
        transformation: [{ width: 200, height: 200, crop: "limit", format: "png" }]
      });
      updateData.icon = uploadResult.secure_url;
    }

    const updatedDepartment = await Department.findByIdAndUpdate(id, updateData, {
      new: true
    });
    if (!updatedDepartment) {
      return res
        .status(404)
        .json({ success: false, message: "Department not found" });
    }
    return res.status(200).json({
      success: true,
      department: updatedDepartment,
      message: "Department updated successfully"
    });
  } catch (error) {
    console.error("updateDepartment error:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const deleteDepartment = async (req, res) => {
  try {
    const { id } = req.params;
    const deletedDepartment = await Department.findByIdAndDelete(id);
    if (!deletedDepartment) {
      return res
        .status(404)
        .json({ success: false, message: "Department not found" });
    }
    return res.status(200).json({
      success: true,
      message: "Department deleted successfully"
    });
  } catch (error) {
    console.error("deleteDepartment error:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};
