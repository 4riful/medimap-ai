import { Link, Navigate, useLocation, useSearchParams } from 'react-router-dom';
import { AuthCard, MailIcon, linkClass } from '../components/auth/AuthUI';

const VerifyEmail = () => {
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const email = location.state?.email;

  // The link in the verification email points here (/verify?token=...);
  // hand it to the page that actually verifies the token.
  const token = searchParams.get('token');
  if (token) {
    return <Navigate to={`/verify-code?token=${encodeURIComponent(token)}`} replace />;
  }

  return (
    <AuthCard
      icon={<MailIcon />}
      title="Check your inbox"
      subtitle={
        email ? (
          <>
            We sent a verification link to{' '}
            <span className="font-medium text-medical-text break-all">{email}</span>.
          </>
        ) : (
          'We sent a verification link to the email address you signed up with.'
        )
      }
      footer={
        <>
          Already verified?{' '}
          <Link to="/login" className={linkClass}>Sign in</Link>
        </>
      }
    >
      <div className="space-y-5">
        <ol className="space-y-3 rounded-xl bg-medical-surface/60 border border-medical-line p-4 text-sm text-medical-subtle">
          <li className="flex gap-3">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-medical-blue/20 text-xs font-semibold text-medical-light-blue">1</span>
            <span>Open the email and click the verification link to activate your account.</span>
          </li>
          <li className="flex gap-3">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-medical-blue/20 text-xs font-semibold text-medical-light-blue">2</span>
            <span>Can’t find it? Check your spam or promotions folder.</span>
          </li>
          <li className="flex gap-3">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-medical-blue/20 text-xs font-semibold text-medical-light-blue">3</span>
            <span>
              Still nothing, or the link expired?{' '}
              <Link to="/login" className={linkClass}>Sign in</Link>{' '}
              with your email and password and we’ll send you a fresh link.
            </span>
          </li>
        </ol>

        <Link
          to="/verify-code"
          state={email ? { email } : undefined}
          className="w-full inline-flex items-center justify-center rounded-lg bg-medical-blue px-4 py-3 font-semibold text-white shadow-md transition-colors hover:bg-medical-blue-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-medical-light-blue focus-visible:ring-offset-2 focus-visible:ring-offset-medical-deep"
        >
          Enter a verification code
        </Link>
      </div>
    </AuthCard>
  );
};

export default VerifyEmail;
