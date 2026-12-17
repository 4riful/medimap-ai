/* eslint-disable react/prop-types -- prop-types is not a dependency of this project */
import { useRef, useState, useCallback, useContext, useMemo } from "react";
import FullCalendar from "@fullcalendar/react";
import timeGridPlugin from "@fullcalendar/timegrid";
import interactionPlugin from "@fullcalendar/interaction";
import axios from "axios";
import { toast } from "react-toastify";
import { FiAlertTriangle, FiInfo, FiLoader } from "react-icons/fi";
import { config } from "../../config";
import { formatSlotDate, formatSlotTime } from "../../components/doctor/format";
import { buttonStyles } from "../../components/doctor/styles";
import { PageHeader } from "../../components/doctor/ui";
import { DoctorContext } from "../../context/DoctorContext";
import { hospitalNow, normalizeUTC, SLICE_MINUTES } from "../../utils/slotHelper";

// Theme FullCalendar through its CSS variables and a few element selectors (dark card, readable text)
const calendarTheme = [
  "[--fc-border-color:theme(colors.slate.700)]",
  "[--fc-page-bg-color:theme(colors.slate.800)]",
  "[--fc-neutral-bg-color:theme(colors.slate.700/40%)]",
  "[--fc-today-bg-color:theme(colors.slate.700/50%)]",
  "[--fc-now-indicator-color:theme(colors.amber.400)]",
  "[&_.fc]:bg-transparent",
  "[&_.fc-toolbar]:flex-wrap [&_.fc-toolbar]:gap-3",
  "[&_.fc-toolbar-title]:text-lg sm:[&_.fc-toolbar-title]:text-2xl [&_.fc-toolbar-title]:font-semibold",
  "[&_.fc-col-header-cell-cushion]:py-2 [&_.fc-col-header-cell-cushion]:text-sm [&_.fc-col-header-cell-cushion]:font-medium",
  "[&_.fc-timegrid-slot-label-cushion]:text-xs [&_.fc-timegrid-slot-label-cushion]:text-slate-400",
  "[&_.fc-timegrid-slot]:cursor-pointer",
  "[&_.fc-button]:capitalize",
].join(" ");

// Slot colours. FullCalendar paints events with inline styles, so it needs colour values, not class
// names. Booked uses the same blue as the "Booked" status badge; all three keep white text readable.
const SLOT_STATUS = {
  available: { label: "Available", color: "rgb(4, 120, 87)", dot: "bg-emerald-700" }, // emerald-700
  booked: { label: "Booked", color: "rgb(37, 99, 235)", dot: "bg-blue-600" }, // blue-600
  blocked: { label: "Blocked", color: "rgb(185, 28, 28)", dot: "bg-red-700" }, // red-700
};
const slotStatus = (status) => SLOT_STATUS[status] || SLOT_STATUS.booked;

// Same breakpoint as Tailwind's `sm`
const isNarrowScreen = () =>
  typeof window !== "undefined" && window.matchMedia("(max-width: 639px)").matches;

export default function DoctorSlots() {
  const calendarRef = useRef(null);
  const { dToken } = useContext(DoctorContext);
  const [loadingSlot, setLoadingSlot] = useState(null);
  const [fetching, setFetching] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [narrow] = useState(isNarrowScreen);
  const baseURL = config.backendUrl;
  // Stable object so the event source below is not recreated (and refetched) on every render
  const headers = useMemo(() => ({ Authorization: `Bearer ${dToken}` }), [dToken]);

  const timeUntil = useCallback(iso => {
    const diff = normalizeUTC(iso).getTime() - hospitalNow(config.timeZone).getTime();
    const m = Math.round(diff / 60000);
    if (m < 0) return "in the past";
    if (m < 60) return `in ${m}m`;
    const h = Math.round(m / 60);
    if (h < 24) return `in ${h}h`;
    return `in ${Math.round(h / 24)}d`;
  }, []);

  const fetchEvents = useCallback(async (info, success) => {
    try {
      const { data } = await axios.get(
        `${baseURL}/api/doctor/slots`,
        {
          params: { start: info.startStr.slice(0, 10), end: info.endStr.slice(0, 10) },
          headers
        }
      );
      if (!data.success) throw new Error(data.message);
      setLoadError(false);

      success(
        data.slots.map(({ slot, status }) => {
          const s = normalizeUTC(slot);
          return {
            id: slot,
            start: s,
            end: new Date(s.getTime() + SLICE_MINUTES * 60000),
            backgroundColor: slotStatus(status).color,
            borderColor: "transparent",
            textColor: "white",
            extendedProps: { status }
          };
        })
      );
    } catch (err) {
      setLoadError(true);
      toast.error(err.message || "Could not load slots");
    }
  }, [baseURL, headers]);

  const onEventClick = useCallback(async ({ event }) => {
    const slot = event.id;
    const stat = event.extendedProps.status;

    if (stat === "booked") {
      toast.error("Cannot modify a booked slot");
      return;
    }

    const willBlock = stat !== "blocked";
    const action = willBlock ? "Block" : "Unblock";
    if (
      !window.confirm(
        `${action} ${formatSlotTime(slot)} on ${formatSlotDate(slot)}?`
      )
    )
      return;

    setLoadingSlot(slot);
    try {
      const { data } = await axios.put(
        `${baseURL}/api/doctor/slots/availability`,
        { slot, isBlocked: willBlock },
        { headers }
      );
      if (!data.success) throw new Error(data.message);
      toast.success(`Slot ${action.toLowerCase()}ed`);
      calendarRef.current.getApi().refetchEvents();
    } catch (err) {
      toast.error(err.response?.data?.message || err.message);
    } finally {
      setLoadingSlot(null);
    }
  }, [baseURL, headers]);

  const onDateClick = useCallback(async arg => {
    // snap to the 30-min grid
    const d = new Date(arg.date);
    d.setMinutes(Math.floor(d.getMinutes() / SLICE_MINUTES) * SLICE_MINUTES, 0, 0);
    const iso = d.toISOString();

    if (
      !window.confirm(
        `Block ${formatSlotTime(iso)} on ${formatSlotDate(iso)}?`
      )
    )
      return;

    setLoadingSlot(iso);
    try {
      const { data } = await axios.put(
        `${baseURL}/api/doctor/slots/availability`,
        { slot: iso, isBlocked: true },
        { headers }
      );
      if (!data.success) throw new Error(data.message);
      toast.success("Slot blocked");
      calendarRef.current.getApi().refetchEvents();
    } catch (err) {
      toast.error(err.response?.data?.message || err.message);
    } finally {
      setLoadingSlot(null);
    }
  }, [baseURL, headers]);

  const retry = () => calendarRef.current?.getApi().refetchEvents();

  return (
    <div className="mx-auto max-w-6xl p-2 sm:p-4">
      <PageHeader
        title="Manage slots"
        description="Click an empty time or an available slot to block it. Click a blocked slot to make it available again."
        actions={
          <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate-300" aria-label="Legend">
            {Object.entries(SLOT_STATUS).map(([key, { label, dot }]) => (
              <Legend key={key} color={dot} text={label} />
            ))}
          </ul>
        }
      />

      <div className="mb-3 min-h-[1.5rem] text-sm" aria-live="polite">
        {loadingSlot ? (
          <p className="flex items-center gap-2 text-slate-300">
            <FiLoader className="animate-spin" aria-hidden="true" /> Saving your change…
          </p>
        ) : fetching ? (
          <p className="flex items-center gap-2 text-slate-400">
            <FiLoader className="animate-spin" aria-hidden="true" /> Loading slots…
          </p>
        ) : loadError ? (
          <div role="alert" className="flex flex-wrap items-center gap-3 text-amber-300">
            <span className="flex items-center gap-2">
              <FiAlertTriangle aria-hidden="true" /> We couldn&apos;t load your slots for this period.
            </span>
            <button type="button" onClick={retry} className={`${buttonStyles.secondary} py-1`}>
              Try again
            </button>
          </div>
        ) : (
          <p className="flex items-start gap-2 text-slate-400">
            <FiInfo className="mt-0.5 shrink-0" aria-hidden="true" /> Times are shown in the hospital&apos;s time zone ({config.timeZone}).
            Booked slots can&apos;t be changed here.
          </p>
        )}
      </div>

      <div
        className={`rounded-xl border border-slate-700 bg-slate-800 p-2 text-nord-light shadow-lg sm:p-4 ${calendarTheme} ${
          loadingSlot ? "pointer-events-none opacity-70" : ""
        }`}
        aria-busy={!!loadingSlot || fetching}
      >
        <FullCalendar
          ref={calendarRef}
          plugins={[timeGridPlugin, interactionPlugin]}
          // Slots hold the hospital's wall-clock time in UTC fields, so the calendar runs in UTC
          // and its "now" is the hospital's current time
          timeZone="UTC"
          now={() => hospitalNow(config.timeZone)}
          initialView={narrow ? "timeGridDay" : "timeGridWeek"}
          headerToolbar={
            narrow
              ? { left: "title", right: "today prev,next" }
              : { left: "prev,next today", center: "title", right: "timeGridWeek,timeGridDay" }
          }
          titleFormat={narrow ? { weekday: "short", month: "short", day: "numeric" } : undefined}
          buttonText={{ today: "Today", week: "Week", day: "Day" }}
          buttonHints={{ prev: "Previous $0", next: "Next $0" }}
          slotMinTime="06:00:00"
          slotMaxTime="20:00:00"
          slotDuration="00:30:00"
          allDaySlot={false}
          selectable     // ← enables a hand cursor on blank cells
          dateClick={onDateClick}
          events={fetchEvents}
          loading={setFetching}
          eventClick={onEventClick}
          eventTimeFormat={{ hour: "numeric", minute: "2-digit", hour12: true }}
          displayEventEnd={false}
          eventContent={evt => {
            const { label } = slotStatus(evt.event.extendedProps.status);
            return (
              // Status is written out, not only shown by colour
              <div
                title={`${label}, ${timeUntil(evt.event.start)}`}
                className="flex h-full w-full cursor-pointer select-none items-center justify-center gap-1 truncate px-1 text-xs font-medium"
              >
                <span>{evt.timeText}</span>
                <span aria-hidden="true">·</span>
                <span>{label}</span>
              </div>
            );
          }}
          nowIndicator
          height="auto"
        />
      </div>
    </div>
  );
}

function Legend({ color, text }) {
  return (
    <li className="flex items-center gap-1.5">
      <span className={`${color} h-3 w-3 rounded-full`} aria-hidden="true" />
      {text}
    </li>
  );
}
