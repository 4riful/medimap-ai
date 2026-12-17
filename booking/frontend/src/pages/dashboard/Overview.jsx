import axios from "axios";
import { ArrowRight, Calendar, CalendarDays, CalendarX2, Clock, Droplets, Mail, MapPin, Phone, Plus, User } from "lucide-react";
import { useCallback, useContext, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { buttonClass, doctorName, errorMessage, focusRing, formatDay, formatSlot } from "../../components/dashboard/helpers";
import { EmptyState, ErrorState, InfoRow, LoadingState, StatusBadge } from "../../components/dashboard/ui";
import { config } from "../../config";
import { AppContext } from "../../context/AppContext";
import { initialsOnError, personImage } from "../../utils/images";

// Date of birth is a calendar date: format its YYYY-MM-DD part so no time-zone shift can change the day
const formatDob = (dateString) =>
  dateString ? formatDay(dateString.slice(0, 10), config.locale, { year: "numeric", month: "long", day: "numeric" }) : null;

const card = "bg-medical-deep rounded-xl p-5 sm:p-6 border border-medical-surface";

export default function Overview() {
  const { backendUrl, token } = useContext(AppContext);
  const [profile, setProfile] = useState(null);
  const [profileState, setProfileState] = useState("loading"); // loading | ready | error
  const [profileError, setProfileError] = useState("");
  const [appointments, setAppointments] = useState([]);
  const [apptState, setApptState] = useState("loading");

  const fetchProfile = useCallback(async () => {
    setProfileState("loading");
    try {
      const { data } = await axios.get(`${backendUrl}/api/user/get-profile`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (data.success) {
        setProfile(data.userData);
        setProfileState("ready");
      } else {
        setProfileError(data.message);
        setProfileState("error");
      }
    } catch (err) {
      setProfileError(errorMessage(err));
      setProfileState("error");
    }
  }, [backendUrl, token]);

  const fetchAppointments = useCallback(async () => {
    setApptState("loading");
    try {
      const { data } = await axios.get(`${backendUrl}/api/appointments/user`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (data.success) {
        setAppointments(data.appointments);
        setApptState("ready");
      } else {
        setApptState("error");
      }
    } catch {
      setApptState("error");
    }
  }, [backendUrl, token]);

  useEffect(() => {
    fetchProfile();
    fetchAppointments();
  }, [fetchProfile, fetchAppointments]);

  if (profileState === "loading") return <LoadingState label="Loading your dashboard..." />;

  if (profileState === "error") {
    return (
      <ErrorState
        title="We couldn't load your profile"
        message={profileError}
        onRetry={() => { fetchProfile(); fetchAppointments(); }}
      />
    );
  }

  const avatarUrl = personImage(profile?.image, profile?.name, backendUrl);
  const firstName = profile?.name?.split(" ")[0];
  const upcoming = appointments.filter(a => a.status === "booked");
  const address = profile?.address;
  const addressLines = address
    ? [address.line1, address.line2, [address.city, address.state, address.zipCode].filter(Boolean).join(", ")].filter(Boolean)
    : [];
  const missing = [!profile?.phone && "phone number", !profile?.dob && "date of birth", addressLines.length === 0 && "address"].filter(Boolean);

  return (
    <div className="space-y-6">
      {/* Greeting + profile summary */}
      <section className={`${card} flex flex-col sm:flex-row items-center gap-5 sm:gap-6`}>
        <img
          src={avatarUrl}
          onError={initialsOnError(profile?.name)}
          alt=""
          className="w-24 h-24 sm:w-28 sm:h-28 rounded-full object-cover border-4 border-medical-blue flex-shrink-0"
        />
        <div className="flex-1 text-center sm:text-left min-w-0">
          <h2 className="text-2xl font-semibold text-white">Welcome back{firstName ? `, ${firstName}` : ""}</h2>
          <p className="mt-1 text-medical-subtle break-words">{profile?.email}</p>
          <div className="mt-3 flex flex-wrap gap-2 justify-center sm:justify-start">
            {profile?.gender && (
              <span className="px-3 py-1 bg-medical-blue/20 text-medical-light-blue rounded-full text-sm capitalize">
                {profile.gender}
              </span>
            )}
            {profile?.bloodtype && (
              <span className="px-3 py-1 bg-red-500/15 text-red-300 rounded-full text-sm">
                Blood type {profile.bloodtype}
              </span>
            )}
          </div>
        </div>
        <Link to="/dashboard/book" className={`${buttonClass.primary} w-full sm:w-auto`}>
          <Plus className="w-4 h-4" aria-hidden="true" />
          Book appointment
        </Link>
      </section>

      {missing.length > 0 && (
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 justify-between bg-medical-blue/10 border border-medical-blue/30 rounded-xl px-5 py-4">
          <p className="text-sm text-medical-text">
            Your profile is missing your {missing.join(", ").replace(/, ([^,]*)$/, " and $1")}. Adding them helps the clinic reach you.
          </p>
          <Link to="/dashboard/profile" className={`${buttonClass.secondary} flex-shrink-0`}>
            Complete profile
          </Link>
        </div>
      )}

      {/* Upcoming appointments */}
      <section className={card} aria-labelledby="upcoming-title">
        <div className="flex items-center justify-between gap-3 mb-4">
          <h2 id="upcoming-title" className="text-lg font-medium text-white">Upcoming appointments</h2>
          {upcoming.length > 0 && (
            <Link
              to="/dashboard/appointments"
              className={`inline-flex items-center gap-1 text-sm text-medical-light-blue hover:text-white rounded ${focusRing}`}
            >
              View all <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          )}
        </div>
        {apptState === "loading" ? (
          <LoadingState label="Loading appointments..." />
        ) : apptState === "error" ? (
          <ErrorState title="We couldn't load your appointments" onRetry={fetchAppointments} />
        ) : upcoming.length === 0 ? (
          <EmptyState
            icon={CalendarX2}
            title="No upcoming appointments"
            message="Not sure who to see? Chat with our assistant on the home page and it will suggest a department."
            action={<Link to="/dashboard/book" className={buttonClass.primary}>Book an appointment</Link>}
          />
        ) : (
          <ul className="divide-y divide-medical-surface">
            {upcoming.slice(0, 3).map(appt => {
              const { formattedDate, formattedTime } = formatSlot(appt.slot, config.locale);
              const rawName = appt.docData?.name || appt.docId?.name;
              return (
                <li key={appt._id} className="flex items-center gap-4 py-3 first:pt-0 last:pb-0">
                  <img
                    src={personImage(appt.docData?.image, rawName, backendUrl)}
                    onError={initialsOnError(rawName)}
                    alt=""
                    className="w-11 h-11 rounded-full object-cover flex-shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-white font-medium truncate">{doctorName(rawName)}</p>
                    <p className="flex flex-wrap gap-x-3 text-sm text-medical-subtle">
                      <span className="inline-flex items-center gap-1"><CalendarDays className="w-3.5 h-3.5" aria-hidden="true" />{formattedDate}</span>
                      <span className="inline-flex items-center gap-1"><Clock className="w-3.5 h-3.5" aria-hidden="true" />{formattedTime}</span>
                    </p>
                  </div>
                  <div className="hidden sm:block"><StatusBadge status={appt.status} /></div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Profile details */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <section className={card} aria-labelledby="personal-title">
          <div className="flex items-center justify-between mb-4">
            <h2 id="personal-title" className="text-lg font-medium text-white">Personal information</h2>
            <Link to="/dashboard/profile" className={`text-sm text-medical-light-blue hover:text-white rounded ${focusRing}`}>
              Edit
            </Link>
          </div>
          <dl className="space-y-4">
            <InfoRow icon={User} label="Full name" value={profile?.name} />
            <InfoRow icon={Calendar} label="Date of birth" value={formatDob(profile?.dob)} />
            <InfoRow icon={Phone} label="Phone" value={profile?.phone} />
            <InfoRow icon={Mail} label="Email" value={profile?.email} />
            <InfoRow icon={Droplets} label="Blood type" value={profile?.bloodtype} />
          </dl>
        </section>

        <section className={card} aria-labelledby="address-title">
          <div className="flex items-center justify-between mb-4">
            <h2 id="address-title" className="text-lg font-medium text-white">Address</h2>
            <Link to="/dashboard/profile" className={`text-sm text-medical-light-blue hover:text-white rounded ${focusRing}`}>
              Edit
            </Link>
          </div>
          <div className="flex items-start gap-3">
            <MapPin className="w-5 h-5 mt-0.5 text-medical-subtle flex-shrink-0" aria-hidden="true" />
            {addressLines.length > 0 ? (
              <address className="not-italic text-white space-y-0.5">
                {addressLines.map(line => <p key={line}>{line}</p>)}
              </address>
            ) : (
              <p className="text-medical-muted italic">No address added yet</p>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
