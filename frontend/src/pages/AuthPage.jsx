import { useState } from 'react';
import Brand from '../components/Brand.jsx';
import { login, register } from '../services/authService.js';

function FeatureIcon({ type }) {
  if (type === 'calendar') {
    return <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18M8 14h2m4 0h2m-8 3h2"/></svg>;
  }
  if (type === 'shield') {
    return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z"/><path d="m9 12 2 2 4-4"/></svg>;
  }
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13 2 4 14h7l-1 8 10-13h-7l1-7Z"/></svg>;
}

function HeroPanel() {
  return (
    <aside className="auth-hero">
      <div className="auth-hero-light auth-light-one" />
      <div className="auth-hero-light auth-light-two" />
      <div className="auth-hero-glow" />
      <div className="auth-hero-content">
        <Brand />
        <div className="auth-hero-message">
          <p className="auth-kicker">MAKE IT A NIGHT TO REMEMBER</p>
          <h1>Discover. Book.<br/><em>Experience.</em></h1>
          <p className="auth-hero-copy">Your gateway to the best events, concerts and more.</p>
        </div>
        <div className="auth-features">
          <div><FeatureIcon type="calendar"/><span>Upcoming<br/>Events</span></div>
          <div><FeatureIcon type="shield"/><span>Secure<br/>Bookings</span></div>
          <div><FeatureIcon type="bolt"/><span>Instant<br/>Confirmation</span></div>
        </div>
      </div>
    </aside>
  );
}

function FieldIcon({ type }) {
  if (type === 'name') return <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/></svg>;
  if (type === 'email') return <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m4 7 8 6 8-6"/></svg>;
  if (type === 'phone') return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 16.5v3a2 2 0 0 1-2.2 2A19.8 19.8 0 0 1 10.2 18a19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 1.9 3.2 2 2 0 0 1 3.9 1h3a2 2 0 0 1 2 1.7l.5 2.7a2 2 0 0 1-.6 1.8L7.5 8.5a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 1.8-.6l2.7.5a2 2 0 0 1 1.7 2Z"/></svg>;
  return <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 1 1 8 0v3m-4 5v2"/></svg>;
}

function AuthField({ id, label, type = 'text', value, onChange, placeholder, autoComplete, required = true, prefix, invalid }) {
  const [visible, setVisible] = useState(false);
  const inputType = type === 'password' ? (visible ? 'text' : 'password') : (type === 'phone' ? 'tel' : (type === 'name' ? 'text' : type));
  return (
    <label className={`auth-field${invalid ? ' field-invalid' : ''}`} htmlFor={id}>
      <span className="field-icon"><FieldIcon type={type === 'password' ? 'password' : type}/></span>
      {prefix && <span className="field-prefix">{prefix}</span>}
      <input id={id} name={id} type={inputType} value={value} onChange={onChange} placeholder={placeholder || label} autoComplete={autoComplete} required={required} aria-invalid={Boolean(invalid)}/>
      {type === 'password' && <button className="password-toggle" type="button" onClick={() => setVisible((current) => !current)} aria-label={visible ? 'Hide password' : 'Show password'}>{visible ? 'Hide' : 'Show'}</button>}
    </label>
  );
}

function safeRedirect(fallback = '/') {
  const target = new URLSearchParams(window.location.search).get('redirect') || fallback;
  return target.startsWith('/') && !target.startsWith('//') ? target : '/';
}

export default function AuthPage({ mode, redirectTo = '/' }) {
  const isLogin = mode === 'login';
  const [values, setValues] = useState({ fullName: '', phone: '', email: '', password: '', confirmPassword: '' });
  const [error, setError] = useState('');
  const [registrationSuccess, setRegistrationSuccess] = useState(false);
  const [loading, setLoading] = useState(false);

  const update = (field) => (event) => {
    setValues((current) => ({ ...current, [field]: event.target.value }));
    if (error) setError('');
    if (registrationSuccess) setRegistrationSuccess(false);
  };

  const finishLogin = (data) => {
    window.localStorage.setItem('seatSceneToken', data.token);
    if (data.user) window.localStorage.setItem('seatSceneUser', JSON.stringify(data.user));
    window.dispatchEvent(new Event('seat-scene:auth-changed'));
    window.location.assign(safeRedirect(redirectTo));
  };

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    if (!isLogin && values.password !== values.confirmPassword) {
      setError('Your passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      if (isLogin) {
        const data = await login({ email: values.email.trim(), password: values.password });
        finishLogin(data);
      } else {
        await register({
          fullName: values.fullName.trim(),
          email: values.email.trim(),
          ...(values.phone.trim() && { phone: `+91${values.phone.trim()}` }),
          password: values.password,
        });
        setRegistrationSuccess(true);
        setValues((current) => ({ ...current, password: '', confirmPassword: '' }));
      }
    } catch (requestError) {
      setError(requestError.message || 'We could not complete your request. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="auth-page">
      <div className="auth-card">
        <HeroPanel />
        <section className="auth-form-panel" aria-labelledby="auth-title">
          <div className="auth-switch">
            {isLogin ? <><span>New here?</span><a href={`/register${window.location.search}`}>Register <span aria-hidden="true">→</span></a></> : <><span>Already have an account?</span><a href={`/login${window.location.search}`}>Login <span aria-hidden="true">→</span></a></>}
          </div>
          <div className="auth-form-wrap">
            <header className="auth-form-heading">
              <p className="auth-form-eyebrow">SEAT &amp; SCENE ACCOUNT</p>
              <h2 id="auth-title">{isLogin ? 'Welcome Back!' : 'Create Account'}</h2>
              <p>{isLogin ? 'Login to your Seat & Scene account' : 'Join Seat & Scene to book your next experience'}</p>
            </header>
            <form className="auth-form" onSubmit={submit}>
              {registrationSuccess && <div className="auth-success" role="status"><strong>Account created successfully.</strong><span>Please log in with your new credentials to continue.</span><a href={`/login${window.location.search}`}>Go to login <span aria-hidden="true">→</span></a></div>}
              {!isLogin && <AuthField id="fullName" label="Full Name" type="name" value={values.fullName} onChange={update('fullName')} autoComplete="name"/>}
              {!isLogin && <AuthField id="phone" label="Mobile Number (optional)" type="phone" value={values.phone} onChange={update('phone')} autoComplete="tel-national" required={false} prefix={<><span className="india-flag" aria-label="India">🇮🇳</span><span>+91</span></>}/>}
              <AuthField id="email" label="Email Address" type="email" value={values.email} onChange={update('email')} autoComplete="email"/>
              <AuthField id="password" label="Password" type="password" value={values.password} onChange={update('password')} autoComplete={isLogin ? 'current-password' : 'new-password'}/>
              {!isLogin && <AuthField id="confirmPassword" label="Confirm Password" type="password" value={values.confirmPassword} onChange={update('confirmPassword')} autoComplete="new-password"/>}
              {!isLogin && <p className="auth-password-hint">Use at least 8 characters.</p>}
              {!isLogin && <label className="terms-row"><input type="checkbox" required/><span>I agree to the <a href="#terms">Terms of Service</a> and <a href="#privacy">Privacy Policy</a>.</span></label>}
              {error && <p className="auth-error" role="alert">{error}</p>}
              <button className="auth-submit" type="submit" disabled={loading || registrationSuccess}>
                {loading ? (isLogin ? 'Signing in…' : 'Creating account…') : (isLogin ? 'Login' : 'Create Account')}
                <span aria-hidden="true">→</span>
              </button>
            </form>
            <p className="auth-legal-note">By continuing, you agree to use Seat &amp; Scene in accordance with our terms.</p>
          </div>
        </section>
      </div>
      <a className="auth-back-home" href="/">← Back to exploring events</a>
    </main>
  );
}
