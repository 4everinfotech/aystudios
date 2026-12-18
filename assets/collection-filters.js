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
    var sortSelect = document.getElementById('cf-sort-by');

    var resultsCount = document.getElementById('cf-results-count');
    var noResults = document.getElementById('cf-no-results');

    var priceCount = document.getElementById('cf-price-count');
    var colorCount = document.getElementById('cf-color-count');

    var currency = filterBar.dataset.currency || 'EUR';
    var isDanish = filterBar.dataset.language === 'da';

    var locale = isDanish ? 'da-DK' : 'en-GB';

    var defaultSort = filterBar.dataset.defaultSort || 'manual';
    var currentServerSort = filterBar.dataset.currentSort || defaultSort;

    var moneyFormatter = new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: currency,
      minimumFractionDigits: 0,
      maximumFractionDigits: 2
    });

    var titleCollator = new Intl.Collator(locale, {
      sensitivity: 'base',
      numeric: true
    });


    /* =====================================
       Read existing product card data
       ===================================== */

    var products = Array.from(
      productGrid.querySelectorAll('[data-collection-item]')
    ).map(function (element, index) {

      var color = (element.dataset.color || '').trim();

      return {
        element: element,
        productId: element.dataset.productId,
        variantId: element.dataset.variantId,
        title: element.dataset.title || '',
        color: color,
        colorKey: color.toLowerCase(),
        price: Number(element.dataset.price) / 100,
        available: element.dataset.available === 'true',
        originalIndex: index,
        originalFullWidth: element.classList.contains('col-12')
      };

    });


    /* =====================================
       Price ranges by currency
       ===================================== */

    var priceBoundaries = {
      EUR: [50, 100, 150, 200],
      DKK: [500, 1000, 1500, 2000],
      USD: [50, 100, 150, 200],
      GBP: [50, 100, 150, 200]
    };

    function getPriceBoundaries() {

      if (priceBoundaries[currency]) {
        return priceBoundaries[currency];
      }

      var maxPrice = products.reduce(function (max, product) {
        return Math.max(max, product.price);
      }, 0);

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


    /* =====================================
       Build price ranges
       ===================================== */

    function buildPriceRanges() {

      var boundaries = getPriceBoundaries();
      var ranges = [];
      var min = 0;

      boundaries.forEach(function (max, index) {

        var label;

        if (index === 0) {

          label = 'Under ' + formatPrice(max);

        } else {

          label = formatPrice(min) +
            ' – ' +
            formatPrice(max);

        }

        ranges.push({
          key: min + '-' + max,
          min: min,
          max: max,
          label: label
        });

        min = max;

      });

      ranges.push({
        key: min + '-above',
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


    /* =====================================
       Create filter checkbox
       ===================================== */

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


    /* =====================================
       Populate price dropdown
       ===================================== */

    priceRanges.forEach(function (range) {

      priceOptions.appendChild(
        createCheckbox(
          'cf-price',
          range.key,
          range.label
        )
      );

    });


    /* =====================================
       Get unique colours
       ===================================== */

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

      return titleCollator.compare(a[1], b[1]);

    });


    /* =====================================
       Populate colour dropdown
       ===================================== */

    sortedColors.forEach(function (color) {

      colorOptions.appendChild(
        createCheckbox(
          'cf-color',
          color[0],
          color[1]
        )
      );

    });

    priceOptions.closest('details').hidden =
      priceRanges.length === 0;

    colorOptions.closest('details').hidden =
      sortedColors.length === 0;


    /* =====================================
       Get selected checkbox values
       ===================================== */

    function getSelectedValues(name) {

      return Array.from(
        filterBar.querySelectorAll(
          'input[name="' + name + '"]:checked'
        )
      ).map(function (checkbox) {

        return checkbox.value;

      });

    }


    /* =====================================
       URL filter persistence
       ===================================== */

    function buildStateURL() {

      var url = new URL(window.location.href);

      var selectedPrices = getSelectedValues('cf-price');
      var selectedColors = getSelectedValues('cf-color');

      url.searchParams.delete('cf_stock');
      url.searchParams.delete('cf_price');
      url.searchParams.delete('cf_color');
      url.searchParams.delete('cf_sort');

      if (stockCheckbox.checked) {
        url.searchParams.set('cf_stock', '1');
      }

      selectedPrices.forEach(function (price) {
        url.searchParams.append('cf_price', price);
      });

      selectedColors.forEach(function (color) {
        url.searchParams.append('cf_color', color);
      });

      if (sortSelect.value !== 'default') {
        url.searchParams.set('cf_sort', sortSelect.value);
      }

      return url;

    }

    function updateURL() {

      var url = buildStateURL();

      window.history.replaceState(
        window.history.state,
        '',
        url.toString()
      );

    }


    /* =====================================
       Restore filters from URL
       ===================================== */

    function restoreFilters() {

      var params = new URLSearchParams(
        window.location.search
      );

      stockCheckbox.checked =
        params.get('cf_stock') === '1';

      var savedPrices = params.getAll('cf_price');
      var savedColors = params.getAll('cf_color');

      filterBar.querySelectorAll(
        'input[name="cf-price"]'
      ).forEach(function (checkbox) {

        checkbox.checked =
          savedPrices.indexOf(checkbox.value) !== -1;

      });

      filterBar.querySelectorAll(
        'input[name="cf-color"]'
      ).forEach(function (checkbox) {

        checkbox.checked =
          savedColors.indexOf(checkbox.value) !== -1;

      });

      var savedSort = params.get('cf_sort');

      var allowedSorts = [
        'default',
        'best-selling',
        'title-ascending',
        'title-descending',
        'price-ascending',
        'price-descending'
      ];

      if (allowedSorts.indexOf(savedSort) !== -1) {

        sortSelect.value = savedSort;

      } else if (params.get('sort_by') === 'best-selling') {

        sortSelect.value = 'best-selling';

      } else if (
        allowedSorts.indexOf(params.get('sort_by')) !== -1
      ) {

        sortSelect.value = params.get('sort_by');

      } else {

        sortSelect.value = 'default';

      }

    }


    /* =====================================
       Native Shopify sorting
       ===================================== */

    function navigateToNativeSort(sortValue) {

      var url = buildStateURL();

      url.searchParams.delete('page');

      if (sortValue === 'default') {

        url.searchParams.delete('sort_by');
        url.searchParams.delete('cf_sort');

      } else {

        url.searchParams.set('sort_by', sortValue);

      }

      window.location.assign(url.toString());

    }


    /* =====================================
       Sort product cards
       ===================================== */

    function getSortedProducts() {

      var sortedProducts = products.slice();
      var sortValue = sortSelect.value;

      sortedProducts.sort(function (a, b) {

        var result = 0;

        switch (sortValue) {

          case 'title-ascending':

            result = titleCollator.compare(
              a.title,
              b.title
            );

            break;

          case 'title-descending':

            result = titleCollator.compare(
              b.title,
              a.title
            );

            break;

          case 'price-ascending':

            result = a.price - b.price;

            break;

          case 'price-descending':

            result = b.price - a.price;

            break;

          default:

            result = a.originalIndex - b.originalIndex;

            break;

        }

        /*
         * Preserve original order when
         * titles or prices are identical.
         */

        return result ||
          a.originalIndex - b.originalIndex;

      });

      return sortedProducts;

    }


    /* =====================================
       Reorder existing DOM elements
       ===================================== */

    function applySorting() {

      var sortedProducts = getSortedProducts();

      var currentElements = Array.from(
        productGrid.querySelectorAll('[data-collection-item]')
      );

      var orderChanged = sortedProducts.some(
        function (product, index) {

          return product.element !== currentElements[index];

        }
      );

      /*
       * Avoid unnecessary DOM changes.
       */

      if (orderChanged) {

        var fragment = document.createDocumentFragment();

        sortedProducts.forEach(function (product) {

          fragment.appendChild(product.element);

        });

        productGrid.appendChild(fragment);

      }

      return sortedProducts;

    }


    /* =====================================
       Apply filters
       ===================================== */

    function applyFilters(sortedProducts) {

      var onlyInStock = stockCheckbox.checked;

      var selectedPrices = getSelectedValues('cf-price');
      var selectedColors = getSelectedValues('cf-color');

      var selectedColorSet = new Set(selectedColors);

      var selectedRanges = priceRanges.filter(
        function (range) {

          return selectedPrices.indexOf(range.key) !== -1;

        }
      );

      var hasActiveFilters =
        onlyInStock ||
        selectedPrices.length > 0 ||
        selectedColors.length > 0;

      var visibleCount = 0;

      sortedProducts.forEach(function (product) {

        var matchesStock =
          !onlyInStock || product.available;

        var matchesColor =
          selectedColorSet.size === 0 ||
          selectedColorSet.has(product.colorKey);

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
         * Recalculate mobile layout
         * based on the visible card order.
         */

        if (isVisible) {

          visibleCount++;

          var fullWidth = visibleCount % 5 === 0;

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


      /* Selected filter counts */

      priceCount.textContent = selectedPrices.length
        ? '(' + selectedPrices.length + ')'
        : '';

      colorCount.textContent = selectedColors.length
        ? '(' + selectedColors.length + ')'
        : '';


      /* Visible product card count */

      if (isDanish) {

        resultsCount.textContent =
          visibleCount +
          (visibleCount === 1 ? ' produkt' : ' produkter');

      } else {

        resultsCount.textContent =
          visibleCount +
          (visibleCount === 1 ? ' product' : ' products');

      }

      clearButton.hidden = !hasActiveFilters;

      noResults.hidden = visibleCount !== 0;

    }


    /* =====================================
       Apply sorting and filtering
       ===================================== */

    function refreshCollection(updateHistory) {

      var sortedProducts = applySorting();

      applyFilters(sortedProducts);

      if (updateHistory) {
        updateURL();
      }

    }


    /* =====================================
       Filter change event
       ===================================== */

    filterBar.addEventListener('change', function (event) {

      if (event.target.type === 'checkbox') {

        refreshCollection(true);

      }

    });


    /* =====================================
       Sorting change event
       ===================================== */

    sortSelect.addEventListener('change', function () {

      var sortValue = sortSelect.value;

      /*
       * Best selling requires Shopify's
       * actual sales-based collection order.
       */

      if (sortValue === 'best-selling') {

        if (currentServerSort !== 'best-selling') {

          navigateToNativeSort('best-selling');
          return;

        }

      }

      /*
       * Restore original collection order
       * if the server is using another sort.
       */

      if (sortValue === 'default') {

        if (currentServerSort !== defaultSort) {

          navigateToNativeSort('default');
          return;

        }

      }

      /*
       * Alphabetical and price sorting
       * are handled locally.
       */

      refreshCollection(true);

    });


    /* =====================================
       Clear filters
       ===================================== */

    clearButton.addEventListener('click', function () {

      filterBar.querySelectorAll(
        'input[type="checkbox"]'
      ).forEach(function (checkbox) {

        checkbox.checked = false;

      });

      refreshCollection(true);

    });


    /* =====================================
       Dropdown behaviour
       ===================================== */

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


    /* Close dropdowns on outside click */

    document.addEventListener('click', function (event) {

      dropdowns.forEach(function (dropdown) {

        if (!dropdown.contains(event.target)) {

          dropdown.open = false;

        }

      });

    });


    /* Close dropdowns with Escape */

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


    /* =====================================
       Initialize collection
       ===================================== */

    restoreFilters();

    /*
     * Handle direct URLs requesting
     * native Best selling sorting.
     */

    if (
      sortSelect.value === 'best-selling' &&
      currentServerSort !== 'best-selling'
    ) {

      navigateToNativeSort('best-selling');
      return;

    }

    refreshCollection(false);

    filterBar.hidden = false;

  }


  /* Initialize after DOM is ready */

  if (document.readyState === 'loading') {

    document.addEventListener(
      'DOMContentLoaded',
      initCollectionFilters
    );

  } else {

    initCollectionFilters();

  }

})();