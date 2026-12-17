import { CalendarPlus, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';

import DoctorCard from '../components/public/DoctorCard';
import { bookDepartmentPath, departmentDoctorsPath } from '../components/public/paths';
import PageHeader from '../components/public/PageHeader';
import { EmptyState, ErrorState, LoadingState } from '../components/public/States';
import { container, focusRing, secondaryButton } from '../components/public/ui';
import usePublicList from '../components/public/usePublicList';

const lower = s => String(s || '').toLowerCase();

export default function Doctors() {
  // The URL filter is a department name (links from the Departments page) or a speciality
  const { speciality: filter = '' } = useParams();
  const [searchTerm, setSearchTerm] = useState('');
  const doctors = usePublicList('doctors');
  const departments = usePublicList('departments');

  const departmentNames = useMemo(
    () => Object.fromEntries(departments.items.map(d => [d._id, d.name])),
    [departments.items]
  );

  // Only offer departments that actually have doctors
  const filterOptions = useMemo(() => {
    const used = new Set(doctors.items.map(d => d.department));
    return departments.items.filter(d => used.has(d._id)).map(d => d.name);
  }, [departments.items, doctors.items]);

  const activeFilter = lower(filter);
  const term = lower(searchTerm.trim());
  const activeDepartment = departments.items.find(d => lower(d.name) === activeFilter);
  const filterLabel = activeDepartment?.name || filter;

  const filteredDoctors = doctors.items.filter(doc => {
    const specs = (doc.speciality || []).map(lower);
    const dept = lower(departmentNames[doc.department]);
    const matchesFilter = !activeFilter || dept === activeFilter || specs.includes(activeFilter);
    const matchesSearch =
      !term || lower(doc.name).includes(term) || dept.includes(term) || specs.some(s => s.includes(term));
    return matchesFilter && matchesSearch;
  });

  const chipClass = active =>
    `shrink-0 whitespace-nowrap rounded-full px-4 py-2 text-sm transition-colors ${focusRing} ${
      active ? 'bg-medical-blue-hover text-white' : 'bg-medical-surface text-medical-text/90 hover:bg-medical-surface-hover'
    }`;

  const loading = doctors.loading || departments.loading;

  return (
    <div className="bg-medical-dark text-medical-text">
      <PageHeader
        title={filter ? `${filterLabel} doctors` : 'Our doctors'}
        subtitle="Search by name, department or speciality, then open a profile or book a visit."
      >
        <div className="mt-8 max-w-2xl">
          <label htmlFor="doctor-search" className="mb-2 block text-sm font-medium text-medical-text/90">
            Search doctors
          </label>
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-medical-subtle"
              aria-hidden="true"
            />
            <input
              id="doctor-search"
              type="search"
              placeholder="Name, department or speciality"
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              className="w-full rounded-xl border border-medical-line bg-medical-dark py-3 pl-12 pr-4 text-medical-text placeholder:text-medical-subtle outline-none transition focus:border-medical-blue focus:ring-2 focus:ring-medical-blue/30"
            />
          </div>
        </div>
      </PageHeader>

      <div className={`${container} py-10`}>
        {filterOptions.length > 0 && (
          <nav
            aria-label="Filter by department"
            className="-mx-4 mb-8 flex gap-2 overflow-x-auto px-4 pb-2 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0"
          >
            <Link to="/doctors" className={chipClass(!activeFilter)} aria-current={!activeFilter ? 'page' : undefined}>
              All departments
            </Link>
            {filterOptions.map(name => {
              const active = lower(name) === activeFilter;
              return (
                <Link
                  key={name}
                  to={departmentDoctorsPath(name)}
                  className={chipClass(active)}
                  aria-current={active ? 'page' : undefined}
                >
                  {name}
                </Link>
              );
            })}
          </nav>
        )}

        {loading ? (
          <LoadingState label="Loading doctors…" />
        ) : doctors.error ? (
          <ErrorState title="Doctors could not be loaded" message={doctors.error} onRetry={doctors.retry} />
        ) : doctors.items.length === 0 ? (
          <EmptyState title="No doctors listed yet" message="Please check back soon." />
        ) : filteredDoctors.length === 0 ? (
          <EmptyState
            title="No doctors match"
            message={
              term
                ? `Nobody matches “${searchTerm.trim()}”${filter ? ` in ${filterLabel}` : ''}.`
                : `There are no doctors listed under ${filterLabel} yet.`
            }
            action={
              <div className="mt-2 flex flex-wrap justify-center gap-3">
                {term && (
                  <button type="button" onClick={() => setSearchTerm('')} className={`${secondaryButton} px-4 py-2 text-sm`}>
                    Clear search
                  </button>
                )}
                {filter && (
                  <Link to="/doctors" className={`${secondaryButton} px-4 py-2 text-sm`}>
                    Show all doctors
                  </Link>
                )}
              </div>
            }
          />
        ) : (
          <>
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-medical-muted" aria-live="polite">
                {filteredDoctors.length} {filteredDoctors.length === 1 ? 'doctor' : 'doctors'}
              </p>
              {activeDepartment && (
                <Link to={bookDepartmentPath(activeDepartment.name)} className={`${secondaryButton} px-4 py-2 text-sm`}>
                  <CalendarPlus className="h-4 w-4" aria-hidden="true" />
                  Book in {activeDepartment.name}
                </Link>
              )}
            </div>
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {filteredDoctors.map(doc => (
                <DoctorCard key={doc._id} doctor={doc} departmentName={departmentNames[doc.department]} />
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
