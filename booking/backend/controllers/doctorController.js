import bcrypt from "bcrypt";

import Appointment from "../models/appointmentModel.js";
import Doctor from "../models/doctorModel.js";
import {
  SLICE_MINUTES,
  HORIZON_DAYS,
  hospitalNow,
  normalizeUTC,
  dedupe,
  sameMs,
  weekdayUTC
} from "../utils/slotHelper.js";

// Fields a doctor may change on their own profile. Email, department, earnings and slots are admin- or system-managed.
const SELF_EDITABLE = ["name", "about", "speciality", "degree", "experience", "fees", "available", "address", "workingHours"];
// Never sent to the public sites
const PRIVATE_FIELDS = "-password -email -earnings -availableSlots -blockedSlots";

export const doctorList = async (_req, res) => {
  try {
    const doctors = await Doctor.find({}).select(PRIVATE_FIELDS);
    res.json({ success: true, doctors });
  } catch (err) {
    console.error("doctorList error:", err);
    res.status(500).json({ success: false, message: err.message });
  }
};

export const doctorProfile = async (req, res) => {
  try {
    const profileData = await Doctor.findById(req.doctor._id).select("-password");
    if (!profileData) {
      return res.status(404).json({ success: false, message: "Doctor not found" });
    }
    res.json({ success: true, profileData });
  } catch (err) {
    console.error("doctorProfile error:", err);
    res.status(500).json({ success: false, message: err.message });
  }
};

export const doctorDashboard = async (req, res) => {
  try {
    const doctorId = req.doctor._id;

    const appointments = await Appointment
      .find({ docId: doctorId })
      .sort({ slot: 1 })
      .populate("userId", "name")
      .populate({
        path: "docId",
        select: "department",
        populate: { path: "department", select: "name" }
      })
      .lean();

    let earnings = 0;
    const patientSet = new Set();

    appointments.forEach(a => {
      if (a.status === "completed" || a.payment) earnings += a.amount;
      patientSet.add(a.userId._id.toString());
    });

    const latestAppointments = appointments
      .slice()
      .reverse() // latest slot first
      .map(appt => ({
        _id:           appt._id,
        slot:          appt.slot,
        status:        appt.status,
        amount:        appt.amount,
        patientName:   appt.userId.name,
        department:    appt.docId.department?.name || null
      }));

    res.json({
      success: true,
      dashData: {
        earnings,
        totalAppointments:  appointments.length,
        uniquePatients:     patientSet.size,
        latestAppointments
      }
    });
  } catch (err) {
    console.error("doctorDashboard error:", err);
    res.status(500).json({ success: false, message: err.message });
  }
};

export const changeAvailability = async (req, res) => {
  try {
    const doc = await Doctor.findById(req.doctor._id);
    if (!doc) {
      return res.status(404).json({ success: false, message: "Doctor not found" });
    }
    doc.available = !doc.available;
    await doc.save();
    res.json({ success: true, available: doc.available });
  } catch (err) {
    console.error("changeAvailability error:", err);
    res.status(500).json({ success: false, message: err.message });
  }
};

export const updateSlotAvailability = async (req, res, next) => {
  try {
    const doc = await Doctor.findById(req.doctor.id);
    if (!doc)
      return res.status(404).json({ success: false, message: "Doctor not found" });

    const slotUtc = normalizeUTC(req.body.slot);
    if (isNaN(slotUtc))
      return res.status(400).json({ success: false, message: "Invalid date format for slot" });

    // A booked slot can only be freed by cancelling the appointment
    const booked = await Appointment.exists({
      docId: doc._id,
      slot: slotUtc,
      status: "booked"
    });
    if (req.body.isBlocked && booked)
      return res.status(400).json({ success: false, message: "Cannot block a booked slot" });

    if (req.body.isBlocked) {
      doc.blockedSlots.push(slotUtc);
      doc.blockedSlots = dedupe(doc.blockedSlots);
      doc.availableSlots = doc.availableSlots.filter(av => !sameMs(av, slotUtc));
    } else {
      doc.blockedSlots = doc.blockedSlots.filter(bs => !sameMs(bs, slotUtc));

      if (!booked && !doc.availableSlots.some(av => sameMs(av, slotUtc)))
        doc.availableSlots.push(slotUtc);
    }

    await doc.save();
    res.json({ success: true, message: "Slot availability updated" });
  } catch (err) {
    next(err);
  }
};

export const getDoctorSlots = async (req, res, next) => {
  try {
    const doc = await Doctor.findById(req.doctor._id);
    if (!doc) return res.status(404).json({ success: false, message: "Doctor not found" });

    // Optional ?start=&end= window, whole days in UTC
    const { start, end } = req.query;
    let windowStart, windowEnd;
    if (start) {
      windowStart = new Date(start);
      windowStart.setUTCHours(0, 0, 0, 0);
    }
    if (end) {
      windowEnd = new Date(end);
      windowEnd.setUTCHours(23, 59, 59, 999);
    }

    const bookedAppts = await Appointment.find({ docId: doc._id, status: "booked" }).select("slot");
    const bookedSet   = new Set(bookedAppts.map(a => normalizeUTC(a.slot).getTime()));

    const avails  = doc.availableSlots.map(normalizeUTC);
    const blocks  = doc.blockedSlots.map(normalizeUTC);
    const books   = bookedAppts.map(a => normalizeUTC(a.slot));
    const allDates = [...avails, ...blocks, ...books];

    const epochs = dedupe(allDates).map(d => d.getTime());

    const inWindow = epochs.filter(ms => {
      if (windowStart && ms < windowStart.getTime()) return false;
      if (windowEnd   && ms > windowEnd.getTime())   return false;
      return true;
    });

    const slots = inWindow.sort().map(ms => {
      let status = "available";
      if (bookedSet.has(ms))                   status = "booked";
      else if (blocks.some(d => d.getTime() === ms)) status = "blocked";
      return { slot: new Date(ms), status };
    });

    return res.json({ success: true, slots });
  } catch (err) {
    next(err);
  }
};

// Public: every SLICE_MINUTES slot within working hours for the next HORIZON_DAYS, each marked
// available, blocked (by the doctor) or booked. Honours an optional ?start=&end= window.
export const getPublicDoctorSlots = async (req, res, next) => {
  try {
    const doc = await Doctor.findById(req.params.id);
    if (!doc) return res.status(404).json({ success:false, message:"Doctor not found" });

    let windowStart, windowEnd;
    if (req.query.start) {
      windowStart = new Date(req.query.start);
      windowStart.setUTCHours(0,0,0,0);
    }
    if (req.query.end) {
      windowEnd = new Date(req.query.end);
      windowEnd.setUTCHours(23,59,59,999);
    }

    const blockedSet = new Set(
      doc.blockedSlots.map(d => normalizeUTC(d).getTime())
    );
    const bookedDocs = await Appointment
      .find({ docId: doc._id, status: "booked" })
      .select("slot");
    const bookedSet = new Set(bookedDocs.map(a => normalizeUTC(a.slot).getTime()));

    // Days start from the hospital's today, and slots that have already started are left out
    const out = [];
    const now = hospitalNow();
    const today = new Date(now);
    today.setUTCHours(0,0,0,0);

    for (let day=0; day<HORIZON_DAYS; day++) {
      const cur = new Date(today);
      cur.setUTCDate(cur.getUTCDate() + day);

      if (!doc.workingHours.days.includes(weekdayUTC(cur))) continue;

      const [hs, ms] = doc.workingHours.start.split(":").map(Number);
      const [he, me] = doc.workingHours.end  .split(":").map(Number);

      const slice = new Date(cur);
      slice.setUTCHours(hs, ms, 0, 0);
      const limit = new Date(cur);
      limit.setUTCHours(he, me, 0, 0);

      while (slice < limit) {
        if (slice >= now &&
            (!windowStart || slice >= windowStart) &&
            (!windowEnd   || slice <= windowEnd)) {
          const t = slice.getTime();
          let status = "available";
          if (bookedSet.has(t))    status = "booked";
          else if (blockedSet.has(t)) status = "blocked";
          out.push({ slot: new Date(t).toISOString(), status });
        }
        slice.setUTCMinutes(slice.getUTCMinutes() + SLICE_MINUTES);
      }
    }

    res.json({ success:true, slots: out });
  } catch (err) {
    next(err);
  }
};

export const updateDoctorProfile = async (req, res) => {
  try {
    const updates = Object.fromEntries(
      SELF_EDITABLE.filter(key => req.body[key] !== undefined).map(key => [key, req.body[key]])
    );
    if (req.body.password) {
      if (String(req.body.password).length < 8) {
        return res.status(400).json({ success: false, message: "Password must be at least 8 characters" });
      }
      const salt = await bcrypt.genSalt(10);
      updates.password = await bcrypt.hash(req.body.password, salt);
    }

    const updatedDoctor = await Doctor.findByIdAndUpdate(
      req.doctor._id, { $set: updates }, { new: true, runValidators: true }
    ).select("-password");

    if (!updatedDoctor)
      return res.status(404).json({ success: false, message: "Doctor not found" });

    res.json({ success: true, message: "Profile updated", profileData: updatedDoctor });
  } catch (err) {
    console.error("updateDoctorProfile error:", err);
    res.status(500).json({ success: false, message: err.message });
  }
};

export const getDoctorsByDepartment = async (req, res, next) => {
  try {
    const doctors = await Doctor.find({ department: req.params.departmentId }).select(PRIVATE_FIELDS);
    res.json({ success: true, doctors });
  } catch (err) { next(err); }
};

