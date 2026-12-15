/* ConvertWEB : menu, défilement, apparitions et formulaire de devis. */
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

  /* Calcul des commissions : tout se fait dans le navigateur, rien n'est envoyé */
  const calc = $('#calc');
  if (calc) {
    const nb = $('#c-nb'), panier = $('#c-panier'), taux = $('#c-taux'), mois = $('#c-mois'), an = $('#c-an');
    const euros = n => Math.round(n).toLocaleString('fr-FR').replace(/\s/g, '\u00a0') + '\u00a0€';
    const lire = (el, max) => {
      const v = parseFloat(String(el.value).replace(',', '.'));
      return Number.isFinite(v) && v > 0 ? Math.min(v, max) : 0;
    };
    const calculer = () => {
      const parAn = lire(nb, 5000) * lire(panier, 500) * (parseFloat(taux.value) || 0) / 100 * 52;
      mois.textContent = euros(parAn / 12);
      an.textContent = euros(parAn);
    };
    calc.addEventListener('submit', e => e.preventDefault());
    calc.addEventListener('input', calculer);
    calc.addEventListener('change', calculer);
    calculer();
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
