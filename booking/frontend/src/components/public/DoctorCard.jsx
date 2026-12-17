/* eslint-disable react/prop-types -- prop-types is not a declared dependency of this site */
import { useContext } from 'react';
import { Link } from 'react-router-dom';
import { formatMoney } from '../../config';
import { AppContext } from '../../context/AppContext';
import { initialsOnError, personImage } from '../../utils/images';
import { bookDoctorPath, doctorProfilePath } from './paths';
import { focusRing, ghostButton, primaryButton } from './ui';


export function AvailabilityBadge({ available }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${
        available ? 'bg-medical-green/15 text-medical-green' : 'bg-medical-line/60 text-medical-muted'
      }`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${available ? 'bg-medical-green' : 'bg-medical-muted'}`}
        aria-hidden="true"
      />
      {available ? 'Accepting bookings' : 'Not accepting bookings'}
    </span>
  );
}

export default function DoctorCard({ doctor, departmentName }) {
  const { backendUrl } = useContext(AppContext);
  const { _id, name, image, degree, speciality = [], experience, fees, available } = doctor;
  const fee = formatMoney(fees);

  return (
    <article className="flex h-full flex-col rounded-2xl border border-medical-line/60 bg-medical-surface p-6">
      <div className="mb-4 flex items-start gap-4">
        <img
          src={personImage(image, name, backendUrl)}
          alt=""
          className="h-16 w-16 shrink-0 rounded-full object-cover ring-2 ring-medical-blue/50"
          onError={initialsOnError(name)}
        />
        <div className="min-w-0">
          <h3 className="text-lg font-semibold leading-snug text-medical-text">
            <Link to={doctorProfilePath(_id)} className={`rounded hover:text-medical-light-blue ${focusRing}`}>
              {name}
            </Link>
          </h3>
          {(departmentName || degree) && (
            <p className="text-sm text-medical-light-blue">
              {[departmentName, degree].filter(Boolean).join(' · ')}
            </p>
          )}
        </div>
      </div>

      {speciality.length > 0 && <p className="mb-4 text-sm text-medical-muted">{speciality.join(', ')}</p>}

      <dl className="mb-5 grid grid-cols-2 gap-3 text-sm">
        {experience && (
          <div>
            <dt className="text-medical-muted">Experience</dt>
            <dd className="font-medium text-medical-text">{experience}</dd>
          </div>
        )}
        {fee && (
          <div>
            <dt className="text-medical-muted">Consultation fee</dt>
            <dd className="font-medium text-medical-text">{fee}</dd>
          </div>
        )}
      </dl>

      <div className="mt-auto space-y-4">
        <AvailabilityBadge available={available} />
        <div className="flex gap-3">
          <Link to={doctorProfilePath(_id)} aria-label={`View profile of ${name}`} className={`${ghostButton} flex-1 px-4 py-2 text-sm`}>
            View profile
          </Link>
          {available && (
            <Link to={bookDoctorPath(_id)} aria-label={`Book with ${name}`} className={`${primaryButton} flex-1 px-4 py-2 text-sm`}>
              Book
            </Link>
          )}
        </div>
      </div>
    </article>
  );
}
