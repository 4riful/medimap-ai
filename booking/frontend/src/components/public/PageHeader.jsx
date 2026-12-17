/* eslint-disable react/prop-types -- prop-types is not a declared dependency of this site */
import { container } from './ui';

/** Title band at the top of each public page. */
export default function PageHeader({ title, subtitle, children }) {
  return (
    <header className="border-b border-medical-line/40 bg-medical-deep">
      <div className={`${container} py-12 md:py-16`}>
        <h1 className="text-3xl font-bold text-medical-text md:text-5xl">{title}</h1>
        {subtitle && <p className="mt-3 max-w-2xl text-lg text-medical-muted">{subtitle}</p>}
        {children}
      </div>
    </header>
  );
}
