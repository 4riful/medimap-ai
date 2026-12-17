import { useCallback, useContext, useEffect, useState } from 'react';
import { FiCalendar, FiCheck, FiX } from 'react-icons/fi';
import { config, formatMoney } from '../../config';
import { formatSlotDate, formatSlotTime } from '../../components/doctor/format';
import { buttonStyles } from '../../components/doctor/styles';
import { Card, EmptyState, ErrorState, LoadingState, PageHeader, StatusBadge } from '../../components/doctor/ui';
import { DoctorContext } from '../../context/DoctorContext';
import { initialsOnError, personImage } from '../../utils/images';

const DoctorAppointments = () => {
  const { appointments, getAppointments, cancelAppointment, completeAppointment } = useContext(DoctorContext);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  // { id, action } of the appointment whose button was just pressed
  const [pending, setPending] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(false);
    // The context shows its own error toast; it may also return false when the request fails
    const result = await getAppointments();
    setError(result === false);
    setLoading(false);
  }, [getAppointments]);

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const runAction = async (appointmentId, action) => {
    setPending({ id: appointmentId, action });
    try {
      if (action === 'cancel') await cancelAppointment(appointmentId);
      else await completeAppointment(appointmentId);
    } finally {
      setPending(null);
    }
  };

  const handleCancel = (appointmentId, patientName) => {
    if (window.confirm(`Cancel the appointment with ${patientName}? The patient will see it as cancelled.`)) {
      runAction(appointmentId, 'cancel');
    }
  };

  const handleComplete = (appointmentId, patientName) => {
    if (window.confirm(`Mark the appointment with ${patientName} as completed?`)) {
      runAction(appointmentId, 'complete');
    }
  };

  const list = appointments || [];
  const upcoming = list.filter(a => a.status === 'booked').length;

  const renderActions = (appt, patientName) => {
    if (appt.status !== 'booked') return <span className="text-sm text-slate-500">No actions</span>;
    const busy = pending?.id === appt._id;
    return (
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => handleComplete(appt._id, patientName)}
          disabled={!!pending}
          className={buttonStyles.success}
        >
          <FiCheck aria-hidden="true" />
          {busy && pending.action === 'complete' ? 'Saving…' : 'Complete'}
        </button>
        <button
          type="button"
          onClick={() => handleCancel(appt._id, patientName)}
          disabled={!!pending}
          className={buttonStyles.danger}
        >
          <FiX aria-hidden="true" />
          {busy && pending.action === 'cancel' ? 'Cancelling…' : 'Cancel'}
        </button>
      </div>
    );
  };

  const renderBody = () => {
    if (loading && list.length === 0) return <LoadingState label="Loading appointments…" />;
    if (error) return <ErrorState message="We couldn't load your appointments." onRetry={load} />;
    if (list.length === 0) {
      return (
        <EmptyState
          icon={FiCalendar}
          title="No appointments yet"
          message="When patients book a time with you, their appointments will appear here."
        />
      );
    }

    return (
      <>
        {/* Column headings: only on wide screens, where rows are laid out as a table */}
        <div className="hidden grid-cols-12 gap-4 border-b border-slate-700 bg-slate-700/40 px-6 py-3 text-xs font-medium uppercase tracking-wider text-slate-300 lg:grid">
          <div className="col-span-3">Patient</div>
          <div className="col-span-2">Date &amp; time</div>
          <div className="col-span-2">Status</div>
          <div className="col-span-2">Fee</div>
          <div className="col-span-3">Actions</div>
        </div>

        <ul className="divide-y divide-slate-700">
          {list.map((appt) => {
            const patient = appt.userId || appt.userData || {};
            const patientName = patient.name || 'Unknown patient';
            return (
              <li
                key={appt._id}
                className="grid grid-cols-1 gap-3 px-4 py-4 transition-colors hover:bg-slate-700/30 sm:px-6 lg:grid-cols-12 lg:items-center lg:gap-4"
              >
                {/* Patient */}
                <div className="flex min-w-0 items-center gap-3 lg:col-span-3">
                  <img
                    src={personImage(patient.image, patientName, config.backendUrl)}
                    onError={initialsOnError(patientName)}
                    alt=""
                    className="h-10 w-10 shrink-0 rounded-full object-cover"
                  />
                  <div className="min-w-0">
                    <p className="truncate font-medium text-nord-light">{patientName}</p>
                    {patient.email && <p className="truncate text-sm text-slate-400">{patient.email}</p>}
                    {patient.phone && <p className="text-sm text-slate-400">{patient.phone}</p>}
                  </div>
                  <div className="ml-auto lg:hidden">
                    <StatusBadge status={appt.status} />
                  </div>
                </div>

                {/* Date & time */}
                <div className="text-sm lg:col-span-2">
                  <span className="text-slate-400 lg:hidden">When: </span>
                  <span className="text-nord-light">{formatSlotDate(appt.slot)}</span>
                  <span className="text-slate-400 lg:block">
                    <span className="lg:hidden">, </span>
                    {formatSlotTime(appt.slot)}
                  </span>
                </div>

                {/* Status (badge is next to the name on small screens) */}
                <div className="hidden lg:col-span-2 lg:block">
                  <StatusBadge status={appt.status} />
                </div>

                {/* Fee */}
                <div className="flex items-center gap-2 text-sm lg:col-span-2">
                  <span className="text-slate-400 lg:hidden">Fee: </span>
                  <span className="text-nord-light">{formatMoney(appt.amount)}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs ${
                      appt.payment ? 'bg-emerald-500/15 text-emerald-300' : 'bg-slate-700 text-slate-300'
                    }`}
                  >
                    {appt.payment ? 'Paid' : 'Unpaid'}
                  </span>
                </div>

                {/* Actions */}
                <div className="lg:col-span-3">{renderActions(appt, patientName)}</div>
              </li>
            );
          })}
        </ul>
      </>
    );
  };

  return (
    <div className="mx-auto max-w-7xl p-2 sm:p-4">
      <PageHeader
        title="Appointments"
        description={
          !loading && !error && list.length > 0
            ? `${list.length} appointment${list.length === 1 ? '' : 's'}, ${upcoming} upcoming`
            : 'Patients who have booked time with you'
        }
      />
      <Card bodyClassName="">{renderBody()}</Card>
    </div>
  );
};

export default DoctorAppointments;
