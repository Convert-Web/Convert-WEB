/* ConvertWEB : menu, défilement, apparitions, démo de commande et formulaire de devis. */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const reduit = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const euros = n => new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(n);
  const maintenant = () => new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  const RESSORT = 'cubic-bezier(.34,1.56,.64,1)';
  /* Toutes les animations passent par ici : rien ne bouge si le visiteur a demandé moins d'animations */
  const animer = (el, images, options) => (!reduit && el && typeof el.animate === 'function' ? el.animate(images, options) : null);

  /* iOS n'affiche l'état « appuyé » (:active) qu'avec un écouteur tactile : retour visuel immédiat au toucher */
  document.addEventListener('touchstart', () => {}, { passive: true });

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

  /* Liens internes : défilement court (0,65 s au plus), qui démarre et s'arrête en douceur.
     Le visiteur reprend la main dès qu'il touche l'écran, la molette ou le clavier. */
  if (!reduit && 'requestAnimationFrame' in window) {
    let enCours = 0;
    const stop = () => { if (enCours) { cancelAnimationFrame(enCours); enCours = 0; document.documentElement.style.scrollBehavior = ''; } };
    ['wheel', 'touchstart', 'keydown'].forEach(t => window.addEventListener(t, stop, { passive: true }));
    document.addEventListener('click', e => {
      const lien = e.target.closest('a[href^="#"]');
      if (!lien || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const id = decodeURIComponent(lien.getAttribute('href').slice(1));
      const cible = id ? document.getElementById(id) : null;
      if (!cible) return;
      e.preventDefault();
      stop();
      const racine = document.documentElement;
      const marge = parseFloat(getComputedStyle(racine).scrollPaddingTop) || 0;
      const depart = window.scrollY;
      const max = racine.scrollHeight - window.innerHeight;
      const arrivee = Math.max(0, Math.min(max, cible.getBoundingClientRect().top + depart - marge));
      const distance = arrivee - depart;
      const duree = Math.min(650, 220 + Math.abs(distance) * 0.05);
      const t0 = performance.now();
      racine.style.scrollBehavior = 'auto';
      const pas = t => {
        const p = Math.min(1, Math.max(0, (t - t0) / duree));
        const k = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
        window.scrollTo(0, depart + distance * k);
        if (p < 1) { enCours = requestAnimationFrame(pas); return; }
        enCours = 0;
        racine.style.scrollBehavior = '';
        if (location.hash !== '#' + id) history.pushState(null, '', '#' + id);
        /* Comme un lien normal : la touche Tab repart de la section atteinte */
        if (!cible.hasAttribute('tabindex')) {
          cible.setAttribute('tabindex', '-1');
          cible.addEventListener('blur', () => cible.removeAttribute('tabindex'), { once: true });
        }
        cible.focus({ preventScroll: true });
      };
      enCours = requestAnimationFrame(pas);
    });
  }

  /* Apparition des blocs : ceux qui arrivent ensemble entrent l'un après l'autre */
  const blocs = $$('.reveal');
  if ('IntersectionObserver' in window && !reduit && blocs.length) {
    blocs.forEach(el => { if (el.getBoundingClientRect().top < window.innerHeight * 0.92) el.classList.add('vu'); });
    document.documentElement.classList.add('js');
    const io = new IntersectionObserver(entrees => {
      entrees.filter(en => en.isIntersecting).forEach((en, i) => {
        en.target.style.setProperty('--d', Math.min(i, 5) * 70 + 'ms');
        en.target.classList.add('vu');
        io.unobserve(en.target);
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
      plus: $('[data-delta="1"]', li),
      img: $('img', li),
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
    const coches = $('#wa-reponse time use');
    const recommencer = $('#wa-rejouer');
    const waNom = $('#wa-nom');
    const waAv = $('#wa-av');
    const avion = $('.wa-send .ic');
    const annonce = $('#demo-annonce');
    const listeEtapes = $('.steps-mini');
    const etapes = listeEtapes ? $$('li', listeEtapes) : [];
    const libelleEnvoyer = envoyer.innerHTML;
    let envoye = false;
    let repondu = false;
    let minuteurs = [];
    const plusTard = (f, ms) => { minuteurs.push(setTimeout(f, ms)); };
    const annuler = () => { minuteurs.forEach(clearTimeout); minuteurs = []; };

    const mode = () => ($('input[name="mode"]:checked', boutique) || {}).value || 'à emporter';
    /* Loi de Postel : le prénom est accepté tel qu'il est tapé, puis affiché proprement */
    const lePrenom = () => {
      const p = prenom.value.trim().replace(/\s+/g, ' ').slice(0, 20);
      return p.charAt(0).toUpperCase() + p.slice(1);
    };
    const somme = () => plats.reduce((s, p) => s + p.qte * p.prix, 0);
    const message = () => {
      const lignes = plats.filter(p => p.qte > 0).map(p => `• ${p.qte} × ${p.nom} — ${euros(p.qte * p.prix)}`);
      if (!lignes.length) return '';
      return [
        `Bonjour Le Comptoir, je souhaite commander ${mode()} :`,
        '',
        ...lignes,
        '',
        `Total : ${euros(somme())}`,
        `Heure : ${heure.value}`,
        `Prénom : ${lePrenom() || '—'}`,
        '',
        'Paiement au comptoir. Merci !',
      ].join('\n');
    };

    /* Mise en scène : l'étape en cours ressort, les étapes passées sont cochées */
    const etape = () => {
      const n = !somme() ? 0 : !envoye ? 1 : !repondu ? 2 : 3;
      etapes.forEach((li, i) => {
        li.classList.toggle('fait', i < n);
        li.classList.toggle('actif', i === n);
        if (i === n) li.setAttribute('aria-current', 'step');
        else li.removeAttribute('aria-current');
      });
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
      etape();
    };

    const brouillon = () => {
      annuler();
      envoye = false;
      repondu = false;
      bulle.classList.add('brouillon');
      tag.hidden = false;
      heureBulle.textContent = '';
      repondre.hidden = true;
      reponse.hidden = true;
      reponse.classList.remove('lu');
      recommencer.hidden = true;
      envoyer.innerHTML = libelleEnvoyer;
    };

    const changement = () => { if (envoye) brouillon(); afficher(); };

    /* Squash & stretch : le chiffre s'étire en montant et s'écrase en retombant */
    const sauter = (el, monte) => animer(el, monte
      ? [{ transform: 'none' }, { transform: 'translateY(-5px) scale(.84, 1.2)', offset: 0.35 }, { transform: 'translateY(0) scale(1.18, .86)', offset: 0.7 }, { transform: 'none' }]
      : [{ transform: 'none' }, { transform: 'translateY(3px) scale(1.16, .82)', offset: 0.45 }, { transform: 'none' }],
    { duration: 340, easing: 'ease-out' });

    /* Suivi : le total encaisse l'arrivée, dépasse un peu, puis se pose */
    const choc = monte => animer(total, monte
      ? [{ transform: 'none' }, { transform: 'scale(1.14)', offset: 0.35 }, { transform: 'scale(.97)', offset: 0.7 }, { transform: 'none' }]
      : [{ transform: 'none' }, { transform: 'scale(.92)', offset: 0.4 }, { transform: 'none' }],
    { duration: 320, easing: 'ease-out' });

    /* Arc : la photo du plat vole jusqu'au total en suivant une courbe, pas une ligne droite */
    let enVol = 0;
    const voler = (bouton, image) => {
      const a = bouton.getBoundingClientRect();
      const b = total.getBoundingClientRect();
      const visible = b.top >= 0 && b.bottom <= window.innerHeight;
      if (reduit || !image || !visible || enVol > 3 || typeof document.body.animate !== 'function') { choc(true); return; }
      const x0 = a.left + a.width / 2;
      const y0 = a.top + a.height / 2;
      const x1 = b.left + Math.min(b.width, 64) / 2;
      const y1 = b.top + b.height / 2;
      const cx = (x0 + x1) / 2;
      const cy = Math.min(y0, y1) - Math.max(56, Math.abs(x1 - x0) * 0.3);
      const vol = new Image();
      vol.src = image.currentSrc || image.src;
      vol.alt = '';
      vol.className = 'vol';
      document.body.appendChild(vol);
      const images = [];
      for (let i = 0; i <= 16; i++) {
        const t = i / 16;
        const u = 1 - t;
        const x = u * u * x0 + 2 * u * t * cx + t * t * x1;
        const y = u * u * y0 + 2 * u * t * cy + t * t * y1;
        images.push({
          transform: `translate(${(x - 15).toFixed(1)}px, ${(y - 15).toFixed(1)}px) scale(${(1 - 0.45 * t).toFixed(3)})`,
          opacity: t > 0.85 ? 1 - (t - 0.85) * 3 : 1,
          offset: t,
        });
      }
      enVol += 1;
      const fin = () => { vol.remove(); enVol -= 1; };
      vol.animate(images, { duration: 540, easing: 'cubic-bezier(.45,0,.55,1)' }).finished.then(() => { fin(); choc(true); }, fin);
    };

    boutique.addEventListener('click', e => {
      const b = e.target.closest('[data-delta]');
      if (!b || b.disabled) return;
      const p = plats.find(x => x.li.contains(b));
      const avant = p.qte;
      p.qte = Math.max(0, Math.min(9, p.qte + Number(b.dataset.delta)));
      if (p.qte === avant) {
        /* Limite atteinte : le chiffre fait « non » */
        animer(p.q, [{ transform: 'none' }, { transform: 'translateX(-3px)' }, { transform: 'translateX(3px)' }, { transform: 'none' }], { duration: 240 });
        annonce.textContent = `${p.nom} : 9 au maximum.`;
        return;
      }
      changement();
      const monte = p.qte > avant;
      sauter(p.q, monte);
      if (monte) voler(b, p.img);
      else choc(false);
      /* À zéro, « − » se désactive : le focus passe sur « + » au lieu de se perdre */
      if (b.disabled) p.plus.focus();
      annonce.textContent = `${p.nom} : ${p.qte}. Total : ${euros(somme())}.`;
    });
    boutique.addEventListener('change', changement);
    prenom.addEventListener('input', changement);

    envoyer.addEventListener('click', () => {
      if (envoye || !message()) return;
      envoye = true;
      const auClavier = document.activeElement === envoyer;
      /* Anticipation : l'icône recule et prend son élan avant que la commande parte */
      animer($('.ic', envoyer), [
        { transform: 'none' },
        { transform: 'translateX(-3px) rotate(-18deg) scale(.82)', offset: 0.4 },
        { transform: 'translateX(6px) rotate(8deg) scale(1.1)', offset: 0.75 },
        { transform: 'none' },
      ], { duration: 300, easing: 'ease-out' });
      bulle.classList.remove('brouillon');
      tag.hidden = true;
      heureBulle.textContent = maintenant();
      /* Suivi : la commande arrive, gonfle un peu, puis se pose */
      animer(bulle, [{ transform: 'none' }, { transform: 'scale(1.035)', offset: 0.35 }, { transform: 'scale(.995)', offset: 0.7 }, { transform: 'none' }], { duration: 420, delay: 140, easing: 'ease-out' });
      repondre.hidden = false;
      etape();
      annonce.textContent = 'Le restaurant a reçu la commande sur WhatsApp. Vous pouvez la confirmer.';
      plusTard(() => {
        envoyer.innerHTML = '<svg class="ic" aria-hidden="true"><use href="#i-check"/></svg>Envoyée';
        envoyer.disabled = true;
        animer(envoyer, [{ transform: 'scale(.92)' }, { transform: 'none' }], { duration: 420, easing: RESSORT });
        if (auClavier) repondre.focus({ preventScroll: true });
      }, reduit ? 0 : 230);
      /* Sur mobile, les deux panneaux sont l'un sous l'autre : on montre la réception */
      const wa = bulle.closest('.wa');
      const r = wa.getBoundingClientRect();
      if (r.top > window.innerHeight * 0.6 || r.bottom < 0) wa.scrollIntoView({ behavior: reduit ? 'auto' : 'smooth', block: 'center' });
    });

    repondre.addEventListener('click', () => {
      repondu = true;
      const p = lePrenom();
      const h = heure.value;
      reponseTexte.textContent = `C’est noté${p ? ' ' + p : ''} 👍 Votre commande sera prête ${h === 'Au plus vite' ? 'dans 15 minutes' : 'à ' + h}.`;
      reponseHeure.textContent = maintenant();
      /* Pose à pose, comme dans WhatsApp : envoyé (✓), distribué (✓✓), puis lu (✓✓ bleues) */
      reponse.classList.remove('lu');
      if (coches) coches.setAttribute('href', '#i-check');
      reponse.hidden = false;
      repondre.hidden = true;
      recommencer.hidden = false;
      plusTard(() => { if (coches) coches.setAttribute('href', '#i-checks'); }, 500);
      plusTard(() => { reponse.classList.add('lu'); }, 1300);
      /* Action secondaire : l'avion du champ de saisie part avec le message */
      animer(avion, [
        { transform: 'none', opacity: 1 },
        { transform: 'translate(-2px, 2px)', opacity: 1, offset: 0.2 },
        { transform: 'translate(15px, -15px) scale(.6)', opacity: 0, offset: 0.6 },
        { transform: 'scale(.3)', opacity: 0, offset: 0.62 },
        { transform: 'none', opacity: 1 },
      ], { duration: 600, easing: 'ease-in-out' });
      etape();
      annonce.textContent = 'Commande confirmée au client.';
      recommencer.focus({ preventScroll: true });
    });

    recommencer.addEventListener('click', () => {
      plats.forEach((p, i) => { p.qte = depart[i]; });
      brouillon();
      afficher();
      envoyer.focus({ preventScroll: true });
    });

    if (listeEtapes) listeEtapes.classList.add('vivant');
    afficher();

    /* Mise en scène : à l'arrivée sur la démo, « Commander » s'illumine deux fois pour montrer par où commencer */
    if ('IntersectionObserver' in window && !reduit) {
      const guetteur = new IntersectionObserver(entrees => {
        if (!entrees.some(en => en.isIntersecting)) return;
        guetteur.disconnect();
        if (envoye || envoyer.disabled) return;
        envoyer.classList.add('appel');
        envoyer.addEventListener('animationend', () => envoyer.classList.remove('appel'), { once: true });
      }, { threshold: 1 });
      guetteur.observe(envoyer);
    }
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
    const chiffres = v => v.replace(/\D/g, '');
    const paires = d => d.replace(/(\d{2})(?=\d)/g, '$1 ');
    const international = v => /^\s*(\+|00)/.test(v);
    /* Loi de Postel : tous les formats sont acceptés (espaces, points, tirets, +33, 0 oublié)…
       … et le numéro ressort propre, groupé par deux pour se relire d'un coup d'œil (loi de Miller) */
    const formaterTel = v => {
      const brut = v.trim();
      let d = chiffres(brut);
      if (/^00/.test(brut)) d = d.slice(2);
      if (international(brut)) return d.startsWith('33') && d.length === 11 ? `+33 ${d.charAt(2)} ${paires(d.slice(3))}` : brut.replace(/\s+/g, ' ');
      if (d.length === 10 && d.startsWith('0')) return paires(d);
      if (d.length === 9 && !d.startsWith('0')) return paires('0' + d);
      return brut.replace(/\s+/g, ' ');
    };
    const nettoyer = {
      nom: v => v.trim().replace(/\s+/g, ' '),
      resto: v => v.trim().replace(/\s+/g, ' '),
      tel: formaterTel,
      email: v => {
        const s = v.replace(/\s+/g, '');
        const i = s.lastIndexOf('@');
        return i < 0 ? s : s.slice(0, i + 1) + s.slice(i + 1).replace(/,/g, '.').replace(/\.+$/, '').toLowerCase();
      },
    };
    const regles = {
      nom: v => (v.trim() ? '' : 'Indiquez votre nom.'),
      resto: v => (v.trim() ? '' : 'Indiquez le nom de votre restaurant.'),
      tel: v => {
        const d = chiffres(v);
        const ok = international(v) ? d.length >= 10 && d.length <= 15 : d.startsWith('0') ? d.length === 10 : d.length === 9;
        return ok ? '' : 'Indiquez un numéro de téléphone complet.';
      },
      email: v => (!v.trim() || /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()) ? '' : 'Cette adresse e-mail semble incomplète.'),
    };
    const verifier = cle => {
      const champ = champs[cle];
      const msg = regles[cle](champ.value);
      $('#e-' + cle).textContent = msg;
      champ.setAttribute('aria-invalid', msg ? 'true' : 'false');
      return !msg;
    };

    /* Loi de Miller : pendant la saisie, le numéro se range tout seul par paires */
    champs.tel.addEventListener('input', e => {
      const el = champs.tel;
      if (!e.inputType || e.inputType.indexOf('insert') !== 0) return;
      if (el.selectionStart !== el.value.length || !/^0[\d\s.-]*$/.test(el.value)) return;
      const d = chiffres(el.value);
      if (d.length <= 10) el.value = paires(d);
    });
    Object.keys(champs).forEach(cle => {
      const champ = champs[cle];
      champ.addEventListener('blur', () => {
        const propre = nettoyer[cle](champ.value);
        if (propre !== champ.value) champ.value = propre;
        if (champ.value) verifier(cle);
      });
      champ.addEventListener('input', () => { if (champ.getAttribute('aria-invalid') === 'true') verifier(cle); });
    });

    /* Seuil de Doherty : dès qu'on commence à remplir, la connexion au service d'envoi se prépare */
    form.addEventListener('focusin', () => {
      const lien = document.createElement('link');
      lien.rel = 'preconnect';
      lien.href = 'https://formspree.io';
      lien.crossOrigin = 'anonymous';
      document.head.appendChild(lien);
    }, { once: true });

    const bouton = $('#f-envoyer');
    const statut = $('#f-statut');
    const merci = $('#form-ok');
    const libelle = bouton.innerHTML;

    form.addEventListener('submit', async e => {
      e.preventDefault();
      Object.keys(champs).forEach(cle => { champs[cle].value = nettoyer[cle](champs[cle].value); });
      const fautes = Object.keys(champs).filter(cle => !verifier(cle));
      if (fautes.length) {
        /* Retour exagéré : les champs à corriger tremblent, le premier reçoit le focus */
        fautes.forEach(cle => animer(champs[cle], [
          { transform: 'none' }, { transform: 'translateX(-7px)' }, { transform: 'translateX(6px)' },
          { transform: 'translateX(-4px)' }, { transform: 'translateX(2px)' }, { transform: 'none' },
        ], { duration: 380, easing: 'ease-out' }));
        champs[fautes[0]].focus();
        return;
      }
      statut.textContent = '';
      bouton.disabled = true;
      bouton.innerHTML = '<span class="spin" aria-hidden="true"></span>Envoi en cours…';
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
