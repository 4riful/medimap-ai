/* eslint-disable react/prop-types -- small presentational components; the project does not depend on prop-types */
import { FiActivity } from 'react-icons/fi';

/** The square logo tile shown next to the app name (sidebar, navbar on phones, login). */
const BrandMark = ({ size = 'md' }) => {
  const box = size === 'lg' ? 'h-12 w-12 rounded-2xl' : 'h-9 w-9 rounded-xl';
  const icon = size === 'lg' ? 26 : 20;
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center bg-indigo-500/15 text-indigo-300 ring-1 ring-inset ring-indigo-400/30 ${box}`}
      aria-hidden="true"
    >
      <FiActivity size={icon} />
    </span>
  );
};

export default BrandMark;
