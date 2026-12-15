// «Хэвлэх / PDF», where a card or a flight is printed: on a phone, a panel
// with the two ways to paper — the phone's print sheet, or a PDF handed to
// the share sheet — of the page the app lays out (src/play/card-print); in a
// browser, V1's printable page, which prints from the browser itself.
//
// The screen holds the panel (`sheet`) in its one <Overlay> and calls `close`
// when the overlay is closed: the panel stays up while a page is being made.
import { useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { openV1 } from '../data/web';
import { t } from '../i18n';
import { color, font } from '../theme/tokens';
import { Button } from '../ui/kit';
import { Sheet } from '../ui/sheet';
import { printCard, shareCardPdf } from './card-print-run';

export function usePaper(make: () => string | null, webPath: string | null) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState<'print' | 'pdf' | null>(null);
  const [failed, setFailed] = useState(false);

  const start = () => {
    if (Platform.OS === 'web') { if (webPath) openV1(webPath).catch(() => {}); return; }
    setFailed(false);
    setOpen(true);
  };
  const close = () => { if (!busy) setOpen(false); };
  const paper = (how: 'print' | 'pdf') => {
    if (busy) return;
    const html = make();
    if (!html) { setFailed(true); return; }
    setBusy(how);
    setFailed(false);
    (how === 'print' ? printCard(html) : shareCardPdf(html, t('scPrint'))).then(
      () => { setBusy(null); setOpen(false); },
      () => { setBusy(null); setFailed(true); },
    );
  };

  const sheet = open ? (
    <Sheet title={t('scPrint')} onClose={close}>
      <View style={s.choices}>
        <Button label={t('scPrintPaper')} busy={busy === 'print'} off={!!busy} onPress={() => paper('print')} />
        <Button kind="outline" label={t('scSavePdf')} busy={busy === 'pdf'} off={!!busy} onPress={() => paper('pdf')} />
        {failed ? <Text style={s.failed} accessibilityLiveRegion="polite">{t('scPrintFailed')}</Text> : null}
      </View>
    </Sheet>
  ) : null;
  return { start, sheet, close };
}

const s = StyleSheet.create({
  choices: { gap: 10, paddingTop: 4, paddingBottom: 8 },
  failed: { fontFamily: font.text, fontSize: 13, lineHeight: 18, color: color.red },
});
