// Behaviour of the Bitrix24 block version of the landing (deploy/blocks.mjs).
//
// All content comes from the blocks' own markup, which editors change in the Bitrix24 editor:
// unit cards, layout photo cards, map place cards, legal texts. Settings an editor types (project
// number, layout code, coordinates, form id) are text fields hidden on the site (.ss-editor-hint).
// Every part checks that its block is on the page, so deleting a block never breaks the rest.
// No inline "on*" handlers and no innerHTML from content: the Bitrix24 sanitizer mangles the former.
function ssStart() {
  // The editor canvas shows blocks as they are; behaviour runs on the site only.
  if (document.querySelector('.landing-edit-mode')) return;
  // A copy added from the block library carries a hidden sample of every section; drop it before
  // anything queries the page, or its cards and ids would be picked up twice.
  for (const sample of document.querySelectorAll('.ss-b-library > [hidden]')) sample.remove();
  const root = document.querySelector('.ss[lang]');
  if (!root) return;
  const russian = root.lang === 'ru';
  const textOf = (element) => element?.textContent.replace(/\s+/g, ' ').trim() ?? '';
  // Codes typed by editors are compared loosely: case, spaces and a stray "№" do not matter.
  const codeOf = (element) => textOf(element).toLowerCase().replace(/[\s№#]+/g, '');

  const t = russian ? {
    layout: 'Планировка', close: 'Закрыть', closeGallery: 'Закрыть галерею', closeNotice: 'Закрыть документ',
    previous: 'Предыдущее фото', next: 'Следующее фото', ask: 'Узнать цены и наличие', photo: 'фото',
    note: 'Фото планировок этого проекта скоро появятся. Запросите планировки у нас.',
    routeTitle: 'Пеший маршрут до пляжа', loadingMap: 'Загружаем карту…', findingRoute: 'Строим пеший маршрут…',
    about: (km) => 'Около ' + km + ' км пешком', noRoute: 'Пеший маршрут недоступен. Пунктир показывает направление по прямой.',
    noMap: 'Карта сейчас недоступна.',
  } : {
    layout: 'Layout', close: 'Close', closeGallery: 'Close gallery', closeNotice: 'Close notice',
    previous: 'Previous photo', next: 'Next photo', ask: 'Get prices and availability', photo: 'photo',
    note: 'Layout photos for this project are coming soon. Ask us for the floor plans.',
    routeTitle: 'Walking directions to the beach', loadingMap: 'Loading map…', findingRoute: 'Finding walking directions…',
    about: (km) => 'About ' + km + ' km on foot', noRoute: 'Walking directions are unavailable. The dotted line shows the straight-line direction.',
    noMap: 'The map is currently unavailable.',
  };

  // Dialogs are created here: the block sanitizer does not allow <form method="dialog">.
  const host = document.createElement('div');
  host.className = 'ss ss-dialogs';
  host.lang = root.lang;
  document.body.append(host);
  function el(tag, props = {}, children = []) {
    const element = Object.assign(document.createElement(tag), props);
    element.append(...children);
    return element;
  }
  function closeForm(label) {
    return el('form', { method: 'dialog' }, [el('button', { type: 'submit', className: 'icon', ariaLabel: label, textContent: '×' })]);
  }

  // --- Enquiry form --------------------------------------------------------------------------------
  const enquiry = document.querySelector('#enquiry');
  const enquiryToggle = document.querySelector('.enquiry-toggle');
  function openEnquiry() {
    if (!enquiry) return;
    enquiryToggle?.setAttribute('aria-expanded', 'true');
    enquiry.scrollIntoView({ block: 'center' });
    enquiry.focus({ preventScroll: true });
  }
  document.querySelector('.developer-enquiry')?.addEventListener('click', openEnquiry);
  enquiryToggle?.addEventListener('click', () => {
    const expanded = enquiryToggle.getAttribute('aria-expanded') === 'true';
    enquiryToggle.setAttribute('aria-expanded', String(!expanded));
  });

  // amoCRM: the loader snippet the form builder gives, rebuilt from the form number and code typed in
  // the block because the sanitizer strips <script> from block markup.
  {
    const slot = enquiry?.querySelector('.amo-form');
    const id = textOf(slot?.querySelector('.ss-n-amo-id')).replace(/\D/g, '');
    const hash = textOf(slot?.querySelector('.ss-n-amo-hash')).replace(/[^0-9a-f]/gi, '');
    if (id && hash) {
      const w = window;
      w.amo_forms_params = w.amo_forms_params || { setMeta(p) { this.params = (this.params || []).concat([p]); } };
      w.amo_forms_load = w.amo_forms_load || function (f) { w.amo_forms_load.f = (w.amo_forms_load.f || []).concat([f]); };
      w.amo_forms_load({ id, hash, locale: russian ? 'ru' : 'en' });
      w.amo_forms_loaded = w.amo_forms_loaded || function (f, k) { w.amo_forms_loaded.f = (w.amo_forms_loaded.f || []).concat([[f, k]]); };
      slot.append(el('script', { id: 'amoforms_script_' + id, async: true, charset: 'utf-8', src: 'https://forms.amo-forms.ru/forms/assets/js/amoforms.js?1795975780' }));
      // amoCRM inserts its iframe next to its script; pull it back into the card wherever it lands.
      const adopt = () => {
        const frame = document.getElementById('amoforms_iframe_' + id);
        if (frame && !slot.contains(frame)) slot.append(frame);
        return Boolean(frame);
      };
      if (!adopt()) {
        const observer = new MutationObserver(() => { if (adopt()) observer.disconnect(); });
        observer.observe(document.body, { childList: true, subtree: true });
        setTimeout(() => observer.disconnect(), 15000);
      }
    }
  }

  // --- Legal notices -------------------------------------------------------------------------------
  {
    const title = el('h2', { id: 'legal-title' });
    const copy = el('p', { id: 'legal-copy' });
    const legal = el('dialog', { id: 'legal' }, [el('div', { className: 'dialog-head' }, [title, closeForm(t.closeNotice)]), copy]);
    legal.setAttribute('aria-labelledby', 'legal-title');
    host.append(legal);
    for (const button of document.querySelectorAll('[data-legal]')) {
      button.addEventListener('click', () => {
        const source = document.querySelector('[data-legal-text="' + button.dataset.legal + '"]');
        if (!source) return;
        title.textContent = textOf(source.querySelector('h3'));
        copy.textContent = textOf(source.querySelector('p'));
        legal.showModal();
      });
    }
  }

  // --- Units and the layout gallery ---------------------------------------------------------------
  {
    const unitCards = [...document.querySelectorAll('.ss-c-unit')];
    const projects = [...document.querySelectorAll('.ss-c-project')];
    const projectOf = (unit) => projects.find((project) => codeOf(project.querySelector('.ss-n-project-number')) === codeOf(unit.querySelector('.ss-n-unit-project')));
    for (const [index, project] of projects.entries()) {
      const card = project.querySelector('.project-card');
      const grid = project.querySelector('.catalog-grid');
      if (!card || !grid) continue;
      grid.id ||= 'ss-units-' + index;
      card.setAttribute('aria-controls', grid.id);
      // A unit whose number matches no project goes to the last one rather than disappearing.
      grid.append(...unitCards.filter((unit) => (projectOf(unit) ?? projects.at(-1)) === project));
      card.addEventListener('click', () => {
        const open = card.getAttribute('aria-expanded') !== 'true';
        card.setAttribute('aria-expanded', String(open));
        grid.hidden = !open;
      });
    }

    const heading = el('h2', { id: 'gallery-title' });
    const projectLine = el('p', { className: 'gallery-project', id: 'gallery-project' });
    const layout = el('select', { id: 'layout' });
    const image = el('img', { id: 'gallery-image', alt: '' });
    const counter = el('span', { id: 'photo-count' });
    counter.setAttribute('aria-live', 'polite');
    const previous = el('button', { type: 'button', className: 'icon', id: 'previous', ariaLabel: t.previous, textContent: '←' });
    const next = el('button', { type: 'button', className: 'icon', id: 'next', ariaLabel: t.next, textContent: '→' });
    const note = el('p', { className: 'gallery-note', id: 'gallery-note', hidden: true, textContent: t.note });
    const ask = el('button', { type: 'button', className: 'button', id: 'ask-layout', textContent: t.ask });
    const gallery = el('dialog', { id: 'gallery' }, [
      el('div', { className: 'dialog-head' }, [el('div', {}, [heading, projectLine]), closeForm(t.closeGallery)]),
      el('label', { className: 'layout-label' }, [t.layout + ' ', layout]),
      el('div', { className: 'gallery-frame' }, [image, el('div', { className: 'gallery-controls' }, [previous, counter, next])]),
      note, ask,
    ]);
    gallery.setAttribute('aria-labelledby', 'gallery-title');
    host.append(gallery);

    let rooms = [];
    let photo = 0;
    let placeholder = false;
    const room = () => rooms[Number(layout.value)] ?? rooms[0];
    function showPhoto() {
      const current = room();
      if (!current) return;
      image.src = current.photos[photo];
      image.alt = placeholder ? '' : current.title + ' — ' + t.photo + ' ' + (photo + 1);
      note.hidden = !placeholder;
      counter.textContent = (photo + 1) + ' / ' + current.photos.length;
    }
    function step(direction) {
      const length = room()?.photos.length ?? 0;
      if (!length) return;
      photo = (photo + direction + length) % length;
      showPhoto();
    }

    // Layout photos with the unit's layout code and the same caption form one layout, in card order.
    function roomsFor(unit) {
      const grouped = new Map();
      const code = codeOf(unit.querySelector('.ss-n-unit-code'));
      for (const card of document.querySelectorAll('.ss-c-layout')) {
        if (!code || codeOf(card.querySelector('.ss-n-layout-code')) !== code) continue;
        const src = card.querySelector('img')?.getAttribute('src');
        if (!src) continue;
        const title = textOf(card.querySelector('.ss-n-layout-title'));
        if (!grouped.has(title)) grouped.set(title, { title, photos: [] });
        grouped.get(title).photos.push(src);
      }
      if (grouped.size) return [...grouped.values()];
      // No layout photos yet: show the card's own photo.
      const own = unit.querySelector('img')?.getAttribute('src');
      return own ? [{ title: textOf(unit.querySelector('.ss-n-unit-title')), photos: [own] }] : [];
    }

    for (const unit of unitCards) {
      unit.addEventListener('click', () => {
        rooms = roomsFor(unit);
        if (!rooms.length) return;
        photo = 0;
        placeholder = Boolean(textOf(unit.querySelector('.ss-n-unit-soon')));
        const project = unit.closest('.ss-c-project');
        heading.textContent = textOf(unit.querySelector('.ss-n-unit-title'));
        projectLine.textContent = textOf(project?.querySelector('.ss-n-project-name'));
        layout.replaceChildren(...rooms.map((item, index) => new Option(item.title, String(index))));
        layout.closest('label').hidden = rooms.length < 2 && !rooms[0].title;
        showPhoto();
        gallery.showModal();
      });
    }
    layout.addEventListener('change', () => { photo = 0; showPhoto(); });
    let swipeStart = null;
    image.addEventListener('touchstart', (event) => {
      swipeStart = event.touches.length === 1 ? event.touches[0] : null;
    }, { passive: true });
    image.addEventListener('touchcancel', () => { swipeStart = null; });
    image.addEventListener('touchend', (event) => {
      const start = swipeStart;
      swipeStart = null;
      if (!start || event.touches.length) return;
      const end = Array.from(event.changedTouches).find((touch) => touch.identifier === start.identifier);
      if (!end) return;
      const dx = end.clientX - start.clientX;
      const dy = end.clientY - start.clientY;
      if (Math.abs(dx) >= 45 && Math.abs(dx) > Math.abs(dy) * 1.25) step(dx < 0 ? 1 : -1);
    }, { passive: true });
    previous.addEventListener('click', () => step(-1));
    next.addEventListener('click', () => step(1));
    gallery.addEventListener('keydown', (event) => {
      if (event.target === layout) return;
      if (event.key === 'ArrowLeft') step(-1);
      if (event.key === 'ArrowRight') step(1);
    });
    // The amoCRM form is a cross-origin iframe, so the chosen layout cannot be prefilled.
    ask.addEventListener('click', () => {
      gallery.close();
      openEnquiry();
    });
  }

  // --- Exterior gallery carousel -------------------------------------------------------------------
  {
    const track = document.querySelector('#exterior-track');
    if (track) {
      const dots = track.closest('.exterior-gallery').querySelectorAll('.exterior-dots span');
      const update = () => {
        const range = track.scrollWidth - track.clientWidth;
        const progress = range > 0 ? Math.max(0, Math.min(1, track.scrollLeft / range)) : 0;
        const active = Math.min(dots.length - 1, Math.floor(progress * dots.length));
        dots.forEach((dot, index) => dot.classList.toggle('is-active', index === active));
      };
      track.addEventListener('scroll', update, { passive: true });
      window.addEventListener('resize', update);
      update();
      for (const button of track.closest('.exterior-gallery').querySelectorAll('[data-exterior-step]')) {
        button.addEventListener('click', () => {
          const card = track.firstElementChild;
          if (!card) return;
          const gap = parseFloat(getComputedStyle(track).columnGap) || 0;
          track.scrollBy({ left: (card.offsetWidth + gap) * Number(button.dataset.exteriorStep) });
        });
      }
      for (const picture of track.querySelectorAll('img')) {
        const hide = () => { picture.closest('figure')?.remove(); update(); };
        if (picture.complete && !picture.naturalWidth) hide();
        else picture.addEventListener('error', hide, { once: true });
      }
    }
  }

  // --- Maps ----------------------------------------------------------------------------------------
  let leafletRequest;
  function loadLeaflet() {
    leafletRequest ??= (() => {
      const base = 'https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/';
      const stylesheet = el('link', { rel: 'stylesheet', href: base + 'leaflet.css' });
      const script = el('script', { src: base + 'leaflet.js' });
      const assets = [stylesheet, script].map((element) => new Promise((resolve, reject) => {
        element.addEventListener('load', resolve);
        element.addEventListener('error', reject);
        document.head.append(element);
      }));
      return Promise.all(assets).then(() => window.L).catch((error) => {
        // Forget the failure so the next attempt (scroll, tap) tries the CDN again.
        stylesheet.remove();
        script.remove();
        leafletRequest = undefined;
        throw error;
      });
    })();
    return leafletRequest;
  }
  const touchScreen = matchMedia('(pointer: coarse)').matches;
  const tiles = (L) => L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  });
  const symbol = (src, size) => el('img', { src, alt: '', width: size, height: size }).outerHTML;
  // "12.890439, 100.889357" as Google Maps copies it; a decimal comma ("12,890439 100,889357") works too.
  const coordinatesOf = (element) => {
    const numbers = (textOf(element).match(/-?\d+(?:[.,]\d+)?/g) ?? []).map((part) => Number(part.replace(',', '.')));
    return numbers.length === 2 && Math.abs(numbers[0]) <= 90 && Math.abs(numbers[1]) <= 180 ? numbers : null;
  };
  // Place cards: name, icon and coordinates are edited in the map block. The first card is the
  // complex, the second the beach; the walking route joins them.
  const places = [...document.querySelectorAll('.ss-c-place')].map((item, index) => ({
    item,
    kind: ['project', 'beach'][index] ?? 'place',
    name: textOf(item.querySelector('.ss-n-place-name')),
    src: item.querySelector('.ss-n-place-icon')?.getAttribute('src') ?? '',
    coordinates: coordinatesOf(item.querySelector('.ss-n-place-coords')),
  })).filter((place) => place.coordinates);
  const project = places.find((place) => place.kind === 'project');
  const beach = places.find((place) => place.kind === 'beach');

  {
    const section = document.querySelector('.location-map');
    const desktop = matchMedia('(width > 650px)');
    if (section && places.length) {
      const toggle = document.querySelector('.ss-n-map-show');
      const showMap = textOf(toggle);
      const hideMap = textOf(document.querySelector('.ss-n-map-hide'));
      const loading = section.querySelector('.location-loading');
      let map;
      let mapRequest;
      let mapBounds;

      async function loadMap() {
        loading.hidden = false;
        section.setAttribute('aria-busy', 'true');
        const canvas = section.querySelector('.location-canvas');
        canvas.hidden = false;
        section.querySelector('.location-fallback').hidden = true;
        try {
          const L = await loadLeaflet();
          // On touch screens one finger scrolls the page instead of panning the map; pinch still zooms.
          map = L.map(canvas, { scrollWheelZoom: false, dragging: !touchScreen });
          tiles(L).addTo(map);
          mapBounds = places.map((place) => place.coordinates);
          fitMap();
          if (project && beach) {
            const line = [project.coordinates, beach.coordinates];
            L.polyline(line, { color: '#fff', weight: 7, dashArray: '8 8', interactive: false }).addTo(map);
            L.polyline(line, { color: '#c5212e', weight: 4, dashArray: '8 8', interactive: false }).addTo(map);
          }
          for (const place of places) {
            const size = place.kind === 'project' ? 38 : 30;
            const popup = el('div', { textContent: place.name });
            const marker = L.marker(place.coordinates, {
              title: place.name,
              icon: L.divIcon({ className: 'location-pin is-' + place.kind, html: symbol(place.src, size), iconSize: [size, size] }),
              zIndexOffset: place.kind === 'project' ? 100 : 0,
            }).bindPopup(popup);
            marker.on('add', () => marker.getElement().setAttribute('aria-label', place.name));
            marker.addTo(map);
            place.item.querySelector('button')?.addEventListener('click', () => marker.openPopup());
          }
        } catch {
          canvas.hidden = true;
          section.querySelector('.location-fallback').hidden = false;
          mapRequest = undefined;
        } finally {
          loading.hidden = true;
          section.removeAttribute('aria-busy');
        }
      }
      function fitMap() {
        if (!map || !section.offsetWidth) return;
        map.invalidateSize({ pan: false });
        if (!mapBounds) return;
        map.fitBounds(mapBounds, { padding: [32, 32] });
        mapBounds = undefined;
      }
      function openMap() {
        mapRequest ??= loadMap();
        requestAnimationFrame(fitMap);
      }
      // Desktop loads the map once the section approaches the viewport; mobile waits for a tap.
      const observer = new IntersectionObserver(([entry]) => {
        if (!entry.isIntersecting || !desktop.matches) return;
        observer.disconnect();
        openMap();
      }, { rootMargin: '250px 0px' });
      observer.observe(section);
      toggle?.addEventListener('click', () => {
        const expanded = section.classList.toggle('is-open');
        toggle.setAttribute('aria-expanded', String(expanded));
        toggle.textContent = expanded ? (hideMap || showMap) : showMap;
        if (expanded) openMap();
      });
    }
  }

  {
    const triggers = document.querySelectorAll('.route-open');
    // Without both ends (first two place cards with readable coordinates) there is no route to show,
    // so the buttons go rather than doing nothing.
    if (!(project && beach)) triggers.forEach((trigger) => { trigger.style.display = 'none'; });
    if (triggers.length && project && beach) {
      const status = el('p', { className: 'beach-route-status' });
      status.setAttribute('role', 'status');
      const canvas = el('div', { className: 'location-canvas beach-route-canvas', hidden: true });
      const closeButton = el('button', { ariaLabel: t.close, textContent: '×' });
      const dialog = el('dialog', { id: 'beach-route' }, [
        el('div', { className: 'beach-route-header' }, [el('h3', { id: 'beach-route-title', textContent: t.routeTitle }), el('form', { method: 'dialog' }, [closeButton])]),
        status, canvas,
      ]);
      dialog.setAttribute('aria-labelledby', 'beach-route-title');
      host.append(dialog);
      const endpoints = [project.coordinates, beach.coordinates];
      let map;
      let bounds = endpoints;
      let request;
      const fitRoute = () => {
        if (!map || !dialog.open) return;
        map.invalidateSize({ pan: false });
        map.fitBounds(bounds, { padding: [28, 28], maxZoom: 16 });
      };
      async function loadRoute() {
        status.textContent = t.loadingMap;
        try {
          const L = await loadLeaflet();
          canvas.hidden = false;
          map = L.map(canvas, { scrollWheelZoom: false });
          tiles(L).addTo(map);
          const line = L.polyline(endpoints, { color: '#c5212e', weight: 4, dashArray: '8 8' }).addTo(map);
          for (const place of [project, beach]) {
            const size = place.kind === 'project' ? 38 : 30;
            L.marker(place.coordinates, {
              icon: L.divIcon({ className: 'location-pin', iconSize: [size, size], html: symbol(place.src, size) }),
              title: place.name,
            }).addTo(map).bindPopup(el('div', { textContent: place.name }));
          }
          fitRoute();
          status.textContent = t.findingRoute;
          try {
            const coordinates = endpoints.map(([lat, lng]) => [lng, lat].join(',')).join(';');
            const response = await fetch('https://routing.openstreetmap.de/routed-foot/route/v1/driving/' + coordinates + '?overview=full&geometries=geojson', {
              signal: AbortSignal.timeout(8000),
            });
            if (!response.ok) throw new Error('Route unavailable');
            const route = (await response.json()).routes?.[0];
            if (!route?.geometry?.coordinates?.length || !Number.isFinite(route.distance)) throw new Error('Route unavailable');
            line.setLatLngs(route.geometry.coordinates.map(([lng, lat]) => [lat, lng]));
            bounds = line.getBounds().extend(endpoints[0]).extend(endpoints[1]);
            fitRoute();
            status.textContent = t.about(new Intl.NumberFormat(russian ? 'ru' : 'en', { maximumFractionDigits: 1 }).format(route.distance / 1000));
          } catch {
            status.textContent = t.noRoute;
          }
        } catch {
          canvas.hidden = true;
          status.textContent = t.noMap;
          request = undefined;
        }
      }
      for (const trigger of triggers) {
        trigger.addEventListener('click', () => {
          dialog.showModal();
          request ??= loadRoute();
          requestAnimationFrame(fitRoute);
        });
      }
    }
  }

  // --- About: three-line excerpt with "View more" on phones ---------------------------------------
  {
    const intro = document.querySelector('#project-intro');
    const summary = intro?.parentElement;
    if (intro && summary) {
      // On phones the details and the amenities block stay folded under "View more".
      const rest = [document.querySelector('.ss-about-more'), document.querySelector('.ss-amenities-section')].filter(Boolean);
      // The intro starts with the project name in bold; an editor may drop the bold or bold another word.
      const full = intro.textContent.trim();
      const bold = textOf(intro.querySelector('strong'));
      const projectName = bold && full.startsWith(bold) ? bold : '';
      const words = full.slice(projectName.length).trim().split(/\s+/);
      const more = textOf(document.querySelector('.ss-n-about-more')) || 'View More';
      const less = textOf(document.querySelector('.ss-n-about-less')) || 'Show less';
      const title = el('strong');
      const copy = el('span');
      const toggle = el('button', { type: 'button', className: 'project-more' });
      const excerpt = el('p', { className: 'project-mobile-excerpt', hidden: true }, [title, copy, toggle]);
      intro.after(excerpt);
      const mobile = matchMedia('(max-width:650px)');
      let expanded = false;

      function update() {
        excerpt.hidden = !mobile.matches;
        intro.hidden = mobile.matches;
        rest.forEach((part) => { part.hidden = mobile.matches && !expanded; });
        if (!mobile.matches) return;
        title.textContent = projectName;
        toggle.textContent = expanded ? less : more;
        toggle.setAttribute('aria-expanded', String(expanded));
        const setCopy = (count) => {
          copy.textContent = ' ' + words.slice(0, count).join(' ') + (count < words.length ? '… ' : ' ');
        };
        if (expanded) {
          setCopy(words.length);
          return;
        }
        const maxHeight = parseFloat(getComputedStyle(excerpt).lineHeight) * 3;
        let low = 0;
        let high = words.length;
        while (low < high) {
          const mid = Math.ceil((low + high) / 2);
          setCopy(mid);
          if (excerpt.offsetHeight <= maxHeight) low = mid;
          else high = mid - 1;
        }
        setCopy(low);
      }
      toggle.addEventListener('click', () => {
        expanded = !expanded;
        update();
      });
      mobile.addEventListener('change', update);
      let width = 0;
      new ResizeObserver(([entry]) => {
        if (entry.contentRect.width === width) return;
        width = entry.contentRect.width;
        update();
      }).observe(summary);
      document.fonts.ready.then(update);
      update();
    }
  }
}
// Block assets may be loaded in <head>, before the blocks exist.
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ssStart, { once: true });
else ssStart();
