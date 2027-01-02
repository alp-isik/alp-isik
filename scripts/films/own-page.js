// Opens a page of Chrome that reaches only the server of the app itself, so no film and no picture asks a live service.
export async function openOwnPage(browser, url, options) {
  const page = await browser.newPage(options);
  const { origin } = new URL(url);
  await page.route(
    (asked) => asked.origin !== origin,
    (route) => route.abort(),
  );
  return page;
}
