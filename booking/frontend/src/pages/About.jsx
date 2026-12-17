import { BrainCircuit, CalendarCheck, ShieldAlert } from 'lucide-react';
import { Link } from 'react-router-dom';

import { BOOKING_PATH } from '../components/public/paths';
import PageHeader from '../components/public/PageHeader';
import { card, container, primaryButton, secondaryButton } from '../components/public/ui';
import config from '../config';

const points = [
  {
    icon: BrainCircuit,
    title: 'Symptom-based guidance',
    text: 'Describe your symptoms in plain words and a machine-learning classifier suggests the department most likely to help. You can always choose a different one.',
  },
  {
    icon: CalendarCheck,
    title: 'Booking in a few steps',
    text: 'See the doctors in each department, their fees and working hours, and book a time that suits you from your account.',
  },
  {
    icon: ShieldAlert,
    title: 'Not a diagnosis',
    text: 'Suggestions are there to point you in the right direction. They do not replace a doctor. In an emergency, contact your local emergency services.',
  },
];

export default function About() {
  return (
    <div className="bg-medical-dark text-medical-text">
      <PageHeader
        title={`About ${config.appName}`}
        subtitle="We help you get from “something feels wrong” to the right specialist, without guessing which department to call."
      />
      <div className={`${container} py-12 md:py-16`}>
        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          {points.map(({ icon: Icon, title, text }) => (
            <section key={title} className={`${card} p-6`}>
              <span className="mb-5 flex h-11 w-11 items-center justify-center rounded-xl bg-medical-blue/15">
                <Icon className="h-5 w-5 text-medical-light-blue" aria-hidden="true" />
              </span>
              <h2 className="mb-2 text-xl font-semibold">{title}</h2>
              <p className="text-medical-muted">{text}</p>
            </section>
          ))}
        </div>

        <div className={`${card} mt-10 flex flex-col gap-4 p-6 md:flex-row md:items-center md:justify-between md:p-8`}>
          <div>
            <h2 className="text-xl font-semibold">Ready to see a doctor?</h2>
            <p className="mt-1 text-medical-muted">Browse departments, or go straight to booking.</p>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Link to="/departments" className={`${secondaryButton} px-5 py-2.5`}>
              Browse departments
            </Link>
            <Link to={BOOKING_PATH} className={`${primaryButton} px-5 py-2.5`}>
              Book an appointment
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
