// Ancien hebergement de l'appli : retire le 28/12/2026. Ne lit et ne renvoie aucune donnee.
Deno.serve(() => new Response('Cette ancienne adresse ne sert plus.', { status: 410 }));
