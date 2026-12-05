
      const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
      const videoPreference = window.matchMedia('(max-width: 760px), (hover: none)');
      const siteConfig = window.ALIMODES_CONFIG || {};
      const portfolioData = Array.isArray(window.ALIMODES_PORTFOLIO) ? window.ALIMODES_PORTFOLIO : [];

      /* ------------------------------------------------------------------
         Portfolio rendering — driven entirely by portfolio-data.js.
         Add / remove / edit objects there; nothing below needs changing.
         ------------------------------------------------------------------ */
      function escapeHTML(value) {
        return String(value == null ? '' : value)
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/"/g, '&quot;')
          .replace(/'/g, '&#39;');
      }

      function createProjectCard(project, index) {
        const id = escapeHTML(project.id || `project-${index + 1}`);
        const title = escapeHTML(project.title || `Project ${String(index + 1).padStart(2, '0')}`);
        const category = project.category ? escapeHTML(project.category) : '';
        const description = project.description ? escapeHTML(project.description) : '';
        const year = project.year ? escapeHTML(project.year) : '';
        const video = escapeHTML(project.video || '');
        const poster = escapeHTML(project.poster || '');
        const ratio = Array.isArray(project.ratio) && project.ratio.length === 2
          ? `${Number(project.ratio[0])} / ${Number(project.ratio[1])}`
          : '3 / 2';
        const metaRight = [category, year ? `<span class="project__year">${year}</span>` : '']
          .filter(Boolean).join(' ');

        const article = document.createElement('article');
        article.className = 'project';
        article.setAttribute('aria-labelledby', `project-title-${id}`);
        article.dataset.reveal = '';
        article.innerHTML =
          `<div class="project__media" style="--frame-ratio:${ratio}">` +
            (poster ? `<img class="project__poster" src="${poster}" alt="Preview of ${title}" loading="lazy" decoding="async">` : '') +
            (video ? `<video class="project__video" muted loop playsinline preload="none" aria-label="${title} project video"><source data-src="${video}" type="video/mp4"></video>` : '') +
            `<span class="project__playback"><i aria-hidden="true"></i>Motion</span>` +
          `</div>` +
          `<div class="project__meta">` +
            `<h3 class="project__title" id="project-title-${id}">${title}</h3>` +
            (metaRight ? `<span class="project__category">${metaRight}</span>` : '') +
          `</div>` +
          (description ? `<p class="project__description">${description}</p>` : '');
        return article;
      }

      function renderPortfolio() {
        const grid = document.querySelector('.project-grid');
        if (!grid) return;
        const shown = portfolioData.filter((project) => project && project.featured !== false);
        grid.innerHTML = '';
        const fragment = document.createDocumentFragment();
        shown.forEach((project, index) => fragment.appendChild(createProjectCard(project, index)));
        grid.appendChild(fragment);

        const count = document.querySelector('.works__count');
        if (count) count.textContent = `${shown.length} ${shown.length === 1 ? 'project' : 'projects'} · Motion`;
      }

      renderPortfolio();

      /* ------------------------------------------------------------------
         Video playback manager (operates on the rendered cards)
         ------------------------------------------------------------------ */
      const videoSources = [...document.querySelectorAll('.project__video source[data-src]')];
      const projectVideos = videoSources.map((source) => ({ source, video: source.closest('video'), frame: source.closest('.project__media'), queued: false }));
      let activeVideo = null;
      let lastVisibleVideo = null;
      const fadeTimers = new WeakMap();
      for (const project of projectVideos) {
        project.video.addEventListener('loadstart', () => {
          project.video.classList.add('is-revealing');
          const poster = project.frame.querySelector('.project__poster');
          if (poster) poster.classList.add('is-revealing');
        });

        project.video.addEventListener('playing', () => {
          clearTimeout(fadeTimers.get(project));
          project.frame.classList.remove('has-error');
          project.video.classList.add('is-visible');
          const poster = project.frame.querySelector('.project__poster');
          if (poster) { poster.classList.remove('is-revealed'); poster.classList.add('is-poster-concealed'); }
          const card = project.frame.closest('.project');
          if (card) card.classList.add('is-playing');
        });

        project.video.addEventListener('pause', () => {
          if (!project.video.error) project.video.classList.remove('is-visible');
          const poster = project.frame.querySelector('.project__poster');
          if (poster) poster.classList.remove('is-poster-concealed');
          const card = project.frame.closest('.project');
          if (card) card.classList.remove('is-playing');
        });
      }

      function activateVideo(project) {
        if (motionPreference.matches || videoPreference.matches || document.visibilityState !== 'visible') return;
        if (activeVideo && activeVideo !== project) activeVideo.video.pause();
        activeVideo = project;
        lastVisibleVideo = project;
        clearTimeout(fadeTimers.get(project));
        if (!project.queued) {
          project.source.src = project.source.dataset.src;
          delete project.source.dataset.src;
          project.queued = true;
          project.video.load();
        }
        project.frame.classList.remove('has-error');
        const playback = project.video.play();
        if (playback) playback.catch(() => project.video.classList.remove('is-visible'));
        fadeTimers.set(project, setTimeout(() => {
          if (activeVideo === project && project.video.paused && !project.video.error) {
            project.video.classList.remove('is-visible');
            const poster = project.frame.querySelector('.project__poster');
            if (poster) poster.classList.remove('is-revealed');
            const card = project.frame.closest('.project');
            if (card) card.classList.remove('is-playing');
          }
        }, 1600));
      }

      function suspendVideo(project) {
        project.video.pause();
        project.video.classList.remove('is-visible');
        clearTimeout(fadeTimers.get(project));
        fadeTimers.delete(project);
        const poster = project.frame.querySelector('.project__poster');
        if (poster) poster.classList.remove('is-revealed');
        const card = project.frame.closest('.project');
        if (card) card.classList.remove('is-playing');
        if (activeVideo === project) activeVideo = null;
      }

      const videoObserver = new IntersectionObserver((entries) => {
        for (const entry of entries) {
          const project = projectVideos.find((item) => item.frame === entry.target);
          if (!project) continue;
          project.visibility = entry.intersectionRatio;
        }
        const visibleProjects = projectVideos.filter((project) => project.visibility >= 0.15);
        const nextProject = visibleProjects.reduce((best, project) => {
          if (!best) return project;
          const distance = Math.abs(project.frame.getBoundingClientRect().top + project.frame.offsetHeight / 2 - window.innerHeight / 2);
          const bestDistance = Math.abs(best.frame.getBoundingClientRect().top + best.frame.offsetHeight / 2 - window.innerHeight / 2);
          return distance < bestDistance ? project : best;
        }, null);
        if (nextProject && document.visibilityState === 'visible' && !videoPreference.matches && !motionPreference.matches) activateVideo(nextProject);
        else pauseAllVideos();
      }, { threshold: [0, 0.15, 0.35, 0.6], rootMargin: '0px' });

      for (const project of projectVideos) {
        project.video.addEventListener('error', () => {
          clearTimeout(fadeTimers.get(project));
          suspendVideo(project);
          project.frame.classList.add('has-error');
        });
        videoObserver.observe(project.frame);
      }

      const revealItems = document.querySelectorAll('[data-reveal]');
      if ('IntersectionObserver' in window) {
        const revealObserver = new IntersectionObserver((entries, observer) => {
          for (const entry of entries) {
            if (!entry.isIntersecting) continue;
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        }, { threshold: 0.14, rootMargin: '0px 0px -40px 0px' });
        revealItems.forEach((item) => revealObserver.observe(item));
      } else {
        revealItems.forEach((item) => item.classList.add('is-visible'));
      }

      function pauseAllVideos() {
        for (const project of projectVideos) suspendVideo(project);
      }

      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState !== 'visible') {
          pauseAllVideos();
          return;
        }
        if (lastVisibleVideo && lastVisibleVideo.visibility >= 0.15 && !videoPreference.matches && !motionPreference.matches) activateVideo(lastVisibleVideo);
      });

      videoPreference.addEventListener('change', () => {
        pauseAllVideos();
        if (!videoPreference.matches) {
          const visibleProject = projectVideos.find((project) => project.visibility >= 0.15);
          if (visibleProject) activateVideo(visibleProject);
        }
      });

      motionPreference.addEventListener('change', () => {
        pauseAllVideos();
        if (!motionPreference.matches && !videoPreference.matches) {
          const visibleProject = projectVideos.find((project) => project.visibility >= 0.15);
          if (visibleProject) activateVideo(visibleProject);
        }
      });
      /* ------------------------------------------------------------------
         Contact CTA + footer — driven by siteConfig (portfolio-data.js)
         ------------------------------------------------------------------ */
      (function wireContactAndFooter() {
        const email = (siteConfig.email || '').trim();
        const hasEmail = /.+@.+\..+/.test(email);
        const subject = siteConfig.emailSubject || 'Website Inquiry — ALIMODES';
        const body = siteConfig.emailBody || '';
        const mailto = hasEmail
          ? `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
          : '';

        document.querySelectorAll('[data-email-link]').forEach((link) => {
          if (hasEmail) {
            link.setAttribute('href', mailto);
            if (link.dataset.emailText === 'true') link.textContent = email;
          } else {
            link.setAttribute('role', 'button');
            link.setAttribute('tabindex', '0');
          }
        });

        const year = new Date().getFullYear();
        document.querySelectorAll('[data-current-year], [data-copyright]').forEach((el) => {
          el.textContent = el.hasAttribute('data-copyright')
            ? `© ${year} ALIMODES. All rights reserved.`
            : String(year);
        });

        const socialsWrap = document.querySelector('[data-socials]');
        if (socialsWrap) {
          const socials = Array.isArray(siteConfig.socials) ? siteConfig.socials : [];
          socialsWrap.innerHTML = '';
          for (const social of socials) {
            if (!social || !social.url) continue;
            const a = document.createElement('a');
            a.className = 'site-footer__link';
            a.href = social.url;
            a.textContent = social.label || social.url;
            a.target = '_blank';
            a.rel = 'noopener noreferrer';
            socialsWrap.appendChild(a);
          }
        }
      })();



      const hero = document.querySelector('.hero');
      const heroPortraitFrame = document.querySelector('.hero__portrait-frame');
      const heroPortrait = document.querySelector('.hero__portrait');
      let heroAnimationFrame = 0;

      function trackHeroScroll() {
        heroAnimationFrame = 0;
        if (motionPreference.matches) return;
        const height = hero.offsetHeight;
        const progress = Math.min(Math.max(window.scrollY / Math.max(height, 1), 0), 1);
        if (progress <= 0) {
          hero.classList.remove('hero--exiting');
          hero.style.removeProperty('--hero-copy-opacity');
          hero.style.removeProperty('--hero-copy-shift');
          heroPortraitFrame.style.removeProperty('--curtain-top');
          heroPortraitFrame.style.removeProperty('--curtain-bottom');
          heroPortrait.style.removeProperty('--hero-scale');
          return;
        }
        const fade = Math.min(progress / .18, 1);
        const linear = Math.max(0, Math.min(progress / .68, 1));
        const eased = linear * linear * (3 - 2 * linear);
        hero.classList.add('hero--exiting');
        hero.style.setProperty('--hero-copy-opacity', String(1 - fade));
        hero.style.setProperty('--hero-copy-shift', `${Math.round(-18 * fade)}px`);
        heroPortraitFrame.style.setProperty('--curtain-top', `${(eased * 50).toFixed(2)}%`);
        heroPortraitFrame.style.setProperty('--curtain-bottom', `${(eased * 50).toFixed(2)}%`);
        heroPortrait.style.setProperty('--hero-scale', (1.04 + .045 * eased).toFixed(4));
      }

      window.addEventListener('scroll', () => {
        if (!heroAnimationFrame) heroAnimationFrame = requestAnimationFrame(trackHeroScroll);
      }, { passive: true });

      window.addEventListener('resize', () => {
        if (!heroAnimationFrame) heroAnimationFrame = requestAnimationFrame(trackHeroScroll);
      }, { passive: true });

      document.documentElement.classList.add('js-ready');

      motionPreference.addEventListener('change', () => {
        if (motionPreference.matches) {
          heroPortraitFrame.style.removeProperty('--curtain-top');
          heroPortraitFrame.style.removeProperty('--curtain-bottom');
          heroPortrait.style.removeProperty('--hero-scale');
          hero.style.removeProperty('--hero-copy-opacity');
          hero.style.removeProperty('--hero-copy-shift');
          hero.classList.remove('hero--exiting');
          cancelAnimationFrame(heroAnimationFrame);
          heroAnimationFrame = 0;
        } else {
          trackHeroScroll();
        }
      });
    