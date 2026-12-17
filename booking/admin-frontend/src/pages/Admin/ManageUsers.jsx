/* eslint-disable react/prop-types -- prop-types is not a dependency of this project */
import axios from "axios";
import { AnimatePresence, motion } from "framer-motion";
import { useCallback, useContext, useEffect, useRef, useState } from "react";
import { FiEdit2, FiPlus, FiSave, FiTrash2, FiUsers, FiX } from "react-icons/fi";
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
  Section,
} from "../../components/manage/ui";
import config from "../../config";
import { AdminContext } from "../../context/AdminContext";
import { initialsOnError, personImage } from "../../utils/images";

const backendUrl = config.backendUrl;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const BLOOD_TYPES = ["O+", "O-", "A+", "A-", "B+", "B-", "AB+", "AB-"];

const emptyForm = {
  name: "",
  email: "",
  password: "",
  phone: "",
  addressLine1: "",
  addressLine2: "",
  gender: "",
  dob: "",
  bloodtype: "",
};

function UserAvatar({ user, size = "w-9 h-9" }) {
  return (
    <img
      src={personImage(user.image, user.name, backendUrl)}
      onError={initialsOnError(user.name)}
      alt=""
      className={`${size} flex-shrink-0 rounded-full object-cover border border-slate-600`}
    />
  );
}

const Muted = ({ children }) => <span className="text-slate-500">{children}</span>;

const ManageUsers = () => {
  const { aToken } = useContext(AdminContext);

  const [users, setUsers] = useState([]);
  const [status, setStatus] = useState("loading"); // loading | ready | error

  const [showForm, setShowForm] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [errors, setErrors] = useState({});
  const [imageFile, setImageFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [pendingDelete, setPendingDelete] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const formRef = useRef(null);
  const nameRef = useRef(null);

  const fetchUsers = useCallback(async () => {
    setStatus(prev => (prev === "ready" ? prev : "loading"));
    try {
      const res = await axios.get(`${backendUrl}/api/admin/users`, {
        headers: { Authorization: `Bearer ${aToken}` },
      });
      if (res.data.success) {
        setUsers(res.data.users || []);
        setStatus("ready");
      } else {
        toast.error(res.data.message);
        setStatus("error");
      }
    } catch {
      setStatus("error");
    }
  }, [aToken]);

  useEffect(() => {
    if (aToken) fetchUsers();
  }, [aToken, fetchUsers]);

  // Free the object URL of a picked image
  useEffect(
    () => () => {
      if (preview?.startsWith("blob:")) URL.revokeObjectURL(preview);
    },
    [preview]
  );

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
    setImageFile(null);
    setPreview(null);
    setEditingUser(null);
  };

  const startAdd = () => {
    closeForm();
    openForm();
  };

  const startEdit = user => {
    setEditingUser(user);
    setForm({
      name: user.name || "",
      email: user.email || "",
      password: "", // left blank = unchanged
      phone: user.phone || "",
      addressLine1: user.address?.line1 || "",
      addressLine2: user.address?.line2 || "",
      gender: user.gender || "",
      dob: user.dob ? new Date(user.dob).toISOString().split("T")[0] : "",
      bloodtype: user.bloodtype || "",
    });
    setErrors({});
    setImageFile(null);
    setPreview(personImage(user.image, user.name, backendUrl));
    openForm();
  };

  const handleInputChange = e => {
    const { name, value } = e.target;
    setForm(prev => ({ ...prev, [name]: value }));
    if (errors[name]) setErrors(prev => ({ ...prev, [name]: undefined }));
  };

  const validate = () => {
    const e = {};
    if (!form.name.trim()) e.name = "Enter the user's name.";
    if (!form.email.trim()) e.email = "Enter an email address.";
    else if (!EMAIL_RE.test(form.email.trim())) e.email = "Enter a valid email address, like name@example.org.";
    if (!editingUser && !form.password) e.password = "Set a password for the new account.";
    else if (form.password && form.password.length < 8) e.password = "The password must be at least 8 characters.";
    return e;
  };

  const handleSubmit = async e => {
    e.preventDefault();
    const found = validate();
    setErrors(found);
    const firstKey = Object.keys(found)[0];
    if (firstKey) {
      document.getElementById(`user-${firstKey}`)?.focus();
      return;
    }
    setIsSubmitting(true);
    try {
      const formData = new FormData();
      formData.append("name", form.name);
      formData.append("email", form.email);
      if (form.password) formData.append("password", form.password);
      formData.append("phone", form.phone);
      formData.append("address", JSON.stringify({ line1: form.addressLine1, line2: form.addressLine2 }));
      formData.append("gender", form.gender);
      formData.append("dob", form.dob);
      formData.append("bloodtype", form.bloodtype);
      if (imageFile) formData.append("image", imageFile);

      const request = { headers: { "Content-Type": "multipart/form-data", Authorization: `Bearer ${aToken}` } };
      const res = editingUser
        ? await axios.put(`${backendUrl}/api/admin/users/${editingUser._id}`, formData, request)
        : await axios.post(`${backendUrl}/api/admin/users`, formData, request);

      if (res.data.success) {
        toast.success(res.data.message);
        closeForm();
        fetchUsers();
      } else {
        toast.error(res.data.message);
      }
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not save the user. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const cancelDelete = useCallback(() => setPendingDelete(null), []);
  const confirmDelete = async () => {
    if (!pendingDelete) return;
    setIsDeleting(true);
    try {
      const res = await axios.delete(`${backendUrl}/api/admin/users/${pendingDelete._id}`, {
        headers: { Authorization: `Bearer ${aToken}` },
      });
      if (res.data.success) {
        toast.success(res.data.message);
        if (editingUser?._id === pendingDelete._id) closeForm();
        fetchUsers();
      } else {
        toast.error(res.data.message);
      }
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not delete the user");
    } finally {
      setIsDeleting(false);
      setPendingDelete(null);
    }
  };

  const actions = user => (
    <div className="flex justify-end gap-2">
      <IconButton icon={FiEdit2} tone="edit" label={`Edit ${user.name}`} onClick={() => startEdit(user)} />
      <IconButton icon={FiTrash2} tone="danger" label={`Delete ${user.name}`} onClick={() => setPendingDelete(user)} />
    </div>
  );

  return (
    <div className="max-w-6xl mx-auto md:p-2">
      <PageHeader
        title="Users"
        subtitle="Patient accounts that can sign in and book appointments."
        action={
          showForm ? (
            <Button variant="secondary" icon={FiX} onClick={closeForm}>
              Close form
            </Button>
          ) : (
            <Button icon={FiPlus} onClick={startAdd}>
              Add user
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
            <Card as="form" onSubmit={handleSubmit} noValidate autoComplete="off" className="p-5 md:p-8 mb-8 space-y-8">
              <div>
                <h2 className="text-xl font-semibold text-nord-light">
                  {editingUser ? `Edit ${editingUser.name}` : "New user"}
                </h2>
                <p className="mt-1 text-xs text-slate-400">
                  Fields marked <span className="text-red-400">*</span> are required.
                </p>
              </div>

              <div className="grid gap-6 md:grid-cols-[auto,1fr] md:gap-10">
                <ImagePicker
                  id="user-image"
                  label="Photo"
                  src={preview}
                  alt=""
                  onError={initialsOnError(form.name)}
                  hint="Optional. JPG or PNG, up to 5 MB."
                  error={errors.image}
                  onFile={(file, message) => {
                    setErrors(prev => ({ ...prev, image: message || undefined }));
                    if (!file) return;
                    setImageFile(file);
                    setPreview(URL.createObjectURL(file));
                  }}
                />

                <div className="space-y-8 min-w-0">
                  <Section title="Account">
                    <div className="grid gap-5 sm:grid-cols-2">
                      <Field id="user-name" label="Full name" required error={errors.name}>
                        {p => <input {...p} ref={nameRef} name="name" type="text" autoComplete="off" value={form.name} onChange={handleInputChange} />}
                      </Field>
                      <Field id="user-email" label="Email" required error={errors.email}>
                        {p => <input {...p} name="email" type="email" autoComplete="off" value={form.email} onChange={handleInputChange} />}
                      </Field>
                      <Field
                        id="user-password"
                        label={editingUser ? "New password" : "Password"}
                        required={!editingUser}
                        optional={!!editingUser}
                        error={errors.password}
                        hint={editingUser ? "Leave blank to keep the current password." : "At least 8 characters."}
                      >
                        {p => <input {...p} name="password" type="password" autoComplete="new-password" value={form.password} onChange={handleInputChange} />}
                      </Field>
                      <Field id="user-phone" label="Phone" optional>
                        {p => <input {...p} name="phone" type="tel" autoComplete="off" value={form.phone} onChange={handleInputChange} />}
                      </Field>
                    </div>
                  </Section>

                  <Section title="Personal details">
                    <div className="grid gap-5 sm:grid-cols-3">
                      <Field id="user-gender" label="Gender" optional>
                        {p => (
                          <select {...p} name="gender" value={form.gender} onChange={handleInputChange}>
                            <option value="">Not specified</option>
                            <option value="Male">Male</option>
                            <option value="Female">Female</option>
                            <option value="Other">Other</option>
                          </select>
                        )}
                      </Field>
                      <Field id="user-dob" label="Date of birth" optional>
                        {p => <input {...p} name="dob" type="date" value={form.dob} onChange={handleInputChange} />}
                      </Field>
                      <Field id="user-bloodtype" label="Blood type" optional>
                        {p => (
                          <select {...p} name="bloodtype" value={form.bloodtype} onChange={handleInputChange}>
                            <option value="">Not specified</option>
                            {BLOOD_TYPES.map(type => (
                              <option key={type} value={type}>
                                {type}
                              </option>
                            ))}
                          </select>
                        )}
                      </Field>
                    </div>
                  </Section>

                  <Section title="Address">
                    <div className="grid gap-5 sm:grid-cols-2">
                      <Field id="user-addressLine1" label="Address line 1" optional>
                        {p => <input {...p} name="addressLine1" type="text" autoComplete="off" value={form.addressLine1} onChange={handleInputChange} />}
                      </Field>
                      <Field id="user-addressLine2" label="Address line 2" optional>
                        {p => <input {...p} name="addressLine2" type="text" autoComplete="off" value={form.addressLine2} onChange={handleInputChange} />}
                      </Field>
                    </div>
                  </Section>
                </div>
              </div>

              <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-3 border-t border-slate-700 pt-6">
                <Button variant="secondary" onClick={closeForm} disabled={isSubmitting}>
                  Cancel
                </Button>
                <Button
                  type="submit"
                  icon={FiSave}
                  loading={isSubmitting}
                  loadingText={editingUser ? "Saving changes..." : "Creating user..."}
                >
                  {editingUser ? "Save changes" : "Create user"}
                </Button>
              </div>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>

      {status === "loading" && <LoadingState label="Loading users..." />}

      {status === "error" && (
        <ErrorState title="Couldn't load users" message="Check your connection and try again." onRetry={fetchUsers} />
      )}

      {status === "ready" && users.length === 0 && (
        <EmptyState
          icon={FiUsers}
          title="No users yet"
          message="Patients appear here when they register on the booking site, or you can add one."
          action={
            !showForm && (
              <Button icon={FiPlus} onClick={startAdd}>
                Add user
              </Button>
            )
          }
        />
      )}

      {status === "ready" && users.length > 0 && (
        <>
          {/* Phones: one card per user */}
          <ul className="md:hidden space-y-3">
            {users.map(user => (
              <Card as="li" key={user._id} className="p-4">
                <div className="flex items-center gap-3">
                  <UserAvatar user={user} size="w-11 h-11" />
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-nord-light truncate">{user.name}</p>
                    <p className="text-sm text-slate-400 truncate">{user.email}</p>
                    <p className="text-sm text-slate-400">{user.phone || <Muted>No phone</Muted>}</p>
                  </div>
                </div>
                <div className="mt-3 border-t border-slate-700 pt-3">{actions(user)}</div>
              </Card>
            ))}
          </ul>

          {/* Tablets and up: table */}
          <Card className="hidden md:block overflow-hidden">
            <table className="min-w-full text-sm">
              <caption className="sr-only">Users</caption>
              <thead className="bg-slate-900/50 text-left text-xs uppercase tracking-wider text-slate-400">
                <tr>
                  <th scope="col" className="px-5 py-3 font-medium">Name</th>
                  <th scope="col" className="px-5 py-3 font-medium">Email</th>
                  <th scope="col" className="px-5 py-3 font-medium">Phone</th>
                  <th scope="col" className="px-5 py-3 font-medium text-right">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-700">
                {users.map(user => (
                  <tr
                    key={user._id}
                    className={editingUser?._id === user._id ? "bg-indigo-500/10" : "hover:bg-slate-700/40"}
                  >
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        <UserAvatar user={user} />
                        <span className="font-medium text-nord-light">{user.name}</span>
                      </div>
                    </td>
                    <td className="px-5 py-3 text-slate-300 break-all">{user.email}</td>
                    <td className="px-5 py-3 text-slate-300">{user.phone || <Muted>Not provided</Muted>}</td>
                    <td className="px-5 py-3">{actions(user)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </>
      )}

      <ConfirmDialog
        open={!!pendingDelete}
        title={`Delete ${pendingDelete?.name ?? "this user"}?`}
        message={
          <>
            The account for <span className="font-medium text-nord-light">{pendingDelete?.email}</span> will be
            removed and they won&apos;t be able to sign in. This can&apos;t be undone.
          </>
        }
        confirmLabel="Delete user"
        busy={isDeleting}
        onConfirm={confirmDelete}
        onCancel={cancelDelete}
      />
    </div>
  );
};

export default ManageUsers;
