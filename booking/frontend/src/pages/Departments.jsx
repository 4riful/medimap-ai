import DepartmentCard from '../components/public/DepartmentCard';
import PageHeader from '../components/public/PageHeader';
import { EmptyState, ErrorState, LoadingState } from '../components/public/States';
import { container } from '../components/public/ui';
import usePublicList from '../components/public/usePublicList';

export default function Departments() {
  const { items: departments, loading, error, retry } = usePublicList('departments');

  return (
    <div className="bg-medical-dark text-medical-text">
      <PageHeader
        title="Departments"
        subtitle="Not sure where to go? Pick the department that fits your concern to see its doctors."
      />
      <div className={`${container} py-12`}>
        {loading ? (
          <LoadingState label="Loading departments…" />
        ) : error ? (
          <ErrorState title="Departments could not be loaded" message={error} onRetry={retry} />
        ) : departments.length === 0 ? (
          <EmptyState title="No departments yet" message="Departments will appear here once they are set up." />
        ) : (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {departments.map(d => (
              <DepartmentCard key={d._id} department={d} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
