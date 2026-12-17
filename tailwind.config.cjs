/**
 * A theme colour that also works with opacity modifiers such as bg-bid/10.
 * The variables hold hex values, which Tailwind cannot split into channels by itself.
 */
const themed =
  (name) =>
  ({ opacityValue } = {}) =>
    opacityValue === undefined
      ? `var(${name})`
      : `color-mix(in srgb, var(${name}) calc(${opacityValue} * 100%), transparent)`;

/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ground: themed('--ground'),
        pane: themed('--pane'),
        raised: themed('--raised'),
        line: themed('--line'),
        text: themed('--text'),
        dim: themed('--dim'),
        bid: themed('--bid'),
        'bid-fill': themed('--bid-fill'),
        ask: themed('--ask'),
        'ask-fill': themed('--ask-fill'),
        trade: themed('--trade'),
      },
    },
  },
};
