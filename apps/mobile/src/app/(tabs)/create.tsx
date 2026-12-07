import { NotYet } from '../../ui/not-yet';
import { t } from '../../i18n';

export default function Create() {
  return <NotYet title={t('tabCreate')} v1Path="/create" />;
}
