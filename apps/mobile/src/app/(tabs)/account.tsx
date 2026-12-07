// Account: for now the way out, the V1 profile, and the trademark notice the
// USGA guide asks for wherever its marks are used.
import { useSession } from '../../data/use-session';
import { t } from '../../i18n';
import { Button, T, Tile } from '../../ui/kit';
import { NotYet } from '../../ui/not-yet';

export default function Account() {
  const { member, signOut } = useSession();
  return (
    <NotYet title={t('tabAccount')} v1Path="/profile">
      <Tile title={[member?.firstName, member?.lastName].filter(Boolean).join(' ') || member?.username || ''}>
        <Button kind="outline" label={t('signOut')} onPress={() => signOut()} />
      </Tile>
      <Tile>
        <T kind="small">{t('marksNotice')}</T>
      </Tile>
    </NotYet>
  );
}
