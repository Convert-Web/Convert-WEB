/* ConvertWEB : menu, défilement, commande d'essai et formulaire de devis. */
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
  const entete = $('.entete');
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
    const mot = $('span', btnMenu);
    const ouvrir = oui => {
      menu.hidden = !oui;
      btnMenu.setAttribute('aria-expanded', String(oui));
      if (mot) mot.textContent = oui ? 'Fermer' : 'Menu';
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
    window.matchMedia('(min-width: 1000px)').addEventListener('change', () => ouvrir(false));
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

  /* Commande d'essai : chaque appui réécrit le ticket et le message WhatsApp */
  const carteEssai = $('#carte-essai');
  const lignesBon = $('#bon-lignes');
  const totalBon = $('#bon-total');
  const envoi = $('#essai-envoyer');
  if (carteEssai && lignesBon && totalBon && envoi) {
    document.documentElement.classList.add('js');
    const euros = c => (c / 100).toFixed(2).replace('.', ',');
    const icone = id => `<svg class="ic" aria-hidden="true"><use href="#${id}"/></svg>`;
    const plats = $$('li', carteEssai).map(li => {
      const plat = { nom: li.dataset.nom, prix: Number(li.dataset.prix), qte: Number(li.dataset.qte) };
      const boite = document.createElement('span');
      boite.className = 'qte';
      boite.innerHTML = `<button type="button" aria-label="Retirer : ${plat.nom}">${icone('i-moins')}</button><output>${plat.qte}</output><button type="button" aria-label="Ajouter : ${plat.nom}">${icone('i-plus')}</button>`;
      const [moins, plus] = $$('button', boite);
      const change = n => { plat.qte = Math.min(9, Math.max(0, plat.qte + n)); ecrire(plat); };
      moins.addEventListener('click', () => change(-1));
      plus.addEventListener('click', () => change(1));
      Object.assign(plat, { boite, moins, plus, sortie: $('output', boite) });
      li.appendChild(boite);
      return plat;
    });
    const ligne = (gauche, droite, classe) => {
      const p = document.createElement('p');
      p.className = classe ? 'bon-ligne ' + classe : 'bon-ligne';
      [gauche, droite].forEach(texte => {
        const s = document.createElement('span');
        s.textContent = texte;
        p.appendChild(s);
      });
      return p;
    };
    const ecrire = touche => {
      const pris = plats.filter(p => p.qte > 0);
      const total = pris.reduce((s, p) => s + p.qte * p.prix, 0);
      plats.forEach(p => {
        p.sortie.textContent = String(p.qte);
        p.plus.disabled = p.qte === 9;
        /* À zéro, il ne reste que le « + » : une seule chose à faire */
        if (p.qte === 0 && document.activeElement === p.moins) p.plus.focus();
        p.boite.classList.toggle('zero', p.qte === 0);
      });
      const lignes = pris.map(p => ligne(`${p.qte} x ${p.nom}`, euros(p.qte * p.prix), p === touche ? 'neuve' : ''));
      lignesBon.replaceChildren(...(lignes.length ? lignes : [ligne('Ajoutez un plat', '', 'bon-vide')]));
      totalBon.textContent = euros(total) + ' €';
      const message = [
        'Commande d’essai depuis convertweb.fr', '',
        'Retrait : 20 h 15', 'Prénom : Karim', '',
        ...pris.map(p => `${p.qte} x ${p.nom} : ${euros(p.qte * p.prix)} €`), '',
        `Total : ${euros(total)} €`, '',
        'J’ai un restaurant, et j’aimerais recevoir mes commandes comme ça.',
      ].join('\n');
      if (pris.length) {
        envoi.href = 'https://wa.me/33763676191?text=' + encodeURIComponent(message);
        envoi.removeAttribute('aria-disabled');
      } else {
        envoi.removeAttribute('href');
        envoi.setAttribute('aria-disabled', 'true');
      }
    };
    ecrire();
  }

  /* « Appeler » et « WhatsApp », en bas de l'écran : masqués là où les mêmes boutons sont déjà visibles.
     Sur téléphone, le haut de page n'a pas de lien WhatsApp : la barre y reste. */
  const bas = $('.bas');
  const grand = window.matchMedia('(min-width: 1000px)');
  const zones = $$('#top, #essai, #contact, .pied');
  if (bas && zones.length && 'IntersectionObserver' in window) {
    const visibles = new Set();
    const guet = new IntersectionObserver(entrees => {
      entrees.forEach(en => { if (en.isIntersecting) visibles.add(en.target); else visibles.delete(en.target); });
      regler();
    }, { rootMargin: '-15% 0px -15% 0px' });
    const regler = () => bas.classList.toggle('cache', Array.from(visibles).some(z => grand.matches || z.id !== 'top'));
    grand.addEventListener('change', regler);
    zones.forEach(z => guet.observe(z));
  }

  /* Boutons des offres : la formule choisie s'affiche en haut du formulaire et part avec la demande */
  const choixOffre = $('#f-offre');
  const choixVu = $('#f-choix');
  if (choixOffre && choixVu) {
    const montrer = () => {
      choixVu.hidden = !choixOffre.value;
      choixVu.textContent = choixOffre.value ? 'Votre formule : ' + choixOffre.selectedOptions[0].textContent : '';
    };
    $$('[data-offre]').forEach(a => a.addEventListener('click', () => { choixOffre.value = a.dataset.offre; montrer(); }));
    choixOffre.addEventListener('change', montrer);
  }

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
        if (fautes.includes('email')) $('#f-plus').open = true;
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
