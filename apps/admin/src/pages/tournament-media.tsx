// A tournament's page, «Зураг, удирдамж»: the logo, the picture behind a
// shared result, the hashtag, the partners and the regulations (V1:
// src/tournament-media.js, whose sizes these are).
import { MAX_SPONSORS } from '@ubgolf/core/tournament-page';
import { t } from '../i18n';
import type { Sponsor, Top } from '../model/tournament-draft';
import type { Part } from './tournament-edit';
import { COVER, GUIDE, LOGO, Labelled, PictureField, SPONSOR_LOGO } from './tournament-parts';

export function MediaTab({ d, change }: Part) {
  const { top } = d;
  const set = (patch: Partial<Top>) => change((x) => { Object.assign(x.top, patch); });
  const sponsor = (i: number, patch: Partial<Sponsor>) => change((x) => { Object.assign(x.top.sponsors[i], patch); });
  return (
    <div className="wide-cols">
      <section className="card form" aria-labelledby="tn-pictures">
        <h2 id="tn-pictures">{t('tnPictures')}</h2>
        <PictureField word={t('tnLogo')} value={top.logo} bounds={LOGO} onChange={logo => set({ logo })} />
        <PictureField word={t('tnCover')} value={top.cover} bounds={COVER} wide onChange={cover => set({ cover })} hint={t('tnCoverHint')} />
        <Labelled word={t('tnHashtag')} hint={t('tnHashtagHint')}><input value={top.hashtag} placeholder="#UBGolf" maxLength={80} onChange={e => set({ hashtag: e.target.value })} /></Labelled>
        <div className="field">
          <span className="field-label">{t('tnSponsors')} · {top.sponsors.length}/{MAX_SPONSORS}</span>
          {top.sponsors.map((s, i) => (
            <div key={i} className="tn-sponsor">
              <PictureField word={`${t('tnSponsors')} ${i + 1}`} small value={s.logo} bounds={SPONSOR_LOGO} onChange={logo => sponsor(i, { logo })} />
              <input aria-label={`${t('tnSponsorName')} ${i + 1}`} placeholder={t('tnSponsorName')} value={s.name} maxLength={80} onChange={e => sponsor(i, { name: e.target.value })} />
              <input aria-label={`${t('tnSponsorLink')} ${i + 1}`} placeholder={t('tnSponsorLink')} inputMode="url" value={s.link} maxLength={300} onChange={e => sponsor(i, { link: e.target.value })} />
              <button type="button" className="secondary" aria-label={`${s.name || i + 1}: ${t('delete')}`} onClick={() => change((x) => { x.top.sponsors.splice(i, 1); })}>✕</button>
            </div>
          ))}
          <div><button type="button" className="secondary" disabled={top.sponsors.length >= MAX_SPONSORS} onClick={() => change((x) => { x.top.sponsors.push({ name: '', logo: null, link: '' }); })}>+ {t('tnSponsorAdd')}</button></div>
        </div>
      </section>
      <section className="card form" aria-labelledby="tn-guide">
        <h2 id="tn-guide">{t('tnGuide')}</h2>
        <Labelled word={t('tnGuideText')} hint={t('tnGuideHint')}><textarea rows={16} value={top.guide.text} maxLength={20000} onChange={e => set({ guide: { ...top.guide, text: e.target.value } })} /></Labelled>
        <PictureField word={t('tnGuidePicture')} value={top.guide.image} bounds={GUIDE} wide onChange={image => set({ guide: { ...top.guide, image } })} />
      </section>
    </div>
  );
}
