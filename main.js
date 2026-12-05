/* ============================================================================
   ALIMODES — main client script (Persian / RTL)
   ----------------------------------------------------------------------------
   Responsibilities:
   * Render the portfolio grid from portfolio-data.js
   * Manage seamless, looping preview videos inside cards
   * Open the live-preview modal (iframe + device controls)
   * Open the order form modal and submit orders to /api/order
   * Wire contact CTA, footer socials and copyright year
   ============================================================================ */
(function () {
  'use strict';

  const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
  const siteConfig = window.ALIMODES_CONFIG || {};
  const portfolioData = Array.isArray(window.ALIMODES_PORTFOLIO) ? window.ALIMODES_PORTFOLIO : [];

  const $ = (sel, scope) => (scope || document).querySelector(sel);
  const $all = (sel, scope) => Array.from((scope || document).querySelectorAll(sel));

  function escapeHTML(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  // Remove a single trailing dot (Persian full stop or period) plus any trailing
  // whitespace. Applied to every user-visible string before it is escaped.
  function stripTrailingDots(value) {
    return String(value == null ? '' : value).replace(/[\s]*[.۔｡。]+[\s]*$/u, '').trim();
  }

  const projects = portfolioData.filter((p) => p && p.featured !== false);

  /* ------------------------------------------------------------------------
     Portfolio rendering
     ------------------------------------------------------------------------ */
  const videoRecords = [];

  function buildCard(project, index) {
    const id = escapeHTML(project.id || `project-${index + 1}`);
    const title = escapeHTML(stripTrailingDots(project.title || `پروژه ${index + 1}`));
    const category = project.category ? escapeHTML(stripTrailingDots(project.category)) : '';
    const description = project.description ? escapeHTML(stripTrailingDots(project.description)) : '';
    const year = project.year ? escapeHTML(stripTrailingDots(project.year)) : '';
    const video = escapeHTML(project.video || '');
    const poster = escapeHTML(project.poster || '');
    const ratio = Array.isArray(project.ratio) && project.ratio.length === 2
      ? `${Number(project.ratio[0])} / ${Number(project.ratio[1])}`
      : '3 / 2';

    const article = document.createElement('article');
    article.className = 'project';
    article.setAttribute('role', 'listitem');
    article.dataset.projectId = project.id || '';
    article.dataset.reveal = '';
    article.setAttribute('aria-labelledby', `project-title-${id}`);

    article.innerHTML =
      `<div class="project__media" style="--frame-ratio:${ratio}">` +
        (poster ? `<img class="project__poster" src="${poster}" alt="پیش‌نمایش ${title}" loading="lazy" decoding="async">` : '') +
        (video ? `<video class="project__video" muted loop playsinline autoplay preload="metadata" aria-label="ویدیوی پیش‌نمایش ${title}"></video>` : '') +
        `<span class="project__scrim" aria-hidden="true"></span>` +
        `<span class="project__hover-tag" aria-hidden="true"><i></i>موشن</span>` +
        `<span class="project__view" aria-hidden="true"><span>مشاهده پیش‌نمایش</span></span>` +
        `<button class="project-card-trigger" type="button" aria-label="باز کردن پیش‌نمایش ${title}"></button>` +
      `</div>` +
      `<div class="project__meta">` +
        `<h3 class="project__title" id="project-title-${id}">${title}</h3>` +
        (category || year
          ? `<span class="project__category">${[category, year].filter(Boolean).join(' · ')}</span>`
          : '') +
      `</div>` +
      (description ? `<p class="project__description">${description}</p>` : '');

    const videoEl = article.querySelector('.project__video');
    const frame = article.querySelector('.project__media');
    if (videoEl) {
      videoRecords.push({ el: videoEl, frame, src: project.video, visible: false, loaded: false });
    }
    article.querySelector('.project-card-trigger').addEventListener('click', () => openPreview(project, index));
    return article;
  }

  function renderPortfolio() {
    const grid = $('.project-grid');
    if (!grid) return;
    grid.innerHTML = '';
    const frag = document.createDocumentFragment();
    projects.forEach((project, i) => frag.appendChild(buildCard(project, i)));
    grid.appendChild(frag);

    const count = $('.works__count');
    if (count) count.textContent = `${projects.length} نمونه‌کار · موشن و وب`;
  }

  /* ------------------------------------------------------------------------
     Video playback — seamless looping via native `loop`; IntersectionObserver
     only pauses off-screen videos. Elements are attached once, never remounted.
     ------------------------------------------------------------------------ */
  function attachSource(record) {
    if (record.loaded) return;
    record.loaded = true;
    record.el.src = record.src;
    record.el.load();
  }

  function playRecord(record) {
    if (!record.el) return;
    attachSource(record);
    const promise = record.el.play();
    if (promise && typeof promise.then === 'function') {
      promise
        .then(() => {
          record.el.classList.add('is-visible');
          const poster = record.frame.querySelector('.project__poster');
          if (poster) poster.classList.add('is-poster-concealed');
        })
        .catch(() => {
          // Autoplay blocked or error: fall back to poster, never freeze silently.
          record.el.classList.remove('is-visible');
        });
    }
  }

  function pauseRecord(record) {
    if (record.el && !record.el.paused) record.el.pause();
  }

  function setupVideo(record) {
    const el = record.el;
    // Belt-and-braces: ensure seamless attributes survive.
    el.loop = true;
    el.muted = true;
    el.defaultMuted = true;
    el.playsInline = true;
    el.setAttribute('playsinline', '');
    el.setAttribute('webkit-playsinline', '');

    el.addEventListener('loadeddata', () => attachSource(record));

    el.addEventListener('playing', () => {
      el.classList.add('is-visible');
      const poster = record.frame.querySelector('.project__poster');
      if (poster) poster.classList.add('is-poster-concealed');
    });

    // If looping fails for any reason, restart on `ended`.
    el.addEventListener('ended', () => {
      try { el.currentTime = 0; } catch (e) {}
      playRecord(record);
    });

    el.addEventListener('error', () => {
      el.classList.remove('is-visible');
    });
  }

  function initVideos() {
    if (!videoRecords.length) return;
    videoRecords.forEach(setupVideo);

    if (!('IntersectionObserver' in window)) {
      if (!motionPreference.matches) videoRecords.forEach(playRecord);
      return;
    }

    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        const record = videoRecords.find((r) => r.frame === entry.target);
        if (!record) return;
        if (entry.isIntersecting && entry.intersectionRatio >= 0.2) {
          record.visible = true;
          if (!motionPreference.matches) playRecord(record);
        } else if (entry.intersectionRatio < 0.05) {
          record.visible = false;
          pauseRecord(record);
        }
      });
    }, { threshold: [0, 0.2, 0.5], rootMargin: '200px 0px' });

    videoRecords.forEach((r) => observer.observe(r.frame));

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        videoRecords.forEach(pauseRecord);
      } else {
        videoRecords.forEach((r) => { if (r.visible && !motionPreference.matches) playRecord(r); });
      }
    });

    if (motionPreference.addEventListener) {
      motionPreference.addEventListener('change', () => {
        if (motionPreference.matches) videoRecords.forEach(pauseRecord);
        else videoRecords.forEach((r) => { if (r.visible) playRecord(r); });
      });
    }
  }

  /* ------------------------------------------------------------------------
     Accessible modal helpers (scroll lock + focus trap + ESC)
     ------------------------------------------------------------------------ */
  const openModals = [];
  const lastFocus = {};

  function lockScroll() {
    document.body.classList.add('modal-locked');
    document.documentElement.style.overflow = 'hidden';
  }
  function unlockScroll() {
    if (!openModals.length) {
      document.body.classList.remove('modal-locked');
      document.documentElement.style.overflow = '';
    }
  }
  function focusables(container) {
    return $all('a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), iframe, [tabindex]:not([tabindex="-1"])', container)
      .filter((el) => el.offsetParent !== null || el.tagName === 'IFRAME');
  }
  function trapFocus(e) {
    const top = openModals[openModals.length - 1];
    if (!top || e.key !== 'Tab') return;
    const list = focusables(top.panel);
    if (!list.length) return;
    const first = list[0];
    const last = list[list.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault(); last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault(); first.focus();
    }
  }
  function openModal(el, panel, focusTarget) {
    lastFocus[el.id] = document.activeElement;
    el.classList.add('is-open');
    el.setAttribute('aria-hidden', 'false');
    openModals.push({ el, panel });
    lockScroll();
    requestAnimationFrame(() => {
      const target = focusTarget || focusables(panel)[0];
      if (target) target.focus();
    });
  }
  function closeModal(el) {
    const idx = openModals.findIndex((m) => m.el === el);
    if (idx > -1) openModals.splice(idx, 1);
    el.classList.remove('is-open');
    el.setAttribute('aria-hidden', 'true');
    unlockScroll();
    if (lastFocus[el.id] && typeof lastFocus[el.id].focus === 'function') {
      lastFocus[el.id].focus();
    }
  }
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && openModals.length) {
      closeModal(openModals[openModals.length - 1].el);
      return;
    }
    trapFocus(e);
  });

  /* ------------------------------------------------------------------------
     Live preview modal
     ------------------------------------------------------------------------ */
  const toFa = (s) => String(s).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[+d]);
  const previewModal = $('#preview-modal');
  const previewPanel = previewModal ? previewModal.querySelector('.modal__panel') : null;
  const previewIframe = $('#preview-iframe');
  const previewFrame = $('#preview-frame');
  const previewLoader = $('#preview-loader');
  const previewFallback = $('#preview-fallback');
  const previewUrlLabel = $('#preview-url-label');
  const fallbackOpen = $('#fallback-open');
  const previewOpenTab = $('#preview-open-tab');
  let currentProject = null;
  let loaderTimer = 0;
  let lastPreviewProject = null;

  function resolveUrl(url) {
    if (!url) return '';
    try { return new URL(url, window.location.href).href; } catch (e) { return url; }
  }

  function setDevice(device) {
    if (!previewFrame) return;
    previewFrame.setAttribute('data-device', device);
    $all('.device-btn').forEach((btn) => {
      btn.setAttribute('aria-pressed', btn.getAttribute('data-device-btn') === device ? 'true' : 'false');
    });
  }

  function showLoader(show) {
    if (!previewLoader) return;
    previewLoader.classList.toggle('is-hidden', !show);
  }

  function showFallback() {
    if (previewFallback) previewFallback.classList.add('is-shown');
    showLoader(false);
  }

  function openPreview(project, index) {
    if (!previewModal) return;
    currentProject = project;
    const title = stripTrailingDots(project.title || 'نمونه‌کار');
    const category = stripTrailingDots(project.category || '');
    const url = resolveUrl(project.previewUrl);
    lastPreviewProject = project;

    $('#preview-title').textContent = title;
    $('#preview-index').textContent = `نمونه‌کار ${toFa(String(index + 1).padStart(2, '0'))}`;
    $('#preview-category').textContent = category || 'نمونه‌کار';
    $('#preview-desc').textContent = stripTrailingDots(project.description || 'یک تجربه طراحی‌شده با دقت');
    $('#meta-category').textContent = category || '—';
    $('#meta-year').textContent = project.year || '—';
    $('#meta-id').textContent = project.id || '—';

    if (previewUrlLabel) previewUrlLabel.textContent = project.previewUrl || '—';
    if (previewOpenTab) {
      if (url) { previewOpenTab.href = url; previewOpenTab.style.display = ''; }
      else { previewOpenTab.style.display = 'none'; }
    }
    if (fallbackOpen) fallbackOpen.href = url || '#';

    setDevice('desktop');
    if (previewFallback) previewFallback.classList.remove('is-shown');
    openModal(previewModal, previewPanel, $('.device-btn[aria-pressed="true"]'));

    if (!url || !previewIframe) {
      showFallback();
      return;
    }

    showLoader(true);
    clearTimeout(loaderTimer);
    if (previewIframe.getAttribute('src') === url) {
      // Already loaded this preview; just reveal it again.
      setTimeout(() => showLoader(false), 150);
      return;
    }
    previewIframe.src = 'about:blank';
    requestAnimationFrame(() => { previewIframe.src = url; });
    loaderTimer = setTimeout(() => {
      if (!previewLoader.classList.contains('is-hidden') && !previewFallback.classList.contains('is-shown')) {
        showFallback();
      }
    }, 12000);
  }

  if (previewIframe) {
    previewIframe.addEventListener('load', () => {
      if (previewIframe.src === 'about:blank') return;
      clearTimeout(loaderTimer);
      setTimeout(() => showLoader(false), 300);
    });
  }

  $all('.device-btn').forEach((btn) => {
    btn.addEventListener('click', () => setDevice(btn.getAttribute('data-device-btn')));
  });

  if (previewModal) {
    $all('[data-modal-close]', previewModal).forEach((el) => {
      el.addEventListener('click', () => closeModal(previewModal));
    });
  }

  /* ------------------------------------------------------------------------
     Order form modal + submission
     ------------------------------------------------------------------------ */
  const orderModal = $('#order-modal');
  const orderCard = orderModal ? orderModal.querySelector('.order-card') : null;
  const orderForm = $('#order-form');
  const orderStatus = $('#order-status');
  const orderSubmit = $('#order-submit');
  const orderNameField = $('#order-project-name');
  let orderProject = null;
  let isSubmitting = false;
  let lastSubmittedSignature = '';

  function setFieldError(field, message) {
    const wrap = orderForm.querySelector(`[data-error-for="${field}"]`);
    const input = orderForm.elements[field];
    if (wrap) wrap.textContent = message || '';
    if (input) {
      const fieldWrap = input.closest('.field');
      if (fieldWrap) fieldWrap.classList.toggle('has-error', !!message);
    }
  }

  function clearErrors() {
    ['name', 'email'].forEach((f) => setFieldError(f, ''));
    if (orderStatus) {
      orderStatus.textContent = '';
      orderStatus.classList.remove('is-error', 'is-success');
    }
  }

  function clientValidate(data) {
    const errors = {};
    if (!data.name || data.name.trim().length < 2) errors.name = 'نام و نام خانوادگی را وارد کنید';
    if (!data.email || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(data.email)) errors.email = 'ایمیل معتبر وارد کنید';
    return errors;
  }

  function openOrder(project) {
    if (!orderModal) return;
    orderProject = project || currentProject || lastPreviewProject || null;
    if (orderNameField) {
      orderNameField.textContent = orderProject && orderProject.title ? orderProject.title : '—';
    }
    clearErrors();
    openModal(orderModal, orderCard, $('#order-name'));
  }

  function closeOrder() {
    if (orderModal) closeModal(orderModal);
  }

  function setLoading(loading) {
    isSubmitting = loading;
    if (!orderSubmit) return;
    orderSubmit.disabled = loading;
    orderSubmit.classList.toggle('is-loading', loading);
    const label = orderSubmit.querySelector('.btn-label');
    if (label) label.textContent = loading ? 'در حال ارسال…' : 'ارسال درخواست';
  }

  function showStatus(message, type) {
    if (!orderStatus) return;
    orderStatus.textContent = message;
    orderStatus.classList.remove('is-error', 'is-success');
    if (type) orderStatus.classList.add(type === 'success' ? 'is-success' : 'is-error');
  }

  if (orderForm) {
    ['name', 'email'].forEach((field) => {
      const input = orderForm.elements[field];
      if (input) input.addEventListener('input', () => setFieldError(field, ''));
    });

    orderForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (isSubmitting) return;

      clearErrors();
      const formData = new FormData(orderForm);
      const payload = {
        name: String(formData.get('name') || '').trim(),
        email: String(formData.get('email') || '').trim(),
        projectTitle: orderProject ? stripTrailingDots(orderProject.title || '') : '',
        projectId: orderProject ? orderProject.id || '' : '',
        previewUrl: orderProject ? (orderProject.previewUrl || '') : '',
      };
      const honey = String(formData.get('website') || '');

      const errors = clientValidate(payload);
      if (Object.keys(errors).length) {
        Object.keys(errors).forEach((f) => setFieldError(f, errors[f]));
        showStatus('لطفاً خطاهای فرم را برطرف کنید', 'error');
        return;
      }

      // Prevent accidental double submits of identical content.
      const signature = [payload.email.toLowerCase(), payload.projectId].join('|');
      if (signature === lastSubmittedSignature) {
        showStatus('درخواست شما به‌تازگی ثبت شده است؛ لطفاً کمی بعد دوباره تلاش کنید', 'error');
        return;
      }

      setLoading(true);
      try {
        const response = await fetch('/api/order', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...payload, website: honey }),
        });
        const result = await response.json().catch(() => ({}));

        if (response.ok && result.ok) {
          lastSubmittedSignature = signature;
          showStatus(result.message || 'درخواست شما با موفقیت ثبت شد؛ به‌زودی با شما تماس خواهیم گرفت', 'success');
          orderForm.reset();
          setTimeout(() => { closeOrder(); }, 2600);
        } else {
          const fieldErrors = result.errors || {};
          Object.keys(fieldErrors).forEach((f) => setFieldError(f, fieldErrors[f]));
          showStatus(result.message || 'ارسال درخواست با مشکل مواجه شد؛ لطفاً دوباره تلاش کنید', 'error');
        }
      } catch (error) {
        showStatus('اتصال برقرار نشد؛ اتصال اینترنت را بررسی کنید و دوباره تلاش کنید', 'error');
      } finally {
        setLoading(false);
      }
    });
  }

  if (orderModal) {
    $all('[data-order-close]', orderModal).forEach((el) => {
      el.addEventListener('click', () => closeOrder());
    });
  }
  const openOrderBtn = $('#open-order');
  if (openOrderBtn) openOrderBtn.addEventListener('click', () => openOrder(currentProject));

  /* ------------------------------------------------------------------------
     Contact form — name + email only, posts to the same /api/order endpoint
     with a fixed "contact" project label so the owner's email is clear.
     ------------------------------------------------------------------------ */
  (function wireContactForm() {
    const form = $('#contact-form');
    if (!form) return;
    const status = $('#contact-status');
    const submit = $('#contact-submit');
    let submitting = false;
    let lastSignature = '';

    function setFieldError(field, message) {
      const wrap = form.querySelector(`[data-error-for="${field}"]`);
      const input = form.elements[field];
      if (wrap) wrap.textContent = message || '';
      if (input) {
        const fieldWrap = input.closest('.field');
        if (fieldWrap) fieldWrap.classList.toggle('has-error', !!message);
      }
    }
    function showStatus(message, type) {
      if (!status) return;
      status.textContent = message || '';
      status.classList.remove('is-error', 'is-success');
      if (type) status.classList.add(type === 'success' ? 'is-success' : 'is-error');
    }
    function setLoading(loading) {
      submitting = loading;
      if (!submit) return;
      submit.disabled = loading;
      submit.classList.toggle('is-loading', loading);
      const label = submit.querySelector('.btn-label');
      if (label) label.textContent = loading ? 'در حال ارسال…' : 'ارسال درخواست همکاری';
    }

    ['name', 'email'].forEach((field) => {
      const input = form.elements[field];
      if (input) input.addEventListener('input', () => setFieldError(field, ''));
    });

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (submitting) return;

      setFieldError('name', '');
      setFieldError('email', '');
      showStatus('', null);

      const name = String(form.elements.name.value || '').trim();
      const email = String(form.elements.email.value || '').trim();
      const honey = String(form.elements.website ? form.elements.website.value : '');

      let hasError = false;
      if (name.length < 2) { setFieldError('name', 'نام و نام خانوادگی را وارد کنید'); hasError = true; }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) { setFieldError('email', 'ایمیل معتبر وارد کنید'); hasError = true; }
      if (hasError) { showStatus('لطفاً خطاهای فرم را برطرف کنید', 'error'); return; }

      const signature = email.toLowerCase();
      if (signature === lastSignature) {
        showStatus('درخواست شما به‌تازگی ثبت شده است؛ لطفاً کمی بعد دوباره تلاش کنید', 'error');
        return;
      }

      setLoading(true);
      try {
        const response = await fetch('/api/order', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name,
            email,
            projectTitle: 'تماس با ما',
            projectId: 'contact',
            website: honey,
          }),
        });
        const result = await response.json().catch(() => ({}));

        if (response.ok && result.ok) {
          lastSignature = signature;
          showStatus(result.message || 'درخواست شما با موفقیت ثبت شد؛ به‌زودی با شما تماس خواهیم گرفت', 'success');
          form.reset();
        } else {
          const fieldErrors = result.errors || {};
          Object.keys(fieldErrors).forEach((f) => setFieldError(f, fieldErrors[f]));
          showStatus(result.message || 'ارسال درخواست با مشکل مواجه شد؛ لطفاً دوباره تلاش کنید', 'error');
        }
      } catch (error) {
        showStatus('اتصال برقرار نشد؛ اتصال اینترنت را بررسی کنید و دوباره تلاش کنید', 'error');
      } finally {
        setLoading(false);
      }
    });
  })();


  /* ------------------------------------------------------------------------
     Contact CTA, footer socials, copyright
     ------------------------------------------------------------------------ */
  (function wireContactAndFooter() {
    const email = (siteConfig.email || '').trim();
    const hasEmail = /.+@.+\..+/.test(email);
    const subject = siteConfig.emailSubject || 'درخواست طراحی وب‌سایت — ALIMODES';
    const body = siteConfig.emailBody || '';
    const mailto = hasEmail
      ? `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
      : '';

    $all('[data-email-link]').forEach((link) => {
      if (hasEmail) {
        link.setAttribute('href', mailto);
        if (link.dataset.emailText === 'true') link.textContent = email;
      } else {
        link.setAttribute('role', 'button');
        link.setAttribute('tabindex', '0');
      }
    });

    const year = new Date().getFullYear();
    const faYear = toFa(year);
    $all('[data-current-year], [data-copyright]').forEach((el) => {
      el.textContent = el.hasAttribute('data-copyright')
        ? `© ${faYear} ALIMODES · تمام حقوق محفوظ است`
        : faYear;
    });

    const socialsWrap = $('[data-socials]');
    if (socialsWrap) {
      const socials = Array.isArray(siteConfig.socials) ? siteConfig.socials : [];
      socialsWrap.innerHTML = '';
      socials.forEach((social) => {
        if (!social || !social.url) return;
        const a = document.createElement('a');
        a.className = 'site-footer__link';
        a.href = social.url;
        a.textContent = social.label || social.url;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        socialsWrap.appendChild(a);
      });
    }
  })();

  /* ------------------------------------------------------------------------
     Reveal animations
     ------------------------------------------------------------------------ */
  function initReveal() {
    const items = $all('[data-reveal]');
    if (!('IntersectionObserver' in window)) {
      items.forEach((el) => el.classList.add('is-visible'));
      return;
    }
    const revealObserver = new IntersectionObserver((entries, observer) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      });
    }, { threshold: 0.14, rootMargin: '0px 0px -40px 0px' });
    items.forEach((el) => revealObserver.observe(el));
  }

  /* ------------------------------------------------------------------------
     Hero scroll curtain
     ------------------------------------------------------------------------ */
  function initHero() {
    const hero = $('.hero');
    const heroFrame = $('.hero__portrait-frame');
    const heroPortrait = $('.hero__portrait');
    if (!hero || !heroFrame) return;
    let raf = 0;

    function update() {
      raf = 0;
      if (motionPreference.matches) return;
      const height = hero.offsetHeight;
      const progress = Math.min(Math.max(window.scrollY / Math.max(height, 1), 0), 1);
      if (progress <= 0) {
        hero.classList.remove('hero--exiting');
        hero.style.removeProperty('--hero-copy-opacity');
        hero.style.removeProperty('--hero-copy-shift');
        heroFrame.style.removeProperty('--curtain-top');
        heroFrame.style.removeProperty('--curtain-bottom');
        if (heroPortrait) heroPortrait.style.removeProperty('--hero-scale');
        return;
      }
      const fade = Math.min(progress / 0.18, 1);
      const linear = Math.max(0, Math.min(progress / 0.68, 1));
      const eased = linear * linear * (3 - 2 * linear);
      hero.classList.add('hero--exiting');
      hero.style.setProperty('--hero-copy-opacity', String(1 - fade));
      hero.style.setProperty('--hero-copy-shift', `${Math.round(-18 * fade)}px`);
      heroFrame.style.setProperty('--curtain-top', `${(eased * 50).toFixed(2)}%`);
      heroFrame.style.setProperty('--curtain-bottom', `${(eased * 50).toFixed(2)}%`);
      if (heroPortrait) heroPortrait.style.setProperty('--hero-scale', (1.04 + 0.045 * eased).toFixed(4));
    }
    const schedule = () => { if (!raf) raf = requestAnimationFrame(update); };
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule, { passive: true });
    if (motionPreference.addEventListener) {
      motionPreference.addEventListener('change', () => {
        if (motionPreference.matches) {
          cancelAnimationFrame(raf); raf = 0;
          hero.classList.remove('hero--exiting');
        } else { update(); }
      });
    }
  }

  /* ------------------------------------------------------------------------
     Hero extras — interactive particle field (hero canvas)
     ------------------------------------------------------------------------ */
  function initParticles() {
    const canvas = $('#hero-particles');
    const hero = $('.hero');
    if (!canvas || !hero || !canvas.getContext) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const DPR = Math.min(window.devicePixelRatio || 1, 2);
    const COUNT = window.innerWidth < 640 ? 70 : 110;
    const RADIUS_MIN = 1;
    const RADIUS_MAX = 1.8;
    const REPEL_RADIUS = 120;
    const REPEL_RADIUS_SQ = REPEL_RADIUS * REPEL_RADIUS;
    const DAMPING = 0.88;
    const STIFF = 0.02;
    const COLOR = 'rgba(236, 233, 224, 0.45)';

    let width = 0, height = 0, particles = [], raf = 0, running = false;
    const pointer = { x: -9999, y: -9999, active: false };

    function makeParticles() {
      particles = [];
      for (let i = 0; i < COUNT; i++) {
        const x = Math.random() * width;
        const y = Math.random() * height;
        const angle = Math.random() * Math.PI * 2;
        const speed = 0.15 + Math.random() * 0.25;
        const radius = RADIUS_MIN + Math.random() * (RADIUS_MAX - RADIUS_MIN);
        particles.push({
          x, y, ox: x, oy: y,
          vx: Math.cos(angle) * speed * 0.4,
          vy: Math.sin(angle) * speed * 0.4,
          dx: Math.cos(angle) * speed,
          dy: Math.sin(angle) * speed,
          r: radius,
        });
      }
    }

    function resize() {
      const rect = hero.getBoundingClientRect();
      width = rect.width; height = rect.height;
      canvas.width = Math.round(width * DPR);
      canvas.height = Math.round(height * DPR);
      canvas.style.width = width + 'px';
      canvas.style.height = height + 'px';
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      makeParticles();
    }

    function drawStatic() {
      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = COLOR;
      particles.forEach((p) => { ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill(); });
    }

    function step() {
      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = COLOR;
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.dx += (0 - p.dx) * 0.002;
        p.dy += (0 - p.dy) * 0.002;
        if (pointer.active) {
          const ddx = p.x - pointer.x, ddy = p.y - pointer.y;
          const distSq = ddx * ddx + ddy * ddy;
          if (distSq < REPEL_RADIUS_SQ && distSq > 0.0001) {
            const dist = Math.sqrt(distSq);
            const force = (REPEL_RADIUS - dist) / REPEL_RADIUS;
            const push = force * 1.4;
            p.vx += (ddx / dist) * push;
            p.vy += (ddy / dist) * push;
          }
        }
        const targetX = p.ox + p.dx, targetY = p.oy + p.dy;
        p.vx += (targetX - p.x) * STIFF;
        p.vy += (targetY - p.y) * STIFF;
        p.vx *= DAMPING; p.vy *= DAMPING;
        p.x += p.vx; p.y += p.vy;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      raf = requestAnimationFrame(step);
    }

    function start() { if (running || motionPreference.matches) return; running = true; raf = requestAnimationFrame(step); }
    function stop() { running = false; if (raf) cancelAnimationFrame(raf); raf = 0; }

    resize();

    hero.addEventListener('pointermove', (e) => {
      const rect = hero.getBoundingClientRect();
      pointer.x = e.clientX - rect.left;
      pointer.y = e.clientY - rect.top;
      pointer.active = true;
    });
    hero.addEventListener('pointerleave', () => { pointer.active = false; });

    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver((entries) => {
        entries.forEach((entry) => { if (entry.isIntersecting) start(); else stop(); });
      }, { threshold: 0.02 });
      io.observe(hero);
    }

    if (motionPreference.matches) drawStatic();
    else start();

    if (motionPreference.addEventListener) {
      motionPreference.addEventListener('change', () => {
        if (motionPreference.matches) { stop(); drawStatic(); } else start();
      });
    }

    let resizeTimer = 0;
    window.addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        const wasRunning = running;
        stop();
        resize();
        if (wasRunning) start(); else drawStatic();
      }, 150);
    }, { passive: true });
  }


  /* ------------------------------------------------------------------------
     Hero extras — custom cursor (hero only, precise pointers)
     ------------------------------------------------------------------------ */
  function initCustomCursor() {
    const cursor = $('#custom-cursor');
    const hero = $('.hero');
    if (!cursor || !hero) return;
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;

    let targetX = 0, targetY = 0, curX = 0, curY = 0, raf = 0;

    function loop() {
      curX += (targetX - curX) * 0.14;
      curY += (targetY - curY) * 0.14;
      cursor.style.transform = `translate3d(${curX - 5}px, ${curY - 5}px, 0) translate(-50%, -50%)`;
      raf = requestAnimationFrame(loop);
    }
    function startLoop() { if (!raf) raf = requestAnimationFrame(loop); }
    function stopLoop() { if (raf) { cancelAnimationFrame(raf); raf = 0; } }

    hero.addEventListener('pointerenter', () => { cursor.classList.add('cursor--active'); startLoop(); });
    hero.addEventListener('pointerleave', () => { cursor.classList.remove('cursor--active', 'cursor--hover'); stopLoop(); });
    hero.addEventListener('pointermove', (e) => {
      targetX = e.clientX; targetY = e.clientY;
      const hover = e.target.closest && e.target.closest('a, button, .project-card-trigger');
      cursor.classList.toggle('cursor--hover', !!hover);
    });
  }


  /* ------------------------------------------------------------------------
     Boot
     ------------------------------------------------------------------------ */
  function boot() {
    document.documentElement.classList.add('js-ready');
    renderPortfolio();
    initVideos();
    initReveal();
    initHero();
    initParticles();
    initCustomCursor();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
