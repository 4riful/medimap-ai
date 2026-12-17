/* eslint-disable react/prop-types -- small presentational components; the project does not depend on prop-types */
import axios from "axios";
import { AnimatePresence, motion } from "framer-motion";
import { useContext, useEffect, useMemo, useRef, useState } from "react";
import { FiAlertTriangle, FiCalendar, FiEdit3, FiRefreshCw, FiSearch, FiX } from "react-icons/fi";
import { toast } from "react-toastify";
import config, { formatMoney } from "../../config";
import { apiErrorMessage } from "../../components/shell/apiError";
import { AdminContext } from "../../context/AdminContext";
import { initialsOnError, personImage } from "../../utils/images";

const STATUSES = ["booked", "completed", "cancelled"];

const STATUS_STYLES = {
  booked: "bg-sky-500/15 text-sky-300 ring-sky-400/30",
  completed: "bg-emerald-500/15 text-emerald-300 ring-emerald-400/30",
  cancelled: "bg-red-500/15 text-red-300 ring-red-400/30",
};

const capitalize = (text = "") => text.charAt(0).toUpperCase() + text.slice(1);

// Most doctor records already start with "Dr."; don't print it twice
const doctorName = (name) => (!name ? "Unknown doctor" : /^dr\.?\s/i.test(name) ? name : `Dr. ${name}`);

// Slots hold the hospital's wall-clock time in their UTC fields, so they are shown in UTC
const formatSlot = (iso) => {
  if (!iso) return "No time set";
  return new Date(iso).toLocaleString(config.locale, {
    weekday: "short",
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "UTC",
  });
};
// "YYYY-MM-DD" of the slot's wall-clock date, for the date filter
const slotDay = (iso) => (iso ? new Date(iso).toISOString().slice(0, 10) : "");

const StatusBadge = ({ status }) => (
  <span
    className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${
      STATUS_STYLES[status] || "bg-slate-500/15 text-slate-300 ring-slate-400/30"
    }`}
  >
    {capitalize(status || "unknown")}
  </span>
);

const fieldClass =
  "w-full rounded-lg border border-slate-600 bg-slate-900/60 px-3 py-2 text-sm text-slate-100 placeholder-slate-500 focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-400/40";

// Lets the admin change an appointment's status
const EditAppointmentModal = ({ appointment, onClose, onSave, backendUrl, token }) => {
  const [status, setStatus] = useState(appointment.status);
  const [saving, setSaving] = useState(false);
  const selectRef = useRef(null);

  useEffect(() => {
    selectRef.current?.focus();
  }, []);

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && !saving && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose, saving]);

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await axios.put(
        `${backendUrl}/api/appointments/update/${appointment._id}`,
        { status },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (res.data.success) {
        toast.success("Appointment updated");
        onSave();
      } else {
        toast.error(res.data.message || "Error updating appointment");
      }
    } catch (error) {
      toast.error(apiErrorMessage(error, "Error updating appointment"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center p-4 sm:items-center">
      <motion.div
        className="absolute inset-0 bg-black/60"
        onClick={saving ? undefined : onClose}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        aria-hidden="true"
      />
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-labelledby="edit-appointment-title"
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 16 }}
        className="relative z-10 w-full max-w-md rounded-2xl border border-slate-700 bg-slate-800 p-6 shadow-2xl"
      >
        <div className="mb-5 flex items-center justify-between">
          <h2 id="edit-appointment-title" className="text-lg font-semibold text-white">
            Edit appointment
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label="Close"
            className="rounded-full p-1.5 text-slate-400 hover:bg-slate-700 hover:text-white"
          >
            <FiX size={20} />
          </button>
        </div>

        <dl className="grid grid-cols-[auto,1fr] gap-x-4 gap-y-2 text-sm">
          <dt className="text-slate-400">Patient</dt>
          <dd className="font-medium text-slate-100">{appointment.userId?.name || "Unknown patient"}</dd>
          <dt className="text-slate-400">Doctor</dt>
          <dd className="font-medium text-slate-100">{doctorName(appointment.docId?.name)}</dd>
          <dt className="text-slate-400">Time</dt>
          <dd className="font-medium text-slate-100">{formatSlot(appointment.slot)}</dd>
        </dl>

        <div className="mt-5">
          <label htmlFor="edit-status" className="mb-1.5 block text-sm font-medium text-slate-300">
            Status
          </label>
          <select
            id="edit-status"
            ref={selectRef}
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className={fieldClass}
          >
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {capitalize(s)}
              </option>
            ))}
          </select>
        </div>

        <div className="mt-6 flex justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="rounded-lg px-4 py-2 text-sm font-medium text-slate-300 ring-1 ring-inset ring-slate-600 hover:bg-slate-700"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving || status === appointment.status}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {saving ? "Saving…" : "Save changes"}
          </button>
        </div>
      </motion.div>
    </div>
  );
};

const AllAppointments = () => {
  const { aToken, backendUrl } = useContext(AdminContext);
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [editingAppointment, setEditingAppointment] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [dateFilter, setDateFilter] = useState("");

  const fetchData = async () => {
    setLoading(true);
    setLoadError("");
    try {
      const res = await axios.get(`${backendUrl}/api/appointments/all`, {
        headers: { Authorization: `Bearer ${aToken}` },
      });
      if (res.data.success) {
        setAppointments(res.data.appointments || []);
      } else {
        setLoadError(res.data.message || "The server could not return the appointments.");
      }
    } catch (error) {
      setLoadError(apiErrorMessage(error, "Check that the server is reachable, then try again."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (aToken) {
      fetchData();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aToken]);

  const handleModalClose = () => setEditingAppointment(null);

  const handleModalSave = () => {
    setEditingAppointment(null);
    fetchData();
  };

  const filteredAppointments = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    return appointments.filter((appointment) => {
      const matchesSearch =
        !term ||
        appointment.userId?.name?.toLowerCase().includes(term) ||
        appointment.docId?.name?.toLowerCase().includes(term);
      const matchesStatus = statusFilter === "all" || appointment.status === statusFilter;
      const matchesDate = !dateFilter || slotDay(appointment.slot) === dateFilter;
      return matchesSearch && matchesStatus && matchesDate;
    });
  }, [appointments, searchTerm, statusFilter, dateFilter]);

  const hasFilters = Boolean(searchTerm.trim() || statusFilter !== "all" || dateFilter);
  const clearFilters = () => {
    setSearchTerm("");
    setStatusFilter("all");
    setDateFilter("");
  };

  const renderBody = () => {
    if (loading) {
      return (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3" role="status" aria-label="Loading appointments">
          {[0, 1, 2].map((n) => (
            <div key={n} className="h-56 animate-pulse rounded-xl bg-slate-800" />
          ))}
        </div>
      );
    }
    if (loadError) {
      return (
        <div className="rounded-xl border border-slate-700/60 bg-slate-800 p-8 text-center" role="alert">
          <FiAlertTriangle className="mx-auto text-amber-300" size={28} aria-hidden="true" />
          <p className="mt-3 font-medium text-slate-100">Appointments couldn&apos;t be loaded</p>
          <p className="mt-1 text-sm text-slate-400">{loadError}</p>
          <button
            type="button"
            onClick={fetchData}
            className="mt-5 inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500"
          >
            <FiRefreshCw size={16} aria-hidden="true" /> Try again
          </button>
        </div>
      );
    }
    if (appointments.length === 0) {
      return (
        <div className="rounded-xl border border-dashed border-slate-700 p-10 text-center">
          <FiCalendar className="mx-auto text-slate-500" size={28} aria-hidden="true" />
          <p className="mt-3 font-medium text-slate-100">No appointments yet</p>
          <p className="mt-1 text-sm text-slate-400">Appointments appear here as soon as patients book them.</p>
        </div>
      );
    }
    if (filteredAppointments.length === 0) {
      return (
        <div className="rounded-xl border border-dashed border-slate-700 p-10 text-center">
          <p className="font-medium text-slate-100">No appointments match these filters</p>
          <button
            type="button"
            onClick={clearFilters}
            className="mt-4 rounded-lg px-4 py-2 text-sm font-medium text-indigo-300 ring-1 ring-inset ring-slate-600 hover:bg-slate-800"
          >
            Clear filters
          </button>
        </div>
      );
    }

    return (
      <ul className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {filteredAppointments.map((appointment) => {
          const patient = appointment.userId || {};
          const doctor = appointment.docId || {};
          const patientName = patient.name || "Unknown patient";
          const contact = patient.phone || patient.email;
          const specialities = Array.isArray(doctor.speciality) ? doctor.speciality.join(", ") : doctor.speciality;
          const amount = formatMoney(appointment.amount);
          return (
            <li
              key={appointment._id}
              className="flex flex-col rounded-xl border border-slate-700/60 bg-slate-800 shadow-lg"
            >
              <div className="flex items-start gap-3 border-b border-slate-700 p-4">
                <img
                  src={personImage(patient.image, patientName, backendUrl)}
                  onError={initialsOnError(patientName)}
                  alt=""
                  className="h-10 w-10 shrink-0 rounded-full object-cover"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-slate-100">{patientName}</p>
                  {contact && <p className="truncate text-sm text-slate-400">{contact}</p>}
                </div>
                <button
                  type="button"
                  onClick={() => setEditingAppointment(appointment)}
                  aria-label={`Edit appointment for ${patientName}`}
                  title="Edit status"
                  className="rounded-full p-2 text-indigo-300 hover:bg-slate-700 hover:text-indigo-200"
                >
                  <FiEdit3 size={16} />
                </button>
              </div>

              <div className="flex-1 space-y-1 p-4 text-sm">
                <p className="font-medium text-slate-100">
                  {doctorName(doctor.name)}
                  {doctor.degree && <span className="font-normal text-slate-400"> · {doctor.degree}</span>}
                </p>
                <p className="text-slate-300">{doctor.department?.name || "No department"}</p>
                {specialities && <p className="text-xs text-slate-400">{specialities}</p>}
              </div>

              <div className="space-y-3 border-t border-slate-700 p-4 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-300">{formatSlot(appointment.slot)}</span>
                  <StatusBadge status={appointment.status} />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium tabular-nums text-slate-100">{amount || "No fee"}</span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${
                      appointment.payment
                        ? "bg-emerald-500/15 text-emerald-300 ring-emerald-400/30"
                        : "bg-amber-500/15 text-amber-300 ring-amber-400/30"
                    }`}
                  >
                    {appointment.payment ? "Paid" : "Unpaid"}
                  </span>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    );
  };

  return (
    <div className="mx-auto max-w-7xl">
      <header className="mb-6">
        <h1 className="text-2xl font-semibold text-nord-light sm:text-3xl">Appointments</h1>
        <p className="mt-1 text-sm text-slate-400">
          {loading || loadError
            ? "Every appointment booked in the hospital."
            : hasFilters
              ? `Showing ${filteredAppointments.length} of ${appointments.length} appointments`
              : `${appointments.length} appointment${appointments.length === 1 ? "" : "s"} in total`}
        </p>
      </header>

      {/* Filters */}
      <div className="mb-6 rounded-xl border border-slate-700/60 bg-slate-800 p-4">
        <div className="flex flex-col gap-3 md:flex-row md:items-end">
          <div className="flex-1">
            <label htmlFor="appt-search" className="mb-1.5 block text-xs font-medium text-slate-400">
              Search
            </label>
            <div className="relative">
              <FiSearch className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" aria-hidden="true" />
              <input
                id="appt-search"
                type="search"
                placeholder="Patient or doctor name"
                className={`${fieldClass} pl-9`}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 md:flex">
            <div>
              <label htmlFor="appt-status" className="mb-1.5 block text-xs font-medium text-slate-400">
                Status
              </label>
              <select
                id="appt-status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className={`${fieldClass} md:w-40`}
              >
                <option value="all">All statuses</option>
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {capitalize(s)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="appt-date" className="mb-1.5 block text-xs font-medium text-slate-400">
                Date
              </label>
              <input
                id="appt-date"
                type="date"
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                className={`${fieldClass} md:w-44`}
              />
            </div>
          </div>
          {hasFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="rounded-lg px-3 py-2 text-sm font-medium text-slate-300 ring-1 ring-inset ring-slate-600 hover:bg-slate-700"
            >
              Clear
            </button>
          )}
        </div>
      </div>

      {renderBody()}

      <AnimatePresence>
        {editingAppointment && (
          <EditAppointmentModal
            appointment={editingAppointment}
            onClose={handleModalClose}
            onSave={handleModalSave}
            backendUrl={backendUrl}
            token={aToken}
          />
        )}
      </AnimatePresence>
    </div>
  );
};

export default AllAppointments;
