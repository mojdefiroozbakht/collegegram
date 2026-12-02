import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { z } from 'zod';
import { Mail } from 'lucide-react';
import AuthLayout from '../components/layout/AuthLayout';
import AuthTabs from '../components/ui/AuthTabs';
import Button from '../components/ui/Button';
import Countdown from '../components/ui/Countdown';
import FormTitle from '../components/ui/FormTitle';
import OtpInput from '../components/ui/OtpInput';
import TextField from '../components/ui/TextField';
import { api } from '../lib/apiClient';
import { messageFor } from '../lib/errorMessages';
import { useAuth, type User as AuthUser } from '../context/auth';
import { destinationFromState } from '../lib/redirect';

const emailSchema = z.string().trim().toLowerCase().pipe(z.email());

const footer = (
  <>
    <span className="text-muted">حساب کاربری ندارید؟</span>
    <Link to="/register" className="font-bold text-primary">
      ثبت‌نام
    </Link>
  </>
);

export default function LoginOtpPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const auth = useAuth();

  const [step, setStep] = useState<'email' | 'code'>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [resendIn, setResendIn] = useState(60);
  const [canResend, setCanResend] = useState(false);
  const [round, setRound] = useState(0);

  async function requestCode(event?: FormEvent) {
    event?.preventDefault();
    setError(null);

    const parsed = emailSchema.safeParse(email);
    if (!parsed.success) {
      setError(email.trim() ? 'ایمیل معتبر نیست.' : 'ایمیل را وارد کنید.');
      return;
    }

    setBusy(true);
    try {
      const data = await api<{ resendAfterSeconds: number }>('/auth/otp/request', {
        method: 'POST',
        body: { email: parsed.data },
      });
      setEmail(parsed.data);
      setResendIn(data.resendAfterSeconds ?? 60);
      setCanResend(false);
      setRound((value) => value + 1);
      setCode('');
      setStep('code');
    } catch (err) {
      setError(messageFor(err));
    } finally {
      setBusy(false);
    }
  }

  async function verify(value: string) {
    if (value.length !== 6 || busy) return;

    setBusy(true);
    setError(null);
    try {
      const data = await api<{ token: string; user: AuthUser }>('/auth/otp/verify', {
        method: 'POST',
        body: { email, code: value },
      });
      auth.login(data.token, data.user);
      navigate(destinationFromState(location.state) ?? '/home', { replace: true });
    } catch (err) {
      setError(messageFor(err));
      setBusy(false);
    }
  }

  function handleCodeChange(value: string) {
    setCode(value);
    if (value.length === 6) verify(value);
  }

  if (step === 'email') {
    return (
      <AuthLayout tabs={<AuthTabs />} footer={footer}>
        <form className="flex flex-col" noValidate onSubmit={requestCode}>
          <FormTitle title="ورود با کد تایید" subtitle="ایمیل خود را وارد کنید." className="pb-[26px]" />

          <TextField
            label="ایمیل"
            icon={Mail}
            type="email"
            dir="ltr"
            placeholder="name@example.com"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            error={error}
            className="pb-[40px]"
          />

          <Button type="submit" loading={busy}>
            ارسال کد
          </Button>

          <Link to="/login" className="mt-[16px] text-center text-[13px] leading-[20px] font-semibold text-muted">
            ورود با گذرواژه →
          </Link>
        </form>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout tabs={<AuthTabs />} footer={footer}>
      <form
        className="flex flex-col"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          verify(code);
        }}
      >
        <FormTitle title="کد تأیید را وارد کنید" subtitle="کد ۶ رقمی ایمیل‌شده را وارد کنید." className="pb-[26px]" />

        <div className="flex flex-col gap-[6px] pb-[40px]">
          <p className="text-label font-semibold text-muted">
            کد ارسال‌شده به <bdi dir="ltr">{email}</bdi>
          </p>
          <OtpInput value={code} onChange={handleCodeChange} disabled={busy} error={error} />
        </div>

        <Button type="submit" loading={busy} disabled={code.length !== 6}>
          تأیید و ورود
        </Button>

        <div className="mt-[16px] flex items-center justify-center gap-[16px] text-[13px] leading-[20px] font-semibold text-muted">
          {canResend ? (
            <button type="button" onClick={() => requestCode()} className="cursor-pointer text-primary">
              ارسال دوباره‌ی کد
            </button>
          ) : (
            <span>
              ارسال دوباره تا <Countdown key={round} initialSeconds={resendIn} onComplete={() => setCanResend(true)} />
            </span>
          )}
          <button
            type="button"
            onClick={() => {
              setStep('email');
              setError(null);
            }}
            className="cursor-pointer"
          >
            تغییر ایمیل →
          </button>
        </div>
      </form>
    </AuthLayout>
  );
}
