/* ConvertWEB : menu, apparitions, démo de commande et formulaire de devis. */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const reduit = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const euros = n => new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(n);
  const maintenant = () => new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  const rejouer = el => { if (reduit) return; el.classList.remove('ping'); void el.offsetWidth; el.classList.add('ping'); };

  /* Année du pied de page */
  $$('[data-annee]').forEach(el => { el.textContent = String(new Date().getFullYear()); });

  /* En-tête : filet sous la barre dès qu'on défile */
  const entete = $('.site-header');
  if (entete) {
    const surDefilement = () => entete.classList.toggle('scrolled', window.scrollY > 8);
    surDefilement();
    window.addEventListener('scroll', surDefilement, { passive: true });
  }

  /* Menu mobile */
  const btnMenu = $('#btn-menu');
  const menu = $('#menu-mobile');
  if (btnMenu && menu) {
    const icone = $('use', btnMenu);
    const ouvrir = oui => {
      menu.hidden = !oui;
      btnMenu.setAttribute('aria-expanded', String(oui));
      btnMenu.setAttribute('aria-label', oui ? 'Fermer le menu' : 'Ouvrir le menu');
      if (icone) icone.setAttribute('href', oui ? '#i-close' : '#i-menu');
    };
    btnMenu.addEventListener('click', () => ouvrir(menu.hidden));
    menu.addEventListener('click', e => { if (e.target.closest('a')) ouvrir(false); });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && !menu.hidden) { ouvrir(false); btnMenu.focus(); }
    });
    document.addEventListener('click', e => {
      if (!menu.hidden && !e.target.closest('#menu-mobile, #btn-menu')) ouvrir(false);
    });
    window.matchMedia('(min-width: 960px)').addEventListener('change', () => ouvrir(false));
  }

  /* Apparition douce des blocs (désactivée si l'utilisateur limite les animations) */
  const blocs = $$('.reveal');
  if ('IntersectionObserver' in window && !reduit && blocs.length) {
    blocs.forEach(el => { if (el.getBoundingClientRect().top < window.innerHeight * 0.92) el.classList.add('vu'); });
    document.documentElement.classList.add('js');
    const io = new IntersectionObserver(entrees => {
      entrees.forEach(en => {
        if (en.isIntersecting) { en.target.classList.add('vu'); io.unobserve(en.target); }
      });
    }, { rootMargin: '0px 0px -6% 0px', threshold: 0.06 });
    blocs.forEach(el => { if (!el.classList.contains('vu')) io.observe(el); });
  }

  /* Bouton WhatsApp flottant : masqué sur la démo, le bloc contact et le pied de page (qui ont déjà leurs boutons) */
  const fab = $('.fab');
  const zones = $$('#demo, #contact, .footer');
  if (fab && zones.length && 'IntersectionObserver' in window) {
    const visibles = new Set();
    const guet = new IntersectionObserver(entrees => {
      entrees.forEach(en => { if (en.isIntersecting) visibles.add(en.target); else visibles.delete(en.target); });
      fab.classList.toggle('cache', visibles.size > 0);
    }, { rootMargin: '-15% 0px -15% 0px' });
    zones.forEach(z => guet.observe(z));
  }

  /* Démo : le client compose sa commande, le restaurant la reçoit sur WhatsApp */
  const boutique = $('#shop');
  if (boutique) {
    const plats = $$('.plat', boutique).map(li => ({
      li,
      nom: li.dataset.nom,
      prix: Number(li.dataset.prix),
      q: $('.q', li),
      moins: $('[data-delta="-1"]', li),
      qte: Number($('.q', li).textContent) || 0,
    }));
    const depart = plats.map(p => p.qte);
    const total = $('#d-total');
    const envoyer = $('#d-envoyer');
    const heure = $('#d-heure');
    const prenom = $('#d-prenom');
    const bulle = $('#wa-commande');
    const texte = $('#wa-texte');
    const heureBulle = $('#wa-heure');
    const tag = $('#wa-tag');
    const repondre = $('#wa-repondre');
    const reponse = $('#wa-reponse');
    const reponseTexte = $('#wa-reponse-texte');
    const reponseHeure = $('#wa-reponse-heure');
    const recommencer = $('#wa-rejouer');
    const waNom = $('#wa-nom');
    const waAv = $('#wa-av');
    const annonce = $('#demo-annonce');
    const libelleEnvoyer = envoyer.innerHTML;
    let envoye = false;

    const mode = () => ($('input[name="mode"]:checked', boutique) || {}).value || 'à emporter';
    const lePrenom = () => prenom.value.trim().slice(0, 20);
    const somme = () => plats.reduce((s, p) => s + p.qte * p.prix, 0);
    const message = () => {
      const lignes = plats.filter(p => p.qte > 0).map(p => `• ${p.qte} × ${p.nom} — ${euros(p.qte * p.prix)}`);
      if (!lignes.length) return '';
      return [
        `Bonjour Le Comptoir, je souhaite commander ${mode()} :`,
        '',
        ...lignes,
        '',
        `Total : ${euros(somme())}`,
        `Heure : ${heure.value}`,
        `Prénom : ${lePrenom() || '—'}`,
        '',
        'Paiement au comptoir. Merci !',
      ].join('\n');
    };

    const afficher = () => {
      plats.forEach(p => {
        p.q.textContent = String(p.qte);
        p.moins.disabled = p.qte === 0;
        p.li.classList.toggle('choisi', p.qte > 0);
      });
      total.textContent = euros(somme());
      const nom = lePrenom() || 'Client';
      waNom.textContent = nom;
      waAv.textContent = nom.charAt(0).toUpperCase();
      const m = message();
      texte.textContent = m || 'Ajoutez un plat : la commande s’écrit ici toute seule.';
      bulle.classList.toggle('vide', !m);
      envoyer.disabled = !m || envoye;
    };

    const brouillon = () => {
      envoye = false;
      bulle.classList.add('brouillon');
      tag.hidden = false;
      heureBulle.textContent = '';
      repondre.hidden = true;
      reponse.hidden = true;
      recommencer.hidden = true;
      envoyer.innerHTML = libelleEnvoyer;
    };

    const changement = () => { if (envoye) brouillon(); afficher(); };

    boutique.addEventListener('click', e => {
      const b = e.target.closest('[data-delta]');
      if (!b || b.disabled) return;
      const p = plats.find(x => x.li.contains(b));
      p.qte = Math.max(0, Math.min(9, p.qte + Number(b.dataset.delta)));
      changement();
      annonce.textContent = `${p.nom} : ${p.qte}. Total : ${euros(somme())}.`;
    });
    boutique.addEventListener('change', changement);
    prenom.addEventListener('input', changement);

    envoyer.addEventListener('click', () => {
      if (!message()) return;
      envoye = true;
      bulle.classList.remove('brouillon');
      tag.hidden = true;
      heureBulle.textContent = maintenant();
      rejouer(bulle);
      repondre.hidden = false;
      envoyer.innerHTML = '<svg class="ic" aria-hidden="true"><use href="#i-check"/></svg>Envoyée';
      envoyer.disabled = true;
      annonce.textContent = 'Le restaurant a reçu la commande sur WhatsApp. Vous pouvez la confirmer.';
      /* Sur mobile, les deux panneaux sont l'un sous l'autre : on montre la réception */
      const wa = bulle.closest('.wa');
      const r = wa.getBoundingClientRect();
      if (r.top > window.innerHeight * 0.6 || r.bottom < 0) wa.scrollIntoView({ behavior: reduit ? 'auto' : 'smooth', block: 'center' });
    });

    repondre.addEventListener('click', () => {
      const p = lePrenom();
      const h = heure.value;
      reponseTexte.textContent = `C’est noté${p ? ' ' + p : ''} 👍 Votre commande sera prête ${h === 'Au plus vite' ? 'dans 15 minutes' : 'à ' + h}.`;
      reponseHeure.textContent = maintenant();
      reponse.hidden = false;
      repondre.hidden = true;
      recommencer.hidden = false;
      rejouer(reponse);
      annonce.textContent = 'Commande confirmée au client.';
      recommencer.focus({ preventScroll: true });
    });

    recommencer.addEventListener('click', () => {
      plats.forEach((p, i) => { p.qte = depart[i]; });
      brouillon();
      afficher();
      envoyer.focus({ preventScroll: true });
    });

    afficher();
  }

  /* Boutons des offres : préremplit l'offre dans le formulaire */
  const choixOffre = $('#f-offre');
  $$('[data-offre]').forEach(a => a.addEventListener('click', () => {
    if (choixOffre) choixOffre.value = a.dataset.offre;
  }));

  /* Formulaire de devis (Formspree) */
  const form = $('#form-devis');
  if (form) {
    form.noValidate = true;
    const champs = { nom: $('#f-nom'), resto: $('#f-resto'), tel: $('#f-tel'), email: $('#f-email') };
    const regles = {
      nom: v => (v.trim() ? '' : 'Indiquez votre nom.'),
      resto: v => (v.trim() ? '' : 'Indiquez le nom de votre restaurant.'),
      tel: v => (v.replace(/\D/g, '').length >= 10 ? '' : 'Indiquez un numéro de téléphone complet.'),
      email: v => (!v.trim() || /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()) ? '' : 'Cette adresse e-mail semble incomplète.'),
    };
    const verifier = cle => {
      const champ = champs[cle];
      const msg = regles[cle](champ.value);
      $('#e-' + cle).textContent = msg;
      champ.setAttribute('aria-invalid', msg ? 'true' : 'false');
      return !msg;
    };
    Object.keys(champs).forEach(cle => {
      champs[cle].addEventListener('blur', () => { if (champs[cle].value) verifier(cle); });
      champs[cle].addEventListener('input', () => { if (champs[cle].getAttribute('aria-invalid') === 'true') verifier(cle); });
    });

    const bouton = $('#f-envoyer');
    const statut = $('#f-statut');
    const merci = $('#form-ok');
    const libelle = bouton.innerHTML;

    form.addEventListener('submit', async e => {
      e.preventDefault();
      const fautes = Object.keys(champs).filter(cle => !verifier(cle));
      if (fautes.length) { champs[fautes[0]].focus(); return; }
      statut.textContent = '';
      bouton.disabled = true;
      bouton.textContent = 'Envoi en cours…';
      try {
        const r = await fetch(form.action, { method: 'POST', body: new FormData(form), headers: { Accept: 'application/json' } });
        if (!r.ok) throw new Error('HTTP ' + r.status);
        const prenomClient = champs.nom.value.trim().split(/\s+/)[0];
        $('#ok-nom').textContent = prenomClient ? ' ' + prenomClient : '';
        form.hidden = true;
        merci.hidden = false;
        merci.focus();
      } catch (err) {
        statut.textContent = 'L’envoi n’a pas fonctionné. Réessayez, ou écrivez-nous sur WhatsApp au 07 63 67 61 91.';
        bouton.disabled = false;
        bouton.innerHTML = libelle;
      }
    });
  }
})();
