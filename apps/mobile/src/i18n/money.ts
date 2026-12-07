/** An amount in tögrög the way the app writes it: «150,000₮». */
export const money = (n: number) => `${Math.round(n).toLocaleString('en-US')}₮`;
