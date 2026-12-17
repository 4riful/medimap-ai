import axios from "axios";
import { useCallback, useContext, useEffect, useState } from "react";
import { FiUserPlus } from "react-icons/fi";
import { Link } from "react-router-dom";
import { toast } from "react-toastify";
import { Button, Card, ChipGroup, ConfirmDialog, Field, FormRow, ImagePicker, PageHeader } from "../../components/manage/ui";
import config, { formatMoney } from "../../config";
import { AdminContext } from "../../context/AdminContext";

const backendUrl = config.backendUrl;
const WEEK_DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const emptyForm = {
  name: "",
  email: "",
  password: "",
  degree: "",
  experience: "",
  about: "",
  fees: "",
  addressLine1: "",
  addressLine2: "",
};

const AddDoctor = () => {
  const { aToken } = useContext(AdminContext);

  const [form, setForm] = useState(emptyForm);
  const [departments, setDepartments] = useState([]);
  const [departmentsStatus, setDepartmentsStatus] = useState("loading"); // loading | ready | error
  const [departmentId, setDepartmentId] = useState("");
  const [selectedSpecialities, setSelectedSpecialities] = useState([]);
  const [imageFile, setImageFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("17:00");
  const [selectedDays, setSelectedDays] = useState([]);
  const [slotDuration, setSlotDuration] = useState(30);
  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const closeClearDialog = useCallback(() => setConfirmClear(false), []);

  useEffect(() => {
    if (!aToken) return;
    const fetchDepartments = async () => {
      try {
        const res = await axios.get(`${backendUrl}/api/departments`, {
          headers: { Authorization: `Bearer ${aToken}` },
        });
        if (res.data.success) {
          setDepartments(res.data.departments);
          setDepartmentsStatus("ready");
        } else {
          toast.error(res.data.message);
          setDepartmentsStatus("error");
        }
      } catch {
        setDepartmentsStatus("error");
      }
    };
    fetchDepartments();
  }, [aToken]);

  const department = departments.find(d => d._id === departmentId);
  const specialityOptions = department ? [...department.specialities].sort() : [];

  const clearError = key => {
    if (errors[key]) setErrors(prev => ({ ...prev, [key]: undefined }));
  };

  const handleInputChange = e => {
    const { name, value } = e.target;
    setForm(prev => ({ ...prev, [name]: value }));
    clearError(name);
  };

  const toggle = (list, setList, value, errorKey) => {
    setList(list.includes(value) ? list.filter(v => v !== value) : [...list, value]);
    clearError(errorKey);
  };

  const validate = () => {
    const e = {};
    if (!imageFile) e.image = "Add a photo of the doctor.";
    if (!form.name.trim()) e.name = "Enter the doctor's full name.";
    if (!form.email.trim()) e.email = "Enter an email address.";
    else if (!EMAIL_RE.test(form.email.trim())) e.email = "Enter a valid email address, like name@hospital.org.";
    if (form.password.length < 8) e.password = "The password must be at least 8 characters.";
    if (!form.degree.trim()) e.degree = "Enter the doctor's degree.";
    if (!form.experience.trim()) e.experience = "Enter the years of experience.";
    if (form.fees === "" || Number(form.fees) < 0) e.fees = "Enter a fee of 0 or more.";
    if (!form.about.trim()) e.about = "Write a short introduction for patients.";
    if (!departmentId) e.departmentId = "Choose a department.";
    else if (selectedSpecialities.length === 0) e.specialities = "Choose at least one speciality.";
    if (!startTime) e.startTime = "Choose a start time.";
    if (!endTime) e.endTime = "Choose an end time.";
    else if (startTime && endTime <= startTime) e.endTime = "The end time must be after the start time.";
    if (selectedDays.length === 0) e.days = "Choose at least one working day.";
    if (!Number.isInteger(Number(slotDuration)) || Number(slotDuration) < 5)
      e.slotDuration = "Enter a whole number of minutes, 5 or more.";
    if (!form.addressLine1.trim()) e.addressLine1 = "Enter the first line of the address.";
    return e;
  };

  const resetForm = () => {
    setForm(emptyForm);
    setDepartmentId("");
    setSelectedSpecialities([]);
    setImageFile(null);
    setPreview(null);
    setStartTime("09:00");
    setEndTime("17:00");
    setSelectedDays([]);
    setSlotDuration(30);
    setErrors({});
  };

  const handleSubmit = async e => {
    e.preventDefault();
    const found = validate();
    setErrors(found);
    const firstKey = Object.keys(found)[0];
    if (firstKey) {
      const target = document.getElementById(`doc-${firstKey}`);
      target?.focus();
      target?.scrollIntoView({ behavior: "smooth", block: "center" });
      toast.error("Please fix the highlighted fields.");
      return;
    }
    setIsSubmitting(true);

    const formData = new FormData();
    formData.append("name", form.name);
    formData.append("email", form.email);
    formData.append("password", form.password);
    formData.append("degree", form.degree);
    formData.append("experience", form.experience);
    formData.append("about", form.about);
    formData.append("fees", form.fees);
    formData.append("address", JSON.stringify({ line1: form.addressLine1, line2: form.addressLine2 }));
    formData.append("departmentId", departmentId);
    // The backend parses the specialities from a JSON string
    formData.append("speciality", JSON.stringify(selectedSpecialities));
    formData.append("image", imageFile);
    formData.append("workingHours", JSON.stringify({ start: startTime, end: endTime, days: selectedDays }));
    formData.append("slotDuration", slotDuration);

    try {
      const res = await axios.post(`${backendUrl}/api/admin/add-doctor`, formData, {
        headers: { "Content-Type": "multipart/form-data", Authorization: `Bearer ${aToken}` },
      });
      if (res.data.success) {
        toast.success(res.data.message);
        resetForm();
      } else {
        toast.error(res.data.message);
      }
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not add the doctor. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const departmentHint =
    departmentsStatus === "loading"
      ? "Loading departments..."
      : departmentsStatus === "error"
        ? "Departments could not be loaded. Reload the page to try again."
        : undefined;

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        title="Add doctor"
        subtitle="Create a doctor account. They can sign in with this email and password."
        action={
          <Link
            to="/doctor-list"
            className="text-sm text-nord-accent hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-nord-accent rounded"
          >
            View all doctors
          </Link>
        }
      />

      <form onSubmit={handleSubmit} noValidate>
        <Card className="overflow-hidden divide-y divide-slate-700/70">
          <FormRow title="Profile" description="What patients see when they book.">
            <div className="grid gap-6 sm:grid-cols-[auto,1fr] sm:items-start">
                <ImagePicker
                  id="doc-image"
                  label="Photo"
                  required
                  size="w-24 h-24"
                  src={preview}
                  alt="Doctor photo preview"
                  hint="JPG or PNG, up to 5 MB."
                  error={errors.image}
                  onFile={(file, message) => {
                    setErrors(prev => ({ ...prev, image: message || undefined }));
                    if (!file) return;
                    setImageFile(file);
                    setPreview(URL.createObjectURL(file));
                  }}
                />
              <div className="grid gap-5 sm:grid-cols-2 min-w-0">
                <Field id="doc-name" label="Full name" required error={errors.name} className="sm:col-span-2">
                  {p => <input {...p} name="name" type="text" placeholder="e.g. Dr. Jane Smith" value={form.name} onChange={handleInputChange} />}
                </Field>
                <Field id="doc-degree" label="Degree" required error={errors.degree}>
                  {p => <input {...p} name="degree" type="text" placeholder="e.g. MBBS, MD" value={form.degree} onChange={handleInputChange} />}
                </Field>
                <Field id="doc-experience" label="Experience" required error={errors.experience}>
                  {p => <input {...p} name="experience" type="text" placeholder="e.g. 5 years" value={form.experience} onChange={handleInputChange} />}
                </Field>
                <Field
                  id="doc-fees"
                  label={`Consultation fee (${config.currency})`}
                  required
                  error={errors.fees}
                  hint={form.fees !== "" && Number(form.fees) >= 0 ? `Patients will see ${formatMoney(form.fees)}` : undefined}
                  className="sm:col-span-2"
                >
                  {p => (
                    <input {...p} name="fees" type="number" inputMode="decimal" min="0" step="0.01" placeholder="e.g. 50" value={form.fees} onChange={handleInputChange} />
                  )}
                </Field>
              </div>
            </div>
            <Field id="doc-about" label="About" required error={errors.about}>
              {p => (
                <textarea {...p} name="about" rows={4} placeholder="Background, focus areas and approach to care" value={form.about} onChange={handleInputChange} />
              )}
            </Field>
          </FormRow>

          <FormRow title="Sign-in details" description="The doctor uses these to log in to this dashboard.">
            <div className="grid gap-5 sm:grid-cols-2">
              <Field id="doc-email" label="Email" required error={errors.email}>
                {p => <input {...p} name="email" type="email" autoComplete="off" placeholder="name@hospital.org" value={form.email} onChange={handleInputChange} />}
              </Field>
              <Field id="doc-password" label="Password" required error={errors.password} hint="At least 8 characters.">
                {p => <input {...p} name="password" type="password" autoComplete="new-password" value={form.password} onChange={handleInputChange} />}
              </Field>
            </div>
          </FormRow>

          <FormRow title="Department" description="Where the doctor works and what they treat.">
            <Field id="doc-departmentId" label="Department" required error={errors.departmentId} hint={departmentHint}>
              {p => (
                <select
                  {...p}
                  value={departmentId}
                  disabled={departmentsStatus !== "ready"}
                  onChange={e => {
                    setDepartmentId(e.target.value);
                    setSelectedSpecialities([]);
                    clearError("departmentId");
                    clearError("specialities");
                  }}
                >
                  <option value="">Select a department</option>
                  {departments.map(dept => (
                    <option key={dept._id} value={dept._id}>
                      {dept.name}
                    </option>
                  ))}
                </select>
              )}
            </Field>
            <div id="doc-specialities" tabIndex={-1} className="focus:outline-none">
              <ChipGroup
                id="doc-spec"
                label="Specialities"
                required
                options={specialityOptions}
                selected={selectedSpecialities}
                onToggle={spec => toggle(selectedSpecialities, setSelectedSpecialities, spec, "specialities")}
                error={errors.specialities}
                emptyText={departmentId ? "This department has no specialities yet." : "Choose a department to see its specialities."}
              />
            </div>
          </FormRow>

          <FormRow title="Working schedule" description={`Times are in the hospital's time zone (${config.timeZone}).`}>
            <div className="grid gap-5 sm:grid-cols-3">
              <Field id="doc-startTime" label="Start time" required error={errors.startTime}>
                {p => (
                  <input {...p} type="time" value={startTime} onChange={e => { setStartTime(e.target.value); clearError("startTime"); clearError("endTime"); }} />
                )}
              </Field>
              <Field id="doc-endTime" label="End time" required error={errors.endTime}>
                {p => (
                  <input {...p} type="time" value={endTime} onChange={e => { setEndTime(e.target.value); clearError("endTime"); }} />
                )}
              </Field>
              <Field id="doc-slotDuration" label="Appointment length (minutes)" required error={errors.slotDuration}>
                {p => (
                  <input {...p} type="number" min="5" step="5" inputMode="numeric" value={slotDuration} onChange={e => { setSlotDuration(e.target.value); clearError("slotDuration"); }} />
                )}
              </Field>
            </div>
            <div id="doc-days" tabIndex={-1} className="focus:outline-none">
              <ChipGroup
                id="doc-days-group"
                label="Working days"
                required
                options={WEEK_DAYS}
                selected={selectedDays}
                onToggle={day => toggle(selectedDays, setSelectedDays, day, "days")}
                error={errors.days}
              />
            </div>
          </FormRow>

          <FormRow title="Address">
            <div className="grid gap-5 sm:grid-cols-2">
              <Field id="doc-addressLine1" label="Address line 1" required error={errors.addressLine1}>
                {p => <input {...p} name="addressLine1" type="text" placeholder="Street and number" value={form.addressLine1} onChange={handleInputChange} />}
              </Field>
              <Field id="doc-addressLine2" label="Address line 2" optional>
                {p => <input {...p} name="addressLine2" type="text" placeholder="City, building, floor" value={form.addressLine2} onChange={handleInputChange} />}
              </Field>
            </div>
          </FormRow>

          <div className="flex flex-col-reverse gap-3 bg-slate-900/40 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-8">
            <p className="text-xs text-slate-400">
              Fields marked <span className="text-red-400">*</span> are required.
            </p>
            <div className="flex gap-3">
            <Button
              variant="secondary"
              className="flex-1 sm:flex-none"
              onClick={() => {
                const touched =
                  imageFile || departmentId || selectedDays.length > 0 || Object.values(form).some(v => String(v).trim());
                if (touched) setConfirmClear(true);
                else resetForm();
              }}
              disabled={isSubmitting}
            >
              Clear form
            </Button>
            <Button type="submit" className="flex-1 sm:flex-none" icon={FiUserPlus} loading={isSubmitting} loadingText="Adding doctor...">
              Add doctor
            </Button>
            </div>
          </div>
        </Card>
      </form>

      <ConfirmDialog
        open={confirmClear}
        title="Clear the form?"
        message="Everything you have entered for this doctor will be removed. Nothing has been saved yet."
        confirmLabel="Clear form"
        onConfirm={() => {
          resetForm();
          setConfirmClear(false);
        }}
        onCancel={closeClearDialog}
      />
    </div>
  );
};

export default AddDoctor;
