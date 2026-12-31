// Network-first navigation only. Leave large race assets and multiplayer traffic alone.
self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (
    event.request.mode !== "navigate" ||
    url.origin !== self.location.origin ||
    url.pathname !== "/"
  )
    return;
  event.respondWith(
    fetch(event.request).catch(
      () =>
        new Response(
          '<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><title>Apex Riot</title><body style="background:#0b1020;color:white;font:18px system-ui;text-align:center;padding:25vh 6vw"><h1>APEX <span style="color:#ff5024">RIOT</span></h1><p>Reconnect to the internet to load the game.</p><a style="color:#ff8441" href="/">Try again</a>',
          { headers: { "Content-Type": "text/html; charset=utf-8" } },
        ),
    ),
  );
});
