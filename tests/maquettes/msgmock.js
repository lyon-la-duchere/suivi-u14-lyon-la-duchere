// Maquette des fonctions serveur de la messagerie (tests locaux uniquement).
(function () {
  const portal = location.pathname.includes('joueur');
  const me = portal ? 'u2' : 'u1';
  const people = {
    u1: { user_id: 'u1', name: 'Coach Principal', role: 'entraineur', kind: 'staff', players: [] },
    u5: { user_id: 'u5', name: 'Karim Prépa', role: 'preparateur_physique', kind: 'staff', players: [] },
    u6: { user_id: 'u6', name: 'Julie Adjointe', role: 'adjoint', kind: 'staff', players: [] },
    u2: { user_id: 'u2', name: 'Lucas Martin', role: 'joueur', kind: 'family', players: ['MARTIN Lucas'] },
    u3: { user_id: 'u3', name: 'Sophie Benali', role: 'parent', kind: 'family', players: ['BENALI Adam'] },
  };
  const now = Date.now();
  const iso = (min) => new Date(now + min * 60000).toISOString();
  const store = {
    conversations: [{ id: 'c1', title: '', members: ['u1', 'u2'], read: { u1: iso(-1000), u2: iso(-1000) } }],
    messages: [
      { id: 'm1', conversation_id: 'c1', sender_id: 'u2', body: 'Bonjour coach, je serai en retard mercredi (dentiste).', created_at: iso(-60 * 26) },
      { id: 'm2', conversation_id: 'c1', sender_id: 'u1', body: 'Merci de prévenir Lucas, pas de souci.\nArrive dès que possible.', created_at: iso(-60 * 25) },
      { id: 'm3', conversation_id: 'c1', sender_id: 'u2', body: 'Super merci !', created_at: iso(-5) },
    ],
  };
  const summary = (conversation) => {
    const msgs = store.messages.filter((item) => item.conversation_id === conversation.id);
    const last = msgs.at(-1);
    return { id: conversation.id, title: conversation.title, last_message_at: last?.created_at, members: conversation.members.map((id) => people[id]), last_message: last ? { body: last.body.slice(0, 140), sender_id: last.sender_id, created_at: last.created_at } : null, unread: msgs.filter((item) => item.sender_id !== me && item.created_at > (conversation.read[me] || '')).length };
  };
  let counter = 10;
  window.__msgMock = (name, params) => {
    if (name === 'my_conversations') return { data: { me, conversations: store.conversations.filter((c) => c.members.includes(me)).map(summary).sort((a, b) => b.last_message_at.localeCompare(a.last_message_at)) }, error: null };
    if (name === 'conversation_messages') { const c = store.conversations.find((item) => item.id === params.p_conversation_id); c.read[me] = new Date().toISOString(); return { data: store.messages.filter((item) => item.conversation_id === c.id), error: null }; }
    if (name === 'messaging_contacts') return { data: Object.values(people).filter((p) => p.user_id !== me && (p.kind === 'staff' || !portal)), error: null };
    if (name === 'send_message') { store.messages.push({ id: `m${counter++}`, conversation_id: params.p_conversation_id, sender_id: me, body: params.p_body.trim(), created_at: new Date().toISOString() }); return { data: null, error: null }; }
    if (name === 'create_conversation') { const id = `c${counter++}`; store.conversations.push({ id, title: params.p_title, members: [...new Set([...params.p_member_ids, me])], read: { [me]: new Date().toISOString() } }); store.messages.push({ id: `m${counter++}`, conversation_id: id, sender_id: me, body: params.p_body.trim(), created_at: new Date().toISOString() }); window.__created = params; return { data: id, error: null }; }
    return null;
  };
})();
