import Appointment from "../models/appointmentModel.js";
import Doctor from "../models/doctorModel.js";
import Notification from "../models/notificationModel.js";
import { formatSlot } from "../utils/dateFormatter.js";
import {
  dedupe,
  fitsWorkingHours,
  hospitalNow,
  normalizeUTC,
  sameMs
} from "../utils/slotHelper.js";

export const bookAppointment = async (req, res, next) => {
  try {
    const { docId, slot } = req.body;
    const userId = req.user.id;
    const slotUtc = normalizeUTC(slot);

    if (isNaN(slotUtc.getTime())) return res.status(400).json({ success: false, message: "Bad slot" });
    if (slotUtc < hospitalNow()) return res.status(400).json({ success: false, message: "The slot is in the past" });
    const doctor = await Doctor.findById(docId);
    if (!doctor) return res.status(404).json({ success: false, message: "Doctor not found" });
    if (!fitsWorkingHours(slotUtc, doctor.workingHours)) {
      return res.status(400).json({ success: false, message: "Outside working hours" });
    }
    if (doctor.blockedSlots.some(b => sameMs(b, slotUtc))) {
      return res.status(400).json({ success: false, message: "Slot blocked" });
    }

    const clash = await Appointment.exists({ docId, slot: slotUtc, status: "booked" });
    if (clash) return res.status(400).json({ success: false, message: "Slot already booked" });

    // The fee is the doctor's current fee; any amount sent by the browser is ignored
    const appt = await Appointment.create({ userId, docId, slot: slotUtc, amount: doctor.fees, status: "booked" });

    // Doctors created by the admin still carry a pre-generated availableSlots list
    doctor.availableSlots = doctor.availableSlots.filter(av => !sameMs(av, slotUtc));
    await doctor.save();

    res.status(201).json({ success: true, appointment: appt });
  } catch (err) {
    // Lost a race with another booking: the unique booked-slot index rejected the insert
    if (err.code === 11000) return res.status(400).json({ success: false, message: "Slot already booked" });
    next(err);
  }
};

export const getDoctorAppointments = async (req, res, next) => {
  try {
    const doctorId = req.doctor.id;
    // Cancelled appointments are included (as history, with their status) so the list matches the
    // dashboard totals; the page only offers actions on "booked" ones.
    const appts = await Appointment.find({ docId: doctorId })
      .sort({ slot: 1 })
      .populate("userId", "name email phone image address gender dob bloodtype")
      .populate("docId", "name email speciality image fees");
    res.json({ success: true, appointments: appts });
  } catch (err) {
    next(err);
  }
};

export const getUserAppointments = async (req, res, next) => {
  try {
    const userId = req.user.id;
    // Includes cancelled appointments so the patient sees their full history ("Past and cancelled")
    const appts = await Appointment.find({ userId })
      .sort({ slot: 1 })
      .populate("docId", "name");
    res.json({ success: true, appointments: appts });
  } catch (err) {
    next(err);
  }
};

// Shared by the patient, doctor and admin routes; the caller must own the appointment (admins always may)
export const cancelAppointment = async (req, res, next) => {
  try {
    const { appointmentId } = req.params;
    const appt = await Appointment.findById(appointmentId);
    if (!appt) return res.status(404).json({ success: false, message: "Appointment not found" });
    if (appt.status === "cancelled") return res.status(400).json({ success: false, message: "Already cancelled" });
    if (appt.status === "completed") return res.status(400).json({ success: false, message: "A completed appointment cannot be cancelled" });

    const isUser = req.user && appt.userId.toString() === req.user.id;
    const isDoctor = req.doctor && appt.docId.toString() === req.doctor.id;
    const isAdmin = !!req.admin;
    if (!isUser && !isDoctor && !isAdmin) return res.status(403).json({ success: false, message: "Not authorized" });

    appt.status = "cancelled";
    await appt.save();

    // Give the slot back to the doctor unless they have blocked it since
    const doctor = await Doctor.findById(appt.docId);
    if (doctor) {
      const slotTime = normalizeUTC(appt.slot).getTime();
      const inBlocked = doctor.blockedSlots.some(bs => normalizeUTC(bs).getTime() === slotTime);
      const inAvail = doctor.availableSlots.some(av => normalizeUTC(av).getTime() === slotTime);
      if (!inBlocked && !inAvail) {
        doctor.availableSlots.push(appt.slot);
        doctor.availableSlots = dedupe(doctor.availableSlots);
        await doctor.save();
      }
    }

    await Notification.create({ recipient: appt.userId, recipientType: "User", title: "Appointment Cancelled", message: `Your appointment on ${formatSlot(appt.slot)} was cancelled.` });
    await Notification.create({ recipient: appt.docId, recipientType: "Doctor", title: "Appointment Cancelled", message: `The appointment on ${formatSlot(appt.slot)} was cancelled.` });

    res.json({ success: true, message: "Appointment cancelled successfully" });
  } catch (err) {
    next(err);
  }
};

export const completeAppointment = async (req, res, next) => {
  try {
    const { appointmentId } = req.params;
    const appt = await Appointment.findById(appointmentId);
    if (!appt) {
      return res
        .status(404)
        .json({ success: false, message: "Appointment not found" });
    }
    if (appt.status === "completed") {
      return res
        .status(400)
        .json({ success: false, message: "Already completed" });
    }
    if (appt.status !== "booked") {
      return res
        .status(400)
        .json({ success: false, message: "Only booked appointments can be completed" });
    }

    const isDoctor = req.doctor && appt.docId.toString() === req.doctor.id;
    const isAdmin  = !!req.admin;
    if (!isDoctor && !isAdmin) {
      return res
        .status(403)
        .json({ success: false, message: "Not authorized" });
    }

    // Payment is taken at the visit, so completing an appointment also marks it paid
    appt.status  = "completed";
    appt.payment = true;
    await appt.save();

    const doctor = await Doctor.findById(appt.docId);
    if (doctor) {
      doctor.earnings = (doctor.earnings || 0) + appt.amount;
      await doctor.save();
    }

    await Notification.create({
      recipient:     appt.userId,
      recipientType: "User",
      title:         "Appointment Completed",
      message:       `Your appointment on ${formatSlot(appt.slot)} has been completed.`
    });
    await Notification.create({
      recipient:     appt.docId,
      recipientType: "Doctor",
      title:         "Appointment Completed",
      message:       `You have received payment of \$${appt.amount} for the appointment on ${formatSlot(appt.slot)}.`
    });

    return res.json({
      success: true,
      message: "Appointment marked as completed and payment recorded"
    });
  } catch (err) {
    next(err);
  }
};

export const getAllAppointments = async (req, res, next) => {
  try {
    const appts = await Appointment.find()
      .sort({ slot: -1 })
      .populate("userId", "name email phone image")
      .populate("docId", "name email speciality image department")
      .populate({
        path: "docId",
        populate: { path: "department", select: "name" }
      });
    res.json({ success: true, appointments: appts });
  } catch (err) {
    next(err);
  }
};

// Admin edit of an appointment. Only the status can change; patient, doctor, slot, fee and
// payment are fixed. Cancelling and completing go through the same handlers as the doctor's
// buttons, so the slot is released, earnings are recorded and both people are notified.
export const updateAppointment = async (req, res, next) => {
  const { status } = req.body;
  if (status === "cancelled") return cancelAppointment(req, res, next);
  if (status === "completed") return completeAppointment(req, res, next);
  if (status !== "booked") {
    return res.status(400).json({ success: false, message: "Status must be booked, cancelled or completed" });
  }

  try {
    const appt = await Appointment.findById(req.params.appointmentId);
    if (!appt) return res.status(404).json({ success: false, message: "Appointment not found" });
    if (appt.status === "booked") return res.json({ success: true, message: "Appointment is already booked", appointment: appt });
    if (appt.status === "completed") {
      return res.status(400).json({ success: false, message: "A completed appointment cannot be reopened" });
    }
    if (appt.slot < hospitalNow()) {
      return res.status(400).json({ success: false, message: "The slot is in the past" });
    }

    // Restore a cancelled appointment, if nobody has taken the slot since
    appt.status = "booked";
    await appt.save();

    const doctor = await Doctor.findById(appt.docId);
    if (doctor) {
      doctor.availableSlots = doctor.availableSlots.filter(av => !sameMs(av, appt.slot));
      await doctor.save();
    }
    await Notification.create({ recipient: appt.userId, recipientType: "User", title: "Appointment Restored", message: `Your appointment on ${formatSlot(appt.slot)} is booked again.` });
    await Notification.create({ recipient: appt.docId, recipientType: "Doctor", title: "Appointment Restored", message: `The appointment on ${formatSlot(appt.slot)} is booked again.` });

    res.json({ success: true, message: "Appointment updated successfully", appointment: appt });
  } catch (err) {
    if (err.code === 11000) return res.status(400).json({ success: false, message: "The slot has been booked by someone else" });
    next(err);
  }
};

export const updateSlotAvailability = async (req, res, next) => {
  try {
    const doctorId = req.doctor.id;
    const { slot, isBlocked } = req.body;
    const slotDate = normalizeUTC(slot);
    if (isNaN(slotDate.getTime())) return res.status(400).json({ success: false, message: "Invalid date format for slot" });

    const doctor = await Doctor.findById(doctorId);
    if (!doctor) return res.status(404).json({ success: false, message: "Doctor not found" });

    if (isBlocked) {
      doctor.availableSlots = doctor.availableSlots.filter(av => normalizeUTC(av).getTime() !== slotDate.getTime());
      if (!doctor.blockedSlots.some(bs => normalizeUTC(bs).getTime() === slotDate.getTime())) {
        doctor.blockedSlots.push(slotDate);
      }
    } else {
      doctor.blockedSlots = doctor.blockedSlots.filter(bs => normalizeUTC(bs).getTime() !== slotDate.getTime());
      if (!doctor.availableSlots.some(av => normalizeUTC(av).getTime() === slotDate.getTime())) {
        doctor.availableSlots.push(slotDate);
      }
    }

    doctor.availableSlots = dedupe(doctor.availableSlots);
    await doctor.save();
    res.json({ success: true, message: "Slot availability updated", blockedSlots: doctor.blockedSlots, availableSlots: doctor.availableSlots });
  } catch (err) {
    next(err);
  }
};

export const rescheduleAppointment = async (req, res, next) => {
  try {
    const appt = await Appointment.findById(req.params.appointmentId);
    if (!appt) {
      return res.status(404).json({ success: false, message: "Appointment not found" });
    }
    if (appt.userId.toString() !== req.user.id) {
      return res.status(403).json({ success: false, message: "Not authorized" });
    }
    if (appt.status !== "booked") {
      return res.status(400).json({ success: false, message: "Only booked appointments can be rescheduled" });
    }

    const newSlot = normalizeUTC(req.body.slot);
    if (isNaN(newSlot.getTime())) {
      return res.status(400).json({ success: false, message: "Invalid date format for slot" });
    }
    if (newSlot < hospitalNow()) {
      return res.status(400).json({ success: false, message: "The slot is in the past" });
    }

    const doctor = await Doctor.findById(appt.docId);
    if (!doctor) {
      return res.status(404).json({ success: false, message: "Doctor not found" });
    }

    if (!fitsWorkingHours(newSlot, doctor.workingHours)) {
      return res.status(400).json({ success: false, message: "Outside working hours" });
    }
    const blocked = doctor.blockedSlots.some(bs => sameMs(bs, newSlot));
    if (blocked) {
      return res.status(400).json({ success: false, message: "Slot blocked by doctor" });
    }
    const conflict = await Appointment.exists({
      docId: doctor._id,
      slot: newSlot,
      status: "booked"
    });
    if (conflict) {
      return res.status(400).json({ success: false, message: "Slot already booked" });
    }

    // Free the old slot and take the new one out of the doctor's pool
    doctor.availableSlots.push(appt.slot);
    doctor.availableSlots = dedupe(
      doctor.availableSlots.filter(av => !sameMs(av, newSlot))
    );
    await doctor.save();

    appt.slot = newSlot;
    appt.reminderSent = false; // the new time gets its own reminder
    await appt.save();

    await Notification.create({
      recipient: doctor._id,
      recipientType: "Doctor",
      sender: req.user.id,
      senderType: "User",
      title: "Appointment Rescheduled",
      message: `Your appointment has been moved to ${formatSlot(newSlot)}.`
    });
    await Notification.create({
      recipient: req.user.id,
      recipientType: "User",
      title: "Appointment Updated",
      message: `Your appointment is now on ${formatSlot(newSlot)}.`
    });

    res.json({ success: true, message: "Appointment rescheduled", appointment: appt });
  } catch (err) {
    next(err);
  }
};