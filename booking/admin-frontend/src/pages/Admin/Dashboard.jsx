/* eslint-disable react/prop-types -- small presentational components; the project does not depend on prop-types */
import {
  ArcElement,
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Legend,
  LinearScale,
  Title,
  Tooltip,
} from 'chart.js';
import { useContext, useEffect, useState } from 'react';
import { Bar, Doughnut } from 'react-chartjs-2';
import { FiAlertTriangle, FiCalendar, FiGrid, FiRefreshCw, FiUserCheck, FiUsers } from 'react-icons/fi';
import { Link } from 'react-router-dom';
import config from '../../config';
import { AdminContext } from '../../context/AdminContext';

ChartJS.register(
  ArcElement,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend
);

// Doctor names in the data already start with "Dr." for most records; don't print it twice
const doctorName = (name = '') => (/^dr\.?\s/i.test(name) ? name : `Dr. ${name}`);

// Slots hold the hospital's wall-clock time in their UTC fields, so they are shown in UTC
const formatSlotDate = (iso) =>
  new Date(iso).toLocaleDateString(config.locale, { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' });
const formatSlotTime = (iso) =>
  new Date(iso).toLocaleTimeString(config.locale, { hour: 'numeric', minute: '2-digit', timeZone: 'UTC' });

const STATUS_STYLES = {
  booked: 'bg-sky-500/15 text-sky-300 ring-sky-400/30',
  completed: 'bg-emerald-500/15 text-emerald-300 ring-emerald-400/30',
  cancelled: 'bg-red-500/15 text-red-300 ring-red-400/30',
};

const StatusBadge = ({ status = '' }) => (
  <span
    className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ring-1 ring-inset ${
      STATUS_STYLES[status] || 'bg-slate-500/15 text-slate-300 ring-slate-400/30'
    }`}
  >
    {status || 'unknown'}
  </span>
);

const StatCard = ({ icon: Icon, value, label, tone, to }) => (
  <Link
    to={to}
    className="group flex items-center gap-4 rounded-xl border border-slate-700/60 bg-slate-800 p-5 shadow-lg transition-colors hover:border-slate-600 hover:bg-slate-800/80"
  >
    <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full ring-1 ring-inset ${tone}`}>
      <Icon size={22} aria-hidden="true" />
    </span>
    <span>
      <span className="block text-2xl font-semibold text-nord-light">{value ?? 0}</span>
      <span className="block text-sm text-slate-400 group-hover:text-slate-300">{label}</span>
    </span>
  </Link>
);

const Card = ({ title, children, className = '' }) => (
  <section className={`rounded-xl border border-slate-700/60 bg-slate-800 shadow-lg ${className}`}>
    <h2 className="border-b border-slate-700 px-5 py-4 text-lg font-semibold text-nord-light">{title}</h2>
    {children}
  </section>
);

const EmptyNote = ({ children }) => <p className="px-5 py-10 text-center text-sm text-slate-400">{children}</p>;

const Dashboard = () => {
  const {
    aToken,
    getAdminDashboardData,
    getAppointmentStats,
    dashData,
    statsData,
  } = useContext(AdminContext);

  // 'loading' until both requests have finished; then the data (or its absence) decides what shows
  const [status, setStatus] = useState('loading');

  const load = async () => {
    setStatus('loading');
    await Promise.all([getAdminDashboardData(), getAppointmentStats()]);
    setStatus('done');
  };

  useEffect(() => {
    if (aToken) load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aToken, getAdminDashboardData, getAppointmentStats]);

  const ready = dashData && statsData?.statistics;

  if (!ready && status === 'loading') {
    return (
      <div className="mx-auto max-w-7xl" role="status" aria-label="Loading dashboard">
        <div className="mb-8 h-9 w-56 animate-pulse rounded-lg bg-slate-800" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[0, 1, 2, 3].map((n) => (
            <div key={n} className="h-[90px] animate-pulse rounded-xl bg-slate-800" />
          ))}
        </div>
        <div className="mt-6 h-80 animate-pulse rounded-xl bg-slate-800" />
      </div>
    );
  }

  if (!ready) {
    return (
      <div className="mx-auto mt-10 max-w-md rounded-xl border border-slate-700/60 bg-slate-800 p-8 text-center" role="alert">
        <FiAlertTriangle className="mx-auto text-amber-300" size={32} aria-hidden="true" />
        <h1 className="mt-3 text-lg font-semibold text-nord-light">The dashboard couldn&apos;t be loaded</h1>
        <p className="mt-1 text-sm text-slate-400">Check that the server is reachable, then try again.</p>
        <button
          type="button"
          onClick={load}
          className="mt-5 inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500"
        >
          <FiRefreshCw size={16} aria-hidden="true" /> Try again
        </button>
      </div>
    );
  }

  const { doctors, appointments, patients, departments, latestAppointments = [] } = dashData;
  const departmentStats = statsData.departmentStats || [];

  const { booked = 0, cancelled = 0, completed = 0 } = statsData.statistics;
  const hasStatusData = booked + cancelled + completed > 0;
  // Chart.js draws on canvas, so its colours are given as values rather than classes
  const chartTicks = { color: '#E5E9F0', font: { family: 'Outfit' } };

  const doughnutData = {
    labels: ['Booked', 'Cancelled', 'Completed'],
    datasets: [
      {
        data: [booked, cancelled, completed],
        backgroundColor: ['#88c0d0', '#BF616A', '#A3BE8C'],
        hoverBackgroundColor: ['#76a8bc', '#a5494a', '#8fb98a'],
        borderWidth: 2,
        borderColor: '#1e293b', // slate-800, the card behind the chart
      },
    ],
  };

  const doughnutOptions = {
    responsive: true,
    maintainAspectRatio: false,
    cutout: '65%',
    plugins: {
      legend: {
        position: 'bottom',
        labels: chartTicks,
      },
      tooltip: {
        backgroundColor: '#2e3440',
        titleColor: '#E5E9F0',
      },
    },
  };

  return (
    <div className="mx-auto max-w-7xl">
      <header className="mb-6">
        <h1 className="text-2xl font-semibold text-nord-light sm:text-3xl">Admin Dashboard</h1>
        <p className="mt-1 text-sm text-slate-400">An overview of doctors, departments and appointments.</p>
      </header>

      {/* Summary cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={FiUserCheck} value={doctors} label="Doctors" to="/doctor-list" tone="bg-sky-500/15 text-sky-300 ring-sky-400/30" />
        <StatCard icon={FiGrid} value={departments} label="Departments" to="/departments" tone="bg-violet-500/15 text-violet-300 ring-violet-400/30" />
        <StatCard icon={FiCalendar} value={appointments} label="Appointments" to="/all-appointments" tone="bg-amber-500/15 text-amber-300 ring-amber-400/30" />
        <StatCard icon={FiUsers} value={patients} label="Patients" to="/manage-users" tone="bg-emerald-500/15 text-emerald-300 ring-emerald-400/30" />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-5">
        {/* Doughnut chart for booked / cancelled / completed */}
        <Card title="Appointment Status" className="lg:col-span-2">
          {hasStatusData ? (
            <div className="relative h-72 w-full p-5">
              <Doughnut
                data={doughnutData}
                options={doughnutOptions}
                aria-label={`Appointment status: ${booked} booked, ${cancelled} cancelled, ${completed} completed`}
                role="img"
              />
            </div>
          ) : (
            <EmptyNote>No appointments yet. Status totals will appear here once patients start booking.</EmptyNote>
          )}
        </Card>

        {/* Department bar chart */}
        <Card title="Appointments by Department" className="lg:col-span-3">
          {departmentStats.length > 0 ? (
            <div className="h-72 p-5">
              <Bar
                role="img"
                aria-label="Booked, completed and cancelled appointments for each department"
                data={{
                  labels: departmentStats.map((dept) => dept.departmentName),
                  datasets: [
                    { label: 'Booked', data: departmentStats.map((dept) => dept.booked), backgroundColor: '#88c0d0', borderRadius: 4 },
                    { label: 'Completed', data: departmentStats.map((dept) => dept.completed), backgroundColor: '#A3BE8C', borderRadius: 4 },
                    { label: 'Cancelled', data: departmentStats.map((dept) => dept.cancelled), backgroundColor: '#BF616A', borderRadius: 4 },
                  ],
                }}
                options={{
                  responsive: true,
                  maintainAspectRatio: false,
                  scales: {
                    x: { stacked: true, ticks: chartTicks, grid: { display: false } },
                    y: { stacked: true, beginAtZero: true, ticks: { ...chartTicks, precision: 0 }, grid: { color: 'rgba(229, 233, 240, 0.1)' } },
                  },
                  plugins: {
                    legend: { position: 'top', labels: chartTicks },
                    title: { display: false },
                  },
                }}
              />
            </div>
          ) : (
            <EmptyNote>No department activity yet.</EmptyNote>
          )}
        </Card>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-5">
        {/* Latest appointments */}
        <Card title="Latest Appointments" className="lg:col-span-3">
          {latestAppointments.length === 0 ? (
            <EmptyNote>No appointments have been booked yet.</EmptyNote>
          ) : (
            <ul className="divide-y divide-slate-700">
              {latestAppointments.slice(0, 5).map((ap) => (
                <li key={ap._id} className="grid grid-cols-2 gap-x-4 gap-y-2 px-5 py-4 sm:grid-cols-12 sm:items-center">
                  <div className="min-w-0 sm:col-span-4">
                    <p className="truncate font-medium text-nord-light">{ap.patientName || 'Unknown patient'}</p>
                    <p className="truncate text-sm text-slate-400">
                      {doctorName(ap.doctorName)}
                      {ap.department ? ` · ${ap.department}` : ''}
                    </p>
                  </div>
                  <div className="text-right sm:order-last sm:col-span-3">
                    <StatusBadge status={ap.status} />
                  </div>
                  <div className="col-span-2 text-sm sm:col-span-5">
                    <span className="text-nord-light">{formatSlotDate(ap.slot)}</span>
                    <span className="text-slate-400"> · {formatSlotTime(ap.slot)}</span>
                  </div>
                </li>
              ))}
            </ul>
          )}
          <div className="border-t border-slate-700 px-5 py-3 text-right">
            <Link to="/all-appointments" className="text-sm font-medium text-indigo-300 hover:text-indigo-200">
              View all appointments →
            </Link>
          </div>
        </Card>

        {/* Department details */}
        <Card title="Department Details" className="lg:col-span-2">
          {departmentStats.length === 0 ? (
            <EmptyNote>No departments to show yet.</EmptyNote>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-700/50 text-xs uppercase tracking-wider text-slate-300">
                  <tr>
                    <th scope="col" className="px-5 py-3 text-left font-medium">Department</th>
                    <th scope="col" className="px-3 py-3 text-right font-medium">Total</th>
                    <th scope="col" className="px-5 py-3 text-right font-medium">Cancel rate</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-700">
                  {departmentStats.map((dept) => (
                    <tr key={dept.departmentId}>
                      <th scope="row" className="px-5 py-3 text-left font-medium text-nord-light">{dept.departmentName}</th>
                      <td className="px-3 py-3 text-right tabular-nums text-nord-light">{dept.total}</td>
                      <td className="px-5 py-3 text-right">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium tabular-nums ring-1 ring-inset ${
                            Number(dept.cancellationRate) > 50
                              ? 'bg-red-500/15 text-red-300 ring-red-400/30'
                              : 'bg-emerald-500/15 text-emerald-300 ring-emerald-400/30'
                          }`}
                        >
                          {dept.cancellationRate}%
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
};

export default Dashboard;
