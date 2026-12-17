// Shows the support details from config. There is no contact-form endpoint, so no form is offered.
import { CalendarCheck, Mail, MapPin, Phone } from 'lucide-react';
import { Link } from 'react-router-dom';

import { BOOKING_PATH } from '../components/public/paths';
import PageHeader from '../components/public/PageHeader';
import { card, container, focusRing, primaryButton, secondaryButton } from '../components/public/ui';
import config from '../config';

const channels = [
  config.supportEmail && {
    icon: Mail,
    label: 'Email',
    value: config.supportEmail,
    href: `mailto:${config.supportEmail}`,
  },
  config.supportPhone && {
    icon: Phone,
    label: 'Phone',
    value: config.supportPhone,
    href: `tel:${config.supportPhone.replace(/[^\d+]/g, '')}`,
  },
  config.supportAddress && {
    icon: MapPin,
    label: 'Address',
    value: config.supportAddress,
  },
].filter(Boolean);

export default function Contact() {
  return (
    <div className="bg-medical-dark text-medical-text">
      <PageHeader title="Contact us" subtitle="Questions about an appointment or your account? Here is how to reach us." />

      <div className={`${container} grid grid-cols-1 gap-6 py-12 md:grid-cols-2 md:py-16`}>
        <section className={`${card} p-6 md:p-8`} aria-labelledby="contact-details">
          <h2 id="contact-details" className="mb-6 text-xl font-semibold">
            Get in touch
          </h2>
          {channels.length > 0 ? (
            <dl className="space-y-5">
              {channels.map(({ icon: Icon, label, value, href }) => (
                <div key={label} className="flex items-start gap-4">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-medical-blue/15">
                    <Icon className="h-5 w-5 text-medical-light-blue" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <dt className="text-sm text-medical-muted">{label}</dt>
                    <dd className="break-words font-medium">
                      {href ? (
                        <a href={href} className={`rounded text-medical-light-blue hover:underline ${focusRing}`}>
                          {value}
                        </a>
                      ) : (
                        <span className="whitespace-pre-line">{value}</span>
                      )}
                    </dd>
                  </div>
                </div>
              ))}
            </dl>
          ) : (
            <p className="text-medical-muted">
              Contact details have not been published yet. For anything about your appointments, sign in and use your
              dashboard.
            </p>
          )}
        </section>

        <section className={`${card} p-6 md:p-8`} aria-labelledby="contact-appointments">
          <span className="mb-5 flex h-10 w-10 items-center justify-center rounded-lg bg-medical-blue/15">
            <CalendarCheck className="h-5 w-5 text-medical-light-blue" aria-hidden="true" />
          </span>
          <h2 id="contact-appointments" className="mb-2 text-xl font-semibold">
            Booking or changing an appointment
          </h2>
          <p className="mb-6 text-medical-muted">
            You can book, view and cancel appointments yourself from your account, any time.
          </p>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Link to={BOOKING_PATH} className={`${primaryButton} px-5 py-2.5`}>
              Book an appointment
            </Link>
            <Link to="/dashboard/appointments" className={`${secondaryButton} px-5 py-2.5`}>
              My appointments
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
