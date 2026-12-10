/* Shared behaviour for the concept demo sites: mobile nav, scroll reveals, WhatsApp forms. */
(function () {
	'use strict';

	// Mobile navigation.
	document.querySelectorAll('[data-nav-toggle]').forEach(function (btn) {
		var nav = document.getElementById(btn.getAttribute('aria-controls'));
		if (!nav) return;
		btn.addEventListener('click', function () {
			var open = btn.getAttribute('aria-expanded') === 'true';
			btn.setAttribute('aria-expanded', String(!open));
			nav.classList.toggle('is-open', !open);
			document.body.classList.toggle('nav-open', !open);
		});
		nav.addEventListener('keydown', function (e) {
			if (e.key === 'Escape' && btn.getAttribute('aria-expanded') === 'true') {
				btn.click();
				btn.focus();
			}
		});
	});

	// Reveal sections as they enter the viewport.
	var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
	var items = document.querySelectorAll('.reveal');
	if (reduce || !('IntersectionObserver' in window)) {
		items.forEach(function (el) { el.classList.add('is-in'); });
	} else {
		var io = new IntersectionObserver(function (entries) {
			entries.forEach(function (en) {
				if (en.isIntersecting) {
					en.target.classList.add('is-in');
					io.unobserve(en.target);
				}
			});
		}, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
		items.forEach(function (el) { io.observe(el); });
	}

	// Filter buttons: [data-filter-for="id"] toggles [data-tags] items inside #id.
	document.querySelectorAll('[data-filter-for]').forEach(function (group) {
		var list = document.getElementById(group.getAttribute('data-filter-for'));
		var count = document.querySelector('[data-filter-count="' + group.getAttribute('data-filter-for') + '"]');
		if (!list) return;
		var noun = list.getAttribute('data-noun') || 'items';
		function apply(value) {
			var shown = 0;
			list.querySelectorAll('[data-tags]').forEach(function (item) {
				var ok = value === 'all' || item.getAttribute('data-tags').split(' ').indexOf(value) > -1;
				item.hidden = !ok;
				if (ok) shown++;
			});
			if (count) count.textContent = 'Showing ' + shown + ' ' + noun;
		}
		group.querySelectorAll('[data-filter]').forEach(function (btn) {
			btn.addEventListener('click', function () {
				group.querySelectorAll('[data-filter]').forEach(function (b) { b.setAttribute('aria-pressed', String(b === btn)); });
				apply(btn.getAttribute('data-filter'));
			});
		});
		apply('all');
	});

	// Forms that send their contents as a WhatsApp message (works on static hosting).
	document.querySelectorAll('form[data-wa]').forEach(function (form) {
		var status = form.querySelector('[data-form-status]');
		form.addEventListener('submit', function (e) {
			e.preventDefault();
			var invalid = Array.prototype.filter.call(form.elements, function (el) {
				return el.willValidate && !el.checkValidity();
			});
			form.classList.add('was-validated');
			if (invalid.length) {
				invalid[0].focus();
				if (status) status.textContent = 'Please complete the highlighted fields.';
				return;
			}
			var lines = [form.getAttribute('data-wa-intro') || 'Hello,'];
			Array.prototype.forEach.call(form.elements, function (el) {
				if (!el.name || !el.value) return;
				if ((el.type === 'radio' || el.type === 'checkbox') && !el.checked) return;
				var label = el.id ? form.querySelector('label[for="' + el.id + '"]') : null;
				var legend = el.closest('fieldset') && el.closest('fieldset').querySelector('legend');
				var name = label ? label.textContent : (legend ? legend.textContent : el.name);
				lines.push(name.replace(/\s*\*$/, '') + ': ' + el.value);
			});
			if (status) status.textContent = 'Opening WhatsApp with your request…';
			window.open('https://wa.me/' + form.getAttribute('data-wa') + '?text=' + encodeURIComponent(lines.join('\n')), '_blank', 'noopener');
		});
	});
})();

// Pre-select a room from ?room=... on booking forms (links from room cards).
(function () {
	var room = new URLSearchParams(location.search).get('room');
	if (!room) return;
	document.querySelectorAll('form[data-wa] select').forEach(function (sel) {
		Array.prototype.forEach.call(sel.options, function (o) { if (o.text === room) sel.value = o.value || o.text; });
	});
})();
