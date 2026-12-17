import axios from 'axios';
import { useContext, useEffect, useState } from 'react';
import { FiSend } from 'react-icons/fi';
import { toast } from 'react-toastify';
import { apiErrorMessage } from '../../components/shell/apiError';
import { AdminContext } from '../../context/AdminContext';

const NotifyDoctor = () => {
  const [departments, setDepartments] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [selectedDept, setSelectedDept] = useState('');
  const [selectedDoctor, setSelectedDoctor] = useState('');
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [deptStatus, setDeptStatus] = useState('loading'); // loading | ready | error
  const [doctorsLoading, setDoctorsLoading] = useState(false);
  const [deptReload, setDeptReload] = useState(0);
  const [deptError, setDeptError] = useState('');

  const { aToken, backendUrl } = useContext(AdminContext);

  useEffect(() => {
    const fetchDepartments = async () => {
      setDeptStatus('loading');
      setDeptError('');
      try {
        const res = await axios.get(`${backendUrl}/api/departments`, {
          headers: { Authorization: `Bearer ${aToken}` }
        });
        const list = res.data.departments || res.data;
        setDepartments(Array.isArray(list) ? list : []);
        setDeptStatus('ready');
      } catch (error) {
        setDeptStatus('error');
        setDeptError(apiErrorMessage(error, "Couldn't load departments."));
      }
    };
    fetchDepartments();
  }, [aToken, backendUrl, deptReload]);

  useEffect(() => {
    if (selectedDept) {
      const fetchDoctors = async () => {
        setDoctorsLoading(true);
        setSelectedDoctor('');
        try {
          const res = await axios.get(`${backendUrl}/api/departments/doctor-by-department/${selectedDept}`, {
            headers: { Authorization: `Bearer ${aToken}` }
          });
          const list = res.data.doctors || res.data;
          setDoctors(Array.isArray(list) ? list : []);
        } catch (error) {
          setDoctors([]);
          toast.error(apiErrorMessage(error, "Couldn't load the doctors in this department."));
        } finally {
          setDoctorsLoading(false);
        }
      };
      fetchDoctors();
    } else {
      setDoctors([]);
      setSelectedDoctor('');
    }
  }, [selectedDept, aToken, backendUrl]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedDept || !selectedDoctor || !title || !message) {
      toast.error("Please fill in all fields");
      return;
    }
    setSubmitting(true);
    try {
      const payload = {
        recipient: selectedDoctor,
        recipientType: "Doctor",
        senderType: "Admin",
        title,
        message
      };
      const res = await axios.post(`${backendUrl}/api/notifications`, payload, {
        headers: { Authorization: `Bearer ${aToken}` }
      });
      if (res.data?.success === false) {
        toast.error(res.data.message || "Failed to send notification");
      } else {
        toast.success("Notification sent successfully");
        setSelectedDept('');
        setDoctors([]);
        setSelectedDoctor('');
        setTitle('');
        setMessage('');
      }
    } catch (error) {
      toast.error(apiErrorMessage(error, "Failed to send notification"));
    } finally {
      setSubmitting(false);
    }
  };

  const fieldClass =
    'w-full rounded-lg border border-slate-600 bg-slate-900/60 p-3 text-slate-100 placeholder-slate-500 transition-colors focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-400/40 disabled:cursor-not-allowed disabled:opacity-60';
  const chevron = (
    <span className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-3" aria-hidden="true">
      <svg className="h-4 w-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
      </svg>
    </span>
  );
  const specialityText = (doc) => (Array.isArray(doc.speciality) ? doc.speciality.join(', ') : doc.speciality);

  return (
    <div className="mx-auto max-w-3xl">
      <header className="mb-6">
        <h1 className="text-2xl font-semibold text-nord-light sm:text-3xl">Notify Doctor</h1>
        <p className="mt-1 text-sm text-slate-400">
          Send a message to one doctor. It appears in their notifications when they sign in.
        </p>
      </header>

      <form
        onSubmit={handleSubmit}
        aria-busy={submitting}
        className="space-y-6 rounded-xl border border-slate-700/60 bg-slate-800 p-5 shadow-lg sm:p-8"
      >
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
          {/* Department Selection */}
          <div>
            <label htmlFor="department" className="mb-1.5 block text-sm font-medium text-slate-300">
              Department
            </label>
            <div className="relative">
              <select
                id="department"
                value={selectedDept}
                onChange={(e) => setSelectedDept(e.target.value)}
                className={`${fieldClass} appearance-none pr-10`}
                disabled={deptStatus !== 'ready' || departments.length === 0}
                required
              >
                <option value="">
                  {deptStatus === 'loading'
                    ? 'Loading departments…'
                    : deptStatus === 'error'
                      ? 'Departments unavailable'
                      : departments.length === 0
                        ? 'No departments yet'
                        : 'Select a department'}
                </option>
                {departments.map((dept) => (
                  <option key={dept._id} value={dept._id}>
                    {dept.name}
                  </option>
                ))}
              </select>
              {chevron}
            </div>
            {deptStatus === 'error' && (
              <p className="mt-2 text-sm text-red-300" role="alert">
                {deptError}{' '}
                <button
                  type="button"
                  onClick={() => setDeptReload((n) => n + 1)}
                  className="font-medium text-indigo-300 underline underline-offset-2 hover:text-indigo-200"
                >
                  Try again
                </button>
              </p>
            )}
          </div>

          {/* Doctor Selection */}
          <div>
            <label htmlFor="doctor" className="mb-1.5 block text-sm font-medium text-slate-300">
              Doctor
            </label>
            <div className="relative">
              <select
                id="doctor"
                value={selectedDoctor}
                onChange={(e) => setSelectedDoctor(e.target.value)}
                className={`${fieldClass} appearance-none pr-10`}
                disabled={!selectedDept || doctorsLoading || doctors.length === 0}
                required
              >
                <option value="">
                  {!selectedDept
                    ? 'Choose a department first'
                    : doctorsLoading
                      ? 'Loading doctors…'
                      : doctors.length === 0
                        ? 'No doctors in this department'
                        : 'Select a doctor'}
                </option>
                {doctors.map((doc) => (
                  <option key={doc._id} value={doc._id}>
                    {doc.name}
                    {specialityText(doc) ? ` (${specialityText(doc)})` : ''}
                  </option>
                ))}
              </select>
              {chevron}
            </div>
          </div>
        </div>

        {/* Notification Title */}
        <div>
          <label htmlFor="title" className="mb-1.5 block text-sm font-medium text-slate-300">
            Title
          </label>
          <input
            id="title"
            type="text"
            placeholder="e.g. Schedule change next week"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className={fieldClass}
            maxLength={120}
            required
          />
        </div>

        {/* Notification Message */}
        <div>
          <label htmlFor="message" className="mb-1.5 block text-sm font-medium text-slate-300">
            Message
          </label>
          <textarea
            id="message"
            placeholder="Write the message the doctor will see"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            className={`${fieldClass} min-h-[140px] resize-y`}
            rows="5"
            required
          ></textarea>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-5 py-3 font-medium text-white transition-colors hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
          >
            {submitting ? (
              <>
                <svg className="h-5 w-5 animate-spin" viewBox="0 0 24 24" aria-hidden="true">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                </svg>
                <span>Sending…</span>
              </>
            ) : (
              <>
                <FiSend size={18} aria-hidden="true" />
                <span>Send notification</span>
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
};

export default NotifyDoctor;
