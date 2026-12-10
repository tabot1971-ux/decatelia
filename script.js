/* ============================================================
   DECATELIA — интерактив лендинга
   ============================================================ */
(function () {
  'use strict';

  const $ = (selector, context = document) => context.querySelector(selector);
  const $$ = (selector, context = document) => Array.from(context.querySelectorAll(selector));
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Аналитика ---------- */
  function track(eventName, params = {}) {
    if (Array.isArray(window.dataLayer)) {
      window.dataLayer.push(Object.assign({ event: eventName }, params));
    }
    if (window.YM_ID && typeof window.ym === 'function') {
      window.ym(window.YM_ID, 'reachGoal', eventName);
    }
    // GA4 подключится автоматически через dataLayer/G-Bridge при необходимости.
    if (typeof window.gtag === 'function') {
      window.gtag('event', eventName, params);
    }
  }

  /* ---------- Хедер, прогресс, кнопка «наверх» ---------- */
  const header = $('#header');
  const progressBar = $('#progressBar');
  const toTop = $('#toTop');
  let scrollTicking = false;

  function updateScrollUI() {
    const y = window.scrollY || document.documentElement.scrollTop;
    const docHeight = document.documentElement.scrollHeight - window.innerHeight;
    const percent = docHeight > 0 ? Math.min(100, Math.max(0, (y / docHeight) * 100)) : 0;

    if (progressBar) progressBar.style.width = percent + '%';
    if (header) header.classList.toggle('is-scrolled', y > 40);
    if (toTop) toTop.classList.toggle('is-visible', y > 800);
    scrollTicking = false;
  }

  window.addEventListener('scroll', function () {
    if (!scrollTicking) {
      window.requestAnimationFrame(updateScrollUI);
      scrollTicking = true;
    }
  }, { passive: true });
  updateScrollUI();

  if (toTop) {
    toTop.addEventListener('click', function () {
      window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
    });
  }

  /* ---------- Мобильное меню ---------- */
  const burger = $('#burger');
  const nav = $('#mainNav');

  function setMenu(open) {
    if (!burger || !nav) return;
    burger.setAttribute('aria-expanded', String(open));
    burger.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
    nav.classList.toggle('is-open', open);
    document.body.classList.toggle('menu-open', open);
  }

  if (burger && nav) {
    burger.addEventListener('click', function () {
      setMenu(burger.getAttribute('aria-expanded') !== 'true');
    });
    $$('a', nav).forEach(function (link) {
      link.addEventListener('click', function () { setMenu(false); });
    });
    window.addEventListener('resize', function () {
      if (window.innerWidth > 900) setMenu(false);
    });
  }

  /* ---------- Появление блоков при скролле ---------- */
  const revealItems = $$('.reveal');

  if ('IntersectionObserver' in window && !reduceMotion) {
    const revealObserver = new IntersectionObserver(function (entries, observer) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.08, rootMargin: '0px 0px -50px 0px' });

    revealItems.forEach(function (item) { revealObserver.observe(item); });
  } else {
    revealItems.forEach(function (item) { item.classList.add('is-visible'); });
  }

  /* ---------- Слайдер первого экрана ---------- */
  const hero = $('.hero');
  const slides = $$('.hero__slide');
  const dotsWrap = $('#heroDots');

  if (slides.length && dotsWrap) {
    let current = 0;
    let sliderTimer = null;
    const DELAY = 6500;

    slides.forEach(function (_, index) {
      const dot = document.createElement('button');
      dot.type = 'button';
      dot.setAttribute('role', 'tab');
      dot.setAttribute('aria-label', 'Слайд ' + (index + 1));
      dot.setAttribute('aria-selected', String(index === 0));
      dot.tabIndex = index === 0 ? 0 : -1;
      dot.addEventListener('click', function () { goToSlide(index, true); });
      dotsWrap.appendChild(dot);
    });

    const dots = $$('button', dotsWrap);

    function goToSlide(index, manual) {
      current = (index + slides.length) % slides.length;
      slides.forEach(function (slide, i) {
        const active = i === current;
        slide.classList.toggle('is-active', active);
        slide.setAttribute('aria-hidden', String(!active));
      });
      dots.forEach(function (dot, i) {
        const active = i === current;
        dot.classList.toggle('is-active', active);
        dot.setAttribute('aria-selected', String(active));
        dot.tabIndex = active ? 0 : -1;
      });
      if (manual) restartSlider();
    }

    function startSlider() {
      if (!reduceMotion && slides.length > 1) {
        sliderTimer = window.setInterval(function () { goToSlide(current + 1, false); }, DELAY);
      }
    }

    function stopSlider() {
      if (sliderTimer) window.clearInterval(sliderTimer);
      sliderTimer = null;
    }

    function restartSlider() {
      stopSlider();
      startSlider();
    }

    $('#heroPrev').addEventListener('click', function () { goToSlide(current - 1, true); });
    $('#heroNext').addEventListener('click', function () { goToSlide(current + 1, true); });

    if (hero) {
      hero.addEventListener('mouseenter', stopSlider);
      hero.addEventListener('mouseleave', startSlider);
      hero.addEventListener('focusin', stopSlider);
      hero.addEventListener('focusout', function (e) {
        if (!hero.contains(e.relatedTarget)) startSlider();
      });

      let startX = 0;
      let startY = 0;
      hero.addEventListener('pointerdown', function (e) {
        startX = e.clientX;
        startY = e.clientY;
      });
      hero.addEventListener('pointerup', function (e) {
        const dx = e.clientX - startX;
        const dy = e.clientY - startY;
        if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.3) {
          goToSlide(current + (dx < 0 ? 1 : -1), true);
        }
      });
    }

    document.addEventListener('visibilitychange', function () {
      if (document.hidden) stopSlider(); else startSlider();
    });

    goToSlide(0, false);
    startSlider();
  }

  /* ---------- Портфолио: лайтбокс ---------- */
  const works = $$('.work');
  const lightbox = $('#lightbox');

  if (works.length && lightbox) {
    const lbImg = $('#lightboxImg');
    const lbCaption = $('#lightboxCaption');
    const closeBtn = $('#lightboxClose');
    let lbIndex = 0;
    let lastFocused = null;
    let closeTimer = null;

    function renderWork(index) {
      lbIndex = (index + works.length) % works.length;
      const work = works[lbIndex];
      lbImg.src = work.dataset.full || work.querySelector('img').src;
      lbImg.alt = work.querySelector('img').alt || '';
      lbCaption.textContent = '';

      const title = document.createElement('strong');
      title.textContent = work.dataset.title || '';
      const desc = document.createElement('span');
      desc.textContent = work.dataset.desc || '';
      lbCaption.appendChild(title);
      lbCaption.appendChild(desc);
    }

    function openLightbox(index) {
      lastFocused = document.activeElement;
      if (closeTimer) window.clearTimeout(closeTimer);
      renderWork(index);
      lightbox.hidden = false;
      document.body.classList.add('is-locked');
      window.requestAnimationFrame(function () { lightbox.classList.add('is-open'); });
      closeBtn.focus();
      track('portfolio_open', { item: lbIndex + 1 });
    }

    function closeLightbox() {
      lightbox.classList.remove('is-open');
      document.body.classList.remove('is-locked');
      closeTimer = window.setTimeout(function () {
        lightbox.hidden = true;
        lbImg.src = '';
      }, 300);
      if (lastFocused && typeof lastFocused.focus === 'function') lastFocused.focus();
    }

    works.forEach(function (work, index) {
      work.tabIndex = 0;
      work.setAttribute('role', 'button');
      work.addEventListener('click', function () { openLightbox(index); });
      work.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openLightbox(index);
        }
      });
    });

    closeBtn.addEventListener('click', closeLightbox);
    $('#lightboxPrev').addEventListener('click', function () { renderWork(lbIndex - 1); });
    $('#lightboxNext').addEventListener('click', function () { renderWork(lbIndex + 1); });

    lightbox.addEventListener('click', function (e) {
      if (e.target === lightbox) closeLightbox();
    });

    document.addEventListener('keydown', function (e) {
      if (lightbox.hidden) return;
      if (e.key === 'Escape') closeLightbox();
      if (e.key === 'ArrowLeft') renderWork(lbIndex - 1);
      if (e.key === 'ArrowRight') renderWork(lbIndex + 1);
      if (e.key === 'Tab') {
        const focusable = [closeBtn, $('#lightboxPrev'), $('#lightboxNext')];
        const pos = focusable.indexOf(document.activeElement);
        if (e.shiftKey && pos <= 0) {
          e.preventDefault();
          focusable[focusable.length - 1].focus();
        } else if (!e.shiftKey && pos === focusable.length - 1) {
          e.preventDefault();
          focusable[0].focus();
        }
      }
    });
  }

  /* ---------- Политика конфиденциальности ---------- */
  const privacyDialog = $('#privacyDialog');

  if (privacyDialog) {
    $('#privacyOpen').addEventListener('click', function () {
      if (typeof privacyDialog.showModal === 'function') privacyDialog.showModal();
      else privacyDialog.setAttribute('open', '');
    });
    $('#privacyClose').addEventListener('click', function () {
      if (typeof privacyDialog.close === 'function') privacyDialog.close();
      else privacyDialog.removeAttribute('open');
    });
    privacyDialog.addEventListener('click', function (e) {
      if (e.target === privacyDialog) privacyDialog.close();
    });
  }

  /* ---------- Оффер «Стоп-сессия» ---------- */
  const stopSessionBtn = $('#stopSessionBtn');
  const contactSection = $('#contact');
  const contactHeading = contactSection ? $('#contact .contact__info h2') : null;
  const defaultContactHeading = contactHeading ? contactHeading.innerHTML : '';
  const offerFlag = $('#offerFlag');

  if (stopSessionBtn) {
    stopSessionBtn.addEventListener('click', function () {
      track('stop_session_click');
      if (offerFlag) offerFlag.value = 'stop_session';
      if (contactHeading) contactHeading.textContent = 'Оставьте заявку на стоп-сессию';
      if (contactSection) {
        contactSection.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
      }
    });
  }

  /* ---------- Форма заявки ---------- */
  const form = $('#contactForm');

  if (form) {
    const submitBtn = $('#submitBtn');
    const successBlock = $('#formSuccess');
    const nameInput = $('#fieldName');
    const phoneInput = $('#fieldPhone');
    const messageInput = $('#fieldMessage');
    const objectTypeInput = $('#fieldObject');
    const dateInput = $('#fieldDate');
    const consentInput = $('#fieldConsent');
    const mailtoFallback = $('#mailtoFallback');

    // Google Таблица: URL веб-приложения из google-sheets.gs.
    // Тот же endpoint, что используется в site1/site2; источник заявки — decatelia.
    const LEADS_ENDPOINT = 'https://script.google.com/macros/s/AKfycbykCMXQPuaHbrrCsNne_CthAWeiIntAiko3jYZz0uDUSK9GOULeikwPWZ540E81xSJWbg/exec';

    function formatPhone(value) {
      let digits = value.replace(/\D/g, '');
      if (digits.startsWith('8')) digits = '7' + digits.slice(1);
      if (!digits.startsWith('7')) digits = '7' + digits;
      digits = digits.slice(0, 11);
      if (digits.length <= 1) return '+7';

      let out = '+7';
      if (digits.length > 1) out += ' (' + digits.slice(1, 4);
      if (digits.length >= 4) out += ')';
      if (digits.length > 4) out += ' ' + digits.slice(4, 7);
      if (digits.length >= 7) out += '-' + digits.slice(7, 9);
      if (digits.length >= 9) out += '-' + digits.slice(9, 11);
      return out;
    }

    phoneInput.addEventListener('input', function () {
      phoneInput.value = formatPhone(phoneInput.value);
      clearError('phone');
    });
    nameInput.addEventListener('input', function () { clearError('name'); });
    messageInput.addEventListener('input', function () { clearError('message'); });
    consentInput.addEventListener('change', function () { clearError('consent'); });

    function showError(field, text) {
      const input = form.querySelector('[name="' + field + '"]');
      if (input) input.classList.add('is-invalid');
      const slot = form.querySelector('[data-error-for="' + field + '"]');
      if (slot) slot.textContent = text;
    }

    function clearError(field) {
      const input = form.querySelector('[name="' + field + '"]');
      if (input) input.classList.remove('is-invalid');
      const slot = form.querySelector('[data-error-for="' + field + '"]');
      if (slot) slot.textContent = '';
    }

    form.addEventListener('submit', async function (e) {
      e.preventDefault();
      ['name', 'phone', 'consent'].forEach(clearError);

      let valid = true;
      if (nameInput.value.trim().length < 2) {
        showError('name', 'Пожалуйста, укажите ваше имя');
        valid = false;
      }
      if (phoneInput.value.replace(/\D/g, '').length < 11) {
        showError('phone', 'Введите номер телефона полностью');
        valid = false;
      }
      if (!consentInput.checked) {
        showError('consent', 'Необходимо согласие на обработку данных');
        valid = false;
      }
      if (!valid) {
        const firstError = form.querySelector('.is-invalid');
        if (firstError) firstError.focus();
        return;
      }

      const data = {
        name: nameInput.value.trim(),
        phone: phoneInput.value.trim(),
        message: messageInput.value.trim(),
        objectType: objectTypeInput ? objectTypeInput.value : '',
        date: dateInput ? dateInput.value : '',
        offer: offerFlag ? offerFlag.value : '',
        consent: consentInput.checked,
        source: window.location.href
      };

      submitBtn.disabled = true;
      submitBtn.style.opacity = '.7';
      submitBtn.firstChild.textContent = 'Отправляем ';

      track('form_submit', { name: data.name });
      if (data.offer === 'stop_session') track('stop_session_form_submit');

      // Отправка в Google Таблицу. Apps Script не возвращает CORS-заголовки,
      // поэтому используем no-cors: строка в таблице появляется, даже если
      // браузер не показывает ответ. Имя и задача уходят в поле comment.
      const commentParts = [
        'Имя: ' + data.name,
        'Задача: ' + (data.message || '—')
      ];
      if (data.objectType) commentParts.push('Тип объекта: ' + data.objectType);
      if (data.date) commentParts.push('Удобная дата: ' + data.date);
      if (data.offer === 'stop_session') commentParts.push('Оффер: Стоп-сессия');

      if (LEADS_ENDPOINT) {
        try {
          const honeypot = document.getElementById('fieldWebsite');
          const payload = new URLSearchParams({
            phone: data.phone.replace(/\D/g, ''),
            name: data.name,
            source: 'decatelia',
            page: data.source,
            offer: data.offer,
            website: honeypot ? honeypot.value : '',
            comment: commentParts.join('\n')
          });
          await fetch(LEADS_ENDPOINT, {
            method: 'POST',
            mode: 'no-cors',
            body: payload
          });
        } catch (error) {
          console.warn('Не удалось отправить заявку в Google Таблицу:', error);
        }
      }

      const subject = data.offer === 'stop_session'
        ? 'Заявка на стоп-сессию — Decatelia'
        : 'Заявка с сайта Decatelia';
      const mailLines = [
        'Имя: ' + data.name,
        'Телефон: ' + data.phone,
        'Задача: ' + (data.message || '—'),
        'Страница: ' + data.source
      ];
      if (data.objectType) mailLines.push('Тип объекта: ' + data.objectType);
      if (data.date) mailLines.push('Удобная дата: ' + data.date);
      if (data.offer === 'stop_session') mailLines.push('Оффер: Стоп-сессия');
      const body = mailLines.join('\n');
      mailtoFallback.href = 'mailto:hello@decatelia.ru?subject=' +
        encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);

      form.hidden = true;
      successBlock.hidden = false;
      submitBtn.disabled = false;
      submitBtn.style.opacity = '';
      submitBtn.firstChild.textContent = 'Получить расчет и образцы ';
      track('form_submit_success', { name: data.name });
    });

    $('#formReset').addEventListener('click', function () {
      form.reset();
      ['name', 'phone', 'consent'].forEach(clearError);
      if (offerFlag) offerFlag.value = '';
      if (contactHeading) contactHeading.innerHTML = defaultContactHeading;
      successBlock.hidden = true;
      form.hidden = false;
      nameInput.focus();
    });
  }

  /* ---------- Цели: CTA, телефон, мессенджеры ---------- */
  $$('.js-hero-cta').forEach(function (el) {
    el.addEventListener('click', function () {
      track('hero_cta_click', { place: el.closest('.hero') ? 'hero' : 'cta_band' });
    });
  });

  $$('.js-phone').forEach(function (el) {
    el.addEventListener('click', function () { track('phone_click', { phone: el.textContent.trim() }); });
  });

  $$('.js-messenger').forEach(function (el) {
    el.addEventListener('click', function () {
      const service = /wa\.me|whatsapp/i.test(el.href) ? 'whatsapp' : 'telegram';
      track('messenger_click', { service: service });
    });
  });

  /* ---------- Cookie-баннер ---------- */
  const cookieBanner = $('#cookieBanner');
  const cookieAccept = $('#cookieAccept');

  if (cookieBanner && cookieAccept) {
    let accepted = false;
    try { accepted = window.localStorage.getItem('decatelia_cookie_accepted') === '1'; } catch (e) {}

    if (!accepted) {
      cookieBanner.hidden = false;
      window.requestAnimationFrame(function () { cookieBanner.classList.add('is-visible'); });
    }

    cookieAccept.addEventListener('click', function () {
      cookieBanner.classList.remove('is-visible');
      try { window.localStorage.setItem('decatelia_cookie_accepted', '1'); } catch (e) {}
      window.setTimeout(function () { cookieBanner.hidden = true; }, 350);
    });
  }

  /* ---------- Год в подвале ---------- */
  const year = $('#year');
  if (year) year.textContent = String(new Date().getFullYear());
})();
