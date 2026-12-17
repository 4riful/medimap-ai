/* eslint-disable react/prop-types -- prop-types is not a dependency of this project */
import axios from "axios";
import { AnimatePresence, motion } from "framer-motion";
import { useCallback, useContext, useEffect, useRef, useState } from "react";
import { FiCheck, FiEdit2, FiLayers, FiPlus, FiTrash2, FiX } from "react-icons/fi";
import { toast } from "react-toastify";
import {
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Field,
  IconButton,
  ImagePicker,
  LoadingState,
  PageHeader,
} from "../../components/manage/ui";
import config from "../../config";
import { AdminContext } from "../../context/AdminContext";
import { initialsOnError, personImage } from "../../utils/images";

const backendUrl = config.backendUrl;

const emptyForm = { name: "", specialities: "", description: "" };

const parseSpecialities = text =>
  text
    .split(",")
    .map(s => s.trim())
    .filter(Boolean);

function DepartmentIcon({ dept, size = "w-14 h-14" }) {
  if (!dept.icon) {
    return (
      <div className={`${size} flex-shrink-0 rounded-full bg-indigo-500/15 border border-indigo-400/40 flex items-center justify-center`}>
        <FiLayers className="text-indigo-300" size={22} aria-hidden="true" />
      </div>
    );
  }
  return (
    <img
      src={personImage(dept.icon, dept.name, backendUrl)}
      onError={initialsOnError(dept.name)}
      alt=""
      className={`${size} flex-shrink-0 object-cover rounded-full border border-slate-600`}
    />
  );
}

export default function Departments() {
  const { aToken: token } = useContext(AdminContext);

  const [departments, setDepartments] = useState([]);
  const [status, setStatus] = useState("loading"); // loading | ready | error

  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [errors, setErrors] = useState({});
  const [iconFile, setIconFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [pendingDelete, setPendingDelete] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const formRef = useRef(null);
  const nameRef = useRef(null);

  const fetchDepartments = useCallback(async () => {
    setStatus(prev => (prev === "ready" ? prev : "loading"));
    try {
      const res = await axios.get(`${backendUrl}/api/departments`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.data.success) {
        setDepartments(res.data.departments);
        setStatus("ready");
      } else {
        toast.error(res.data.message);
        setStatus("error");
      }
    } catch {
      setStatus("error");
    }
  }, [token]);

  useEffect(() => {
    fetchDepartments();
  }, [fetchDepartments]);

  const openForm = () => {
    setShowForm(true);
    setTimeout(() => {
      formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      nameRef.current?.focus({ preventScroll: true });
    }, 100);
  };

  const closeForm = () => {
    setShowForm(false);
    setForm(emptyForm);
    setErrors({});
    setIconFile(null);
    setPreview(null);
    setEditId(null);
  };

  const startAdd = () => {
    closeForm();
    openForm();
  };

  const startEdit = dept => {
    setEditId(dept._id);
    setForm({
      name: dept.name,
      specialities: dept.specialities.join(", "),
      description: dept.description || "",
    });
    setErrors({});
    setIconFile(null);
    setPreview(dept.icon ? personImage(dept.icon, dept.name, backendUrl) : null);
    openForm();
  };

  const updateField = e => {
    const { name, value } = e.target;
    setForm(prev => ({ ...prev, [name]: value }));
    if (errors[name]) setErrors(prev => ({ ...prev, [name]: undefined }));
  };

  const validate = () => {
    const next = {};
    if (!form.name.trim()) next.name = "Enter a department name.";
    if (parseSpecialities(form.specialities).length === 0) next.specialities = "Add at least one speciality.";
    return next;
  };

  const handleSubmit = async e => {
    e.preventDefault();
    const found = validate();
    setErrors(found);
    if (Object.keys(found).length) {
      document.getElementById(`dept-${Object.keys(found)[0]}`)?.focus();
      return;
    }
    setIsSubmitting(true);
    try {
      const formData = new FormData();
      formData.append("name", form.name.trim());
      formData.append("specialities", JSON.stringify(parseSpecialities(form.specialities)));
      formData.append("description", form.description.trim());
      if (iconFile) formData.append("icon", iconFile);

      const res = await axios({
        method: editId ? "put" : "post",
        url: editId ? `${backendUrl}/api/departments/${editId}` : `${backendUrl}/api/departments`,
        data: formData,
        headers: { "Content-Type": "multipart/form-data", Authorization: `Bearer ${token}` },
      });

      if (res.data.success) {
        toast.success(res.data.message || (editId ? "Department updated" : "Department added"));
        closeForm();
        fetchDepartments();
      } else {
        toast.error(res.data.message || "Could not save the department");
      }
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not save the department");
    } finally {
      setIsSubmitting(false);
    }
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    setIsDeleting(true);
    try {
      const res = await axios.delete(`${backendUrl}/api/departments/${pendingDelete._id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.data.success) {
        toast.success(res.data.message || "Department deleted");
        if (editId === pendingDelete._id) closeForm();
        fetchDepartments();
      } else {
        toast.error(res.data.message || "Could not delete the department");
      }
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not delete the department");
    } finally {
      setIsDeleting(false);
      setPendingDelete(null);
    }
  };

  const cancelDelete = useCallback(() => setPendingDelete(null), []);

  return (
    <div className="max-w-7xl mx-auto md:p-2">
      <PageHeader
        title="Departments"
        subtitle="Manage hospital departments and the specialities they cover."
        action={
          showForm ? (
            <Button variant="secondary" icon={FiX} onClick={closeForm}>
              Close form
            </Button>
          ) : (
            <Button icon={FiPlus} onClick={startAdd}>
              Add department
            </Button>
          )
        }
      />

      <AnimatePresence initial={false}>
        {showForm && (
          <motion.div
            ref={formRef}
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.25 }}
            className="overflow-hidden scroll-mt-4"
          >
            <Card className="p-5 md:p-8 mb-8">
              <h2 className="text-xl font-semibold text-nord-light mb-6">
                {editId ? `Edit ${form.name || "department"}` : "New department"}
              </h2>
              <form onSubmit={handleSubmit} noValidate className="grid gap-6 md:grid-cols-[auto,1fr] md:gap-10">
                <ImagePicker
                  id="dept-icon"
                  label="Icon"
                  src={preview}
                  alt="Department icon preview"
                  hint="Optional. JPG or PNG, up to 5 MB."
                  error={errors.icon}
                  onFile={(file, message) => {
                    setErrors(prev => ({ ...prev, icon: message || undefined }));
                    if (!file) return;
                    setIconFile(file);
                    setPreview(URL.createObjectURL(file));
                  }}
                />

                <div className="space-y-5 min-w-0">
                  <div className="grid gap-5 md:grid-cols-2">
                    <Field id="dept-name" label="Department name" required error={errors.name}>
                      {p => (
                        <input
                          {...p}
                          ref={nameRef}
                          name="name"
                          type="text"
                          placeholder="e.g. Cardiology"
                          value={form.name}
                          onChange={updateField}
                        />
                      )}
                    </Field>
                    <Field
                      id="dept-specialities"
                      label="Specialities"
                      required
                      error={errors.specialities}
                      hint="Separate with commas, e.g. Heart failure, Arrhythmia"
                    >
                      {p => (
                        <input
                          {...p}
                          name="specialities"
                          type="text"
                          placeholder="Heart failure, Arrhythmia"
                          value={form.specialities}
                          onChange={updateField}
                        />
                      )}
                    </Field>
                  </div>

                  <Field id="dept-description" label="Description" optional>
                    {p => (
                      <textarea
                        {...p}
                        name="description"
                        rows={3}
                        placeholder="What does this department treat?"
                        value={form.description}
                        onChange={updateField}
                      />
                    )}
                  </Field>

                  <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-3 pt-2">
                    <Button variant="secondary" onClick={closeForm} disabled={isSubmitting}>
                      Cancel
                    </Button>
                    <Button
                      type="submit"
                      icon={FiCheck}
                      loading={isSubmitting}
                      loadingText={editId ? "Saving changes..." : "Adding department..."}
                    >
                      {editId ? "Save changes" : "Add department"}
                    </Button>
                  </div>
                </div>
              </form>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>

      {status === "loading" && <LoadingState label="Loading departments..." />}

      {status === "error" && (
        <ErrorState
          title="Couldn't load departments"
          message="Check your connection and try again."
          onRetry={fetchDepartments}
        />
      )}

      {status === "ready" && departments.length === 0 && (
        <EmptyState
          icon={FiLayers}
          title="No departments yet"
          message="Departments group your doctors and power the symptom checker's suggestions."
          action={
            !showForm && (
              <Button icon={FiPlus} onClick={startAdd}>
                Add the first department
              </Button>
            )
          }
        />
      )}

      {status === "ready" && departments.length > 0 && (
        <ul className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4 md:gap-6">
          {departments.map(dept => (
            <Card
              as="li"
              key={dept._id}
              className={`p-5 flex flex-col transition-colors ${
                editId === dept._id ? "border-indigo-400" : "hover:border-slate-600"
              }`}
            >
              <div className="flex items-start gap-4">
                <DepartmentIcon dept={dept} />
                <div className="min-w-0 flex-1">
                  <h2 className="text-lg font-semibold text-nord-light break-words">{dept.name}</h2>
                  <p className="text-sm text-slate-400">
                    {dept.specialities.length} {dept.specialities.length === 1 ? "speciality" : "specialities"}
                  </p>
                </div>
                <div className="flex gap-2 flex-shrink-0">
                  <IconButton icon={FiEdit2} tone="edit" label={`Edit ${dept.name}`} onClick={() => startEdit(dept)} />
                  <IconButton
                    icon={FiTrash2}
                    tone="danger"
                    label={`Delete ${dept.name}`}
                    onClick={() => setPendingDelete(dept)}
                  />
                </div>
              </div>

              {dept.description && <p className="mt-4 text-sm text-slate-300 line-clamp-2">{dept.description}</p>}

              {dept.specialities.length > 0 && (
                <ul className="mt-4 flex flex-wrap gap-1.5" aria-label={`${dept.name} specialities`}>
                  {dept.specialities.map(spec => (
                    <li key={spec} className="bg-indigo-500/15 text-indigo-200 text-xs px-2.5 py-1 rounded-full">
                      {spec}
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          ))}
        </ul>
      )}

      <ConfirmDialog
        open={!!pendingDelete}
        title={`Delete ${pendingDelete?.name ?? "department"}?`}
        message={
          <>
            The department and its specialities will be removed. Doctors assigned to it will no longer show a
            department until you edit them. This can&apos;t be undone.
          </>
        }
        confirmLabel="Delete department"
        busy={isDeleting}
        onConfirm={confirmDelete}
        onCancel={cancelDelete}
      />
    </div>
  );
}
