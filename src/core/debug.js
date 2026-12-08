// Start-up chatter (GPU adapter, counts, timings), only with ?debug in the address.
export const debug = typeof location !== 'undefined' && new URLSearchParams(location.search).has('debug')
  ? console.log.bind(console)
  : () => {};
