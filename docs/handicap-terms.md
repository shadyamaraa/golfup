# Handicap terms and marks (WHS / USGA)

How the V2 app names anything to do with handicaps. The source is the
USGA's «World Handicap System™, USGA® and USGA Centralized Computation
Service Terminology and Marks Usage Guide» (7/19/2021), which the owner
received with the GHIN® access and shared on 2026-12-07. That guide is the
authority; this page is how the app follows it. It does not grant any
authorization — that is between the club and the USGA.

In code the marks live in one place: `apps/mobile/src/i18n/marks.ts`
(`MARK`, `TERM`, `formatHandicapIndex`, `formatWholeHandicap`). A screen
never types a mark by hand.

## The marks, exactly as written

| Term | First mention on a screen | Short form allowed |
|---|---|---|
| Handicap Index | Handicap Index® | H.I.™ |
| Low Handicap Index | Low Handicap Index™ | Low H.I.™ |
| Score Differential | Score Differential™ | Diff.™ |
| Course Handicap | Course Handicap™ | CH™ |
| Playing Handicap | Playing Handicap™ | — |
| Course Rating | Course Rating™ | C.R.™ |
| Slope Rating | Slope Rating™ | SLOPE® |
| GHIN | GHIN® | — |
| GHIN number | GHIN® number («GHIN® дугаар») | GHIN® # |
| World Handicap System | World Handicap System™ | WHS™ |
| USGA | USGA® (never «U.S. Golf Association») | — |

## Rules the app follows

1. **Symbol on the first mention on each screen** (the most prominent one,
   usually the tile's title); later mentions on the same screen may drop it.
   Every screen counts as its own «page», and so does every image the app
   makes for sharing (a scorecard, a results picture).
2. **Marks stay in English and are never altered**: not translated, not
   pluralized, not made possessive, not joined to another word or a suffix
   with a hyphen. In Mongolian the mark stands on its own and the sentence
   is built around it: «Handicap Index® · өөрчлөлт», not «Индексийн
   өөрчлөлт» or «Handicap Index-ийн».
3. **GHIN® is a product, not a handicap**. Never «GHIN handicap», «GHIN HI»
   or «GHIN индекс»: it is «Handicap Index® 14.2». GHIN® is named only as
   where a record comes from («GHIN® · 2027.05.10») and in «GHIN® дугаар».
4. **No «USGA» in front of Handicap Index**.
5. **Only a Handicap Index® is called an index.** A number the app works
   out itself is never «индекс», «Handicap Index» or «Tournament Index». In
   V2 it is «Клубын HCP» (see «Open» below).
6. **Numbers**: Handicap Index® to one decimal, «+» when better than
   scratch (`+1.2`); Course Handicap™ and Playing Handicap™ whole numbers,
   «+» when better than zero; Course Rating™ to one decimal; Slope Rating™
   a whole number, 55–155; holes written «9-hole» / «18-hole».
7. **Tees are not named by gender.** A tee is named by its colour or name,
   and the Course Rating™ and Slope Rating™ shown with it are the ones for
   the player's gender. No «ladies tee» / «эмэгтэй tee».
8. **Trademark notice** on the Account screen (and in the store listing):
   «World Handicap System™, Handicap Index®, Score Differential™, Course
   Handicap™, Playing Handicap™, Course Rating™, Slope Rating™ ба GHIN® нь
   USGA® болон The R&A-ийн эзэмшлийн, эсвэл тэдний лицензтэй барааны
   тэмдэг.»
9. **Never part of our own name or logo**: no app name, icon, feature name
   or domain built from a WHS mark, and no USGA, GHIN or WHS logo in the
   app unless the USGA gives written permission for that logo.
10. Words that are not marks stay ordinary words: «handicap», «HCP»,
    «гандикап», «par», «stroke index», «net double bogey», «scoring record»
    — lower case inside a sentence.

## What changed in the V2 design (2026-12-07)

Applied to the design canvas and both prototypes:

| Screen | Was | Now |
|---|---|---|
| 01 Нүүр, 19 Профайл, 22 Account | Handicap Index | Handicap Index® |
| 19 Профайл | Low H.I | Low H.I.™ |
| 19 Профайл | GHIN H.I 14.2-ээр, tee бүрээс авах цохилт | Handicap Index 14.2 · tee бүрээс авах цохилт |
| 19 Профайл | Course Handicap = H.I × Slope ÷ 113 + (Rating − Par) | Course Handicap = H.I.™ × Slope Rating™ ÷ 113 + (Course Rating™ − par) |
| 19 Профайл | GHIN · 20 онооны шилдэг 8 нь индекст тооцогдсон. | Сүүлийн 20 онооны шилдэг 8 нь тооцогдсон. |
| 19 Профайл | ДИФФ / Индекст тооцогдсон оноо / Индексийн өөрчлөлт | DIFF.™ / Handicap Index: тооцогдсон оноо / Handicap Index · өөрчлөлт |
| 19 Профайл, 22 Account | Course Handicap | Course Handicap™ |
| 17 Гишүүд | HI | H.I.™ |
| 20 Тохиргоо | GHIN дугаар / GHIN шалгах / GHIN HI 14.2 | GHIN® дугаар / GHIN® дугаар шалгах / Handicap Index® 14.2 |
| 20 Тохиргоо | Раундын түүх … handicap индекс бодогдоно. | Онооны бүртгэл GHIN дугаараар хөтлөгдөж, Handicap Index тооцогдоно. |
| 12 Scorecard | Tees: White · Rating 69.4 · Slope 127 | White · Course Rating™ 69.4 · Slope Rating™ 127 |
| 12 Scorecard | Handicap-д тооцогдсон · differential 13.9 | Handicap Index®: тооцогдсон · Score Differential™ 13.9 |
| 05 Тоглолт үүсгэх | Rating / Slope | Course Rating™ / Slope Rating™ |
| 22 Account | — | the trademark notice under the version |

«HCP 14» beside a player in a game is left as it is: «HCP» is the ordinary
word, and the number is the handicap that game is played off.

## Open

- **The app's own handicap number.** V1 works out a «HCP индекс» for a
  member from their rounds (`packages/core/src/handicap.js`), with the WHS
  method, Course Rating™ and Slope Rating™. The guide says only an
  authorized association issues a Handicap Index®, that no other calculated
  value may be called an Index, and that Course Rating™ and Slope Rating™
  may not be used for another purpose without authorization. V2 therefore
  calls it «Клубын HCP» and never «индекс» — and whether it may be worked
  out this way at all is a question for the USGA contact (see TASKS.md: once
  GHIN® is in production the number stays only for members with no GHIN®
  number).
- **V1's wording** («GHIN HI», «HCP индекс», «GHIN H.I {hi}-ээр», «GHIN
  Handicap Index» in `src/i18n.js`) has not been changed.
- **Logos**: none are used. Ask the USGA before any is.
