// Keeps test calls on "Connecting" until the test ends them. LiveKit drops a call after
// 5 seconds without a first message, or 15 without a connection, so a slow computer
// used to lose the call in the middle of a test.
export async function holdCalls(page) {
  // The socket opens once this handler finishes, so it never does.
  await page.routeWebSocket('wss://signal.test/**', () => new Promise(() => {}))
  await page.addInitScript(() => {
    const { setTimeout } = window
    window.setTimeout = (run, delay, ...args) => setTimeout(run, delay === 15000 ? 3_600_000 : delay, ...args)
  })
}
