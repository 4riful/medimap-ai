/* eslint-disable react/prop-types -- prop-types is not a dependency of this project */
// One doctor in the admin's "Doctors" list: summary, expandable details, edit and delete actions.
import { useId, useState } from "react";
import { FiChevronDown, FiEdit2, FiTrash2 } from "react-icons/fi";
import config, { formatMoney } from "../../config";
import { initialsOnError, personImage } from "../../utils/images";
import { Button, IconButton } from "./ui";

const WEEK_DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

/** "09:00" -> "9:00 AM" */
function formatClock(time) {
  if (!time || !time.includes(":")) return "";
  const [hour, minute] = time.split(":");
  const h = parseInt(hour, 10);
  return `${h % 12 === 0 ? 12 : h % 12}:${minute} ${h >= 12 ? "PM" : "AM"}`;
}

/** ["Monday", "Tuesday"] -> "Mon, Tue"; all seven -> "Every day" */
function formatDays(days) {
  if (days.length === 7) return "Every day";
  return [...days]
    .sort((a, b) => WEEK_DAYS.indexOf(a) - WEEK_DAYS.indexOf(b))
    .map(d => d.slice(0, 3))
    .join(", ");
}

function Detail({ label, children }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-slate-400">{label}</dt>
      <dd className="text-sm font-medium text-nord-light break-words">{children}</dd>
    </div>
  );
}

export default function DoctorCard({ doctor, onEdit, onDelete }) {
  const [expanded, setExpanded] = useState(false);
  const detailsId = useId();

  const { start, end, days = [] } = doctor.workingHours || {};
  const hasSchedule = start && end && days.length > 0;
  const address = ["line1", "line2", "city", "state", "zipCode"]
    .map(key => doctor.address?.[key])
    .filter(Boolean)
    .join(", ");

  return (
    <li className="flex flex-col rounded-xl border border-slate-700 bg-slate-800 shadow-lg hover:border-slate-600 transition-colors">
      <div className="p-5 flex-1">
        <div className="flex items-start gap-4">
          <img
            src={personImage(doctor.image, doctor.name, config.backendUrl)}
            onError={initialsOnError(doctor.name)}
            alt=""
            loading="lazy"
            className="w-16 h-16 flex-shrink-0 rounded-full object-cover border border-slate-600"
          />
          <div className="min-w-0 flex-1">
            <h2 className="text-lg font-semibold text-nord-light leading-snug break-words">{doctor.name}</h2>
            <p className="text-sm text-slate-400">
              {[doctor.degree, doctor.department?.name].filter(Boolean).join(" · ") || "No department"}
            </p>
            <span
              className={`mt-2 inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${
                doctor.available ? "bg-emerald-500/15 text-emerald-300" : "bg-slate-600/40 text-slate-300"
              }`}
            >
              <span
                aria-hidden="true"
                className={`h-1.5 w-1.5 rounded-full ${doctor.available ? "bg-emerald-400" : "bg-slate-400"}`}
              />
              {doctor.available ? "Available" : "Unavailable"}
            </span>
          </div>
        </div>

        {doctor.speciality?.length > 0 && (
          <ul className="mt-4 flex flex-wrap gap-1.5" aria-label="Specialities">
            {doctor.speciality.map(spec => (
              <li key={spec} className="rounded-full bg-indigo-500/15 px-2.5 py-1 text-xs text-indigo-200">
                {spec}
              </li>
            ))}
          </ul>
        )}

        <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 rounded-lg bg-slate-900/40 p-3">
          <Detail label="Experience">{doctor.experience || "Not set"}</Detail>
          <Detail label="Consultation fee">{formatMoney(doctor.fees) || "Not set"}</Detail>
          <div className="col-span-2">
            <Detail label="Working hours">
              {hasSchedule ? (
                <>
                  {formatClock(start)} – {formatClock(end)}
                  <span className="block font-normal text-slate-300">{formatDays(days)}</span>
                </>
              ) : (
                <span className="font-normal text-slate-400">No schedule set</span>
              )}
            </Detail>
          </div>
        </dl>

        {expanded && (
          <dl id={detailsId} className="mt-4 space-y-3 border-t border-slate-700 pt-4">
            <div>
              <dt className="text-xs text-slate-400">About</dt>
              <dd className="mt-0.5 text-sm text-slate-200 leading-relaxed">
                {doctor.about || <span className="text-slate-400">No introduction yet</span>}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-400">Address</dt>
              <dd className="mt-0.5 text-sm text-slate-200">
                {address || <span className="text-slate-400">No address on file</span>}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-400">Sign-in email</dt>
              <dd className="mt-0.5 text-sm text-slate-200 break-all">{doctor.email}</dd>
            </div>
          </dl>
        )}
      </div>

      <div className="flex items-center gap-2 border-t border-slate-700 px-5 py-3">
        <button
          type="button"
          onClick={() => setExpanded(v => !v)}
          aria-expanded={expanded}
          aria-controls={detailsId}
          className="mr-auto inline-flex items-center gap-1 rounded text-sm text-nord-accent hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-nord-accent"
        >
          <FiChevronDown
            size={16}
            aria-hidden="true"
            className={`transition-transform ${expanded ? "rotate-180" : ""}`}
          />
          {expanded ? "Hide details" : "More details"}
        </button>
        <Button variant="secondary" size="sm" icon={FiEdit2} onClick={() => onEdit(doctor)} aria-label={`Edit ${doctor.name}`}>
          Edit
        </Button>
        <IconButton icon={FiTrash2} tone="danger" label={`Delete ${doctor.name}`} onClick={() => onDelete(doctor)} />
      </div>
    </li>
  );
}
