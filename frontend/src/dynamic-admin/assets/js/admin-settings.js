/* ===== Settings (step B3): store profile, tax and shipping, theme colour, dashboard boxes, sidebar items, and password =====
   Loads GET /api/admin/settings into the forms, then saves each form with its own request:
     PATCH /api/admin/settings/profile, PATCH /api/admin/settings/tax, PATCH /api/admin/settings/theme,
     POST /api/admin/settings/password
   The dashboard boxes and sidebar items use GET and PATCH /api/admin/settings/layout.
     "Reset to default" uses POST /api/admin/settings/layout/reset-boxes.
   The six forms have data-api, so admin.js sends them here (the validsubmit event) after its checks pass.
   Runs only on panel.html with a saved admin session. */
(function () {
  var pf = document.querySelector('[data-profile-form]'), tf = document.querySelector('[data-tax-form]'), wf = document.querySelector('[data-password-form]');
  var cf = document.querySelector('[data-theme-form]');
  if (!pf || !tf || !wf || !cf || !Session.token()) return;

  var PROFILE = ['name', 'shop_type', 'email', 'phone', 'address', 'city', 'state', 'pincode', 'description'];
  var TAX = ['tax_rate', 'shipping_fee', 'free_shipping_min'];
  var loaded = false;                                    // nothing is saved until the current settings have loaded

  function busy(form, on) { form.querySelectorAll('[type=submit]').forEach(function (b) { b.disabled = on; }); }
  function fillProfile(s) {
    PROFILE.forEach(function (k) { pf.elements[k].value = s[k] || ''; });
    window.shopType = s.shop_type || '';                 // admin.js uses this to suggest specifications
    document.querySelectorAll('[data-shop-name]').forEach(function (el) { el.textContent = s.name || 'Shop Admin'; });
  }
  function fillTax(s) { TAX.forEach(function (k) { tf.elements[k].value = s[k] == null ? '' : s[k]; }); }   // null = empty box
  function applyTheme(color) {                           // tick the saved colour and use it on the whole panel
    cf.elements.theme_color.value = color;
    document.documentElement.dataset.theme = color;
  }
  function numberOrNull(text) { return text.trim() === '' ? null : Number(text); }

  // Load once when the page opens (and again if the first try failed and the Settings view is opened)
  function load() {
    return apiFetch(API.settings).then(function (s) { fillProfile(s); fillTax(s); applyTheme(s.theme_color); loaded = true; })
      .catch(function () {});                            // apiFetch already showed the error
  }
  load();
  window.addEventListener('hashchange', function () { if (!loaded && location.hash === '#settings') load(); });

  // Store profile
  pf.addEventListener('validsubmit', function () {
    if (!loaded) { toast('The settings have not loaded yet. Reload the page and try again.', 'error'); return; }
    var body = {};
    PROFILE.forEach(function (k) { body[k] = pf.elements[k].value.trim(); });
    busy(pf, true);
    apiFetch(API.settings + '/profile', { method: 'PATCH', body: body })
      .then(function (s) {
        var typeChanged = s.shop_type !== window.shopType;
        fillProfile(s); toast('Store profile saved.', 'success');
        if (typeChanged) refreshBoxes();                 // a new shop type can mean new default boxes
      })
      .catch(function () {})                             // apiFetch showed the reason (for example a bad pincode)
      .then(function () { busy(pf, false); });
  });

  // Tax and shipping: only these three fields are sent; an empty box is sent as null
  tf.addEventListener('validsubmit', function () {
    if (!loaded) { toast('The settings have not loaded yet. Reload the page and try again.', 'error'); return; }
    var body = {};
    TAX.forEach(function (k) { body[k] = numberOrNull(tf.elements[k].value); });
    busy(tf, true);
    apiFetch(API.settings + '/tax', { method: 'PATCH', body: body })
      .then(function (s) { fillTax(s); toast('Tax and shipping saved.', 'success'); })
      .catch(function () {})
      .then(function () { busy(tf, false); });
  });

  // Theme colour: applied only after the server has saved it
  cf.addEventListener('validsubmit', function () {
    if (!loaded) { toast('The settings have not loaded yet. Reload the page and try again.', 'error'); return; }
    busy(cf, true);
    apiFetch(API.settings + '/theme', { method: 'PATCH', body: { theme_color: cf.elements.theme_color.value } })
      .then(function (s) { applyTheme(s.theme_color); toast('Theme colour saved.', 'success'); })
      .catch(function () {})
      .then(function () { busy(cf, false); });
  });

  // Dashboard boxes and sidebar items: show only the ticked ones. Both choices are saved for this shop.
  var dash = document.querySelector('[data-view="dashboard"]'), nav = document.querySelector('.side-nav');
  var groups = [
    { key: 'boxes', form: document.querySelector('[data-boxes-form]'), done: 'Dashboard boxes saved.',
      find: function (name) { return dash.querySelector('[data-box="' + name + '"]'); } },
    { key: 'sidebar', form: document.querySelector('[data-sidebar-form]'), done: 'Sidebar items saved.',
      find: function (name) { return nav.querySelector('[data-side="' + name + '"]'); } }
  ];
  var layoutLoaded = false;
  function applyGroup(g, values) {
    Object.keys(values).forEach(function (name) {
      var check = g.form.elements[name], el = g.find(name);
      if (check) check.checked = values[name];
      if (el) el.classList.toggle('hidden', !values[name]);
    });
  }
  var reset = document.querySelector('[data-boxes-reset]');
  function refreshBoxes() {
    if (!layoutLoaded) return;                           // loadLayout will fetch the right ones
    apiFetch(API.settings + '/layout').then(function (s) { applyGroup(groups[0], s.boxes); }).catch(function () {});
  }
  reset.addEventListener('click', function () {
    var form = groups[0].form;
    busy(form, true); reset.disabled = true;
    apiFetch(API.settings + '/layout/reset-boxes', { method: 'POST' })
      .then(function (s) { applyGroup(groups[0], s.boxes); toast('Dashboard boxes reset to default.', 'success'); })
      .catch(function () {})
      .then(function () { busy(form, false); reset.disabled = false; });
  });
  function loadLayout() {
    reset.disabled = true;
    groups.forEach(function (g) { busy(g.form, true); });   // no saving before the saved choice is shown
    return apiFetch(API.settings + '/layout').then(function (s) {
      groups.forEach(function (g) { applyGroup(g, s[g.key]); busy(g.form, false); });
      layoutLoaded = true; reset.disabled = false;
    })
      .catch(function () {})                             // apiFetch showed the error; everything stays visible
      .then(function () { dash.classList.remove('boxes-pending'); nav.classList.remove('side-pending'); });
  }
  loadLayout();
  window.addEventListener('hashchange', function () { if (!layoutLoaded && location.hash === '#settings') loadLayout(); });
  groups.forEach(function (g) {
    g.form.addEventListener('validsubmit', function () {
      if (!layoutLoaded) return;
      var body = {};
      body[g.key] = {};
      g.form.querySelectorAll('input[type=checkbox]').forEach(function (c) { body[g.key][c.name] = c.checked; });
      busy(g.form, true);
      apiFetch(API.settings + '/layout', { method: 'PATCH', body: body })
        .then(function (s) { applyGroup(g, s[g.key]); toast(g.done, 'success'); })
        .catch(function () {})
        .then(function () { busy(g.form, false); });
    });
  });

  // Password: the admin's own account. The fields are cleared after a successful change.
  wf.addEventListener('validsubmit', function () {
    var f = wf.elements;
    var body = { current_password: f.current_password.value, password: f.password.value, confirm_password: f.confirm_password.value };
    busy(wf, true);
    apiFetch(API.settings + '/password', { method: 'POST', body: body })
      .then(function (r) {
        ['current_password', 'password', 'confirm_password'].forEach(function (k) { f[k].value = ''; });
        toast(r.message, 'success');
      })
      .catch(function () {})                             // for example "Your current password is not correct."
      .then(function () { busy(wf, false); });
  });
})();