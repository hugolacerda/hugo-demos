document.addEventListener('DOMContentLoaded', () => {
  const items = document.querySelectorAll('.reveal');
  if (!items.length) return;
  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('visible');
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12 });
  items.forEach(el => observer.observe(el));
});

document.addEventListener('DOMContentLoaded', () => {
  const menuBtn = document.querySelector('.mobile-menu-btn');
  const nav = document.querySelector('.main-nav');
  if (!menuBtn || !nav) return;

  if (!nav.querySelector('.mobile-nav-cta')) {
    const cta = document.createElement('div');
    cta.className = 'mobile-nav-cta';
    cta.innerHTML = `
      <a href="https://calendly.com/gwba/one-on-one-with-gary"
         target="_blank" rel="noopener noreferrer">
        Book a Call with Gary
      </a>
      <p class="mobile-nav-cta-sub">15 minutes · No obligation · Confidential</p>
    `;
    nav.appendChild(cta);
  }

  function closeMenu() {
    nav.classList.remove('mobile-nav-open');
    menuBtn.setAttribute('aria-expanded', 'false');
    document.body.classList.remove('mobile-menu-is-open');
    document.querySelectorAll('.nav-dropdown.mobile-dd-open')
      .forEach(dd => dd.classList.remove('mobile-dd-open'));
  }

  menuBtn.addEventListener('click', () => {
    const isOpen = nav.classList.toggle('mobile-nav-open');
    menuBtn.setAttribute('aria-expanded', String(isOpen));
    document.body.classList.toggle('mobile-menu-is-open', isOpen);
  });

  nav.querySelectorAll('a').forEach(link => {
    const dropdown = link.closest('.nav-dropdown');
    if (dropdown && link === dropdown.querySelector(':scope > a')) {
      link.addEventListener('click', e => {
        if (nav.classList.contains('mobile-nav-open') && window.innerWidth < 1024) {
          e.preventDefault();
          dropdown.classList.toggle('mobile-dd-open');
        }
      });
    } else {
      link.addEventListener('click', closeMenu);
    }
  });

  window.addEventListener('resize', () => {
    if (window.innerWidth >= 1024) closeMenu();
  });
});

// Where the visitor came from, for the contact form (contact.js sends it along
// with the message, and Netlify passes it to GHL). "first" is the first page of
// their first visit, kept 90 days; "visit" is the first page of this visit.
// Links from this site's own pages don't count as a referrer.
(() => {
  try {
    const params = new URLSearchParams(location.search);
    let referrer = '';
    try {
      if (document.referrer && new URL(document.referrer).host !== location.host) referrer = document.referrer;
    } catch (e) {}
    const touch = {
      referrer,
      landing: location.pathname,
      utm: ['utm_source', 'utm_medium', 'utm_campaign'].map(k => params.get(k) || '').join('|').replace(/^\|*$/, ''),
      gclid: params.has('gclid') ? 'yes' : '',
      at: new Date().toISOString(),
    };
    if (!sessionStorage.getItem('sbv_visit')) sessionStorage.setItem('sbv_visit', JSON.stringify(touch));
    const first = JSON.parse(localStorage.getItem('sbv_first') || 'null');
    if (!first || Date.now() - Date.parse(first.at) > 90 * 864e5) {
      localStorage.setItem('sbv_first', JSON.stringify(touch));
    }
  } catch (e) {}
})();

// GoHighLevel chat widget ("SBV Website Chat", in the SBV sub-account). It
// replaces the MeclabsAI widget. It loads after the visitor's first interaction
// (scroll, tap, mouse move, key) or 5 seconds after the page has finished
// loading, whichever comes first, so it never competes with the page itself.
// Pages that should not carry the widget simply don't load main.js (privacy,
// terms, assessment, qr).
(() => {
  const src = 'https://widgets.leadconnectorhq.com/loader.js';
  const resources = 'https://widgets.leadconnectorhq.com/chat-widget/loader.js';
  const widgetId = '6b0dc9ab99b17dec219b0d03';
  const events = ['pointerdown', 'keydown', 'touchstart', 'scroll', 'mousemove'];
  const opts = { passive: true };
  let loaded = false;
  const load = () => {
    if (loaded) return;
    loaded = true;
    events.forEach(e => window.removeEventListener(e, load, opts));
    const s = document.createElement('script');
    s.src = src;
    s.async = true;
    s.setAttribute('data-resources-url', resources);
    s.setAttribute('data-widget-id', widgetId);
    document.body.appendChild(s);
  };
  events.forEach(e => window.addEventListener(e, load, opts));
  if (document.readyState === 'complete') setTimeout(load, 5000);
  else window.addEventListener('load', () => setTimeout(load, 5000));
})();
