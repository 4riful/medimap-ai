/* eslint-disable react/prop-types -- prop-types is not a dependency of this project */
import { BarElement, CategoryScale, Chart as ChartJS, LinearScale, Tooltip } from "chart.js";
import { useCallback, useContext, useEffect, useMemo, useState } from "react";
import { Bar } from "react-chartjs-2";
import { FiCalendar, FiClock, FiDollarSign, FiUsers } from "react-icons/fi";
import { Link } from "react-router-dom";
import { config, formatMoney } from "../../config";
import { formatSlotDate, formatSlotTime } from "../../components/doctor/format";
import { focusRing } from "../../components/doctor/styles";
import { Card, EmptyState, ErrorState, LoadingState, PageHeader, StatusBadge } from "../../components/doctor/ui";
import { DoctorContext } from "../../context/DoctorContext";
import { initialsOnError, personImage } from "../../utils/images";

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip);

// Chart.js draws on a canvas, so it needs colour values rather than class names.
// These match Tailwind's blue-500, red-500 and emerald-500 used by the status badges.
const STATUS_COLORS = ["rgb(59, 130, 246)", "rgb(239, 68, 68)", "rgb(16, 185, 129)"];
const AXIS_TEXT = "rgb(148, 163, 184)"; // slate-400
const GRID_LINE = "rgba(100, 116, 139, 0.2)"; // slate-500 at 20%

// Built at render time (not on import) so the page's own font is already applied and the canvas
// text matches the rest of the dashboard
const buildChartOptions = () => {
  const font = { family: getComputedStyle(document.body).fontFamily, size: 13 };
  return {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: { titleFont: font, bodyFont: font },
    },
    scales: {
      y: {
        beginAtZero: true,
        grid: { color: GRID_LINE },
        ticks: { color: AXIS_TEXT, precision: 0, font },
      },
      x: {
        grid: { display: false },
        ticks: { color: AXIS_TEXT, font },
      },
    },
  };
};

const DoctorDashboard = () => {
  const { dashData, getDashData, doctorStats, getDoctorStats } = useContext(DoctorContext);
  const [loading, setLoading] = useState(true);
  const chartOptions = useMemo(buildChartOptions, []);

  const load = useCallback(async () => {
    setLoading(true);
    await Promise.all([getDashData(), getDoctorStats()]);
    setLoading(false);
  }, [getDashData, getDoctorStats]);

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // dashData stays empty when the request fails (the context shows the error toast)
  const hasData = dashData && dashData.totalAppointments !== undefined;
  const latest = dashData?.latestAppointments || [];

  const booked = doctorStats?.booked ?? 0;
  const cancelled = doctorStats?.cancelled ?? 0;
  const completed = doctorStats?.completed ?? 0;

  const appointmentData = {
    // Same words as the status badges, so the chart and the lists read the same
    labels: ["Booked", "Cancelled", "Completed"],
    datasets: [
      {
        label: "Appointments",
        data: [booked, cancelled, completed],
        backgroundColor: STATUS_COLORS,
        borderRadius: 6,
        maxBarThickness: 64,
      },
    ],
  };

  if (!hasData) {
    return (
      <div className="mx-auto max-w-7xl p-2 sm:p-4">
        <PageHeader title="Dashboard" description="An overview of your appointments and earnings" />
        <Card bodyClassName="">
          {loading ? (
            <LoadingState label="Loading your dashboard…" rows={4} />
          ) : (
            <ErrorState message="We couldn't load your dashboard." onRetry={load} />
          )}
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl p-2 sm:p-4">
      <PageHeader title="Dashboard" description="An overview of your appointments and earnings" />

      {/* Statistic cards */}
      <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard title="Earnings" value={formatMoney(dashData.earnings ?? 0)} icon={FiDollarSign} />
        <StatCard title="Total appointments" value={dashData.totalAppointments ?? 0} icon={FiCalendar} />
        <StatCard title="Upcoming" value={booked} icon={FiClock} />
        <StatCard title="Unique patients" value={dashData.uniquePatients ?? 0} icon={FiUsers} />
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-5">
        <Card title="Appointments by status" className="xl:col-span-2">
          {booked + cancelled + completed === 0 ? (
            <EmptyState title="No appointments yet" message="This chart fills in as patients book with you." />
          ) : (
            <div className="h-64 sm:h-72">
              <Bar
                data={appointmentData}
                options={chartOptions}
                aria-label={`Appointments by status: ${booked} booked, ${cancelled} cancelled, ${completed} completed`}
                role="img"
              />
            </div>
          )}
        </Card>

        <Card
          title="Latest appointments"
          className="xl:col-span-3"
          bodyClassName=""
          actions={
            <Link
              to="/doctor-appointments"
              className={`rounded text-sm font-medium text-nord-accent hover:underline ${focusRing}`}
            >
              View all
            </Link>
          }
        >
          {latest.length === 0 ? (
            <EmptyState
              icon={FiCalendar}
              title="No appointments yet"
              message="New bookings from patients will show up here."
            />
          ) : (
            <ul className="divide-y divide-slate-700">
              {latest.map((appt) => (
                <li key={appt._id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 sm:px-6">
                  <img
                    src={personImage(null, appt.patientName, config.backendUrl)}
                    alt=""
                    onError={initialsOnError(appt.patientName)}
                    className="h-9 w-9 shrink-0 rounded-full"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium text-nord-light">{appt.patientName}</p>
                    <p className="text-sm text-slate-400">
                      {formatSlotDate(appt.slot)} · {formatSlotTime(appt.slot)}
                      {appt.department && <span className="hidden sm:inline"> · {appt.department}</span>}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <StatusBadge status={appt.status} />
                    <span className="w-20 text-right text-sm text-nord-light">{formatMoney(appt.amount)}</span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
};

const StatCard = ({ title, value, icon: Icon }) => (
  <div className="flex flex-col gap-3 rounded-xl border border-slate-700 bg-slate-800 p-4 shadow-lg sm:flex-row sm:items-center sm:gap-4 sm:p-5">
    <div className="w-fit rounded-full bg-nord-accent/15 p-3 text-nord-accent">
      <Icon className="h-5 w-5" aria-hidden="true" />
    </div>
    <div className="min-w-0">
      <p className="text-sm text-slate-400">{title}</p>
      <p className="truncate text-xl font-bold text-nord-light sm:text-2xl">{value}</p>
    </div>
  </div>
);

export default DoctorDashboard;
