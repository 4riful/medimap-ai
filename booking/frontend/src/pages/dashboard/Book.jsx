import axios from "axios";
import {
  AlertCircle, ArrowLeft, ArrowRight, Building2, Calendar, Check, CheckCircle2, Info, Loader2, User, X,
} from "lucide-react";
import { useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "react-toastify";
import { buttonClass, doctorName, errorMessage, focusRing, formatClock, formatDay } from "../../components/dashboard/helpers";
import { EmptyState, ErrorState, LoadingState } from "../../components/dashboard/ui";
import { config, formatMoney } from "../../config";
import { AppContext } from "../../context/AppContext";
import { initialsOnError, personImage } from "../../utils/images";

/* ── constants ────────────────────────────────────────────── */
const SLICE_MINUTES = 30;               // must match backend utils/slotHelper.js
const FALLBACK_WH   = {                 // default working‑hours if doctor hasn't set any
  start: "09:00",
  end  : "17:00",
  days : ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"]
};
const STEPS = ["Department", "Doctor", "Schedule", "Confirm"];

/* ── helpers ──────────────────────────────────────────────── */
// "2025-04-18" -> "Friday". The date string is parsed as midnight UTC, so it is read in UTC;
// reading it in the hospital zone would give the previous day west of Greenwich.
const weekdayOf = iso => new Date(iso).toLocaleDateString("en-US", {
  weekday: "long",
  timeZone: "UTC"
});

/**
 * Return every HH:mm slice (e.g. ["09:00","09:30",…]) between start/end for a given YYYY‑MM‑DD.
 * Works in UTC because slots store wall-clock time in their UTC fields (same as the backend).
 */
function buildDaySlices(dateStr, working) {
  const wh = { ...FALLBACK_WH, ...working };
  const [sh, sm] = wh.start.split(":" ).map(Number);
  const [eh, em] = wh.end.split(":" ).map(Number);

  const start = new Date(`${dateStr}T00:00:00Z`);
  start.setUTCHours(sh, sm, 0, 0);
  const end = new Date(`${dateStr}T00:00:00Z`);
  end.setUTCHours(eh, em, 0, 0);

  const out = [];
  const cur = new Date(start);
  while (cur < end) {
    out.push(cur.toISOString().slice(11, 16));      // "HH:MM"
    cur.setUTCMinutes(cur.getUTCMinutes() + SLICE_MINUTES);
  }
  return out;
}

/** Department id of a doctor record (the API may send the id or the populated department). */
const departmentIdOf = doc => (doc?.department && typeof doc.department === "object" ? doc.department._id : doc?.department) || "";

/** Shows its children only while `show` is true (defined outside Book so inputs keep focus). */
// eslint-disable-next-line react/prop-types
function Step({ show, children }) {
  return show ? children : null;
}

/* shared class names */
const panel = "bg-medical-surface rounded-xl p-5 sm:p-8 border border-medical-line";
const inset = "bg-medical-deep rounded-xl border border-medical-line";
const chip  = "px-3 py-1 bg-medical-surface text-medical-subtle rounded-full text-xs";
const backBtn = `inline-flex items-center gap-2 text-sm text-medical-subtle hover:text-white rounded-lg px-2 py-1 -mx-2 transition-colors ${focusRing}`;
const selectCard =
  `w-full text-left ${inset} p-5 sm:p-6 hover:border-medical-blue hover:bg-medical-dark transition-colors group ` +
  "focus:outline-none focus-visible:ring-2 focus-visible:ring-medical-light-blue focus-visible:ring-offset-2 focus-visible:ring-offset-medical-surface";

/* ── component ───────────────────────────────────────────── */
export default function Book() {
  const { backendUrl, token } = useContext(AppContext);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  /* ── state ────────────────────────────────────────────── */
  const [step, setStep]               = useState(1);
  const [departments, setDepartments] = useState([]);
  const [deptState, setDeptState]     = useState("loading"); // loading | ready | error
  const [deptError, setDeptError]     = useState("");
  const [doctors, setDoctors]         = useState([]);
  const [doctor, setDoctor]           = useState(null);     // chosen doctor object
  const [rawSlots, setRawSlots]       = useState([]);       // [{slot, status}]

  const [deptId, setDeptId] = useState("");
  const [date,   setDate]   = useState("");
  const [time,   setTime]   = useState("");
  const [loading, setLoading] = useState(false);
  const [booking, setBooking] = useState(false);


  // Deep links: ?department=<name or id> or ?doctorId=<id> (from the chat assistant and doctor cards)
  const [linkNotice, setLinkNotice] = useState("");
  const appliedLink     = useRef(null);  // query string already handled
  const pendingDoctorId = useRef("");    // doctor to select once its department's doctors arrive
  const deptIdRef       = useRef("");
  deptIdRef.current = deptId;

  /* ── fetch departments (once) ─────────────────────── */
  const fetchDepartments = useCallback(() => {
    setDeptState("loading");
    axios
      .get(`${backendUrl}/api/departments/getalldepartments`)
      .then(({ data }) => {
        if (data.success) {
          setDepartments(data.departments);
          setDeptState("ready");
        } else {
          setDeptError(data.message);
          setDeptState("error");
        }
      })
      .catch(err => {
        setDeptError(errorMessage(err));
        setDeptState("error");
      });
  }, [backendUrl]);

  useEffect(() => {
    fetchDepartments();
  }, [fetchDepartments]);

  /* ── doctors for selected department ─────────────── */
  useEffect(() => {
    if (!deptId) return;
    setLoading(true);
    axios
      .get(`${backendUrl}/api/departments/doctor-by-department-pub/${deptId}`)
      .then(({ data }) => {
        if (data.success) {
          setDoctors(data.doctors);
          setStep(2);
          const wanted = pendingDoctorId.current;
          pendingDoctorId.current = "";
          if (wanted) {
            const found = data.doctors.find(d => d._id === wanted);
            if (found) setDoctor(found);
            else setLinkNotice("That doctor isn't taking appointments right now. Here are the other doctors in the department.");
          }
        } else toast.error(data.message);
      })
      .catch(err => {
        toast.error(errorMessage(err));
        pendingDoctorId.current = "";
        setDeptId("");
      })
      .finally(() => setLoading(false));
  }, [backendUrl, deptId]);

  /* ── slots for chosen doctor ───────────────────────── */
  useEffect(() => {
    if (!doctor) return;
    setLoading(true);
    axios
      .get(`${backendUrl}/api/doctor/slots-public/${doctor._id}`)
      .then(({ data }) => {
        if (data.success) {
          setRawSlots(data.slots);   // keep full status info
          setStep(3);
        } else toast.error(data.message);
      })
      .catch(err => {
        toast.error(errorMessage(err));
        setDoctor(null);
      })
      .finally(() => setLoading(false));
  }, [backendUrl, doctor]);

  /* ── apply ?department= / ?doctorId= once the departments are known ───── */
  useEffect(() => {
    if (deptState !== "ready") return;
    const key = searchParams.toString();
    if (appliedLink.current === key) return;
    appliedLink.current = key;

    const wantedDept   = (searchParams.get("department") || "").trim();
    const wantedDoctor = (searchParams.get("doctorId") || "").trim();
    if (!wantedDept && !wantedDoctor) return;

    // Start over for the new link
    setLinkNotice("");
    setStep(1);
    setDoctor(null);
    setRawSlots([]);
    pendingDoctorId.current = "";
    if (wantedDoctor) setDeptId("");

    const findDept = value => {
      const needle = value.trim().toLowerCase();
      return departments.find(d => d._id === value.trim() || (d.name || "").trim().toLowerCase() === needle);
    };

    if (wantedDoctor) {
      axios
        .get(`${backendUrl}/api/doctor/list`)
        .then(({ data }) => {
          if (appliedLink.current !== key) return; // a newer link took over
          const doc = data.success ? data.doctors.find(d => d._id === wantedDoctor) : null;
          const dept = doc ? findDept(departmentIdOf(doc)) : null;
          if (!doc || !dept) {
            setLinkNotice("We couldn't find that doctor. Please choose a department to see who is available.");
            return;
          }
          pendingDoctorId.current = doc._id;
          setDeptId(dept._id);
        })
        .catch(err => {
          if (appliedLink.current === key) setLinkNotice(`We couldn't open that doctor's schedule. ${errorMessage(err)}`);
        });
      return;
    }

    const dept = findDept(wantedDept);
    if (dept && dept._id === deptIdRef.current) setStep(2); // already loaded; just show its doctors
    else if (dept) setDeptId(dept._id);
    else setLinkNotice(`We couldn't find a department called "${wantedDept}". Please choose one below.`);
  }, [backendUrl, deptState, departments, searchParams]);

  // Each step starts at the top of the page (matters on phones, where the lists are long)
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [step]);

  /* ── derived: *dates* that still have at least one available slice ───── */
  const dates = useMemo(() => {
    const availDates = rawSlots
      .filter(o => o.status === "available")
      .map(o => o.slot.slice(0, 10));
    return Array.from(new Set(availDates)).sort();
  }, [rawSlots]);

  /* ── derived: slice list for the chosen date ─────────────────────────── */
  const sliceRows = useMemo(() => {
    if (!date || !doctor) return [];

    const wh = doctor.workingHours ?? FALLBACK_WH;
    if (!wh.days.includes(weekdayOf(date))) return [];

    const full = buildDaySlices(date, wh);

    // Create a map of slot statuses for the selected date
    const slotStatusMap = new Map();
    rawSlots
      .filter(o => o.slot.startsWith(date))
      .forEach(o => {
        slotStatusMap.set(o.slot.slice(11, 16), o.status);
      });

    return full.map(t => ({
      time: t,
      status: slotStatusMap.get(t) || 'unavailable',
      disabled: slotStatusMap.get(t) !== 'available'
    }));
  }, [date, doctor, rawSlots]);

  /* ── handlers ─────────────────────────────────────────── */
  function chooseDepartment(id) {
    setLinkNotice("");
    pendingDoctorId.current = "";
    setDeptId(id);
    setDoctor(null);
    setRawSlots([]);
  }

  function handleConfirm() {
    if (!token) {
      toast.error("Please log in first");
      return navigate("/login");
    }

    const slotIso = `${date}T${time}:00.000Z`;
    setBooking(true);

    axios
      .post(
        `${backendUrl}/api/appointments/book`,
        { docId: doctor._id, slot: slotIso, amount: doctor.fees },
        { headers: { Authorization: `Bearer ${token}` } }
      )
      .then(({ data }) => {
        if (data.success) {
          toast.success("Appointment booked successfully!");
          navigate("/dashboard/appointments", { replace: true });
        } else toast.error(data.message);
      })
      .catch(err => toast.error(errorMessage(err)))
      .finally(() => setBooking(false));
  }

  const deptName = departments.find(d => d._id === deptId)?.name;
  const longDate = d => formatDay(d, config.locale);

  /* ── render ───────────────────────────────────────────── */
  return (
    <div className="space-y-6 sm:space-y-8">
      {/* Progress Steps */}
      <nav aria-label="Booking progress">
        <ol className="flex items-start">
          {STEPS.map((lbl, i) => {
            const n = i + 1;
            const done = step > n;
            const current = step === n;
            return (
              <li
                key={lbl}
                className={`relative flex flex-col items-center text-center ${i < STEPS.length - 1 ? 'flex-1' : ''} sm:flex-row sm:text-left sm:items-center`}
                aria-current={current ? 'step' : undefined}
              >
                <div className="flex flex-col sm:flex-row items-center gap-1.5 sm:gap-2 min-w-[4.5rem] sm:min-w-0">
                  <span
                    className={`w-9 h-9 sm:w-10 sm:h-10 flex-shrink-0 rounded-full flex items-center justify-center text-sm font-medium transition-colors ${
                      done || current
                        ? 'bg-medical-blue text-white'
                        : 'bg-medical-surface text-medical-subtle'
                    } ${current ? 'ring-4 ring-medical-blue/25' : ''}`}
                  >
                    {done ? <Check size={18} aria-hidden="true" /> : n}
                  </span>
                  <span className={`text-xs sm:text-sm ${current ? 'text-white font-medium' : done ? 'text-medical-text' : 'text-medical-subtle'}`}>
                    {lbl}
                    {done && <span className="sr-only"> (completed)</span>}
                  </span>
                </div>
                {i < STEPS.length - 1 && (
                  <span
                    aria-hidden="true"
                    className={`absolute top-[1.125rem] left-[calc(50%+1.5rem)] right-[calc(-50%+1.5rem)] h-0.5 rounded-full
                      sm:static sm:flex-1 sm:mx-4 ${done ? 'bg-medical-blue' : 'bg-medical-surface'}`}
                  />
                )}
              </li>
            );
          })}
        </ol>
      </nav>

      {linkNotice && (
        <div role="status" className="flex items-start gap-3 rounded-xl border border-medical-line bg-medical-deep px-4 py-3 text-sm text-medical-text">
          <Info className="w-5 h-5 mt-0.5 flex-shrink-0 text-medical-light-blue" aria-hidden="true" />
          <p className="flex-1">{linkNotice}</p>
          <button
            type="button"
            onClick={() => setLinkNotice("")}
            aria-label="Dismiss notice"
            className={`-m-1 p-1 rounded text-medical-subtle hover:text-white ${focusRing}`}
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Department Selection */}
      <Step show={step === 1}>
        <section className={panel} aria-labelledby="dept-heading" aria-busy={loading}>
          <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
            <h2 id="dept-heading" className="text-xl sm:text-2xl font-semibold text-white flex items-center gap-2">
              <Building2 className="flex-shrink-0 text-medical-light-blue" size={24} aria-hidden="true" />
              Select department
            </h2>
            {loading && (
              <span role="status" className="flex items-center gap-2 text-sm text-medical-subtle">
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> Loading doctors...
              </span>
            )}
          </div>
          {deptState === "loading" ? (
            <LoadingState label="Loading departments..." />
          ) : deptState === "error" ? (
            <ErrorState title="We couldn't load the departments" message={deptError} onRetry={fetchDepartments} />
          ) : departments.length === 0 ? (
            <EmptyState icon={Building2} title="No departments yet" message="The hospital hasn't listed any departments. Please check back later." />
          ) : (
            <ul className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
              {departments.map(d => {
                return (
                  <li key={d._id}>
                    <button
                      type="button"
                      onClick={() => chooseDepartment(d._id)}
                      disabled={loading}
                      className={`${selectCard} h-full flex flex-col disabled:cursor-wait`}
                    >
                      <div className="flex items-center justify-between w-full mb-4">
                        <div className="w-12 h-12 rounded-lg bg-medical-surface flex items-center justify-center group-hover:bg-medical-blue transition-colors">
                          {d.icon ? (
                            <img src={d.icon} alt="" className="w-6 h-6" />
                          ) : (
                            <Building2 className="text-white" size={24} aria-hidden="true" />
                          )}
                        </div>
                        <ArrowRight className="text-medical-subtle group-hover:text-medical-light-blue transition-colors" aria-hidden="true" />
                      </div>
                      <h3 className="text-lg sm:text-xl font-semibold text-white mb-1">{d.name}</h3>
                      {d.description && <p className="text-medical-subtle mb-4">{d.description}</p>}
                      {d.specialities?.length > 0 && (
                        <div className="mt-auto flex flex-wrap gap-2">
                          {d.specialities.map((spec, i) => (
                            <span key={i} className={chip}>{spec}</span>
                          ))}
                        </div>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </Step>

      {/* Doctor Selection */}
      <Step show={step === 2}>
        <section className={panel} aria-labelledby="doctor-heading" aria-busy={loading}>
          <button
            type="button"
            onClick={() => {
              setStep(1);
              setDeptId('');
            }}
            className={`${backBtn} mb-4`}
          >
            <ArrowLeft size={18} aria-hidden="true" />
            Back to departments
          </button>
          <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
            <h2 id="doctor-heading" className="text-xl sm:text-2xl font-semibold text-white flex items-center gap-2">
              <User className="flex-shrink-0 text-medical-light-blue" size={24} aria-hidden="true" />
              <span>
                Select doctor{deptName ? <span className="text-medical-subtle font-normal"> in {deptName}</span> : null}
              </span>
            </h2>
            {loading && (
              <span role="status" className="flex items-center gap-2 text-sm text-medical-subtle">
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> Loading schedule...
              </span>
            )}
          </div>
          {doctors.length === 0 ? (
            <EmptyState
              icon={User}
              title="No doctors available"
              message={`No doctors are taking appointments in ${deptName || 'this department'} right now. Try another department.`}
            />
          ) : (
            <ul className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
              {doctors.map(doc => (
                <li key={doc._id}>
                  <button
                    type="button"
                    onClick={() => {
                      setDoctor(doc);
                      setDate('');
                      setTime('');
                    }}
                    disabled={loading}
                    className={`${selectCard} h-full flex flex-col disabled:cursor-wait`}
                  >
                    <div className="flex items-center gap-4 w-full mb-4">
                      <img
                        src={personImage(doc.image, doc.name, backendUrl)}
                        onError={initialsOnError(doc.name)}
                        alt=""
                        className="w-14 h-14 sm:w-16 sm:h-16 rounded-full object-cover border-2 border-medical-surface group-hover:border-medical-blue transition-colors flex-shrink-0"
                      />
                      <div className="flex-1 min-w-0">
                        <h3 className="text-lg font-semibold text-white">{doctorName(doc.name)}</h3>
                        {doc.degree && <p className="text-sm text-medical-subtle">{doc.degree}</p>}
                      </div>
                      <ArrowRight className="text-medical-subtle group-hover:text-medical-light-blue transition-colors flex-shrink-0" aria-hidden="true" />
                    </div>
                    {doc.speciality?.length > 0 && (
                      <div className="flex flex-wrap gap-2 mb-3">
                        {doc.speciality.map((spec, i) => (
                          <span key={i} className={chip}>{spec}</span>
                        ))}
                      </div>
                    )}
                    {doc.about && <p className="text-sm text-medical-subtle line-clamp-3 mb-4">{doc.about}</p>}
                    <div className="mt-auto pt-3 border-t border-medical-surface w-full flex items-center justify-between gap-3 text-sm">
                      <span className="text-medical-subtle">
                        {doc.experience ? `Experience: ${doc.experience}` : ''}
                      </span>
                      <span className="text-white font-medium">Fee {formatMoney(doc.fees)}</span>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </Step>

      {/* Date & Time Selection */}
      <Step show={step === 3}>
        <section className={panel} aria-labelledby="schedule-heading">
          <button
            type="button"
            onClick={() => {
              setStep(2);
              setDoctor(null);
            }}
            className={`${backBtn} mb-4`}
          >
            <ArrowLeft size={18} aria-hidden="true" />
            Back to doctors
          </button>
          <h2 id="schedule-heading" className="text-xl sm:text-2xl font-semibold text-white flex items-center gap-2 mb-1">
            <Calendar className="flex-shrink-0 text-medical-light-blue" size={24} aria-hidden="true" />
            Select date &amp; time
          </h2>
          <p className="text-medical-subtle mb-6">
            With {doctorName(doctor?.name)}. Times are shown in the hospital&apos;s local time.
          </p>

          {dates.length === 0 ? (
            <EmptyState
              icon={Calendar}
              title="No free times"
              message={`${doctor ? doctorName(doctor.name) : 'This doctor'} has no open appointments right now. Please pick another doctor or check back later.`}
            />
          ) : (
            <>
              {/* Date Selection */}
              <div className="mb-6">
                <label htmlFor="book-date" className="block text-base font-medium text-white mb-3">Date</label>
                <select
                  id="book-date"
                  value={date}
                  onChange={e => {
                    setDate(e.target.value);
                    setTime('');
                  }}
                  className="w-full sm:max-w-md p-3 sm:p-4 bg-medical-deep border border-medical-line rounded-lg text-white focus:outline-none focus:border-medical-blue focus:ring-2 focus:ring-medical-blue/40 transition-colors"
                >
                  <option value="">Select a date</option>
                  {dates.map(d => (
                    <option key={d} value={d}>{longDate(d)}</option>
                  ))}
                </select>
              </div>

              {/* Time Selection */}
              {date && (
                <fieldset className={`${inset} p-4 sm:p-6`}>
                  <legend className="float-left w-full text-base font-medium text-white mb-4">Time</legend>
                  <div className="clear-both" />
                  {sliceRows.length === 0 ? (
                    <p className="text-sm text-medical-subtle">No times on this day. Please choose another date.</p>
                  ) : (
                    <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-6 gap-2 sm:gap-3">
                      {sliceRows.map(({ time: tm, status, disabled }) => (
                        <button
                          type="button"
                          key={tm}
                          disabled={disabled}
                          aria-pressed={time === tm}
                          onClick={() => !disabled && setTime(tm)}
                          className={`px-2 py-2.5 rounded-lg text-sm font-medium transition-colors ${focusRing} ${
                            disabled
                              ? 'bg-medical-surface/50 text-medical-disabled line-through cursor-not-allowed'
                              : time === tm
                              ? 'bg-medical-blue text-white'
                              : 'bg-medical-surface text-white hover:bg-medical-blue/30'
                          }`}
                          title={status === 'booked' ? 'This slot is already booked' : status === 'unavailable' ? 'This slot is not available' : ''}
                        >
                          {formatClock(tm)}
                          {disabled && <span className="sr-only"> (unavailable)</span>}
                        </button>
                      ))}
                    </div>
                  )}
                  <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-xs text-medical-subtle" aria-hidden="true">
                    <span className="flex items-center gap-2"><span className="w-3 h-3 rounded-full bg-medical-surface border border-medical-line" />Available</span>
                    <span className="flex items-center gap-2"><span className="w-3 h-3 rounded-full bg-medical-blue" />Selected</span>
                    <span className="flex items-center gap-2"><span className="w-3 h-3 rounded-full bg-medical-disabled" />Unavailable</span>
                  </div>
                </fieldset>
              )}

              <button
                type="button"
                onClick={() => setStep(4)}
                disabled={!time}
                className={`${buttonClass.primary} mt-6 w-full py-3`}
              >
                {time ? 'Next: review and confirm' : 'Choose a date and time to continue'}
                {time && <ArrowRight size={16} aria-hidden="true" />}
              </button>
            </>
          )}
        </section>
      </Step>

      {/* Confirmation */}
      <Step show={step === 4}>
        <section className={panel} aria-labelledby="confirm-heading">
          <button
            type="button"
            onClick={() => setStep(3)}
            disabled={booking}
            className={`${backBtn} mb-4`}
          >
            <ArrowLeft size={18} aria-hidden="true" />
            Back to schedule
          </button>
          <h2 id="confirm-heading" className="text-xl sm:text-2xl font-semibold text-white flex items-center gap-2 mb-6">
            <CheckCircle2 className="flex-shrink-0 text-medical-light-blue" size={24} aria-hidden="true" />
            Review your appointment
          </h2>

          <div className={`${inset} p-5 sm:p-6 space-y-6`}>
            <div className="flex items-center gap-4">
              <img
                src={personImage(doctor?.image, doctor?.name, backendUrl)}
                onError={initialsOnError(doctor?.name)}
                alt=""
                className="w-16 h-16 rounded-full object-cover border-2 border-medical-surface flex-shrink-0"
              />
              <div className="min-w-0">
                <h3 className="text-lg sm:text-xl font-semibold text-white">{doctorName(doctor?.name)}</h3>
                {doctor?.degree && <p className="text-medical-subtle">{doctor.degree}</p>}
              </div>
            </div>

            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-5 border-t border-medical-surface pt-5">
              <div>
                <dt className="text-sm text-medical-subtle">Department</dt>
                <dd className="mt-1 text-white font-medium">{deptName}</dd>
              </div>
              <div>
                <dt className="text-sm text-medical-subtle">Date &amp; time</dt>
                <dd className="mt-1 text-white font-medium">
                  {date && longDate(date)}
                  <br />
                  {time && formatClock(time)}
                </dd>
              </div>
              <div>
                <dt className="text-sm text-medical-subtle">Consultation fee</dt>
                <dd className="mt-1 text-white font-medium">{formatMoney(doctor?.fees)}</dd>
              </div>
              <div>
                <dt className="text-sm text-medical-subtle">Speciality</dt>
                <dd className="mt-1 text-white font-medium">{doctor?.speciality?.join(', ')}</dd>
              </div>
            </dl>
          </div>

          <p className="mt-4 flex items-start gap-2 text-sm text-medical-subtle">
            <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" aria-hidden="true" />
            You can reschedule or cancel later from My Appointments.
          </p>

          <button
            type="button"
            onClick={handleConfirm}
            disabled={booking}
            className={`${buttonClass.primary} mt-6 w-full py-3`}
          >
            {booking && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
            {booking ? 'Booking...' : 'Confirm Appointment'}
          </button>
        </section>
      </Step>
    </div>
  );
}
