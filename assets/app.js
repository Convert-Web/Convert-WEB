/* ConvertWEB : menu, défilement, surligneur et formulaire de devis. */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const reduit = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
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
    let ouvert = false;
    let sortie = null;
    const ouvrir = oui => {
      if (oui === ouvert) return;
      ouvert = oui;
      btnMenu.setAttribute('aria-expanded', String(oui));
      btnMenu.setAttribute('aria-label', oui ? 'Fermer le menu' : 'Ouvrir le menu');
      if (icone) icone.setAttribute('href', oui ? '#i-close' : '#i-menu');
      if (sortie) { sortie.cancel(); sortie = null; }
      menu.inert = !oui;
      if (oui) { menu.hidden = false; return; }
      sortie = animer(menu, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(-8px)' }], { duration: 170, easing: 'ease-in' });
      if (!sortie) { menu.hidden = true; return; }
      sortie.onfinish = () => { menu.hidden = true; sortie = null; };
    };
    btnMenu.addEventListener('click', () => ouvrir(!ouvert));
    menu.addEventListener('click', e => { if (e.target.closest('a')) ouvrir(false); });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && ouvert) { ouvrir(false); btnMenu.focus(); }
    });
    document.addEventListener('click', e => {
      if (ouvert && !e.target.closest('#menu-mobile, #btn-menu')) ouvrir(false);
    });
    /* Au clavier : le menu se referme quand on en sort */
    [btnMenu, menu].forEach(el => el.addEventListener('focusout', e => {
      if (ouvert && e.relatedTarget && e.relatedTarget !== btnMenu && !menu.contains(e.relatedTarget)) ouvrir(false);
    }));
    window.matchMedia('(min-width: 60em)').addEventListener('change', () => ouvrir(false));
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

  /* Surligneur : un vrai coup de feutre par ligne de texte, dessiné à la netteté de l'écran, posé derrière les mots.
     Il se trace de gauche à droite, une ligne après l'autre, quand la phrase arrive à l'écran. */
  const surlignes = $$('mark.surligne');
  /* Chaque passage : hauteur au début et à la fin (0 = haut, 1 = bas), épaisseur, densité, retrait à gauche et à droite */
  const gestes = [
    [[.50, .47, .84, .50, 0, .3], [.58, .56, .66, .38, .25, 0]],
    [[.62, .45, .80, .50, 0, 0], [.74, .52, .50, .36, .15, .35]],
    [[.48, .52, .84, .52, 0, .15], [.70, .64, .38, .30, .4, .2]],
    [[.54, .50, .74, .45, 0, .25], [.40, .48, .60, .33, .45, 0]],
  ];
  const hasard = graine => () => { graine = (graine + 0x6D2B79F5) | 0; let t = Math.imul(graine ^ (graine >>> 15), 1 | graine); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  /* Bruit doux : une valeur au hasard tous les « pas » pixels, reliées par des courbes */
  const bruit = (n, pas, alea) => {
    const pts = Array.from({ length: Math.ceil(n / pas) + 2 }, () => alea() * 2 - 1);
    return Float32Array.from({ length: n }, (_, i) => { const x = i / pas; const k = Math.floor(x); const f = x - k; const s = f * f * (3 - 2 * f); return pts[k] * (1 - s) + pts[k + 1] * s; });
  };
  const borne = v => (v < 0 ? 0 : v > 1 ? 1 : v);
  const dessiner = (toile, larg, haut, geste, graine) => {
    const d = Math.min(3, Math.max(1, window.devicePixelRatio || 1));
    const L = Math.round(larg * d);
    const H = Math.round(haut * d);
    toile.width = L;
    toile.height = H;
    const ctx = toile.getContext('2d');
    if (!ctx || !L || !H) return;
    const img = ctx.createImageData(L, H);
    const encre = new Float32Array(L * H);
    geste.forEach((g, n) => {
      const alea = hasard(graine * 97 + n * 13 + 5);
      const e = g[2] * H / 2;
      const ondeH = bruit(L, 46 * d, alea); const finH = bruit(L, 3 * d, alea);
      const ondeB = bruit(L, 38 * d, alea); const finB = bruit(L, 3 * d, alea);
      const boutG = bruit(H, 1.6 * d, alea); const boutD = bruit(H, 1.3 * d, alea);
      const fibres = bruit(H, 1.1 * d, alea); const fibres2 = bruit(H, 1.4 * d, alea); const melange = bruit(L, 90 * d, alea);
      const x0 = g[4] * H; const x1 = L - g[5] * H;
      /* Bords du trait, colonne par colonne */
      const haute = new Float32Array(L); const basse = new Float32Array(L);
      for (let x = 0; x < L; x++) {
        const c = (g[0] + (g[1] - g[0]) * x / L) * H;
        haute[x] = c - e + ondeH[x] * 1.1 * d + finH[x] * .3 * d;
        basse[x] = c + e + ondeB[x] * 1.1 * d + finB[x] * .3 * d;
      }
      for (let y = 0; y < H; y++) {
        const biais = (y / H - .5) * -.132 * H;
        const g0 = x0 + 3.2 * d + biais + boutG[y] * 1.5 * d;
        const g1 = x1 - 3.2 * d + biais + boutD[y] * 2.2 * d;
        const fin = Math.min(L, Math.ceil(g1 + d));
        const sechage = g1 - 34 * d;
        for (let x = Math.max(0, Math.floor(g0 - d)); x < fin; x++) {
          const a = y - haute[x]; const b = basse[x] - y;
          const bord = a < b ? a : b;
          if (bord < -.5) continue;
          const w = melange[x] * .5 + .5;
          const f = fibres[y] * w + fibres2[y] * (1 - w);
          let m = g[3] * (1 + .10 * f);
          /* Encre un peu plus dense au bord, bouts effilochés, feutre qui s'assèche à la fin du trait */
          if (bord < 5 * d) m *= borne(bord + .5) * (1 + .14 * Math.exp(-bord / (1.2 * d)));
          if (x < g0 + d) m *= borne((x - g0) / d + .5);
          if (x > sechage) m *= borne((g1 - x) / d + .5) * (1 - (x - sechage) / (34 * d) * borne(f * 1.6 - .35) * .8);
          const i = y * L + x;
          encre[i] = 1 - (1 - encre[i]) * (1 - m);
        }
      }
    });
    for (let i = 0; i < encre.length; i++) { const k = i * 4; img.data[k] = 255; img.data[k + 1] = 46; img.data[k + 2] = 154; img.data[k + 3] = encre[i] * 255; }
    ctx.putImageData(img, 0, 0);
  };
  const lignesDe = mark => {
    const lignes = [];
    const marche = document.createTreeWalker(mark, NodeFilter.SHOW_TEXT);
    const plage = document.createRange();
    while (marche.nextNode()) {
      plage.selectNodeContents(marche.currentNode);
      Array.from(plage.getClientRects()).filter(r => r.width > 1).forEach(r => {
        const l = lignes.find(o => Math.abs(o.haut + o.bas - r.top - r.bottom) < r.height);
        if (l) { l.gauche = Math.min(l.gauche, r.left); l.droite = Math.max(l.droite, r.right); l.haut = Math.min(l.haut, r.top); l.bas = Math.max(l.bas, r.bottom); }
        else lignes.push({ gauche: r.left, droite: r.right, haut: r.top, bas: r.bottom });
      });
    }
    return lignes;
  };
  const vus = new Set();
  const poser = mark => {
    const no = surlignes.indexOf(mark);
    const bloc = mark.closest('p');
    if (!bloc) return;
    bloc.classList.add('a-traits');
    $$('.trait', bloc).forEach(t => t.remove());
    const b = bloc.getBoundingClientRect();
    const corps = parseFloat(getComputedStyle(mark).fontSize);
    lignesDe(mark).forEach((l, i) => {
      const haut = corps * 1.42;
      const deb = corps * .32;
      const larg = l.droite - l.gauche + deb + corps * .44;
      const trait = document.createElement('span');
      trait.className = 'trait';
      trait.setAttribute('aria-hidden', 'true');
      Object.assign(trait.style, { left: l.gauche - b.left - deb + 'px', top: (l.haut + l.bas) / 2 - b.top - haut / 2 + 'px', width: larg + 'px', height: haut + 'px' });
      const toile = document.createElement('canvas');
      dessiner(toile, larg, haut, gestes[no % gestes.length], no * 7 + i + 1);
      trait.append(toile);
      bloc.append(trait);
    });
  };
  /* Le cadre glisse dans un sens et le dessin dans l'autre : le trait se découvre sans jamais s'étirer */
  const tracer = mark => {
    vus.add(mark);
    poser(mark);
    let retard = 200;
    $$('.trait', mark.closest('p')).forEach(trait => {
      const duration = Math.min(760, 220 + trait.offsetWidth * 1.05);
      const options = { duration, delay: retard, easing: 'cubic-bezier(.45,.05,.35,1)', fill: 'backwards' };
      animer(trait, [{ transform: 'translateX(-100%)' }, { transform: 'none' }], options);
      animer(trait.firstChild, [{ transform: 'translateX(100%)' }, { transform: 'none' }], options);
      retard += duration * .82;
    });
  };
  if (surlignes.length) {
    if (!reduit && 'IntersectionObserver' in window) {
      const ios = new IntersectionObserver(entrees => {
        entrees.filter(en => en.isIntersecting).forEach(en => { ios.unobserve(en.target); tracer(en.target); });
      }, { rootMargin: '0px 0px -12% 0px', threshold: 0.6 });
      surlignes.forEach(el => ios.observe(el));
    } else surlignes.forEach(tracer);
    /* Écran tourné, fenêtre élargie ou texte agrandi : les traits se recalent sur les lignes */
    if ('ResizeObserver' in window) {
      let largeurs = '';
      let attente = 0;
      const guetTaille = new ResizeObserver(() => {
        cancelAnimationFrame(attente);
        attente = requestAnimationFrame(() => {
          const l = surlignes.map(m => { const p = m.closest('p'); return p.clientWidth + 'x' + p.clientHeight; }).join();
          if (largeurs && l !== largeurs) vus.forEach(poser);
          largeurs = l;
        });
      });
      surlignes.forEach(m => guetTaille.observe(m.closest('p')));
    }
  }

  /* Bouton WhatsApp flottant : masqué en haut de page, sur le bloc contact et dans le pied de page (qui ont déjà leur lien WhatsApp) */
  const fab = $('.fab');
  const zones = $$('#top, #contact, .footer');
  if (fab && zones.length && 'IntersectionObserver' in window) {
    const visibles = new Set();
    const guet = new IntersectionObserver(entrees => {
      entrees.forEach(en => { if (en.isIntersecting) visibles.add(en.target); else visibles.delete(en.target); });
      fab.classList.toggle('cache', visibles.size > 0);
    }, { rootMargin: '-15% 0px -15% 0px' });
    zones.forEach(z => guet.observe(z));
  }

  /* Questions : la réponse se déplie et se replie en douceur, même si on change d'avis en route */
  if (!reduit) $$('.faq-list details').forEach(d => {
    const question = $('summary', d);
    let anim = null;
    let ouverte = d.open;
    question.addEventListener('click', e => {
      if (typeof d.animate !== 'function') return;
      e.preventDefault();
      const depart = d.offsetHeight;
      ouverte = anim ? !ouverte : !d.open;
      if (anim) anim.cancel();
      if (ouverte) d.open = true;
      d.classList.toggle('ferme', !ouverte);
      d.style.overflow = 'hidden';
      const arrivee = ouverte ? d.offsetHeight : question.offsetHeight + d.offsetHeight - d.clientHeight;
      anim = d.animate([{ height: depart + 'px' }, { height: arrivee + 'px' }], { duration: Math.min(420, 220 + Math.abs(arrivee - depart)), easing: 'cubic-bezier(.3,.05,.15,1)' });
      anim.onfinish = () => { anim = null; d.style.overflow = ''; if (!ouverte) d.open = false; d.classList.remove('ferme'); };
    });
  });

  /* Boutons des offres : l'offre choisie suit le gérant, dans le formulaire et dans le message WhatsApp du bloc contact */
  const choixOffre = $('#f-offre');
  const nomsOffres = { essentiel: 'Essentiel', pro: 'Restaurant Pro', premium: 'Premium' };
  const waContact = $('#contact .d-wa');
  const waBase = waContact ? waContact.getAttribute('href') : '';
  const rappelOffre = $('#offre-choisie');
  $$('[data-offre]').forEach(a => a.addEventListener('click', () => {
    if (choixOffre) choixOffre.value = a.dataset.offre;
    const nom = nomsOffres[a.dataset.offre];
    if (rappelOffre && nom) { rappelOffre.textContent = 'Vous avez choisi ' + nom + '.'; rappelOffre.hidden = false; }
    if (waContact && nom) {
      const texte = 'Bonjour ConvertWEB, je souhaite un devis pour mon restaurant, avec l’offre ' + nom + '.';
      waContact.setAttribute('href', waBase.split('?')[0] + '?text=' + encodeURIComponent(texte));
    }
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
      if (international(brut)) d = d.replace(/^330(?=\d{9}$)/, '33'); /* +33 (0)6… : le 0 est en trop */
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
        const ok = international(v) ? (/^(00)?33/.test(d) ? /^(00)?330?[1-9]\d{8}$/.test(d) : d.length >= 10 && d.length <= 15) : d.startsWith('0') ? d.length === 10 : d.length === 9;
        return ok ? '' : 'Indiquez un numéro de téléphone complet.';
      },
      email: v => (!v.trim() || /^[^\s@]+@([^\s@.]+\.)+[^\s@.]{2,}$/.test(v.trim()) ? '' : 'Cette adresse e-mail semble incomplète.'),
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
    let envoi = false;

    form.addEventListener('submit', async e => {
      e.preventDefault();
      if (envoi) return; /* un double appui n'envoie qu'une demande */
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
      envoi = true;
      /* aria-disabled plutôt que disabled : le clavier reste sur le bouton si l'envoi échoue */
      bouton.setAttribute('aria-disabled', 'true');
      bouton.innerHTML = '<span class="spin" aria-hidden="true"></span>Envoi en cours…';
      /* Réseau trop faible : au bout de 25 s, on propose de réessayer au lieu de tourner sans fin */
      const coupe = new AbortController();
      const minuterie = setTimeout(() => coupe.abort(), 25000);
      try {
        const r = await fetch(form.action, { method: 'POST', body: new FormData(form), headers: { Accept: 'application/json' }, signal: coupe.signal });
        if (!r.ok) throw new Error('HTTP ' + r.status);
        const prenomClient = champs.nom.value.trim().split(/\s+/)[0];
        $('#ok-nom').textContent = prenomClient ? ' ' + prenomClient : '';
        form.hidden = true;
        merci.hidden = false;
        merci.focus();
      } catch (err) {
        /* Un lien à toucher plutôt qu'un numéro à recopier : le gérant n'est jamais bloqué */
        const secours = document.createElement('a');
        secours.href = 'https://wa.me/33763676191?text=' + encodeURIComponent('Bonjour ConvertWEB, je souhaite un devis pour mon restaurant.');
        secours.target = '_blank';
        secours.rel = 'noopener';
        secours.textContent = 'écrivez-nous sur WhatsApp';
        statut.replaceChildren('L’envoi n’a pas fonctionné. Réessayez, ou ', secours, '.');
        envoi = false;
        bouton.removeAttribute('aria-disabled');
        bouton.innerHTML = libelle;
      } finally {
        clearTimeout(minuterie);
      }
    });
  }
})();
