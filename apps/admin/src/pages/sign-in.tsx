// The console's sign-in: the member's phone and password, as on V1 and in the
// app. A refusal is worded by the shared rule (phone-auth.js:
// passwordErrorKey). The SMS way in is the app's and V1's; a member who has no
// password makes one there.
import { useState, type FormEvent } from 'react';
import { passwordErrorKey } from '@ubgolf/core/phone-auth';
import { passwordSignIn } from '../data/session';
import { t, type Key } from '../i18n';

export function SignIn({ onLang }: { onLang: () => void }) {
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Key | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy || !phone.trim() || !password) return;
    setBusy(true);
    setError(null);
    try {
      await passwordSignIn(phone, password);
    } catch (err) {
      setError(passwordErrorKey(err) as Key);
      setBusy(false);
    }
  };

  return (
    <div className="centre">
      <form className="card narrow" onSubmit={submit}>
        <span className="brand dark">{t('consoleTitle')}</span>
        <h1>{t('signInTitle')}</h1>
        <p className="muted">{t('signInLead')}</p>
        <label>{t('phone')}<input type="tel" autoComplete="username" value={phone} onChange={e => setPhone(e.target.value)} maxLength={32} required /></label>
        <label>{t('password')}<input type="password" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} maxLength={128} required /></label>
        {error ? <p className="error" role="alert">{t(error)}</p> : null}
        <button type="submit" disabled={busy}>{busy ? t('signingIn') : t('signIn')}</button>
        <button type="button" className="link" onClick={onLang}>{t('langSwitch')}</button>
      </form>
    </div>
  );
}
