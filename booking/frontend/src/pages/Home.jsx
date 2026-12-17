/* eslint-disable react/prop-types -- prop-types is not a declared dependency of this site */
import { ArrowRight, CalendarCheck, MessageCircle, ShieldCheck, Stethoscope, UserRound } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';

import ChatWidget from '../components/public/ChatWidget';
import DepartmentCard from '../components/public/DepartmentCard';
import DoctorCard from '../components/public/DoctorCard';
import { BOOKING_PATH, departmentDoctorsPath } from '../components/public/paths';
import { EmptyState, ErrorState, LoadingState } from '../components/public/States';
import { card, container, focusRing, primaryButton, secondaryButton } from '../components/public/ui';
import usePublicList from '../components/public/usePublicList';
import config from '../config';

const chatEnabled = Boolean(config.botpressClientId);

const HOME_DEPARTMENTS = 6;
const HOME_DOCTORS = 8;
const HERO_DEPARTMENTS = 12;

function SectionHeading({ title, subtitle, linkTo, linkLabel }) {
  return (
    <div className="mb-10 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h2 className="text-3xl font-bold text-medical-text">{title}</h2>
        {subtitle && <p className="mt-2 text-medical-muted">{subtitle}</p>}
      </div>
      {linkTo && (
        <Link to={linkTo} className={`${secondaryButton} self-start px-4 py-2 text-sm sm:self-auto`}>
          {linkLabel}
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      )}
    </div>
  );
}

/** Hero side panel: the real departments, each linking to its doctors. Hidden until there is data. */
function HeroDepartments({ departments, doctorCount }) {
  if (departments.length === 0) return null;
  const shown = departments.slice(0, HERO_DEPARTMENTS);
  return (
    <aside aria-labelledby="hero-departments" className={`${card} hidden p-6 shadow-2xl shadow-black/30 lg:block`}>
      {/* A worked example of the flow, labelled as an example (not a real patient or a real result) */}
      <figure className="mb-6 rounded-xl bg-medical-deep p-4">
        <figcaption className="mb-3 text-xs font-semibold uppercase tracking-wider text-medical-subtle">Example</figcaption>
        <p className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-sm bg-medical-blue px-4 py-2 text-sm text-white">
          Itchy red patches on my arms for a week
        </p>
        <div className="mt-3 flex items-center gap-3">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-medical-blue/20">
            <Stethoscope className="h-4 w-4 text-medical-light-blue" aria-hidden="true" />
          </span>
          <p className="rounded-2xl rounded-bl-sm bg-medical-surface px-4 py-2 text-sm">
            This sounds like <span className="font-semibold text-medical-light-blue">Dermatology</span>. Want to see
            their doctors?
          </p>
        </div>
      </figure>
      <div className="mb-5 flex items-baseline justify-between gap-4">
        <h2 id="hero-departments" className="text-lg font-semibold">
          Departments we cover
        </h2>
        <p className="text-sm text-medical-muted">
          {departments.length} departments{doctorCount > 0 && ` · ${doctorCount} doctors`}
        </p>
      </div>
      <ul className="flex flex-wrap gap-2">
        {shown.map(d => (
          <li key={d._id}>
            <Link
              to={departmentDoctorsPath(d.name)}
              className={`inline-flex items-center gap-2 rounded-full bg-medical-deep px-4 py-2 text-sm text-medical-text/90 transition-colors hover:bg-medical-blue/20 hover:text-medical-text ${focusRing}`}
            >
              <Stethoscope className="h-4 w-4 text-medical-light-blue" aria-hidden="true" />
              {d.name}
            </Link>
          </li>
        ))}
      </ul>
    </aside>
  );
}

export default function Home() {
  const [chatOpen, setChatOpen] = useState(false);
  const departments = usePublicList('departments');
  const doctors = usePublicList('doctors');

  const departmentNames = useMemo(
    () => Object.fromEntries(departments.items.map(d => [d._id, d.name])),
    [departments.items]
  );

  const steps = [
    {
      icon: MessageCircle,
      title: 'Describe your symptoms',
      text: chatEnabled
        ? 'Chat with our assistant here on the home page. It asks a few questions about how you feel.'
        : 'Know which department you need? Pick it directly from our list of departments.',
    },
    {
      icon: Stethoscope,
      title: 'Get a suggested department',
      text: 'A symptom classifier suggests the department most likely to help. It is guidance, not a diagnosis, and you can always pick another department.',
    },
    {
      icon: CalendarCheck,
      title: 'Book a doctor',
      text: 'Pick a doctor in that department and choose a time that suits you.',
    },
  ];

  return (
    <div className="bg-medical-dark text-medical-text">
      {/* Hero */}
      <section className="relative overflow-hidden">
        <div
          className="absolute inset-0 bg-gradient-radial from-medical-navy/60 via-medical-dark to-medical-dark"
          aria-hidden="true"
        />
        <div className={`${container} relative grid items-center gap-12 py-16 md:py-24 lg:grid-cols-2`}>
          <div className="space-y-7">
            <h1 className="text-4xl font-bold leading-tight tracking-tight [text-wrap:balance] md:text-6xl">
              Not sure who to see?
              <span className="block text-medical-light-blue [text-wrap:balance]">Start with how you feel.</span>
            </h1>
            <p className="max-w-xl text-lg text-medical-muted md:text-xl">
              Describe your symptoms in your own words. We suggest the department most likely to help, then you book a
              doctor there.
            </p>
            <div className="flex flex-col gap-3 sm:flex-row">
              {chatEnabled ? (
                <button type="button" onClick={() => setChatOpen(true)} className={`${primaryButton} px-6 py-3`}>
                  <MessageCircle className="h-5 w-5" aria-hidden="true" />
                  Describe your symptoms
                </button>
              ) : (
                <Link to={BOOKING_PATH} className={`${primaryButton} px-6 py-3`}>
                  <CalendarCheck className="h-5 w-5" aria-hidden="true" />
                  Book an appointment
                </Link>
              )}
              <Link to="/departments" className={`${secondaryButton} px-6 py-3`}>
                Browse departments
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
            <ul className="flex flex-wrap gap-x-6 gap-y-2 pt-2 text-sm text-medical-muted">
              {departments.items.length > 0 && (
                <li className="flex items-center gap-2">
                  <Stethoscope className="h-4 w-4 text-medical-light-blue" aria-hidden="true" />
                  {departments.items.length} departments
                </li>
              )}
              {doctors.items.length > 0 && (
                <li className="flex items-center gap-2">
                  <UserRound className="h-4 w-4 text-medical-light-blue" aria-hidden="true" />
                  {doctors.items.length} doctors
                </li>
              )}
              <li className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-medical-light-blue" aria-hidden="true" />
                Guidance, not a diagnosis
              </li>
            </ul>
          </div>
          <HeroDepartments departments={departments.items} doctorCount={doctors.items.length} />
        </div>
      </section>

      {/* How it works */}
      <section className="bg-medical-navy py-16 md:py-20" aria-labelledby="how-it-works">
        <div className={container}>
          <h2 id="how-it-works" className="mb-10 text-3xl font-bold">How it works</h2>
          <ol className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {steps.map(({ icon: Icon, title, text }, i) => (
              <li key={title} className={`${card} bg-medical-dark p-6`}>
                <div className="mb-5 flex items-center gap-3">
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-medical-blue/15">
                    <Icon className="h-5 w-5 text-medical-light-blue" aria-hidden="true" />
                  </span>
                  <span className="text-sm font-medium text-medical-muted">Step {i + 1}</span>
                </div>
                <h3 className="mb-2 text-xl font-semibold">{title}</h3>
                <p className="text-medical-muted">{text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Departments */}
      <section className="py-16 md:py-20">
        <div className={container}>
          <SectionHeading
            title="Our departments"
            subtitle="Choose a department to see its doctors."
            linkTo={departments.items.length > HOME_DEPARTMENTS ? '/departments' : undefined}
            linkLabel={`All ${departments.items.length} departments`}
          />
          {departments.loading ? (
            <LoadingState label="Loading departments…" />
          ) : departments.error ? (
            <ErrorState title="Departments could not be loaded" message={departments.error} onRetry={departments.retry} />
          ) : departments.items.length === 0 ? (
            <EmptyState title="No departments yet" message="Departments will appear here once they are set up." />
          ) : (
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {departments.items.slice(0, HOME_DEPARTMENTS).map(d => (
                <DepartmentCard key={d._id} department={d} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Doctors */}
      <section className="bg-medical-navy py-16 md:py-20">
        <div className={container}>
          <SectionHeading
            title="Meet our doctors"
            linkTo={doctors.items.length > HOME_DOCTORS ? '/doctors' : undefined}
            linkLabel={`All ${doctors.items.length} doctors`}
          />
          {doctors.loading ? (
            <LoadingState label="Loading doctors…" />
          ) : doctors.error ? (
            <ErrorState title="Doctors could not be loaded" message={doctors.error} onRetry={doctors.retry} />
          ) : doctors.items.length === 0 ? (
            <EmptyState title="No doctors listed yet" message="Please check back soon." />
          ) : (
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {doctors.items.slice(0, HOME_DOCTORS).map(doc => (
                <DoctorCard key={doc._id} doctor={doc} departmentName={departmentNames[doc.department]} />
              ))}
            </div>
          )}
        </div>
      </section>

      {chatEnabled && <ChatWidget open={chatOpen} onOpenChange={setChatOpen} />}
    </div>
  );
}
