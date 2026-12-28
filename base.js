// Socle de la page : connexion à Supabase, écran de connexion et page du questionnaire par lien.
// La suite (contrôles, écrans) est dans secure-app.js.
(function(){
	const url='https://jymrilwfymkzqyfllaef.supabase.co';
	const anonKey='sb_publishable_xaQQtGNPmvT7aoveFyKsMg_hshRAVxA'; // clé publique : ce sont les règles d’accès de Supabase qui protègent les données
	const token=new URLSearchParams(location.search).get('token');
	window.WellnessRuntime={token,configured:true,url,anonKey,client:null};
	const brand=(sub)=>`<div class="access-brand"><img src="logo.svg" alt=""><div><strong>LA DUCHÈRE · U14</strong><span>${sub}</span></div></div>`;
	const page=(markup)=>document.body.insertAdjacentHTML('beforeend',markup);
	if(!window.supabase?.createClient){page(`<main class="access-screen"><section class="access-card">${brand('Suivi U14')}<h1>Service indisponible</h1><p>L’appli n’a pas pu se charger entièrement. Vérifie ta connexion, puis recharge la page.</p></section></main>`);return}
	// Ancienne version de démonstration : ses données locales ne servent plus.
	try{localStorage.removeItem('ld-wellness-v1');localStorage.removeItem('ld-wellness-sessions-v1')}catch(e){}
	// « Rester connecté » décoché : la connexion s’arrête à la fermeture de l’appli.
	try{if(!token&&localStorage.getItem('suivi-session-courte')&&!sessionStorage.getItem('suivi-session-ouverte'))Object.keys(localStorage).filter(k=>/^sb-.+-auth-token/.test(k)).forEach(k=>localStorage.removeItem(k))}catch(e){}
	window.WellnessRuntime.client=window.supabase.createClient(url,anonKey,token?{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}}:undefined);
	if(token){
		page('<main class="player-page"><div class="player-wrap"><div class="player-brand"><img src="logo.svg" alt="Logo Lyon - La Duchère"><strong>LA DUCHÈRE · U14</strong></div><section class="player-card"><p class="eyebrow">CHECK-IN · SÉANCE</p><h1>Comment tu te sens ?</h1><p>Réponds selon ton ressenti. Tes réponses sont transmises au staff et ne sont pas visibles par les autres joueurs.</p><form id="player-questionnaire"><div id="player-questions"></div><textarea class="player-note" id="player-note" maxlength="240" rows="2" hidden></textarea><p class="player-message" id="player-message" role="status">Chargement du questionnaire…</p><button class="btn player-submit" type="submit" disabled>Envoyer mes réponses</button></form></section></div></main>');
		return;
	}
	page(`<main class="access-screen"><section class="access-card"><div class="access-brand"><img src="logo.svg" alt=""><div><strong>LA DUCHÈRE · U14</strong><span>Administration wellness</span></div></div><h1>Connexion staff</h1><p>Accès réservé à l’administrateur du suivi.</p><form id="admin-login"><label for="admin-email">Adresse e-mail<input id="admin-email" type="email" autocomplete="username" required></label><label for="admin-password">Mot de passe<input id="admin-password" type="password" autocomplete="current-password" required></label><p class="access-error" id="login-error" role="alert"></p><button class="btn" type="submit">Se connecter</button></form></section></main>`);
})();
