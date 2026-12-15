// The card's page (src/play/card-print) sent to paper, or made a PDF and
// handed to the phone's share sheet: Files, mail, Viber, a printer. Both stay
// on the phone: nothing is sent anywhere but where the member chooses.
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { PAGE } from './card-print';

/** The phone's print sheet, the page laid out on A4. */
export async function printCard(html: string): Promise<void> {
  await Print.printAsync({ html, width: PAGE.width, height: PAGE.height });
}

/** The page as a PDF in the app's cache, then the share sheet with it. */
export async function shareCardPdf(html: string, title: string): Promise<void> {
  const { uri } = await Print.printToFileAsync({ html, width: PAGE.width, height: PAGE.height });
  if (!(await Sharing.isAvailableAsync())) throw new Error('sharing is not available');
  await Sharing.shareAsync(uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: title });
}
