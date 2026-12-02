import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { User } from 'lucide-react';
import AuthLayout from '../components/layout/AuthLayout';
import AuthTabs from '../components/ui/AuthTabs';
import Button from '../components/ui/Button';
import Divider from '../components/ui/Divider';
import FormTitle from '../components/ui/FormTitle';
import PasswordField from '../components/ui/PasswordField';
import TextField from '../components/ui/TextField';
import { api, ApiError } from '../lib/apiClient';
import { messageFor } from '../lib/errorMessages';
import { useAuth, type User as AuthUser } from '../context/auth';
import { destinationFromState } from '../lib/redirect';

const schema = z.object({
  identifier: z.string().trim().min(1, { message: 'نام کاربری یا ایمیل را وارد کنید.' }),
  password: z.string().min(1, { message: 'گذرواژه را وارد کنید.' }),
});

type LoginValues = z.infer<typeof schema>;

export default function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const auth = useAuth();
  const [serverError, setServerError] = useState<ApiError | null>(null);

  const {
    register,
    handleSubmit,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({ resolver: zodResolver(schema) });

  const typedEmail = () => {
    const identifier = getValues('identifier')?.trim() ?? '';
    return identifier.includes('@') ? identifier.toLowerCase() : undefined;
  };

  async function onSubmit(values: LoginValues) {
    setServerError(null);
    try {
      const data = await api<{ token: string; user: AuthUser }>('/auth/login', { method: 'POST', body: values });
      auth.login(data.token, data.user);
      navigate(destinationFromState(location.state) ?? '/home', { replace: true });
    } catch (err) {
      setServerError(err instanceof ApiError ? err : new ApiError(0, 'UNKNOWN', ''));
    }
  }

  return (
    <AuthLayout
      tabs={<AuthTabs />}
      footer={
        <>
          <span className="text-muted">حساب کاربری ندارید؟</span>
          <Link to="/register" className="font-bold text-primary">
            ثبت‌نام
          </Link>
        </>
      }
    >
      <form className="flex flex-col" noValidate onSubmit={handleSubmit(onSubmit)}>
        <FormTitle title="خوش آمدید!" subtitle="برای ادامه وارد حساب خود شوید." className="pb-[26px]" />

        {serverError && (
          <div role="alert" className="mb-[16px] rounded-field bg-active px-[14px] py-[10px] text-sub text-on-active">
            {messageFor(serverError)}
            {serverError.code === 'EMAIL_NOT_VERIFIED' && (
              <>
                {' '}
                <Link to="/verify-email" state={{ email: typedEmail(), needsCode: true }} className="font-bold underline">
                  تأیید ایمیل
                </Link>
              </>
            )}
          </div>
        )}

        <TextField
          label="نام کاربری یا ایمیل"
          icon={User}
          placeholder="مثلاً maryam.rz"
          autoComplete="username"
          error={errors.identifier?.message}
          className="pb-[32px]"
          {...register('identifier')}
        />

        <PasswordField
          label="گذرواژه"
          placeholder="گذرواژه خود را وارد کنید"
          autoComplete="current-password"
          error={errors.password?.message}
          className="pb-[40px]"
          labelEnd={
            <Link to="/forgot-password" className="text-[12px] leading-[18px] font-semibold text-primary">
              گذرواژه را فراموش کرده‌اید؟
            </Link>
          }
          {...register('password')}
        />

        <Button type="submit" loading={isSubmitting}>
          ورود
        </Button>

        <Divider />

        <Button variant="outline" onClick={() => navigate('/login/otp', { state: location.state })}>
          ورود با کد تایید
        </Button>
      </form>
    </AuthLayout>
  );
}
