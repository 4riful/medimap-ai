import Appointment from "../models/appointmentModel.js";
import Doctor      from "../models/doctorModel.js";
import mongoose    from "mongoose";

// Admin: counts by status plus a per-department breakdown
export const getAppointmentStatistics = async (req, res, next) => {
  try {
    const statusStats = await Appointment.aggregate([
      {
        $group: {
          _id: "$status",
          count: { $sum: 1 }
        }
      }
    ]);
    const formattedStatusStats = { booked: 0, cancelled: 0, completed: 0 };
    statusStats.forEach(stat => {
      formattedStatusStats[stat._id] = stat.count;
    });

    const departmentStats = await Appointment.aggregate([
      {
        $lookup: {
          from: "doctors",
          localField: "docId",
          foreignField: "_id",
          as: "doctor"
        }
      },
      { $unwind: "$doctor" },
      {
        $group: {
          _id: "$doctor.department",
          total:     { $sum: 1 },
          booked:    { $sum: { $cond: [{ $eq: ["$status", "booked"] }, 1, 0] } },
          cancelled: { $sum: { $cond: [{ $eq: ["$status", "cancelled"] }, 1, 0] } },
          completed: { $sum: { $cond: [{ $eq: ["$status", "completed"] }, 1, 0] } }
        }
      },
      {
        $addFields: {
          cancellationRate: {
            $cond: [
              { $eq: ["$total", 0] },
              0,
              { $multiply: [{ $divide: ["$cancelled", "$total"] }, 100] }
            ]
          }
        }
      },
      {
        $lookup: {
          from: "departments",
          localField: "_id",
          foreignField: "_id",
          as: "departmentInfo"
        }
      },
      { $unwind: "$departmentInfo" },
      {
        $project: {
          _id:            0,
          departmentId:   "$_id",
          departmentName: "$departmentInfo.name",
          total:          1,
          booked:         1,
          cancelled:      1,
          completed:      1,
          cancellationRate: 1
        }
      }
    ]);

    res.status(200).json({
      success: true,
      statistics:    formattedStatusStats,
      departmentStats
    });
  } catch (error) {
    next(error);
  }
};

// Doctor: counts by status for the signed-in doctor
export const getDoctorAppointmentStatistics = async (req, res, next) => {
  try {
    const doctorId = req.docId || req.doctor?._id;
    if (!doctorId) {
      return res.status(400).json({ success: false, message: "Doctor identifier missing" });
    }

    const doctor = await Doctor.findById(doctorId).select("name");
    if (!doctor) {
      return res.status(404).json({ success: false, message: "Doctor not found" });
    }

    const stats = await Appointment.aggregate([
      { $match: { docId: new mongoose.Types.ObjectId(doctorId) } },
      {
        $group: {
          _id:   "$status",
          count: { $sum: 1 }
        }
      }
    ]);

    const formattedStats = { booked: 0, cancelled: 0, completed: 0 };
    stats.forEach(stat => {
      formattedStats[stat._id] = stat.count;
    });

    res.status(200).json({
      success:   true,
      doctor:    { _id: doctor._id, name: doctor.name },
      statistics: formattedStats
    });
  } catch (error) {
    next(error);
  }
};

// Admin and doctor: daily counts by status; a doctor only sees their own appointments
export const getAppointmentStatisticsByDate = async (req, res, next) => {
  try {
    const { startDate, endDate } = req.query;
    const matchStage = {};

    if (startDate && endDate) {
      matchStage.slot = {
        $gte: new Date(startDate),
        $lte: new Date(endDate)
      };
    }
    if (req.docId || req.doctor) {
      const doctorId = req.docId || req.doctor._id;
      matchStage.docId = new mongoose.Types.ObjectId(doctorId);
    }

    const stats = await Appointment.aggregate([
      { $match: matchStage },
      {
        $group: {
          _id: {
            status: "$status",
            date:   { $dateToString: { format: "%Y-%m-%d", date: "$slot" } }
          },
          count: { $sum: 1 }
        }
      },
      {
        $group: {
          _id:        "$_id.status",
          dailyStats: {
            $push: {
              date:  "$_id.date",
              count: "$count"
            }
          }
        }
      }
    ]);

    res.status(200).json({
      success:    true,
      statistics: stats
    });
  } catch (error) {
    next(error);
  }
};
