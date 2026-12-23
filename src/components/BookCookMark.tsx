/** Keep the pages on whole pixels at 22px and 44px, inline for first paint. */
export const BookCookMark = ({
  size,
}: {
  size: number;
}): React.ReactElement => (
  <svg
    aria-hidden="true"
    focusable="false"
    width={size}
    height={size}
    viewBox="0 0 22 22"
    fill="var(--ui-TextPrimary)"
  >
    <path d="M3 11A4.125 4.125 0 0 1 6.25 3.5A5.75 5.75 0 0 1 15.75 3.5A4.125 4.125 0 0 1 19 11V12Q17 12 15.25 12.4Q15.5 10.4 16 9Q14 10.5 13.4 12.9Q12.2 13.4 11 14Q9.8 13.4 8.6 12.9Q8 10.5 6 9Q6.5 10.4 6.75 12.4Q5 12 3 12ZM3 14Q6.75 14 10 15.7V21.7Q6.75 20 3 20ZM19 14Q15.25 14 12 15.7V21.7Q15.25 20 19 20Z" />
  </svg>
);
