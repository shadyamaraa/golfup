// A member signed in whose record carries no console role.
import { signOutMember, type Member } from '../data/session';
import { t } from '../i18n';

export function NoAccess({ member }: { member: Member }) {
  return (
    <div className="centre">
      <section className="card narrow">
        <h1>{t('noAccessTitle')}</h1>
        <p className="muted">{t('noAccessLead', { name: member.name })}</p>
        <button type="button" className="secondary" onClick={() => { signOutMember().catch(() => {}); }}>{t('signOut')}</button>
      </section>
    </div>
  );
}
