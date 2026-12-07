import { NotYet } from '../../ui/not-yet';
import { t } from '../../i18n';

export default function Play() {
  return <NotYet title={t('tabPlay')} v1Path="/games" />;
}
