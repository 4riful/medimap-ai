import axios from 'axios';
import { useCallback, useContext, useEffect, useRef, useState } from 'react';
import { RiNotification3Line } from 'react-icons/ri';
import { DoctorContext } from '../context/DoctorContext';
import config from '../config';
import { apiErrorMessage } from './shell/apiError';

/**
 * Bell + dropdown with the signed-in doctor's notifications.
 * Admins send notifications (Notify Doctor) but never receive any, so the bell is doctor-only.
 */
const NotificationButton = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const popupRef = useRef(null);

  const { dToken, backendUrl, profileData: doctorProfile, getProfileData } = useContext(DoctorContext);
  const doctorId = doctorProfile?._id;

  // The doctor's id comes from their profile; load it if no page has yet
  useEffect(() => {
    if (dToken && !doctorId) getProfileData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dToken, doctorId]);

  const fetchNotifications = useCallback(async () => {
    if (!dToken || !doctorId) return;
    setLoading(true);
    setError('');
    try {
      const { data } = await axios.get(`${backendUrl}/api/notifications/Doctor/${doctorId}`, {
        headers: { Authorization: `Bearer ${dToken}` },
      });
      if (Array.isArray(data)) {
        setNotifications(data);
      } else if (data.success && Array.isArray(data.notifications)) {
        setNotifications(data.notifications);
      } else {
        setError(data.message || 'Could not load notifications.');
      }
    } catch (err) {
      setError(apiErrorMessage(err, 'Could not load notifications.'));
    } finally {
      setLoading(false);
    }
  }, [backendUrl, dToken, doctorId]);

  // Load once so the badge count is right, then refresh each time the panel opens
  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  useEffect(() => {
    if (isOpen) fetchNotifications();
  }, [isOpen, fetchNotifications]);

  // Close on outside click or Escape
  useEffect(() => {
    if (!isOpen) return undefined;
    const onPointer = (e) => {
      if (popupRef.current && !popupRef.current.contains(e.target)) setIsOpen(false);
    };
    const onKey = (e) => e.key === 'Escape' && setIsOpen(false);
    document.addEventListener('mousedown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [isOpen]);

  if (!dToken) return null;

  const formatDate = (dateString) =>
    new Date(dateString).toLocaleString(config.locale, {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      timeZone: config.timeZone,
    });

  const count = notifications.length;
  const badge = count > 9 ? '9+' : String(count);

  return (
    <div className="relative" ref={popupRef}>
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className="relative rounded-full p-2 text-slate-300 transition-colors hover:bg-slate-800 hover:text-white"
        aria-label={count > 0 ? `Notifications (${count})` : 'Notifications'}
        aria-haspopup="true"
        aria-expanded={isOpen}
        aria-controls="notifications-panel"
      >
        <RiNotification3Line size={22} aria-hidden="true" />
        {count > 0 && (
          <span
            className="absolute -right-0.5 -top-0.5 inline-flex min-w-[1.25rem] items-center justify-center rounded-full bg-red-600 px-1 text-[11px] font-semibold leading-5 text-white"
            aria-hidden="true"
          >
            {badge}
          </span>
        )}
      </button>

      {isOpen && (
        <div
          id="notifications-panel"
          role="region"
          aria-label="Notifications"
          className="fixed inset-x-4 top-16 z-50 overflow-hidden sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-[22rem] rounded-xl border border-slate-700 bg-slate-800 shadow-2xl"
        >
          <div className="flex items-center justify-between border-b border-slate-700 px-4 py-3">
            <h2 className="text-sm font-semibold text-slate-100">Notifications</h2>
            {count > 0 && <span className="text-xs text-slate-400">{count} total</span>}
          </div>
          <div className="max-h-80 overflow-y-auto">
            {loading && count === 0 ? (
              <p className="px-4 py-6 text-center text-sm text-slate-400" role="status">
                Loading notifications…
              </p>
            ) : error ? (
              <div className="px-4 py-6 text-center text-sm" role="alert">
                <p className="text-red-300">{error}</p>
                <button
                  type="button"
                  onClick={fetchNotifications}
                  className="mt-3 rounded-md bg-slate-700 px-3 py-1.5 text-xs font-medium text-slate-100 hover:bg-slate-600"
                >
                  Try again
                </button>
              </div>
            ) : count === 0 ? (
              <p className="px-4 py-6 text-center text-sm text-slate-400">
                You&apos;re all caught up. Messages from the admin team will appear here.
              </p>
            ) : (
              <ul className="divide-y divide-slate-700">
                {notifications.map((notif) => (
                  <li key={notif._id} className="px-4 py-3">
                    <p className="text-sm font-medium text-slate-100">{notif.title}</p>
                    <p className="mt-0.5 whitespace-pre-line text-sm text-slate-400">{notif.message}</p>
                    {notif.createdAt && (
                      <p className="mt-1 text-xs text-slate-500">{formatDate(notif.createdAt)}</p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default NotificationButton;
