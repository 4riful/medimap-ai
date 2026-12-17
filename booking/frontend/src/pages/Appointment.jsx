/* eslint-disable react/prop-types -- prop-types is not a declared dependency of this site */
// Public doctor profile (routes /doctor/:docId and /appointment/:docId). Booking itself happens in the dashboard.
import { ArrowLeft, Award, Clock, MapPin, Wallet } from 'lucide-react';
import { useContext, useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';

import { AvailabilityBadge } from '../components/public/DoctorCard';
import { bookDoctorPath, departmentDoctorsPath } from '../components/public/paths';
import { EmptyState, ErrorState, LoadingState } from '../components/public/States';
import { card, focusRing, primaryButton, secondaryButton } from '../components/public/ui';
import usePublicList from '../components/public/usePublicList';
import { formatMoney } from '../config';
import { AppContext } from '../context/AppContext';
import { initialsOnError, personImage } from '../utils/images';

const WEEK = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

function formatDays(days = []) {
  if (days.length === 0) return '';
  if (days.length === 7) return 'Every day';
  return WEEK.filter(d => days.includes(d)).map(d => d.slice(0, 3)).join(', ');
}

function Fact({ icon: Icon, label, children }) {
  return (
    <div className="flex items-start gap-3">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-medical-blue/15">
        <Icon className="h-4 w-4 text-medical-light-blue" aria-hidden="true" />
      </span>
      <div>
        <dt className="text-sm text-medical-muted">{label}</dt>
        <dd className="font-medium text-medical-text">{children}</dd>
      </div>
    </div>
  );
}

export default function Appointment() {
  const { docId } = useParams();
  const { backendUrl, token } = useContext(AppContext);
  const doctors = usePublicList('doctors');
  const departments = usePublicList('departments');

  const doctor = useMemo(() => doctors.items.find(d => d._id === docId), [doctors.items, docId]);
  const department = departments.items.find(d => d._id === doctor?.department);

  const backLink = (
    <Link to="/doctors" className={`inline-flex items-center gap-2 rounded text-sm text-medical-light-blue hover:underline ${focusRing}`}>
      <ArrowLeft className="h-4 w-4" aria-hidden="true" />
      All doctors
    </Link>
  );

  let body;
  if (doctors.loading) {
    body = <LoadingState label="Loading profile…" />;
  } else if (doctors.error) {
    body = <ErrorState title="This profile could not be loaded" message={doctors.error} onRetry={doctors.retry} />;
  } else if (!doctor) {
    body = (
      <EmptyState
        title="Doctor not found"
        message="This doctor may no longer be listed."
        action={
          <Link to="/doctors" className={`${secondaryButton} mt-2 px-4 py-2 text-sm`}>
            Browse all doctors
          </Link>
        }
      />
    );
  } else {
    const { name, image, degree, experience, fees, about, available, speciality = [], workingHours, address } = doctor;
    const fee = formatMoney(fees);
    const days = formatDays(workingHours?.days);
    const hours = workingHours?.start && workingHours?.end ? `${workingHours.start} – ${workingHours.end}` : '';
    const place = [address?.line1, address?.city, address?.state].filter(Boolean).join(', ');

    body = (
      <article className={`${card} p-6 md:p-10`}>
        <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
          <img
            src={personImage(image, name, backendUrl)}
            alt={`Photo of ${name}`}
            className="h-28 w-28 shrink-0 rounded-full object-cover ring-4 ring-medical-blue/40 md:h-36 md:w-36"
            onError={initialsOnError(name)}
          />
          <div className="space-y-3">
            <h1 className="text-3xl font-bold text-medical-text md:text-4xl">{name}</h1>
            {department && (
              <Link
                to={departmentDoctorsPath(department.name)}
                className={`inline-block rounded text-medical-light-blue hover:underline ${focusRing}`}
              >
                {department.name}
              </Link>
            )}
            <div>
              <AvailabilityBadge available={available} />
            </div>
          </div>
        </div>

        {speciality.length > 0 && (
          <ul className="mt-8 flex flex-wrap gap-2" aria-label="Specialities">
            {speciality.map(s => (
              <li key={s} className="rounded-full bg-medical-deep px-3 py-1 text-sm text-medical-text/90">
                {s}
              </li>
            ))}
          </ul>
        )}

        {about && (
          <section className="mt-8">
            <h2 className="mb-2 text-lg font-semibold text-medical-text">About</h2>
            <p className="max-w-3xl text-medical-muted">{about}</p>
          </section>
        )}

        <dl className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2">
          {(degree || experience) && (
            <Fact icon={Award} label="Qualifications">
              {[degree, experience && `${experience} experience`].filter(Boolean).join(' · ')}
            </Fact>
          )}
          {fee && (
            <Fact icon={Wallet} label="Consultation fee">
              {fee}
            </Fact>
          )}
          {(days || hours) && (
            <Fact icon={Clock} label="Working hours">
              {[days, hours].filter(Boolean).join(', ')}
            </Fact>
          )}
          {place && (
            <Fact icon={MapPin} label="Location">
              {place}
            </Fact>
          )}
        </dl>

        <div className="mt-10 flex flex-col gap-3 border-t border-medical-line/60 pt-6 sm:flex-row sm:items-center">
          {available ? (
            <>
              <Link to={bookDoctorPath(doctor._id)} className={`${primaryButton} px-6 py-3`}>
                Book an appointment
              </Link>
              {!token && <p className="text-sm text-medical-muted">You will be asked to sign in first.</p>}
            </>
          ) : (
            <p className="text-medical-muted">This doctor is not taking new bookings right now.</p>
          )}
        </div>
      </article>
    );
  }

  return (
    <div className="bg-medical-dark text-medical-text">
      <div className="mx-auto max-w-4xl space-y-6 px-4 py-10 sm:px-6 md:py-14 lg:px-8">
        {backLink}
        {body}
      </div>
    </div>
  );
}
