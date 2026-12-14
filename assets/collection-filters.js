(function () {

  'use strict';

  function initCollectionFilters() {

    var filterBar = document.getElementById('collection-filters');
    var productGrid = document.getElementById('collection-product-grid');

    if (!filterBar || !productGrid) {
      return;
    }

    if (filterBar.dataset.initialized === 'true') {
      return;
    }

    filterBar.dataset.initialized = 'true';

    var stockCheckbox = document.getElementById('cf-in-stock');
    var priceOptions = document.getElementById('cf-price-options');
    var colorOptions = document.getElementById('cf-color-options');
    var clearButton = document.getElementById('cf-clear');
    var resultsCount = document.getElementById('cf-results-count');
    var noResults = document.getElementById('cf-no-results');

    var priceCount = document.getElementById('cf-price-count');
    var colorCount = document.getElementById('cf-color-count');

    var currency = filterBar.dataset.currency || 'EUR';
    var isDanish = filterBar.dataset.language === 'da';

    var locale = isDanish ? 'da-DK' : 'en-GB';

    var moneyFormatter = new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: currency,
      minimumFractionDigits: 0,
      maximumFractionDigits: 2
    });

    /*
     * Read product information from the
     * existing rendered collection cards.
     */

    var products = Array.from(
      productGrid.querySelectorAll('[data-collection-item]')
    ).map(function (element) {

      var color = (element.dataset.color || '').trim();

      return {
        element: element,
        color: color,
        colorKey: color.toLowerCase(),
        price: Number(element.dataset.price) / 100,
        available: element.dataset.available === 'true',
        originalFullWidth: element.classList.contains('col-12')
      };

    });

    if (!products.length) {
      return;
    }

    /*
     * Price ranges by store currency.
     * Change these values whenever required.
     */

    var priceBoundaries = {
      EUR: [50, 100, 150, 200],
      DKK: [500, 1000, 1500, 2000],
      USD: [50, 100, 150, 200],
      GBP: [50, 100, 150, 200]
    };

    /*
     * Generate ranges for other currencies.
     */

    function getPriceBoundaries() {

      if (priceBoundaries[currency]) {
        return priceBoundaries[currency];
      }

      var maxPrice = Math.max.apply(
        null,
        products.map(function (product) {
          return product.price;
        })
      );

      var step = Math.max(
        1,
        Math.ceil(maxPrice / 4)
      );

      return [
        step,
        step * 2,
        step * 3,
        step * 4
      ];

    }

    function formatPrice(price) {
      return moneyFormatter.format(price);
    }

    /*
     * Generate price ranges.
     */

    function buildPriceRanges() {

      var boundaries = getPriceBoundaries();
      var ranges = [];
      var min = 0;

      boundaries.forEach(function (max, index) {

        var label;

        if (index === 0) {

          label = (isDanish ? 'Under ' : 'Under ') +
            formatPrice(max);

        } else {

          label = formatPrice(min) +
            ' – < ' +
            formatPrice(max);

        }

        ranges.push({
          min: min,
          max: max,
          label: label
        });

        min = max;

      });

      ranges.push({
        min: min,
        max: Infinity,
        label: formatPrice(min) +
          (isDanish ? ' og derover' : ' and above')
      });

      return ranges.filter(function (range) {

        return products.some(function (product) {

          return product.price >= range.min &&
                 product.price < range.max;

        });

      });

    }

    var priceRanges = buildPriceRanges();

    /*
     * Create checkbox elements safely.
     */

    function createCheckbox(name, value, labelText) {

      var label = document.createElement('label');
      label.className = 'cf-option';

      var checkbox = document.createElement('input');

      checkbox.type = 'checkbox';
      checkbox.name = name;
      checkbox.value = value;

      var text = document.createElement('span');
      text.textContent = labelText;

      label.appendChild(checkbox);
      label.appendChild(text);

      return label;

    }

    /*
     * Populate price dropdown.
     */

    priceRanges.forEach(function (range, index) {

      priceOptions.appendChild(
        createCheckbox(
          'cf-price',
          String(index),
          range.label
        )
      );

    });

    /*
     * Get unique colours from the
     * currently displayed collection.
     */

    var uniqueColors = new Map();

    products.forEach(function (product) {

      if (!product.colorKey) {
        return;
      }

      if (!uniqueColors.has(product.colorKey)) {

        uniqueColors.set(
          product.colorKey,
          product.color
        );

      }

    });

    var sortedColors = Array.from(
      uniqueColors.entries()
    ).sort(function (a, b) {

      return a[1].localeCompare(b[1], locale);

    });

    /*
     * Populate colour dropdown.
     */

    sortedColors.forEach(function (color) {

      colorOptions.appendChild(
        createCheckbox(
          'cf-color',
          color[0],
          color[1]
        )
      );

    });

    /*
     * Hide empty dropdowns.
     */

    priceOptions.closest('details').hidden =
      priceRanges.length === 0;

    colorOptions.closest('details').hidden =
      sortedColors.length === 0;

    /*
     * Get selected checkbox values.
     */

    function getSelectedValues(name) {

      return Array.from(
        filterBar.querySelectorAll(
          'input[name="' + name + '"]:checked'
        )
      ).map(function (checkbox) {

        return checkbox.value;

      });

    }

    /*
     * Apply all filters.
     */

    function applyFilters() {

      var onlyInStock = stockCheckbox.checked;

      var selectedPrices = getSelectedValues('cf-price');
      var selectedColors = getSelectedValues('cf-color');

      var selectedRanges = selectedPrices.map(
        function (index) {
          return priceRanges[Number(index)];
        }
      );

      var hasActiveFilters =
        onlyInStock ||
        selectedPrices.length > 0 ||
        selectedColors.length > 0;

      var visibleCount = 0;

      products.forEach(function (product) {

        var matchesStock =
          !onlyInStock || product.available;

        var matchesColor =
          selectedColors.length === 0 ||
          selectedColors.indexOf(product.colorKey) !== -1;

        var matchesPrice =
          selectedRanges.length === 0 ||
          selectedRanges.some(function (range) {

            return product.price >= range.min &&
                   product.price < range.max;

          });

        var isVisible =
          matchesStock &&
          matchesColor &&
          matchesPrice;

        product.element.classList.toggle(
          'cf-hidden',
          !isVisible
        );

        /*
         * Preserve the existing mobile grid pattern.
         * Every fifth visible card is full width.
         */

        if (isVisible) {

          visibleCount++;

          var fullWidth = hasActiveFilters
            ? visibleCount % 5 === 0
            : product.originalFullWidth;

          product.element.classList.toggle(
            'col-12',
            fullWidth
          );

          product.element.classList.toggle(
            'col-6',
            !fullWidth
          );

        }

      });

      /*
       * Update selected filter counts.
       */

      priceCount.textContent = selectedPrices.length
        ? '(' + selectedPrices.length + ')'
        : '';

      colorCount.textContent = selectedColors.length
        ? '(' + selectedColors.length + ')'
        : '';

      /*
       * Update result count.
       */

      if (isDanish) {

        resultsCount.textContent =
          visibleCount + ' af ' +
          products.length + ' varianter';

      } else {

        resultsCount.textContent =
          visibleCount + ' of ' +
          products.length + ' variants';

      }

      clearButton.hidden = !hasActiveFilters;

      noResults.hidden = visibleCount !== 0;

    }

    /*
     * Listen for filter changes.
     */

    filterBar.addEventListener('change', function (event) {

      if (event.target.type === 'checkbox') {
        applyFilters();
      }

    });

    /*
     * Reset all filters.
     */

    clearButton.addEventListener('click', function () {

      filterBar.querySelectorAll(
        'input[type="checkbox"]'
      ).forEach(function (checkbox) {

        checkbox.checked = false;

      });

      applyFilters();

    });

    /*
     * Allow only one dropdown to remain open.
     */

    var dropdowns = Array.from(
      filterBar.querySelectorAll('.cf-dropdown')
    );

    dropdowns.forEach(function (dropdown) {

      dropdown.addEventListener('toggle', function () {

        if (!dropdown.open) {
          return;
        }

        dropdowns.forEach(function (otherDropdown) {

          if (otherDropdown !== dropdown) {
            otherDropdown.open = false;
          }

        });

      });

    });

    /*
     * Close dropdowns when clicking outside.
     */

    document.addEventListener('click', function (event) {

      dropdowns.forEach(function (dropdown) {

        if (!dropdown.contains(event.target)) {
          dropdown.open = false;
        }

      });

    });

    /*
     * Close dropdowns with Escape.
     */

    filterBar.addEventListener('keydown', function (event) {

      if (event.key !== 'Escape') {
        return;
      }

      dropdowns.forEach(function (dropdown) {

        if (dropdown.open) {

          dropdown.open = false;
          dropdown.querySelector('summary').focus();

        }

      });

    });

    /*
     * Initial state.
     */

    applyFilters();

    filterBar.hidden = false;

  }

  if (document.readyState === 'loading') {

    document.addEventListener(
      'DOMContentLoaded',
      initCollectionFilters
    );

  } else {

    initCollectionFilters();

  }

})();