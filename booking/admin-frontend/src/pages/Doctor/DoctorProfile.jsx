/* eslint-disable react/prop-types -- prop-types is not a dependency of this project */
import { useCallback, useContext, useEffect, useState } from "react";
import { FiAward, FiBookOpen, FiBriefcase, FiCalendar, FiClock, FiDollarSign, FiEdit2, FiX } from "react-icons/fi";
import { config, formatMoney } from "../../config";
import { buttonStyles, focusRing } from "../../components/doctor/styles";
import { Card, ErrorState, LoadingState, PageHeader } from "../../components/doctor/ui";
import { DoctorContext } from "../../context/DoctorContext";
import { initialsOnError, personImage } from "../../utils/images";

const daysOfWeek = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

const ADDRESS_FIELDS = [
  { name: "line1", label: "Address line 1", autoComplete: "address-line1" },
  { name: "line2", label: "Address line 2 (optional)", autoComplete: "address-line2" },
  { name: "city", label: "City", autoComplete: "address-level2" },
  { name: "state", label: "State / region", autoComplete: "address-level1" },
  { name: "zipCode", label: "Postal code", autoComplete: "postal-code" },
];

const inputClass =
  "w-full rounded-lg border border-slate-600 bg-slate-900 px-4 py-2.5 text-nord-light placeholder-slate-500 focus:border-nord-accent focus:outline-none focus:ring-2 focus:ring-nord-accent/40 disabled:cursor-not-allowed disabled:text-slate-400 aria-[invalid=true]:border-red-400";

function Field({ id, label, hint, error, className = "", children }) {
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-slate-300">
        {label}
      </label>
      {children}
      {error ? (
        <p id={`${id}-error`} className="mt-1 text-sm text-red-300">{error}</p>
      ) : (
        hint && <p id={`${id}-hint`} className="mt-1 text-sm text-slate-400">{hint}</p>
      )}
    </div>
  );
}

function InfoRow({ icon: Icon, label, children }) {
  return (
    <div className="flex items-start gap-4">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-700">
        <Icon className="h-4 w-4 text-nord-accent" aria-hidden="true" />
      </div>
      <div className="min-w-0">
        <p className="text-sm text-slate-400">{label}</p>
        <div className="font-medium text-nord-light">{children}</div>
      </div>
    </div>
  );
}

const DoctorProfile = () => {
  const { profileData, getProfileData, updateDoctorProfile } = useContext(DoctorContext);
  const [loading, setLoading] = useState(true);
  const [editMode, setEditMode] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState({});
  const [selectedDays, setSelectedDays] = useState([]);

  const [name, setName] = useState("");
  const [about, setAbout] = useState("");
  const [speciality, setSpeciality] = useState("");
  const [degree, setDegree] = useState("");
  const [experience, setExperience] = useState("");
  const [fees, setFees] = useState("");
  const [available, setAvailable] = useState(false);
  const [address, setAddress] = useState({
    line1: "", line2: "", city: "", state: "", zipCode: ""
  });
  const [workingHours, setWorkingHours] = useState({
    start: "", end: "", days: ""
  });
  const [password, setPassword] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    await getProfileData();
    setLoading(false);
  }, [getProfileData]);

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (profileData) {
      setName(profileData.name || "");
      setAbout(profileData.about || "");
      setSpeciality((profileData.speciality || []).join(", "));
      setDegree(profileData.degree || "");
      setExperience(profileData.experience || "");
      setFees(profileData.fees?.toString() || "");
      setAvailable(!!profileData.available);
      setAddress(profileData.address || { line1:"", line2:"", city:"", state:"", zipCode:"" });
      const wh = profileData.workingHours || {};
      setWorkingHours({
        start: wh.start || "",
        end: wh.end || "",
        days: (wh.days || []).join(", ")
      });
    }
  }, [profileData]);

  useEffect(() => {
    setSelectedDays(workingHours.days ? workingHours.days.split(",").map(day => day.trim()) : []);
  }, [workingHours.days]);

  const handleAddressChange = e =>
    setAddress({ ...address, [e.target.name]: e.target.value });

  const handleWorkingHoursChange = e =>
    setWorkingHours({ ...workingHours, [e.target.name]: e.target.value });

  const handleDayToggle = (day) => {
    setSelectedDays(prev => {
      const newDays = prev.includes(day)
        ? prev.filter(d => d !== day)
        : [...prev, day];
      setWorkingHours(prev => ({
        ...prev,
        days: newDays.join(", ")
      }));
      return newDays;
    });
  };

  const validate = () => {
    const next = {};
    if (!name.trim()) next.name = "Enter your name.";
    if (!about.trim()) next.about = "Write a short bio for patients.";
    if (!speciality.split(",").map(s => s.trim()).filter(Boolean).length) {
      next.speciality = "Add at least one speciality.";
    }
    if (!degree.trim()) next.degree = "Enter your degree.";
    if (!experience.trim()) next.experience = "Enter your experience, e.g. 5 years.";
    if (fees === "" || !Number.isFinite(Number(fees)) || Number(fees) < 0) {
      next.fees = "Enter a fee of 0 or more.";
    }
    if (!workingHours.start) next.start = "Choose a start time.";
    if (!workingHours.end) next.end = "Choose an end time.";
    if (workingHours.start && workingHours.end && workingHours.end <= workingHours.start) {
      next.end = "End time must be after the start time.";
    }
    if (!workingHours.days.split(",").map(s => s.trim()).filter(Boolean).length) {
      next.days = "Pick at least one working day.";
    }
    if (password && password.length < 8) next.password = "Use at least 8 characters, or leave it blank.";
    return next;
  };

  const handleSubmit = async e => {
    e.preventDefault();
    const found = validate();
    setErrors(found);
    if (Object.keys(found).length) {
      const first = Object.keys(found)[0];
      document.getElementById(first === "days" ? "days-group" : `profile-${first}`)?.focus();
      return;
    }

    const updatedData = {
      name,
      about,
      speciality: speciality.split(",").map(s => s.trim()).filter(Boolean),
      degree,
      experience,
      fees: Number(fees),
      available,
      address,
      workingHours: {
        start: workingHours.start,
        end: workingHours.end,
        days: workingHours.days.split(",").map(s => s.trim()).filter(Boolean)
      },
      ...(password && { password })
    };
    setSubmitting(true);
    try {
      // The context shows the success or error toast itself
      const result = await updateDoctorProfile(updatedData);
      if (result !== false) {
        setPassword("");
        setEditMode(false);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const cancelEdit = () => {
    // Throw away unsaved edits by re-reading the stored profile
    setErrors({});
    setPassword("");
    if (profileData) {
      setName(profileData.name || "");
      setAbout(profileData.about || "");
      setSpeciality((profileData.speciality || []).join(", "));
      setDegree(profileData.degree || "");
      setExperience(profileData.experience || "");
      setFees(profileData.fees?.toString() || "");
      setAvailable(!!profileData.available);
      setAddress(profileData.address || { line1:"", line2:"", city:"", state:"", zipCode:"" });
      const wh = profileData.workingHours || {};
      setWorkingHours({ start: wh.start || "", end: wh.end || "", days: (wh.days || []).join(", ") });
    }
    setEditMode(false);
  };

  const fieldProps = (key) => ({
    id: `profile-${key}`,
    "aria-invalid": errors[key] ? true : undefined,
    "aria-describedby": errors[key] ? `profile-${key}-error` : undefined,
  });

  const addr = profileData?.address || {};
  const cityLine = [addr.city, addr.state].filter(Boolean).join(", ") + (addr.zipCode ? ` ${addr.zipCode}` : "");
  const hasAddress = addr.line1 || addr.line2 || cityLine.trim();
  const workingDays = profileData?.workingHours?.days || [];

  const viewProfile = () => (
    <div className="space-y-6">
      {/* Profile header */}
      <Card>
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          <div className="relative w-fit">
            <img
              src={personImage(profileData?.image, profileData?.name, config.backendUrl)}
              onError={initialsOnError(profileData?.name)}
              alt={profileData?.name || "Profile picture"}
              className="h-24 w-24 rounded-full border-4 border-slate-700 object-cover"
            />
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="text-2xl font-bold text-nord-light">{profileData?.name}</h2>
            <p className="mt-0.5 break-all text-slate-400">{profileData?.email}</p>
            <span
              className={`mt-2 inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${
                profileData?.available
                  ? "bg-emerald-500/15 text-emerald-300 ring-emerald-500/30"
                  : "bg-red-500/15 text-red-300 ring-red-500/30"
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${profileData?.available ? "bg-emerald-400" : "bg-red-400"}`}
                aria-hidden="true"
              />
              {profileData?.available ? "Accepting bookings" : "Not accepting bookings"}
            </span>
          </div>
          <button type="button" onClick={() => setEditMode(true)} className={`${buttonStyles.primary} self-start sm:self-center`}>
            <FiEdit2 aria-hidden="true" /> Edit profile
          </button>
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <Card title="Professional information">
          <div className="space-y-4">
            <InfoRow icon={FiBriefcase} label="Speciality">
              {profileData?.speciality?.length ? profileData.speciality.join(", ") : <span className="text-slate-400">Not set</span>}
            </InfoRow>
            <InfoRow icon={FiAward} label="Degree">
              {profileData?.degree || <span className="text-slate-400">Not set</span>}
            </InfoRow>
            <InfoRow icon={FiBookOpen} label="Experience">
              {profileData?.experience || <span className="text-slate-400">Not set</span>}
            </InfoRow>
            <InfoRow icon={FiDollarSign} label="Consultation fee">
              {formatMoney(profileData?.fees ?? 0)}
            </InfoRow>
          </div>
        </Card>

        <Card title="About">
          {profileData?.about ? (
            <p className="whitespace-pre-line leading-relaxed text-slate-300">{profileData.about}</p>
          ) : (
            <p className="text-slate-400">No bio yet. Add one so patients know more about you.</p>
          )}
        </Card>

        <Card title="Address">
          {hasAddress ? (
            <address className="space-y-1 not-italic">
              {addr.line1 && <p className="text-nord-light">{addr.line1}</p>}
              {addr.line2 && <p className="text-nord-light">{addr.line2}</p>}
              {cityLine.trim() && <p className="text-slate-400">{cityLine}</p>}
            </address>
          ) : (
            <p className="text-slate-400">No address added.</p>
          )}
        </Card>

        <Card title="Working hours">
          <div className="space-y-4">
            <InfoRow icon={FiClock} label="Hours">
              {profileData?.workingHours?.start && profileData?.workingHours?.end
                ? `${profileData.workingHours.start} – ${profileData.workingHours.end}`
                : <span className="text-slate-400">Not set</span>}
            </InfoRow>
            <InfoRow icon={FiCalendar} label="Working days">
              {workingDays.length ? (
                <ul className="mt-1 flex flex-wrap gap-2">
                  {daysOfWeek.filter(d => workingDays.includes(d)).map(day => (
                    <li key={day} className="rounded-full bg-slate-700 px-3 py-0.5 text-sm font-normal text-slate-200">
                      {day.slice(0, 3)}
                      <span className="sr-only">{day.slice(3)}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <span className="text-slate-400">No working days set</span>
              )}
            </InfoRow>
          </div>
        </Card>
      </div>
    </div>
  );

  const editProfile = () => (
    <Card
      title="Edit profile"
      actions={
        <button
          type="button"
          onClick={cancelEdit}
          aria-label="Close without saving"
          className={`rounded-lg p-1.5 text-slate-400 hover:bg-slate-700 hover:text-slate-200 ${focusRing}`}
        >
          <FiX className="h-5 w-5" aria-hidden="true" />
        </button>
      }
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-8">
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <Field id="profile-name" label="Full name" error={errors.name}>
            <input
              {...fieldProps("name")}
              className={inputClass}
              value={name}
              onChange={e => setName(e.target.value)}
              autoComplete="name"
              required
            />
          </Field>

          <Field id="profile-email" label="Email" hint="Contact an administrator to change your email.">
            <input
              id="profile-email"
              type="email"
              className={inputClass}
              value={profileData?.email ?? ""}
              aria-describedby="profile-email-hint"
              disabled
            />
          </Field>

          <Field
            id="profile-password"
            label="New password"
            hint="Leave blank to keep your current password."
            error={errors.password}
          >
            <input
              {...fieldProps("password")}
              aria-describedby={errors.password ? "profile-password-error" : "profile-password-hint"}
              type="password"
              className={inputClass}
              value={password}
              onChange={e => setPassword(e.target.value)}
              autoComplete="new-password"
            />
          </Field>

          <Field id="profile-available" label="Accepting new bookings">
            <select
              id="profile-available"
              className={inputClass}
              value={available ? "true" : "false"}
              onChange={e => setAvailable(e.target.value === "true")}
            >
              <option value="true">Yes, show me as available</option>
              <option value="false">No, hide me from booking</option>
            </select>
          </Field>

          <Field id="profile-about" label="Bio" error={errors.about} className="md:col-span-2">
            <textarea
              {...fieldProps("about")}
              className={inputClass}
              rows={4}
              value={about}
              onChange={e => setAbout(e.target.value)}
              required
            />
          </Field>

          <Field
            id="profile-speciality"
            label="Specialities"
            hint="Separate several with commas, e.g. Heart failure, Arrhythmia."
            error={errors.speciality}
            className="md:col-span-2"
          >
            <input
              {...fieldProps("speciality")}
              aria-describedby={errors.speciality ? "profile-speciality-error" : "profile-speciality-hint"}
              className={inputClass}
              value={speciality}
              onChange={e => setSpeciality(e.target.value)}
              required
            />
          </Field>

          <Field id="profile-degree" label="Degree" error={errors.degree}>
            <input
              {...fieldProps("degree")}
              className={inputClass}
              value={degree}
              onChange={e => setDegree(e.target.value)}
              required
            />
          </Field>

          <Field id="profile-experience" label="Experience" error={errors.experience}>
            <input
              {...fieldProps("experience")}
              className={inputClass}
              value={experience}
              onChange={e => setExperience(e.target.value)}
              placeholder="e.g. 5 years"
              required
            />
          </Field>

          <Field id="profile-fees" label={`Consultation fee (${config.currency})`} error={errors.fees}>
            <input
              {...fieldProps("fees")}
              type="number"
              inputMode="decimal"
              min="0"
              step="any"
              className={inputClass}
              value={fees}
              onChange={e => setFees(e.target.value)}
              required
            />
          </Field>
        </div>

        <fieldset className="rounded-lg border border-slate-700 p-4 sm:p-6">
          <legend className="px-2 text-base font-semibold text-nord-light">Address</legend>
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            {ADDRESS_FIELDS.map(field => (
              <Field key={field.name} id={`profile-address-${field.name}`} label={field.label}>
                <input
                  id={`profile-address-${field.name}`}
                  name={field.name}
                  value={address[field.name] ?? ""}
                  onChange={handleAddressChange}
                  autoComplete={field.autoComplete}
                  className={inputClass}
                />
              </Field>
            ))}
          </div>
        </fieldset>

        <fieldset className="rounded-lg border border-slate-700 p-4 sm:p-6">
          <legend className="px-2 text-base font-semibold text-nord-light">Working hours</legend>
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <Field id="profile-start" label="Start time" error={errors.start}>
              <input
                {...fieldProps("start")}
                type="time"
                name="start"
                value={workingHours.start}
                onChange={handleWorkingHoursChange}
                className={`${inputClass} [color-scheme:dark]`}
                required
              />
            </Field>
            <Field id="profile-end" label="End time" error={errors.end}>
              <input
                {...fieldProps("end")}
                type="time"
                name="end"
                value={workingHours.end}
                onChange={handleWorkingHoursChange}
                className={`${inputClass} [color-scheme:dark]`}
                required
              />
            </Field>
            <div className="md:col-span-2">
              <p id="days-label" className="mb-1.5 block text-sm font-medium text-slate-300">Working days</p>
              <div
                id="days-group"
                role="group"
                tabIndex={-1}
                aria-labelledby="days-label"
                aria-describedby={errors.days ? "days-error" : undefined}
                className="grid grid-cols-2 gap-2 focus:outline-none sm:grid-cols-4 lg:grid-cols-7"
              >
                {daysOfWeek.map((day) => {
                  const on = selectedDays.includes(day);
                  return (
                    <button
                      key={day}
                      type="button"
                      aria-pressed={on}
                      onClick={() => handleDayToggle(day)}
                      className={`rounded-lg px-3 py-2 text-sm font-medium transition-colors ${focusRing} ${
                        on ? "bg-primary text-white" : "bg-slate-700 text-slate-300 hover:bg-slate-600"
                      }`}
                    >
                      {day}
                    </button>
                  );
                })}
              </div>
              {errors.days && <p id="days-error" className="mt-1 text-sm text-red-300">{errors.days}</p>}
            </div>
          </div>
        </fieldset>

        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <button type="button" onClick={cancelEdit} disabled={submitting} className={buttonStyles.secondary}>
            Cancel
          </button>
          <button type="submit" disabled={submitting} className={buttonStyles.primary}>
            {submitting ? "Saving…" : "Save changes"}
          </button>
        </div>
      </form>
    </Card>
  );

  const loaded = !!profileData?._id || !!profileData?.email;

  return (
    <div className="mx-auto max-w-7xl p-2 sm:p-4">
      <div className="max-w-5xl">
      <PageHeader
        title="My profile"
        description={editMode ? "Update the details patients see when booking with you" : "The details patients see when booking with you"}
      />
      {!loaded ? (
        <Card bodyClassName="">
          {loading ? (
            <LoadingState label="Loading your profile…" rows={2} />
          ) : (
            <ErrorState message="We couldn't load your profile." onRetry={load} />
          )}
        </Card>
      ) : editMode ? editProfile() : viewProfile()}
      </div>
    </div>
  );
};

export default DoctorProfile;
