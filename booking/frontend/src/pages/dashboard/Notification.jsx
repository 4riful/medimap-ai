import axios from 'axios';
import { Bell as BellIcon, Loader2 } from 'lucide-react';
import { useCallback, useContext, useEffect, useId, useRef, useState } from 'react';
import { errorMessage, focusRing } from '../../components/dashboard/helpers';
import { config } from '../../config';
import { AppContext } from '../../context/AppContext';

const formatDate = iso =>
  new Date(iso).toLocaleString(config.locale, {
    year:   'numeric',
    month:  'short',
    day:    'numeric',
    hour:   'numeric',
    minute: '2-digit',
    timeZone: config.timeZone,
  });

export default function NotificationButton() {
  const [isOpen, setIsOpen]        = useState(false);
  const [notifications, setNotifs] = useState([]);
  const [loading, setLoading]      = useState(false);
  const [error, setError]          = useState('');
  const popupRef                   = useRef();
  const panelId                    = useId();

  const { token, backendUrl } = useContext(AppContext);
  const recipientType = 'User';

  // The notifications route is keyed by the user's id, which is only stored inside the token
  let recipientId = '';
  try {
    const payload = JSON.parse(window.atob(token.split('.')[1]));
    recipientId = payload.id || payload._id || '';
  } catch {
    /* ignore */
  }

  const fetchNotifications = useCallback(async () => {
    if (!token || !recipientId) return;
    setLoading(true);
    setError('');
    try {
      const url = `${backendUrl}/api/notifications/${recipientType}/${recipientId}`;
      const { data } = await axios.get(url, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setNotifs(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [backendUrl, token, recipientId]);

  // Load once up front so the unread badge is right before the panel is opened
  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  const togglePopup = () => {
    if (!isOpen) fetchNotifications();
    setIsOpen(o => !o);
  };

  useEffect(() => {
    if (!isOpen) return undefined;
    const onClickOutside = e => {
      if (popupRef.current && !popupRef.current.contains(e.target)) setIsOpen(false);
    };
    const onKey = e => e.key === 'Escape' && setIsOpen(false);
    document.addEventListener('mousedown', onClickOutside);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onClickOutside);
      document.removeEventListener('keydown', onKey);
    };
  }, [isOpen]);

  const unread = notifications.filter(n => !n.isRead).length;

  return (
    <div className="relative" ref={popupRef}>
      <button
        type="button"
        onClick={togglePopup}
        aria-label={unread > 0 ? `Notifications, ${unread} unread` : 'Notifications'}
        aria-expanded={isOpen}
        aria-controls={panelId}
        className={`relative p-2 rounded-lg hover:bg-medical-surface text-medical-subtle hover:text-white transition-colors ${focusRing}`}
      >
        <BellIcon className="w-6 h-6" aria-hidden="true" />
        {unread > 0 && (
          <span className="absolute top-1 right-1 min-w-[1.125rem] h-[1.125rem] px-1 text-[11px] leading-none font-bold text-white bg-red-500 rounded-full flex items-center justify-center">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {isOpen && (
        <div
          id={panelId}
          role="region"
          aria-label="Notifications"
          className="absolute right-0 mt-2 w-[min(22rem,calc(100vw-2rem))] bg-medical-deep border border-medical-line rounded-xl shadow-xl shadow-black/30 z-50"
        >
          <div className="px-4 py-3 border-b border-medical-surface flex items-baseline justify-between">
            <h2 className="text-base font-semibold text-white">Notifications</h2>
            {unread > 0 && <span className="text-xs text-medical-subtle">{unread} unread</span>}
          </div>

          <div aria-live="polite">
            {loading && notifications.length === 0 ? (
              <p className="flex items-center gap-2 px-4 py-6 text-sm text-medical-subtle">
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> Loading notifications...
              </p>
            ) : error ? (
              <div className="px-4 py-6 text-sm">
                <p className="text-red-300">Couldn&apos;t load notifications. {error}</p>
                <button
                  type="button"
                  onClick={fetchNotifications}
                  className={`mt-2 text-medical-light-blue hover:underline rounded ${focusRing}`}
                >
                  Try again
                </button>
              </div>
            ) : notifications.length === 0 ? (
              <p className="px-4 py-6 text-sm text-medical-subtle">
                You&apos;re all caught up. Updates about your appointments will appear here.
              </p>
            ) : (
              <ul className="max-h-80 overflow-y-auto divide-y divide-medical-surface">
                {notifications.map(n => (
                  <li key={n._id} className="px-4 py-3 flex gap-3">
                    <span
                      className={`mt-1.5 w-2 h-2 flex-shrink-0 rounded-full ${n.isRead ? 'bg-transparent' : 'bg-medical-blue'}`}
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <p className="text-sm text-white font-medium">
                        {n.title}
                        {!n.isRead && <span className="sr-only"> (unread)</span>}
                      </p>
                      <p className="text-sm text-medical-subtle break-words">{n.message}</p>
                      <p className="mt-1 text-xs text-medical-muted">{formatDate(n.createdAt)}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
