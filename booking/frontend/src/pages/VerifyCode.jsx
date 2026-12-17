import { useState, useEffect, useContext } from 'react'
import { Link, useSearchParams, useNavigate, useLocation } from 'react-router-dom'
import axios from 'axios'
import { toast } from 'react-toastify'
import { AppContext } from '../context/AppContext'
import {
  AuthCard, Field, SubmitButton, FormAlert, ShieldIcon, Spinner, linkClass,
} from '../components/auth/AuthUI'

// People often paste the whole link from the email; pull the token out of it
function extractToken(value) {
  const trimmed = value.trim()
  const match = trimmed.match(/[?&]token=([^&#\s]+)/)
  return match ? decodeURIComponent(match[1]) : trimmed
}

export default function VerifyCode() {
  const { backendUrl } = useContext(AppContext)
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const location = useLocation()
  const email = location.state?.email

  // Manual token entry (prefill from URL if present)
  const [token, setToken] = useState(searchParams.get('token') || '')
  const [phase, setPhase] = useState('idle') // 'idle' | 'verifying' | 'success' | 'error'
  const [inputError, setInputError] = useState('')
  const [serverError, setServerError] = useState('')
  const fromLink = Boolean(searchParams.get('token'))

  // Auto‑verify if URL had ?token=…
  useEffect(() => {
    const urlToken = searchParams.get('token')
    if (urlToken) {
      handleVerify(urlToken)
    }
    // eslint-disable-next-line
  }, [])

  const handleVerify = async (raw) => {
    const tkn = extractToken(raw)
    setServerError('')
    if (!tkn) {
      setInputError('Paste the verification code or link from your email.')
      document.getElementById('verify-token')?.focus()
      return
    }
    setInputError('')
    setPhase('verifying')
    try {
      const { data } = await axios.get(
        `${backendUrl}/api/user/verify?token=${encodeURIComponent(tkn)}`
      )
      if (data.success) {
        setPhase('success')
        toast.success(data.message || 'Email verified!')
        setTimeout(() => navigate('/login'), 2000)
      } else {
        setPhase('error')
        setServerError(data.message || 'Verification failed')
      }
    } catch (err) {
      setPhase('error')
      setServerError(
        err.response?.data?.message ||
        (err.response ? 'Verification failed' : 'We couldn’t reach the server. Check your internet connection and try again.')
      )
    }
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    handleVerify(token)
  }

  if (phase === 'success') {
    return (
      <AuthCard
        icon={<ShieldIcon />}
        title="Email verified"
        subtitle="Your account is ready. Taking you to sign in…"
      >
        <div className="flex flex-col items-center gap-4" role="status">
          <Spinner className="h-6 w-6 text-medical-light-blue" />
          <Link to="/login" className={linkClass}>Go to sign in now</Link>
        </div>
      </AuthCard>
    )
  }

  // Opened from the email link: show progress instead of an empty form
  if (fromLink && phase === 'verifying') {
    return (
      <AuthCard icon={<ShieldIcon />} title="Verifying your email" subtitle="This only takes a moment.">
        <div className="flex justify-center" role="status" aria-label="Verifying">
          <Spinner className="h-8 w-8 text-medical-light-blue" />
        </div>
      </AuthCard>
    )
  }

  return (
    <AuthCard
      icon={<ShieldIcon />}
      title="Verify your email"
      subtitle={
        email ? (
          <>
            We sent a verification link to{' '}
            <span className="font-medium text-medical-text break-all">{email}</span>.
            Open it, or paste the code or link from that email below.
          </>
        ) : (
          'Open the link in your verification email, or paste the code or link from it below.'
        )
      }
      footer={
        <>
          Already verified?{' '}
          <Link to="/login" className={linkClass}>Sign in</Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        {phase === 'error' && (
          <FormAlert>
            <p className="font-medium">We couldn’t verify your email.</p>
            <p className="mt-1">{serverError}</p>
            <p className="mt-2 text-red-200/80">
              Links expire after a while. To get a new one,{' '}
              <Link to="/login" className="underline underline-offset-2 hover:text-medical-text">sign in</Link>{' '}
              with your email and password and we’ll send a fresh link.
            </p>
          </FormAlert>
        )}

        <Field
          id="verify-token"
          label="Verification code or link"
          type="text"
          name="token"
          autoComplete="one-time-code"
          spellCheck={false}
          placeholder="Paste the code or link from your email"
          value={token}
          onChange={(e) => { setToken(e.target.value); setInputError('') }}
          error={inputError}
          disabled={phase === 'verifying'}
          required
        />

        <SubmitButton loading={phase === 'verifying'} loadingText="Verifying…">
          Verify email
        </SubmitButton>

        <p className="text-center text-sm text-medical-subtle">
          Can’t find the email? Check your spam folder.
        </p>
      </form>
    </AuthCard>
  )
}
