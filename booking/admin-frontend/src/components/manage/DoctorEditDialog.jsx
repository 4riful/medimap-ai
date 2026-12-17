/* eslint-disable react/prop-types -- prop-types is not a dependency of this project */
// Modal form for editing a doctor from the admin's "Doctors" list.
import axios from "axios";
import { useContext, useEffect, useId, useRef, useState } from "react";
import { FiSave, FiX } from "react-icons/fi";
import { toast } from "react-toastify";
import config, { formatMoney } from "../../config";
import { AdminContext } from "../../context/AdminContext";
import { initialsOnError, personImage } from "../../utils/images";
import { Button, ChipGroup, Field, IconButton, ImagePicker, Section } from "./ui";

const WEEK_DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

const initialFormData = doctor => ({
  name: doctor?.name || "",
  degree: doctor?.degree || "",
  experience: doctor?.experience || "",
  about: doctor?.about || "",
  fees: doctor?.fees ?? 0,
  address: {
    line1: doctor?.address?.line1 || "",
    line2: doctor?.address?.line2 || "",
    city: doctor?.address?.city || "",
    state: doctor?.address?.state || "",
    zipCode: doctor?.address?.zipCode || "",
  },
  departmentId: doctor?.department?._id || doctor?.department || "",
  workingHours: {
    start: doctor?.workingHours?.start || "09:00",
    end: doctor?.workingHours?.end || "17:00",
    days: doctor?.workingHours?.days || ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
  },
  slotDuration: doctor?.slotDuration || 30,
});

export default function DoctorEditDialog({ doctor, onClose, onSaved }) {
  const { aToken: token } = useContext(AdminContext);
  const backendUrl = config.backendUrl;
  const titleId = useId();
  const firstFieldRef = useRef(null);

  const [formData, setFormData] = useState(() => initialFormData(doctor));
  const [selectedSpecialities, setSelectedSpecialities] = useState(doctor?.speciality || []);
  const [departments, setDepartments] = useState([]);
  const [departmentsStatus, setDepartmentsStatus] = useState("loading");
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState(() => personImage(doctor.image, doctor.name, backendUrl));
  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Load departments once the dialog opens
  useEffect(() => {
    const fetchDepartments = async () => {
      try {
        const res = await axios.get(`${backendUrl}/api/departments`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.data.success) {
          setDepartments(res.data.departments);
          setDepartmentsStatus("ready");
        } else {
          setDepartmentsStatus("error");
        }
      } catch {
        setDepartmentsStatus("error");
      }
    };
    fetchDepartments();
  }, [backendUrl, token]);

  const department = departments.find(d => d._id === formData.departmentId);
  const specialityOptions = department?.specialities ? [...department.specialities].sort() : [];

  // Drop selected specialities the chosen department doesn't offer
  useEffect(() => {
    if (!formData.departmentId || departments.length === 0) return;
    const offered = departments.find(d => d._id === formData.departmentId)?.specialities || [];
    setSelectedSpecialities(prev => {
      const kept = prev.filter(spec => offered.includes(spec));
      return kept.length === prev.length ? prev : kept;
    });
  }, [formData.departmentId, departments]);

  // Escape closes, focus starts on the first field, background doesn't scroll
  useEffect(() => {
    firstFieldRef.current?.focus();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  useEffect(() => {
    const onKey = e => {
      if (e.key === "Escape" && !isSubmitting) onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [isSubmitting, onClose]);

  // Free the object URL of a picked image
  useEffect(
    () => () => {
      if (imagePreview?.startsWith("blob:")) URL.revokeObjectURL(imagePreview);
    },
    [imagePreview]
  );

  const clearError = key => {
    if (errors[key]) setErrors(prev => ({ ...prev, [key]: undefined }));
  };

  const handleInputChange = e => {
    const { name, value } = e.target;
    setFormData(prev => {
      if (!name.includes(".")) return { ...prev, [name]: value };
      const [parent, child] = name.split(".");
      return { ...prev, [parent]: { ...prev[parent], [child]: value } };
    });
    clearError(name);
  };

  const toggleDay = day => {
    setFormData(prev => {
      const days = prev.workingHours.days;
      return {
        ...prev,
        workingHours: { ...prev.workingHours, days: days.includes(day) ? days.filter(d => d !== day) : [...days, day] },
      };
    });
    clearError("days");
  };

  const toggleSpeciality = spec =>
    setSelectedSpecialities(prev => (prev.includes(spec) ? prev.filter(s => s !== spec) : [...prev, spec]));

  const validate = () => {
    const e = {};
    const { start, end, days } = formData.workingHours;
    if (!formData.name.trim()) e.name = "Enter the doctor's full name.";
    if (!formData.degree.trim()) e.degree = "Enter the doctor's degree.";
    if (!String(formData.experience).trim()) e.experience = "Enter the years of experience.";
    if (formData.fees === "" || Number(formData.fees) < 0) e.fees = "Enter a fee of 0 or more.";
    if (!formData.departmentId) e.departmentId = "Choose a department.";
    if (!start) e["workingHours.start"] = "Choose a start time.";
    if (!end) e["workingHours.end"] = "Choose an end time.";
    else if (start && end <= start) e["workingHours.end"] = "The end time must be after the start time.";
    if (!Number.isInteger(Number(formData.slotDuration)) || Number(formData.slotDuration) < 5)
      e.slotDuration = "Enter a whole number of minutes, 5 or more.";
    if (days.length === 0) e.days = "Choose at least one working day.";
    if (!formData.about.trim()) e.about = "Write a short introduction for patients.";
    return e;
  };

  const handleSubmit = async e => {
    e.preventDefault();
    const found = validate();
    setErrors(found);
    const firstKey = Object.keys(found)[0];
    if (firstKey) {
      document.getElementById(fieldId(firstKey))?.focus();
      return;
    }
    setIsSubmitting(true);
    try {
      const submitData = new FormData();
      Object.keys(formData).forEach(key => {
        const value = formData[key];
        submitData.append(key, key === "address" || key === "workingHours" ? JSON.stringify(value) : value);
      });
      submitData.append("speciality", JSON.stringify(selectedSpecialities));
      if (imageFile) submitData.append("image", imageFile);

      const res = await axios.put(`${backendUrl}/api/admin/edit-doctor/${doctor._id}`, submitData, {
        headers: { "Content-Type": "multipart/form-data", Authorization: `Bearer ${token}` },
      });
      if (res.data.success) {
        toast.success("Doctor updated successfully");
        onSaved(res.data.doctor);
      } else {
        toast.error(res.data.message || "Could not update the doctor");
      }
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not update the doctor");
    } finally {
      setIsSubmitting(false);
    }
  };

  const fieldId = key => `edit-doc-${key.replace(".", "-")}`;
  const text = (key, label, props = {}) => (
    <Field id={fieldId(key)} label={label} error={errors[key]} {...props.field}>
      {p => {
        const [parent, child] = key.split(".");
        const value = child ? formData[parent][child] : formData[key];
        return <input {...p} name={key} type="text" value={value} onChange={handleInputChange} {...props.input} />;
      }}
    </Field>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4">
      <div className="absolute inset-0 bg-black/60" aria-hidden="true" onClick={isSubmitting ? undefined : onClose} />
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onSubmit={handleSubmit}
        noValidate
        className="relative flex max-h-[95vh] w-full max-w-3xl flex-col rounded-t-2xl sm:rounded-2xl border border-slate-700 bg-slate-800 shadow-2xl"
      >
        <header className="flex items-center justify-between gap-4 border-b border-slate-700 px-5 py-4">
          <div className="min-w-0">
            <h2 id={titleId} className="text-lg font-semibold text-nord-light truncate">
              Edit {doctor.name}
            </h2>
            <p className="text-xs text-slate-400 break-all">{doctor.email}</p>
          </div>
          <IconButton icon={FiX} label="Close without saving" onClick={onClose} disabled={isSubmitting} />
        </header>

        <div className="flex-1 overflow-y-auto px-5 py-6 space-y-8">
          <Section title="Profile">
            <div className="grid gap-6 md:grid-cols-[auto,1fr] md:gap-8">
              <ImagePicker
                id="edit-doc-image"
                label="Photo"
                src={imagePreview}
                alt=""
                onError={initialsOnError(formData.name || doctor.name)}
                hint="JPG or PNG, up to 5 MB."
                error={errors.image}
                onFile={(file, message) => {
                  setErrors(prev => ({ ...prev, image: message || undefined }));
                  if (!file) return;
                  setImageFile(file);
                  setImagePreview(URL.createObjectURL(file));
                }}
              />
              <div className="grid gap-5 sm:grid-cols-2 min-w-0">
                <Field id={fieldId("name")} label="Full name" required error={errors.name} className="sm:col-span-2">
                  {p => <input {...p} ref={firstFieldRef} name="name" type="text" value={formData.name} onChange={handleInputChange} />}
                </Field>
                {text("degree", "Degree", { field: { required: true }, input: { placeholder: "e.g. MBBS, MD" } })}
                {text("experience", "Experience", { field: { required: true }, input: { placeholder: "e.g. 5 years" } })}
                <Field
                  id={fieldId("fees")}
                  label={`Consultation fee (${config.currency})`}
                  required
                  error={errors.fees}
                  hint={formData.fees !== "" && Number(formData.fees) >= 0 ? `Patients will see ${formatMoney(formData.fees)}` : undefined}
                  className="sm:col-span-2"
                >
                  {p => <input {...p} name="fees" type="number" min="0" step="0.01" inputMode="decimal" value={formData.fees} onChange={handleInputChange} />}
                </Field>
              </div>
            </div>
            <Field id={fieldId("about")} label="About" required error={errors.about}>
              {p => <textarea {...p} name="about" rows={4} value={formData.about} onChange={handleInputChange} placeholder="Background, focus areas and approach to care" />}
            </Field>
          </Section>

          <Section title="Department and specialities">
            <Field
              id={fieldId("departmentId")}
              label="Department"
              required
              error={errors.departmentId}
              hint={
                departmentsStatus === "loading"
                  ? "Loading departments..."
                  : departmentsStatus === "error"
                    ? "Departments could not be loaded. Close and reopen to try again."
                    : undefined
              }
            >
              {p => (
                <select {...p} name="departmentId" value={formData.departmentId} onChange={handleInputChange} disabled={departmentsStatus !== "ready"}>
                  <option value="">Select a department</option>
                  {departments.map(dept => (
                    <option key={dept._id} value={dept._id}>
                      {dept.name}
                    </option>
                  ))}
                </select>
              )}
            </Field>
            <ChipGroup
              id="edit-doc-spec"
              label="Specialities"
              options={specialityOptions}
              selected={selectedSpecialities}
              onToggle={toggleSpeciality}
              emptyText={
                formData.departmentId
                  ? departmentsStatus === "loading"
                    ? "Loading specialities..."
                    : "This department has no specialities yet."
                  : "Choose a department to see its specialities."
              }
            />
          </Section>

          <Section title="Working schedule" description={`Times are in the hospital's time zone (${config.timeZone}).`}>
            <div className="grid gap-5 sm:grid-cols-3">
              <Field id={fieldId("workingHours.start")} label="Start time" required error={errors["workingHours.start"]}>
                {p => <input {...p} type="time" name="workingHours.start" value={formData.workingHours.start} onChange={handleInputChange} />}
              </Field>
              <Field id={fieldId("workingHours.end")} label="End time" required error={errors["workingHours.end"]}>
                {p => <input {...p} type="time" name="workingHours.end" value={formData.workingHours.end} onChange={handleInputChange} />}
              </Field>
              <Field id={fieldId("slotDuration")} label="Appointment length (minutes)" required error={errors.slotDuration}>
                {p => <input {...p} type="number" name="slotDuration" min="5" step="5" inputMode="numeric" value={formData.slotDuration} onChange={handleInputChange} />}
              </Field>
            </div>
            <div id={fieldId("days")} tabIndex={-1} className="focus:outline-none">
              <ChipGroup
                id="edit-doc-days-group"
                label="Working days"
                required
                options={WEEK_DAYS}
                selected={formData.workingHours.days}
                onToggle={toggleDay}
                error={errors.days}
              />
            </div>
          </Section>

          <Section title="Address">
            <div className="grid gap-5 sm:grid-cols-2">
              {text("address.line1", "Address line 1", { input: { placeholder: "Street and number" } })}
              {text("address.line2", "Address line 2", { field: { optional: true }, input: { placeholder: "Apartment, suite, floor" } })}
              {text("address.city", "City")}
              {text("address.state", "State / province")}
              {text("address.zipCode", "Postal code")}
            </div>
          </Section>
        </div>

        <footer className="flex flex-col-reverse sm:flex-row sm:justify-end gap-3 border-t border-slate-700 px-5 py-4">
          <Button variant="secondary" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button type="submit" icon={FiSave} loading={isSubmitting} loadingText="Saving changes...">
            Save changes
          </Button>
        </footer>
      </form>
    </div>
  );
}
