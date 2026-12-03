Deno.serve(async (request) => {
  const url = new URL(request.url);
  const asset = url.searchParams.get('asset') === 'secure-app.js' ? 'secure-app.js' : 'index.html';
  const projectUrl = Deno.env.get('SUPABASE_URL');
  if (!projectUrl) return new Response('Application indisponible', { status: 503 });
  const objectUrl = projectUrl + '/storage/v1/object/public/wellness-app/' + asset;
  const source = await fetch(objectUrl);
  if (!source.ok) return new Response('Fichier introuvable', { status: 404 });
  let body = await source.text();
  if (asset === 'index.html') {
    const scriptTag = '<script src="secure-app.js"></script>';
    const hostedScriptTag = '<script src="' + projectUrl + '/functions/v1/wellness-app?asset=secure-app.js"></script>';
    if (!body.includes(scriptTag)) return new Response('Application invalide', { status: 500 });
    body = body.replace(scriptTag, hostedScriptTag);
  }
  return new Response(body, {
    headers: {
      'Content-Type': asset.endsWith('.js') ? 'application/javascript; charset=utf-8' : 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
});