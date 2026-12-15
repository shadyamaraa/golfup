/** One number with its words under it, as the row of numbers at the top of a page shows them. */
export function Stat({ n, words }: { n: number | string; words: string }) {
  return <div className="stat"><span className="n">{n}</span><span className="w">{words}</span></div>;
}
