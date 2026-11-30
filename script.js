/* =========================================================
   RONY AHMED — Portfolio interactions
   Navigation, motion, counters, and contact experience
   ========================================================= */
(() => {
    'use strict';

    const doc = document;
    const root = doc.documentElement;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

    const $ = (selector, context = doc) => context.querySelector(selector);
    const $$ = (selector, context = doc) => Array.from(context.querySelectorAll(selector));

    /* ---------- Shared helpers ---------- */

    function scheduleOnScroll(callback) {
        let ticking = false;

        const run = () => {
            ticking = false;
            callback();
        };

        const schedule = () => {
            if (ticking) return;
            ticking = true;
            window.requestAnimationFrame(run);
        };

        window.addEventListener('scroll', schedule, { passive: true });
        window.addEventListener('resize', schedule);
        callback();

        return schedule;
    }

    let toastTimer = 0;

    function showToast(message) {
        const toast = $('#toast');
        if (!toast) return;

        window.clearTimeout(toastTimer);
        toast.textContent = message;
        toast.classList.add('is-visible');

        toastTimer = window.setTimeout(() => {
            toast.classList.remove('is-visible');
        }, 2800);
    }

    /* ---------- Header state and scroll progress ---------- */

    function initHeader() {
        const header = $('#siteHeader');
        const progressBar = $('.scroll-progress span');

        if (!header && !progressBar) return;

        scheduleOnScroll(() => {
            const scrollTop = window.scrollY || window.pageYOffset || 0;

            if (header) {
                header.classList.toggle('is-scrolled', scrollTop > 18);
            }

            if (progressBar) {
                const scrollable = doc.documentElement.scrollHeight - window.innerHeight;
                const progress = scrollable > 0 ? Math.min(Math.max(scrollTop / scrollable, 0), 1) : 0;
                progressBar.style.transform = `scaleX(${progress})`;
            }
        });
    }

    /* ---------- Active navigation item ---------- */

    function initActiveSection() {
        const links = $$('.nav-link[href^="#"]');
        if (!links.length) return;

        const header = $('#siteHeader');

        const items = links
            .map((link) => {
                const hash = link.getAttribute('href');
                if (!hash || hash.length < 2) return null;
                const section = doc.getElementById(hash.slice(1));
                return section ? { link, section } : null;
            })
            .filter(Boolean);

        if (!items.length) return;

        let activeLink = null;

        scheduleOnScroll(() => {
            const scrollTop = window.scrollY || window.pageYOffset || 0;
            const headerHeight = header ? header.getBoundingClientRect().height : 0;
            const marker = scrollTop + headerHeight + 96;

            let current = null;

            items.forEach((item) => {
                const top = item.section.getBoundingClientRect().top + scrollTop;
                if (top <= marker) current = item;
            });

            const atBottom =
                window.innerHeight + scrollTop >= doc.documentElement.scrollHeight - 4;

            if (atBottom) current = items[items.length - 1];

            const nextLink = current ? current.link : null;
            if (nextLink === activeLink) return;

            if (activeLink) activeLink.removeAttribute('aria-current');
            activeLink = nextLink;

            if (activeLink) activeLink.setAttribute('aria-current', 'location');
        });
    }

    /* ---------- Mobile navigation ---------- */

    function initMobileNav() {
        const toggle = $('#navToggle');
        const nav = $('.site-nav');
        const panel = $('#navPanel');

        if (!toggle || !nav || !panel) return;

        const pageRegions = $$('main, .site-footer');
        const focusableSelector =
            'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

        let lastFocused = null;

        const isOpen = () => toggle.getAttribute('aria-expanded') === 'true';

        const setPageInert = (inert) => {
            pageRegions.forEach((region) => {
                if (inert) region.setAttribute('inert', '');
                else region.removeAttribute('inert');
            });
        };

        const openMenu = () => {
            if (isOpen()) return;

            lastFocused = doc.activeElement;
            toggle.setAttribute('aria-expanded', 'true');
            toggle.setAttribute('aria-label', 'Close navigation');
            nav.classList.add('is-open');
            doc.body.classList.add('menu-open');
            setPageInert(true);

            const firstLink = $('.nav-link', panel);
            if (firstLink) {
                window.setTimeout(() => firstLink.focus(), 60);
            }
        };

        const closeMenu = ({ restoreFocus = true } = {}) => {
            if (!isOpen()) return;

            toggle.setAttribute('aria-expanded', 'false');
            toggle.setAttribute('aria-label', 'Open navigation');
            nav.classList.remove('is-open');
            doc.body.classList.remove('menu-open');
            setPageInert(false);

            if (restoreFocus && lastFocused instanceof HTMLElement) {
                lastFocused.focus();
            }
        };

        toggle.addEventListener('click', () => {
            if (isOpen()) closeMenu();
            else openMenu();
        });

        panel.addEventListener('click', (event) => {
            const link = event.target.closest('a[href]');
            if (link && isOpen()) closeMenu({ restoreFocus: false });
        });

        const brand = $('.site-header .brand');
        if (brand) {
            brand.addEventListener('click', () => {
                if (isOpen()) closeMenu({ restoreFocus: false });
            });
        }

        doc.addEventListener('keydown', (event) => {
            if (!isOpen()) return;

            if (event.key === 'Escape') {
                event.preventDefault();
                closeMenu();
                return;
            }

            if (event.key !== 'Tab') return;

            const focusable = [toggle, ...$$(focusableSelector, panel)].filter(
                (element) => element.getClientRects().length > 0
            );

            if (!focusable.length) return;

            const first = focusable[0];
            const last = focusable[focusable.length - 1];

            if (event.shiftKey && doc.activeElement === first) {
                event.preventDefault();
                last.focus();
            } else if (!event.shiftKey && doc.activeElement === last) {
                event.preventDefault();
                first.focus();
            }
        });

        const desktopQuery = window.matchMedia('(min-width: 1181px)');
        const handleDesktopChange = (event) => {
            if (event.matches && isOpen()) closeMenu({ restoreFocus: false });
        };

        if (desktopQuery.addEventListener) {
            desktopQuery.addEventListener('change', handleDesktopChange);
        } else if (desktopQuery.addListener) {
            desktopQuery.addListener(handleDesktopChange);
        }
    }

    /* ---------- Scroll-triggered reveals ---------- */

    function initReveals() {
        const elements = $$('[data-reveal]');
        if (!elements.length) return;

        if (reducedMotion.matches || !('IntersectionObserver' in window)) {
            elements.forEach((element) => element.classList.add('is-visible'));
            return;
        }

        const observer = new IntersectionObserver(
            (entries, instance) => {
                entries.forEach((entry) => {
                    if (!entry.isIntersecting) return;
                    entry.target.classList.add('is-visible');
                    instance.unobserve(entry.target);
                });
            },
            {
                threshold: 0.12,
                rootMargin: '0px 0px -8% 0px',
            }
        );

        const heroCopy = elements.filter((element) => element.closest('.hero-copy'));

        elements.forEach((element) => {
            if (heroCopy.includes(element)) return;
            observer.observe(element);
        });

        // Hero copy is above the fold at every practical viewport height.
        // Reveal it on the next frame so the entrance transition still plays.
        window.requestAnimationFrame(() => {
            heroCopy.forEach((element) => element.classList.add('is-visible'));
        });

        const handleMotionChange = (event) => {
            if (!event.matches) return;
            observer.disconnect();
            elements.forEach((element) => element.classList.add('is-visible'));
        };

        if (reducedMotion.addEventListener) {
            reducedMotion.addEventListener('change', handleMotionChange);
        } else if (reducedMotion.addListener) {
            reducedMotion.addListener(handleMotionChange);
        }
    }

    /* ---------- Subtle hero parallax ---------- */

    function initParallax() {
        const targets = $$('[data-parallax]');
        if (!targets.length) return;

        const desktopQuery = window.matchMedia('(min-width: 1181px)');

        const update = () => {
            const enabled = desktopQuery.matches && !reducedMotion.matches;

            if (!enabled) {
                targets.forEach((target) => target.style.setProperty('--parallax-y', '0px'));
                return;
            }

            const viewportHeight = window.innerHeight;

            targets.forEach((target) => {
                const host = target.parentElement || target;
                const rect = host.getBoundingClientRect();

                if (rect.bottom < -160 || rect.top > viewportHeight + 160) return;

                const speed = parseFloat(target.dataset.speed) || 0.03;
                const offset = (rect.top + rect.height / 2 - viewportHeight / 2) * -speed;

                target.style.setProperty('--parallax-y', `${offset.toFixed(2)}px`);
            });
        };

        scheduleOnScroll(update);

        const refresh = () => update();

        if (desktopQuery.addEventListener) desktopQuery.addEventListener('change', refresh);
        else if (desktopQuery.addListener) desktopQuery.addListener(refresh);

        if (reducedMotion.addEventListener) reducedMotion.addEventListener('change', refresh);
        else if (reducedMotion.addListener) reducedMotion.addListener(refresh);
    }

    /* ---------- Animated counters ---------- */

    function initCounters() {
        const counters = $$('[data-count]');
        if (!counters.length) return;

        const targets = counters
            .map((element) => {
                const value = Number.parseInt(element.getAttribute('data-count'), 10);
                return Number.isFinite(value) ? { element, value } : null;
            })
            .filter(Boolean);

        if (!targets.length) return;

        const render = (element, value) => {
            element.textContent = String(value);
        };

        if (reducedMotion.matches || !('IntersectionObserver' in window)) {
            targets.forEach(({ element, value }) => render(element, value));
            return;
        }

        const animate = ({ element, value }) => {
            const duration = 1100;
            const start = window.performance.now();

            const tick = (now) => {
                const progress = Math.min((now - start) / duration, 1);
                const eased = 1 - Math.pow(1 - progress, 3);
                render(element, Math.round(value * eased));

                if (progress < 1) window.requestAnimationFrame(tick);
            };

            window.requestAnimationFrame(tick);
        };

        const observer = new IntersectionObserver(
            (entries, instance) => {
                entries.forEach((entry) => {
                    if (!entry.isIntersecting) return;

                    const item = targets.find(({ element }) => element === entry.target);
                    if (item) animate(item);
                    instance.unobserve(entry.target);
                });
            },
            { threshold: 0.6 }
        );

        targets.forEach(({ element }) => observer.observe(element));
    }

    /* ---------- Copy email ---------- */

    function copyText(text) {
        if (navigator.clipboard && window.isSecureContext) {
            return navigator.clipboard.writeText(text);
        }

        return new Promise((resolve, reject) => {
            const field = doc.createElement('textarea');
            field.value = text;
            field.setAttribute('readonly', '');
            field.style.position = 'fixed';
            field.style.top = '-9999px';
            field.style.opacity = '0';
            doc.body.appendChild(field);
            field.select();

            try {
                const copied = doc.execCommand('copy');
                field.remove();
                if (copied) resolve();
                else reject(new Error('Copy command failed'));
            } catch (error) {
                field.remove();
                reject(error);
            }
        });
    }

    function initCopyEmail() {
        $$('[data-copy]').forEach((button) => {
            button.addEventListener('click', async () => {
                const value = button.getAttribute('data-copy');
                if (!value) return;

                try {
                    await copyText(value);
                    showToast('Email address copied');
                } catch (error) {
                    showToast('Copy failed — select the email manually');
                }
            });
        });
    }

    /* ---------- Contact form ---------- */

    function initContactForm() {
        const form = $('#contactForm');
        if (!form) return;

        // Keep native validation as the no-JS fallback.
        form.setAttribute('novalidate', '');

        const status = $('#formStatus');

        const fields = [
            {
                input: $('#name'),
                error: $('#nameError'),
                message: 'Enter your name (at least 2 characters).',
                validate: (value) => value.trim().length >= 2,
            },
            {
                input: $('#email'),
                error: $('#emailError'),
                message: 'Enter a valid email address.',
                validate: (value) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim()),
            },
            {
                input: $('#message'),
                error: $('#messageError'),
                message: 'Write a message of at least 10 characters.',
                validate: (value) => value.trim().length >= 10,
            },
        ].filter((field) => field.input && field.error);

        const setError = (field, message = '') => {
            const wrapper = field.input.closest('.field');

            field.error.textContent = message;
            if (wrapper) wrapper.classList.toggle('has-error', Boolean(message));

            if (message) field.input.setAttribute('aria-invalid', 'true');
            else field.input.removeAttribute('aria-invalid');
        };

        const setStatus = (message, isError = false) => {
            if (!status) return;
            status.textContent = message;
            status.classList.toggle('is-error', isError);
        };

        fields.forEach((field) => {
            field.input.addEventListener('input', () => {
                if (field.input.getAttribute('aria-invalid') !== 'true') return;
                if (field.validate(field.input.value)) setError(field);
            });
        });

        form.addEventListener('submit', (event) => {
            event.preventDefault();

            let firstInvalid = null;

            fields.forEach((field) => {
                const valid = field.validate(field.input.value);
                setError(field, valid ? '' : field.message);

                if (!valid && !firstInvalid) firstInvalid = field.input;
            });

            if (firstInvalid) {
                setStatus('Please fix the highlighted fields.', true);
                firstInvalid.focus();
                return;
            }

            const name = $('#name') ? $('#name').value.trim() : '';
            const email = $('#email') ? $('#email').value.trim() : '';
            const message = $('#message') ? $('#message').value.trim() : '';

            const recipient =
                (form.getAttribute('action') || '')
                    .replace(/^mailto:/i, '')
                    .split('?')[0] || 'roniahmed5558@gmail.com';

            const subject = `Portfolio enquiry from ${name}`;
            const body = `Name: ${name}\nEmail: ${email}\n\n${message}`;
            const mailto = `mailto:${recipient}?subject=${encodeURIComponent(
                subject
            )}&body=${encodeURIComponent(body)}`;

            setStatus('Opening your email app…');
            showToast('Opening your email app');
            window.location.href = mailto;
        });
    }

    /* ---------- Anchor focus management ---------- */

    function initAnchorFocus() {
        doc.addEventListener('click', (event) => {
            const link = event.target.closest('a[href^="#"]');
            if (!link) return;

            const hash = link.getAttribute('href');
            if (!hash || hash === '#') return;

            let target = null;
            try {
                target = doc.querySelector(hash);
            } catch (error) {
                return;
            }

            if (!target) return;

            if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');

            window.requestAnimationFrame(() => {
                if (typeof target.focus === 'function') {
                    target.focus({ preventScroll: true });
                }
            });
        });
    }

    /* ---------- Footer year ---------- */

    function initYear() {
        const year = new Date().getFullYear();
        $$('[data-year]').forEach((element) => {
            element.textContent = String(year);
        });
    }

    /* ---------- Boot ---------- */

    function init() {
        root.classList.remove('no-js');
        root.classList.add('js');

        initHeader();
        initActiveSection();
        initMobileNav();
        initReveals();
        initParallax();
        initCounters();
        initCopyEmail();
        initContactForm();
        initAnchorFocus();
        initYear();

        const loadBar = $('.load-bar');
        if (loadBar) {
            loadBar.addEventListener('animationend', () => loadBar.remove(), { once: true });
        }
    }

    if (doc.readyState === 'loading') {
        doc.addEventListener('DOMContentLoaded', init, { once: true });
    } else {
        init();
    }
})();
