import axios from "axios";
import { CalendarDays, CalendarX2, Clock, Loader2, Plus } from "lucide-react";
import { useCallback, useContext, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import { buttonClass, doctorName, errorMessage, focusRing, formatClock, formatDay, formatSlot } from "../../components/dashboard/helpers";
import { EmptyState, ErrorState, LoadingState, StatusBadge } from "../../components/dashboard/ui";
import { config, formatMoney } from "../../config";
import { AppContext } from "../../context/AppContext";
import { initialsOnError, personImage } from "../../utils/images";

export default function Appointments() {
  const { backendUrl, token } = useContext(AppContext);
  const navigate = useNavigate();

  const [appointments, setAppointments] = useState([]);
  const [listState, setListState]       = useState("loading"); // loading | ready | error
  const [listError, setListError]       = useState("");
  const [rescheduleId, setRescheduleId] = useState("");
  const [slots, setSlots]               = useState([]);   // [{ slot, status }]
  const [dates, setDates]               = useState([]);   // unique yyyy‑mm‑dd
  const [selectedDate, setSelectedDate] = useState("");
  const [times, setTimes]               = useState([]);   // [{ time:"HH:MM", status }]
  const [selectedTime, setSelectedTime] = useState("");
  const [loading, setLoading] = useState(false);
  const [rescheduling, setRescheduling] = useState(false);
  const [cancellingId, setCancellingId] = useState("");

  const fetchAppointments = useCallback(async () => {
    try {
      const { data } = await axios.get(
        `${backendUrl}/api/appointments/user`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (data.success) {
        setAppointments(data.appointments);
        setListState("ready");
      } else {
        setListError(data.message);
        setListState("error");
      }
    } catch (err) {
      setListError(errorMessage(err));
      setListState("error");
    }
  }, [backendUrl, token]);

  useEffect(() => {
    if (!token) {
      navigate("/login");
      return;
    }
    fetchAppointments();
  }, [token, navigate, fetchAppointments]);

  function retry() {
    setListState("loading");
    fetchAppointments();
  }

  async function handleCancel(appt, label) {
    if (!window.confirm(`Cancel your appointment with ${label}? This cannot be undone.`)) return;
    setCancellingId(appt._id);
    try {
      const { data } = await axios.delete(
        `${backendUrl}/api/appointments/user/${appt._id}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (data.success) {
        toast.success(data.message);
        if (rescheduleId === appt._id) setRescheduleId("");
        fetchAppointments();
      } else {
        toast.error(data.message);
      }
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setCancellingId("");
    }
  }

  async function startReschedule(appt) {
    setRescheduleId(appt._id);
    setLoading(true);
    setSlots([]);
    setDates([]);
    setTimes([]);
    const docId = appt.docId._id || appt.docId;
    try {
      const { data } = await axios.get(
        `${backendUrl}/api/doctor/slots-public/${docId}`
      );
      if (!data.success) throw new Error(data.message);

      setSlots(data.slots);

      const uniqDates = Array.from(
        new Set(
          data.slots
            .filter(s => s.status === "available")
            .map(s => s.slot.slice(0, 10))
        )
      ).sort();
      setDates(uniqDates);

      setSelectedDate("");
      setSelectedTime("");
    } catch (err) {
      toast.error(errorMessage(err));
      setRescheduleId("");
    } finally {
      setLoading(false);
    }
  }

  async function confirmReschedule() {
    if (!selectedTime) {
      toast.error("Please select a time slot");
      return;
    }
    setRescheduling(true);
    const iso = `${selectedDate}T${selectedTime}:00.000Z`;
    try {
      const { data } = await axios.put(
        `${backendUrl}/api/appointments/user/${rescheduleId}`,
        { slot: iso },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (data.success) {
        toast.success("Appointment rescheduled successfully");
        setRescheduleId("");
        fetchAppointments();
      } else {
        toast.error(data.message);
      }
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setRescheduling(false);
    }
  }

  if (listState === "loading") return <LoadingState label="Loading your appointments..." />;

  if (listState === "error") {
    return (
      <ErrorState
        title="We couldn't load your appointments"
        message={listError}
        onRetry={retry}
      />
    );
  }

  const bookLink = (
    <Link to="/dashboard/book" className={buttonClass.primary}>
      <Plus className="w-4 h-4" aria-hidden="true" />
      Book an appointment
    </Link>
  );

  if (appointments.length === 0) {
    return (
      <EmptyState
        icon={CalendarX2}
        title="No appointments yet"
        message="When you book a visit it will show up here, where you can reschedule or cancel it."
        action={bookLink}
      />
    );
  }

  const upcoming = appointments.filter(a => a.status === "booked");
  const past     = appointments.filter(a => a.status !== "booked");

  const renderCard = appt => {
    const { formattedDate, formattedTime } = formatSlot(appt.slot, config.locale);
    const rawName = appt.docData?.name || appt.docId?.name;
    const label = doctorName(rawName);
    const isOpen = rescheduleId === appt._id;

    // The current slot can't be picked as the new one
    const origDate = appt.slot.slice(0, 10);
    const origTime = appt.slot.slice(11, 16);
    const timeDisabled = (time, status) =>
      status !== "available" || (time === origTime && selectedDate === origDate);

    return (
      <li key={appt._id} className="bg-medical-deep p-5 sm:p-6 rounded-xl border border-medical-surface">
        <div className="flex flex-col sm:flex-row sm:items-center gap-4">
          <img
            src={personImage(appt.docData?.image, rawName, backendUrl)}
            onError={initialsOnError(rawName)}
            alt=""
            className="hidden sm:block w-14 h-14 rounded-full object-cover flex-shrink-0"
          />
          <div className="flex-1 min-w-0 space-y-2">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <h3 className="text-white font-medium text-lg">{label}</h3>
              <StatusBadge status={appt.status} />
            </div>
            {appt.docData?.speciality?.length > 0 && (
              <p className="text-sm text-medical-subtle">{appt.docData.speciality.join(", ")}</p>
            )}
            <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-medical-text">
              <span className="inline-flex items-center gap-1.5">
                <CalendarDays className="w-4 h-4 text-medical-subtle" aria-hidden="true" />
                {formattedDate}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-medical-subtle" aria-hidden="true" />
                {formattedTime}
              </span>
              {appt.amount != null && (
                <span className="text-medical-subtle">Fee {formatMoney(appt.amount)}</span>
              )}
            </p>
          </div>
          {appt.status === "booked" && !isOpen && (
            <div className="flex gap-3 sm:flex-col lg:flex-row">
              <button
                type="button"
                onClick={() => startReschedule(appt)}
                disabled={loading || cancellingId === appt._id}
                className={`${buttonClass.primary} flex-1 sm:flex-none`}
              >
                Reschedule
              </button>
              <button
                type="button"
                onClick={() => handleCancel(appt, label)}
                disabled={cancellingId === appt._id}
                className={`${buttonClass.danger} flex-1 sm:flex-none`}
              >
                {cancellingId === appt._id && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                {cancellingId === appt._id ? "Cancelling..." : "Cancel"}
              </button>
            </div>
          )}
        </div>

        {isOpen && (
          <div className="mt-5 border-t border-medical-surface pt-5 space-y-5">
            <h4 className="text-white font-medium">Choose a new time</h4>
            {loading ? (
              <p className="flex items-center gap-2 text-sm text-medical-subtle" role="status">
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                Finding free times...
              </p>
            ) : dates.length === 0 ? (
              <p className="text-sm text-medical-subtle">
                {label} has no other free times right now. Please check again later.
              </p>
            ) : (
              <>
                <div>
                  <label htmlFor={`date-${appt._id}`} className="block mb-2 text-sm text-medical-subtle">New date</label>
                  <select
                    id={`date-${appt._id}`}
                    value={selectedDate}
                    onChange={e => {
                      const d = e.target.value;
                      setSelectedDate(d);
                      setSelectedTime("");
                      const timesFor = slots
                        .filter(s => s.slot.startsWith(d))
                        .map(s => ({ time: s.slot.slice(11, 16), status: s.status }));
                      setTimes(timesFor);
                    }}
                    className="w-full sm:max-w-sm bg-medical-surface text-white border border-medical-line rounded-lg px-4 py-2.5 focus:outline-none focus:border-medical-blue focus:ring-2 focus:ring-medical-blue/40"
                  >
                    <option value="">Select a date</option>
                    {dates.map(d => (
                      <option key={d} value={d}>{formatDay(d, config.locale)}</option>
                    ))}
                  </select>
                </div>

                {selectedDate && (
                  <fieldset>
                    <legend className="mb-2 text-sm text-medical-subtle">New time</legend>
                    <div className="flex flex-wrap gap-2">
                      {times.map(({ time, status }) => {
                        const disabled = timeDisabled(time, status);
                        return (
                          <button
                            type="button"
                            key={time}
                            disabled={disabled}
                            aria-pressed={selectedTime === time}
                            onClick={() => setSelectedTime(time)}
                            className={`px-4 py-2 rounded-lg text-sm transition-colors ${focusRing} ${
                              disabled
                                ? "bg-medical-surface text-medical-disabled line-through cursor-not-allowed"
                                : selectedTime === time
                                  ? "bg-medical-blue text-white"
                                  : "bg-medical-surface text-white hover:bg-medical-blue/20"
                            }`}
                          >
                            {formatClock(time)}
                          </button>
                        );
                      })}
                    </div>
                  </fieldset>
                )}
              </>
            )}

            <div className="flex flex-col-reverse sm:flex-row gap-3">
              <button
                type="button"
                onClick={() => setRescheduleId("")}
                disabled={rescheduling}
                className={buttonClass.secondary}
              >
                Keep current time
              </button>
              <button
                type="button"
                onClick={confirmReschedule}
                disabled={!selectedTime || rescheduling}
                className={buttonClass.primary}
              >
                {rescheduling && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                {rescheduling ? "Saving..." : "Confirm new time"}
              </button>
            </div>
          </div>
        )}
      </li>
    );
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <p className="text-medical-subtle">
          {upcoming.length === 0
            ? "You have no upcoming appointments."
            : `You have ${upcoming.length} upcoming appointment${upcoming.length === 1 ? "" : "s"}.`}
        </p>
        {bookLink}
      </div>

      <section aria-labelledby="upcoming-heading" className="space-y-4">
        <h2 id="upcoming-heading" className="text-lg font-semibold text-white">Upcoming</h2>
        {upcoming.length > 0 ? (
          <ul className="space-y-4">{upcoming.map(renderCard)}</ul>
        ) : (
          <p className="text-sm text-medical-subtle bg-medical-deep border border-dashed border-medical-line rounded-xl px-5 py-6">
            Nothing booked right now.
          </p>
        )}
      </section>

      {past.length > 0 && (
        <section aria-labelledby="past-heading" className="space-y-4">
          <h2 id="past-heading" className="text-lg font-semibold text-white">Past and cancelled</h2>
          <ul className="space-y-4">{past.map(renderCard)}</ul>
        </section>
      )}
    </div>
  );
}
