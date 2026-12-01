(function () {
  "use strict";

  // Aranabilir select: <select data-bb-select-search> yerinde kalır (name, değer, POST ve doğrulama değişmez).
  // Görünüm .form-select tetikleyici + .dropdown-menu.bb-dropdown-menu içinde arama kutusu ve sonuç listesi.
  // Büyük listeler için (ör. 30.000 kategori) en fazla data-bb-select-search-limit (varsayılan 100) sonuç çizilir.
  // Seçenekler: data-bb-select-search-placeholder, data-bb-select-search-empty, data-bb-select-search-more, data-bb-select-search-limit.

  var openInstance = null;

  function normalize(text) {
    return (text || "").toLocaleLowerCase("tr-TR").replace(/\s+/g, " ").trim();
  }

  function init(select) {
    if (select.dataset.bbSelectSearchReady === "true") { return; }
    select.dataset.bbSelectSearchReady = "true";

    var limit = parseInt(select.dataset.bbSelectSearchLimit, 10) || 100;
    var placeholder = select.dataset.bbSelectSearchPlaceholder || "Ara";
    var emptyText = select.dataset.bbSelectSearchEmpty || "Sonuç bulunamadı";
    var moreText = select.dataset.bbSelectSearchMore || "Daha fazla sonuç var, aramayı daraltın";
    var items = null;
    var visible = [];
    var activeIndex = -1;
    var timer = 0;
    var uid = select.id || ("bb_select_search_" + Math.random().toString(36).slice(2, 9));

    var wrapper = document.createElement("div");
    wrapper.className = "dropdown bb-select-search";

    var trigger = document.createElement("button");
    trigger.type = "button";
    trigger.className = "form-select text-start text-truncate";
    trigger.id = uid + "_trigger";
    trigger.setAttribute("aria-haspopup", "listbox");
    trigger.setAttribute("aria-expanded", "false");
    if (select.disabled) { trigger.disabled = true; }

    var menu = document.createElement("div");
    menu.className = "dropdown-menu bb-dropdown-menu w-100 mt-1";

    var searchWrap = document.createElement("div");
    searchWrap.className = "px-1 pb-2";
    var search = document.createElement("input");
    search.type = "search";
    search.className = "form-control";
    search.placeholder = placeholder;
    search.autocomplete = "off";
    search.setAttribute("aria-controls", uid + "_list");
    search.setAttribute("aria-label", placeholder);
    searchWrap.appendChild(search);

    var list = document.createElement("ul");
    list.className = "list-unstyled mb-0 bb-dropdown-menu-scroll";
    list.id = uid + "_list";
    list.setAttribute("role", "listbox");

    var info = document.createElement("div");
    info.className = "dropdown-header";
    info.hidden = true;

    menu.appendChild(searchWrap);
    menu.appendChild(list);
    menu.appendChild(info);
    wrapper.appendChild(trigger);
    wrapper.appendChild(menu);

    select.classList.add("visually-hidden");
    select.tabIndex = -1;
    select.setAttribute("aria-hidden", "true");
    select.parentNode.insertBefore(wrapper, select.nextSibling);

    var label = select.id ? document.querySelector('label[for="' + select.id + '"]') : null;
    if (label) { label.setAttribute("for", trigger.id); }

    function readItems() {
      items = Array.prototype.map.call(select.options, function (o, i) { return { index: i, value: o.value, text: o.text, key: normalize(o.text), disabled: o.disabled }; });
    }

    function syncTrigger() {
      var o = select.options[select.selectedIndex];
      trigger.textContent = o && o.text ? o.text : (select.dataset.placeholder || " ");
    }

    function render(query) {
      if (!items) { readItems(); }
      var q = normalize(query);
      var found = [];
      var total = 0;
      for (var i = 0; i < items.length; i++) {
        var it = items[i];
        if (!it.text || (q && it.key.indexOf(q) === -1)) { continue; }
        total++;
        if (found.length < limit) { found.push(it); }
      }
      visible = found;
      var frag = document.createDocumentFragment();
      found.forEach(function (it, n) {
        var li = document.createElement("li");
        var btn = document.createElement("button");
        btn.type = "button";
        btn.className = "dropdown-item text-wrap";
        btn.id = uid + "_opt_" + n;
        btn.setAttribute("role", "option");
        btn.tabIndex = -1;
        btn.textContent = it.text;
        if (it.disabled) { btn.classList.add("disabled"); }
        if (it.index === select.selectedIndex) { btn.classList.add("active"); btn.setAttribute("aria-selected", "true"); }
        btn.dataset.bbSelectSearchIndex = String(n);
        li.appendChild(btn);
        frag.appendChild(li);
      });
      list.replaceChildren(frag);
      info.hidden = total > 0 && total <= limit;
      info.textContent = total === 0 ? emptyText : moreText + " (" + total + ")";
      var selectedPos = found.findIndex(function (it) { return it.index === select.selectedIndex; });
      setActive(selectedPos >= 0 ? selectedPos : (found.length ? 0 : -1));
    }

    function setActive(n) {
      var prev = list.querySelector(".bb-select-search-focus");
      if (prev) { prev.classList.remove("bb-select-search-focus", "bg-body-tertiary"); }
      activeIndex = n;
      if (n < 0) { search.removeAttribute("aria-activedescendant"); return; }
      var btn = document.getElementById(uid + "_opt_" + n);
      if (!btn) { return; }
      btn.classList.add("bb-select-search-focus", "bg-body-tertiary");
      search.setAttribute("aria-activedescendant", btn.id);
      btn.scrollIntoView({ block: "nearest" });
    }

    function choose(n) {
      var it = visible[n];
      if (!it || it.disabled) { return; }
      if (select.selectedIndex !== it.index) {
        select.selectedIndex = it.index;
        select.dispatchEvent(new Event("input", { bubbles: true }));
        select.dispatchEvent(new Event("change", { bubbles: true }));
      }
      syncTrigger();
      close(true);
    }

    // Menü tetikleyicinin altına/üstüne sabit (fixed) konumlanır: .table-responsive, .modal-body gibi overflow'lu atalar menüyü kırpmaz/gizlemez.
    function place() {
      var r = trigger.getBoundingClientRect();
      var below = window.innerHeight - r.bottom;
      var above = r.top;
      var need = Math.min(menu.scrollHeight || 320, 360);
      menu.style.position = "fixed";
      menu.style.margin = "0";
      menu.style.inset = "auto";
      menu.style.left = r.left + "px";
      menu.style.width = r.width + "px";
      menu.style.zIndex = "1080";
      if (below < need + 8 && above > below) {
        menu.style.top = "auto";
        menu.style.bottom = (window.innerHeight - r.top + 4) + "px";
      } else {
        menu.style.bottom = "auto";
        menu.style.top = (r.bottom + 4) + "px";
      }
    }

    function unplace() {
      ["position", "margin", "inset", "left", "width", "zIndex", "top", "bottom"].forEach(function (k) { menu.style[k] = ""; });
    }

    function open() {
      if (trigger.disabled) { return; }
      if (openInstance && openInstance !== api) { openInstance.close(false); }
      openInstance = api;
      menu.classList.add("show");
      trigger.setAttribute("aria-expanded", "true");
      search.value = "";
      render("");
      place();
      window.addEventListener("scroll", place, true);
      window.addEventListener("resize", place);
      search.focus();
    }

    function close(focusTrigger) {
      window.removeEventListener("scroll", place, true);
      window.removeEventListener("resize", place);
      unplace();
      menu.classList.remove("show");
      trigger.setAttribute("aria-expanded", "false");
      if (openInstance === api) { openInstance = null; }
      if (focusTrigger) { trigger.focus(); }
    }

    var api = { close: close, wrapper: wrapper };

    trigger.addEventListener("click", function () { if (menu.classList.contains("show")) { close(false); } else { open(); } });
    trigger.addEventListener("keydown", function (e) { if (e.key === "ArrowDown" || e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); } });

    search.addEventListener("input", function () {
      clearTimeout(timer);
      timer = setTimeout(function () { render(search.value); }, items && items.length > 2000 ? 150 : 0);
    });

    search.addEventListener("keydown", function (e) {
      if (e.key === "ArrowDown") { e.preventDefault(); if (visible.length) { setActive(Math.min(activeIndex + 1, visible.length - 1)); } }
      else if (e.key === "ArrowUp") { e.preventDefault(); if (visible.length) { setActive(Math.max(activeIndex - 1, 0)); } }
      else if (e.key === "Enter") { e.preventDefault(); if (activeIndex >= 0) { choose(activeIndex); } }
      else if (e.key === "Escape") { e.preventDefault(); close(true); }
      else if (e.key === "Tab") { close(false); }
    });

    list.addEventListener("mousedown", function (e) { e.preventDefault(); });
    list.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-bb-select-search-index]");
      if (btn) { choose(parseInt(btn.dataset.bbSelectSearchIndex, 10)); }
    });

    select.addEventListener("change", syncTrigger);
    if (select.form) { select.form.addEventListener("reset", function () { setTimeout(syncTrigger, 0); }); }

    syncTrigger();
  }

  document.addEventListener("click", function (e) {
    if (openInstance && !openInstance.wrapper.contains(e.target)) { openInstance.close(false); }
  });

  function initAll(root) {
    (root || document).querySelectorAll("select[data-bb-select-search]").forEach(init);
  }

  window.BBSelectSearch = { init: init, initAll: initAll };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () { initAll(document); });
  } else {
    initAll(document);
  }
})();
