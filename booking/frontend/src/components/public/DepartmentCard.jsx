/* eslint-disable react/prop-types -- prop-types is not a declared dependency of this site */
import { ArrowRight, CalendarPlus, Stethoscope } from 'lucide-react';
import { Link } from 'react-router-dom';
import { bookDepartmentPath, departmentDoctorsPath } from './paths';
import { card, focusRing } from './ui';

export default function DepartmentCard({ department }) {
  const { name, description, specialities = [] } = department;

  return (
    <article
      className={`${card} group flex h-full flex-col p-6 transition-colors hover:border-medical-blue/60 hover:bg-medical-surface-hover`}
    >
      <div className="mb-4 flex items-center gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-medical-blue/15">
          <Stethoscope className="h-5 w-5 text-medical-light-blue" aria-hidden="true" />
        </span>
        <h3 className="text-lg font-semibold text-medical-text">
          <Link to={departmentDoctorsPath(name)} className={`rounded hover:text-medical-light-blue ${focusRing}`}>
            {name}
          </Link>
        </h3>
      </div>

      {description && <p className="mb-4 text-medical-muted">{description}</p>}

      {specialities.length > 0 && (
        <ul className="mb-5 flex flex-wrap gap-2" aria-label={`${name} specialities`}>
          {specialities.slice(0, 4).map(spec => (
            <li key={spec} className="rounded-full bg-medical-deep px-3 py-1 text-xs text-medical-text/90">
              {spec}
            </li>
          ))}
          {specialities.length > 4 && (
            <li className="rounded-full bg-medical-deep px-3 py-1 text-xs text-medical-muted">
              +{specialities.length - 4} more
            </li>
          )}
        </ul>
      )}

      <div className="mt-auto flex flex-wrap items-center gap-x-5 gap-y-2 text-sm font-medium">
        <Link
          to={departmentDoctorsPath(name)}
          aria-label={`View ${name} doctors`}
          className={`inline-flex items-center gap-1 rounded text-medical-light-blue hover:underline ${focusRing}`}
        >
          View doctors
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
        <Link
          to={bookDepartmentPath(name)}
          aria-label={`Book in ${name}`}
          className={`inline-flex items-center gap-1 rounded text-medical-text/90 hover:text-medical-text hover:underline ${focusRing}`}
        >
          <CalendarPlus className="h-4 w-4" aria-hidden="true" />
          Book in this department
        </Link>
      </div>
    </article>
  );
}
