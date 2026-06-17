document.addEventListener("DOMContentLoaded", () => {
  const ANCHORS = {
    form: "#application-form",
    services: "#services-overview-name",
  };

  const FORM_BUTTON_LABELS = new Set([
    "Получить план автоматизации",
    "Записаться на консультацию",
    "Перейти ко всем услугам",
    "Заказать услугу",
    "Подробнее",
  ]);

  const SERVICES_BUTTON_LABEL = "Посмотреть услуги";

  const SKIP_BUTTON_CLASSES = [
    "header-burger",
    "header-menu-trigger",
    "services-slider-arrow",
    "diagnostics-more",
    "application-form-button",
  ];

  function normalizeButtonLabel(button) {
    return button.textContent.replace(/\s+/g, " ").trim();
  }

  function isFormSubmitButton(button) {
    return button.type === "submit" && Boolean(button.closest("form"));
  }

  function scrollToAnchor(selector) {
    const target = document.querySelector(selector);
    if (!target) return;

    target.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function initPageAnchors() {
    document.querySelectorAll("[data-scroll-target]").forEach((element) => {
      element.addEventListener("click", (event) => {
        event.preventDefault();
        scrollToAnchor(element.dataset.scrollTarget);
      });
    });

    document.querySelectorAll("button").forEach((button) => {
      if (button.dataset.scrollTarget) return;
      if (isFormSubmitButton(button)) return;
      if (SKIP_BUTTON_CLASSES.some((className) => button.classList.contains(className))) {
        return;
      }

      const label = normalizeButtonLabel(button);

      if (label === SERVICES_BUTTON_LABEL) {
        button.addEventListener("click", (event) => {
          event.preventDefault();
          scrollToAnchor(ANCHORS.services);
        });
        return;
      }

      if (!FORM_BUTTON_LABELS.has(label)) return;

      button.addEventListener("click", (event) => {
        event.preventDefault();
        scrollToAnchor(ANCHORS.form);
      });
    });
  }

  initPageAnchors();

  function initHeaderDropdowns() {
    const dropdowns = document.querySelectorAll(".header-menu-dropdown");

    dropdowns.forEach((dropdown) => {
      const trigger = dropdown.querySelector(".header-menu-trigger");
      if (!trigger) return;

      trigger.addEventListener("click", (event) => {
        event.stopPropagation();
        const isOpen = dropdown.classList.contains("is-open");

        dropdowns.forEach((item) => {
          item.classList.remove("is-open");
          item
            .querySelector(".header-menu-trigger")
            ?.setAttribute("aria-expanded", "false");
        });

        if (!isOpen) {
          dropdown.classList.add("is-open");
          trigger.setAttribute("aria-expanded", "true");
        }
      });
    });

    document.querySelectorAll(".header-menu-panel").forEach((panel) => {
      panel.addEventListener("click", (event) => {
        event.stopPropagation();
      });

      panel.querySelectorAll(".header-menu-panel-link").forEach((link) => {
        link.addEventListener("click", () => {
          dropdowns.forEach((dropdown) => {
            dropdown.classList.remove("is-open");
            dropdown
              .querySelector(".header-menu-trigger")
              ?.setAttribute("aria-expanded", "false");
          });
        });
      });
    });

    document.addEventListener("click", () => {
      dropdowns.forEach((dropdown) => {
        dropdown.classList.remove("is-open");
        dropdown
          .querySelector(".header-menu-trigger")
          ?.setAttribute("aria-expanded", "false");
      });
    });
  }

  initHeaderDropdowns();

  function initSlider(sliderSelector, trackSelector, cardSelector, visibleCards) {
    const slider = document.querySelector(sliderSelector);

    if (!slider) return;

    const track = slider.querySelector(trackSelector);
    const cards = Array.from(slider.querySelectorAll(cardSelector));
    const prevButton = slider.querySelector(".services-slider-arrow-prev");
    const nextButton = slider.querySelector(".services-slider-arrow-next");

    if (!track || !cards.length || !prevButton || !nextButton) return;

    let currentIndex = 0;

    function getVisibleCards() {
      return typeof visibleCards === "function" ? visibleCards() : visibleCards;
    }

    function getGap() {
      const trackStyles = window.getComputedStyle(track);
      return parseFloat(trackStyles.gap) || 0;
    }

    function getStep() {
      const cardWidth = cards[0].getBoundingClientRect().width;
      return cardWidth + getGap();
    }

    function getMaxIndex() {
      return Math.max(cards.length - getVisibleCards(), 0);
    }

    function updateSlider() {
      const maxIndex = getMaxIndex();

      if (currentIndex > maxIndex) {
        currentIndex = maxIndex;
      }

      track.style.transform = `translateX(-${currentIndex * getStep()}px)`;

      prevButton.disabled = currentIndex === 0;
      nextButton.disabled = currentIndex === maxIndex;
    }

    nextButton.addEventListener("click", () => {
      if (currentIndex < getMaxIndex()) {
        currentIndex += 1;
        updateSlider();
      }
    });

    prevButton.addEventListener("click", () => {
      if (currentIndex > 0) {
        currentIndex -= 1;
        updateSlider();
      }
    });

    window.addEventListener("resize", updateSlider);

    updateSlider();
  }

  function getServicesVisibleCards(sliderWindow, gap) {
    const windowWidth = sliderWindow.getBoundingClientRect().width;

    if (window.innerWidth > 1400) {
      return 4;
    }

    const minCardWidth = 255;
    const possibleCards = Math.floor((windowWidth + gap) / (minCardWidth + gap));

    return Math.max(1, possibleCards);
  }

  function updateServicesCardWidth(sliderWindow, track) {
    const styles = window.getComputedStyle(track);
    const gap = parseFloat(styles.gap) || 0;
    const visibleCards = getServicesVisibleCards(sliderWindow, gap);

    if (window.innerWidth <= 1400) {
      const windowWidth = sliderWindow.getBoundingClientRect().width;
      const cardWidth = (windowWidth - gap * (visibleCards - 1)) / visibleCards;
      track.style.setProperty("--services-card-width", `${cardWidth}px`);
    } else {
      track.style.removeProperty("--services-card-width");
    }

    return visibleCards;
  }

  function initServicesSlider() {
    const slider = document.querySelector(".services-slider");
    if (!slider) return;

    const sliderWindow = slider.querySelector(".services-slider-window");
    const track = slider.querySelector(".services-overview-cards");
    const cards = Array.from(slider.querySelectorAll(".services-overview-card"));
    const prevButton = slider.querySelector(".services-slider-arrow-prev");
    const nextButton = slider.querySelector(".services-slider-arrow-next");

    if (!sliderWindow || !track || !cards.length || !prevButton || !nextButton) return;

    let currentIndex = 0;
    let visibleCards = 1;

    function getGap() {
      const styles = window.getComputedStyle(track);
      return parseFloat(styles.gap) || 0;
    }

    function updateSizes() {
      visibleCards = updateServicesCardWidth(sliderWindow, track);
    }

    function getStep() {
      const cardWidth = cards[0].getBoundingClientRect().width;
      return cardWidth + getGap();
    }

    function getMaxIndex() {
      return Math.max(cards.length - visibleCards, 0);
    }

    function updateSlider() {
      updateSizes();

      const maxIndex = getMaxIndex();

      if (currentIndex > maxIndex) {
        currentIndex = maxIndex;
      }

      track.style.transform = `translateX(-${currentIndex * getStep()}px)`;

      prevButton.disabled = currentIndex === 0;
      nextButton.disabled = currentIndex === maxIndex;
    }

    nextButton.addEventListener("click", () => {
      if (currentIndex < getMaxIndex()) {
        currentIndex += 1;
        updateSlider();
      }
    });

    prevButton.addEventListener("click", () => {
      if (currentIndex > 0) {
        currentIndex -= 1;
        updateSlider();
      }
    });

    window.addEventListener("resize", updateSlider);

    updateSlider();
  }

  initServicesSlider();

  function getCasesVisibleCards(sliderWindow, gap) {
    const windowWidth = sliderWindow.getBoundingClientRect().width;

    if (window.innerWidth > 1400) {
      return 3;
    }

    const minCardWidth = 300;
    const possibleCards = Math.floor((windowWidth + gap) / (minCardWidth + gap));

    return Math.max(1, possibleCards);
  }

  function updateCasesCardWidth(sliderWindow, track) {
    const styles = window.getComputedStyle(track);
    const gap = parseFloat(styles.gap) || 0;

    const visibleCards = getCasesVisibleCards(sliderWindow, gap);

    // Desktop > 1400px — не трогаем (оставляем CSS-раскладку 3 карточки)
    if (window.innerWidth > 1400) {
      track.style.removeProperty("--cases-card-width");
      return visibleCards;
    }

    const windowWidth = sliderWindow.getBoundingClientRect().width;
    const cardWidth = (windowWidth - gap * (visibleCards - 1)) / visibleCards;

    track.style.setProperty("--cases-card-width", `${cardWidth}px`);

    return visibleCards;
  }

  function initCasesSliderAdaptive() {
    const slider = document.querySelector(".cases-slider");
    if (!slider) return;

    const sliderWindow = slider.querySelector(".cases-slider-window");
    const track = slider.querySelector(".cases");
    const cards = Array.from(slider.querySelectorAll(".case"));
    const prevButton = slider.querySelector(".services-slider-arrow-prev");
    const nextButton = slider.querySelector(".services-slider-arrow-next");

    if (!sliderWindow || !track || !cards.length || !prevButton || !nextButton) return;

    let currentIndex = 0;
    let visibleCards = 1;

    function getGap() {
      const styles = window.getComputedStyle(track);
      return parseFloat(styles.gap) || 0;
    }

    function updateSizes() {
      visibleCards = updateCasesCardWidth(sliderWindow, track);
    }

    function getStep() {
      const cardWidth = cards[0].getBoundingClientRect().width;
      return cardWidth + getGap();
    }

    function getMaxIndex() {
      return Math.max(cards.length - visibleCards, 0);
    }

    function updateSlider() {
      updateSizes();

      const maxIndex = getMaxIndex();

      if (currentIndex > maxIndex) {
        currentIndex = maxIndex;
      }

      track.style.transform = `translateX(-${currentIndex * getStep()}px)`;

      prevButton.disabled = currentIndex === 0;
      nextButton.disabled = currentIndex === maxIndex;
    }

    nextButton.addEventListener("click", () => {
      if (currentIndex < getMaxIndex()) {
        currentIndex += 1;
        updateSlider();
      }
    });

    prevButton.addEventListener("click", () => {
      if (currentIndex > 0) {
        currentIndex -= 1;
        updateSlider();
      }
    });

    window.addEventListener("resize", updateSlider);

    updateSlider();
  }

  initCasesSliderAdaptive();

  function initDiagnosticsMore() {
    const diagnosticsInfo = document.querySelector(".diagnostics-info");
    const diagnosticsMore = document.querySelector(".diagnostics-more");

    if (!diagnosticsInfo || !diagnosticsMore) return;

    diagnosticsMore.addEventListener("click", () => {
      const isOpen = diagnosticsInfo.classList.toggle("is-open");

      diagnosticsMore.textContent = isOpen ? "Скрыть" : "Показать больше";
      diagnosticsMore.setAttribute("aria-expanded", String(isOpen));
    });
  }

  initDiagnosticsMore();

  function initReviewsSlider() {
    const slider = document.querySelector(".reviews-sliders");

    if (!slider) return;

    const track = slider.querySelector(".reviews");
    const reviews = Array.from(slider.querySelectorAll(".review"));
    const prevButton = slider.querySelector(".reviews-slider-arrow-prev");
    const nextButton = slider.querySelector(".reviews-slider-arrow-next");

    if (!track || !reviews.length || !prevButton || !nextButton) return;

    const reviewsData = reviews.map((review) => review.innerHTML);

    let currentIndex = 0;
    let visibleCards = 1;
    let isDesktopMode = null;
    let isAnimating = false;

    function getIndex(index) {
      return (index + reviewsData.length) % reviewsData.length;
    }

    function clearReviewStates() {
      reviews.forEach((review) => {
        review.classList.remove(
          "is-prev-far",
          "is-prev",
          "is-active",
          "is-next",
          "is-next-far"
        );

        review.style.display = "";
        review.style.transform = "";
      });

      track.classList.remove("is-changing");
      track.style.transform = "";
    }

    function initDesktopReviews() {
      clearReviewStates();

      const visibleSlots = reviews.slice(0, 5);

      reviews.slice(5).forEach((review) => {
        review.style.display = "none";
      });

      const positionClasses = [
        "is-prev-far",
        "is-prev",
        "is-active",
        "is-next",
        "is-next-far",
      ];

      const positionIndexes = [-2, -1, 0, 1, 2];

      function setSlotsClasses() {
        visibleSlots.forEach((slot, index) => {
          slot.className = `review ${positionClasses[index]}`;
        });
      }

      function fillSlots() {
        visibleSlots.forEach((slot, index) => {
          const reviewIndex = getIndex(currentIndex + positionIndexes[index]);
          slot.innerHTML = reviewsData[reviewIndex];
        });
      }

      function changeSlide(newIndex) {
        if (isAnimating) return;

        isAnimating = true;
        track.classList.add("is-changing");

        setTimeout(() => {
          currentIndex = getIndex(newIndex);
          fillSlots();

          track.classList.remove("is-changing");

          setTimeout(() => {
            isAnimating = false;
          }, 300);
        }, 250);
      }

      prevButton.onclick = () => changeSlide(currentIndex - 1);
      nextButton.onclick = () => changeSlide(currentIndex + 1);

      setSlotsClasses();
      fillSlots();

      prevButton.disabled = false;
      nextButton.disabled = false;
    }

    function getGap() {
      const styles = window.getComputedStyle(track);
      return parseFloat(styles.gap) || 0;
    }

    function getAdaptiveVisibleCards(gap) {
      const sliderWidth = slider.getBoundingClientRect().width;
      const minCardWidth = 290;
      const possibleCards = Math.floor((sliderWidth + gap) / (minCardWidth + gap));

      return Math.max(1, possibleCards);
    }

    function updateAdaptiveSizes() {
      const gap = getGap();

      visibleCards = getAdaptiveVisibleCards(gap);

      const sliderWidth = slider.getBoundingClientRect().width;
      const cardWidth = (sliderWidth - gap * (visibleCards - 1)) / visibleCards;

      track.style.setProperty("--reviews-card-width", `${cardWidth}px`);
    }

    function getAdaptiveStep() {
      const cardWidth = reviews[0].getBoundingClientRect().width;
      return cardWidth + getGap();
    }

    function getAdaptiveMaxIndex() {
      return Math.max(reviews.length - visibleCards, 0);
    }

    function updateAdaptiveSlider() {
      updateAdaptiveSizes();

      const maxIndex = getAdaptiveMaxIndex();

      if (currentIndex > maxIndex) {
        currentIndex = maxIndex;
      }

      track.style.transform = `translateX(-${currentIndex * getAdaptiveStep()}px)`;

      prevButton.disabled = currentIndex === 0;
      nextButton.disabled = currentIndex === maxIndex;
    }

    function initAdaptiveReviews() {
      clearReviewStates();

      reviews.forEach((review, index) => {
        review.innerHTML = reviewsData[index];
        review.style.display = "";
      });

      prevButton.onclick = () => {
        if (currentIndex > 0) {
          currentIndex -= 1;
          updateAdaptiveSlider();
        }
      };

      nextButton.onclick = () => {
        if (currentIndex < getAdaptiveMaxIndex()) {
          currentIndex += 1;
          updateAdaptiveSlider();
        }
      };

      updateAdaptiveSlider();
    }

    function initMode() {
      const shouldUseDesktop = window.innerWidth > 1400;

      if (isDesktopMode === shouldUseDesktop) {
        if (!shouldUseDesktop) {
          updateAdaptiveSlider();
        }

        return;
      }

      isDesktopMode = shouldUseDesktop;
      currentIndex = 0;

      if (shouldUseDesktop) {
        track.style.removeProperty("--reviews-card-width");
        initDesktopReviews();
      } else {
        initAdaptiveReviews();
      }
    }

    window.addEventListener("resize", initMode);

    initMode();
  }
  
    initReviewsSlider();

  function initScrollReveal() {
    const revealSelectors = [
      ".hero",
      ".courses .course",
      ".system-transition",
      ".services-overview",
      ".fon.diagnostics",
      ".auto-section",
      ".cases-company",
      ".reviews-company",
      ".application-form",
      ".footer",
    ];

    const elements = document.querySelectorAll(revealSelectors.join(", "));

    elements.forEach((element) => {
      element.classList.add("scroll-reveal");

      if (element.classList.contains("course")) {
        const courseIndex = Array.from(
          element.parentElement?.querySelectorAll(".course") || []
        ).indexOf(element);

        element.style.setProperty(
          "--reveal-delay",
          `${Math.max(courseIndex, 0) * 0.12}s`
        );
      }
    });

    if (!elements.length) return;

    const isInViewport = (element) => {
      const rect = element.getBoundingClientRect();
      return rect.top < window.innerHeight * 0.94 && rect.bottom > 0;
    };

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;

          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        });
      },
      {
        threshold: 0.12,
        rootMargin: "0px 0px -6% 0px",
      }
    );

    elements.forEach((element) => {
      if (isInViewport(element)) {
        element.classList.add("is-visible");
        return;
      }

      observer.observe(element);
    });
  }

  initScrollReveal();

  function initCookieBanner() {
    const banner = document.getElementById("cookieBanner");
    const checkbox = document.getElementById("cookieConsent");
    const acceptButton = document.getElementById("acceptCookies");

    if (!banner || !checkbox || !acceptButton) return;

    const showBanner = () => banner.classList.add("show");
    const hideBanner = () => banner.classList.remove("show");

    if (!localStorage.getItem("cookieConsent")) {
      showBanner();
    }

    acceptButton.addEventListener("click", () => {
      if (!checkbox.checked) {
        alert(
          "Пожалуйста, подтвердите согласие на обработку персональных данных, установив галочку."
        );
        return;
      }

      localStorage.setItem("cookieConsent", "accepted");
      localStorage.setItem("cookieConsentDate", new Date().toISOString());
      hideBanner();
    });
  }

  initCookieBanner();

  function handlePhoneInput(event) {
    const input = event.target;
    let value = input.value.replace(/\D/g, "");

    if (value.startsWith("8")) {
      value = "7" + value.slice(1);
    }

    if (!value.startsWith("7")) {
      value = "7" + value;
    }

    if (value.length > 11) {
      value = value.slice(0, 11);
    }

    let formattedValue = "+7";
    if (value.length > 1) {
      formattedValue += " (" + value.slice(1, 4);
      if (value.length > 4) {
        formattedValue += ") " + value.slice(4, 7);
        if (value.length > 7) {
          formattedValue += "-" + value.slice(7, 9);
          if (value.length > 9) {
            formattedValue += "-" + value.slice(9, 11);
          }
        }
      }
    }

    input.value = formattedValue;
  }

  function bindPhoneInput(input) {
    if (!input) return;

    input.addEventListener("focus", () => {
      if (input.value === "" || input.value === "+7") {
        input.value = "+7";
      }
    });

    input.addEventListener("input", handlePhoneInput);
    input.addEventListener("paste", (event) => {
      event.preventDefault();
      const pastedText = (event.clipboardData || window.clipboardData).getData("text");
      input.value = pastedText;
      handlePhoneInput({ target: input });
    });
  }

  function initApplicationForm() {
    bindPhoneInput(document.getElementById("application-form-phone"));

    document.querySelectorAll('form[action$="send.php"]').forEach((form) => {
      let pageInput = form.querySelector('input[name="page"]');
      if (!pageInput) {
        pageInput = document.createElement("input");
        pageInput.type = "hidden";
        pageInput.name = "page";
        form.appendChild(pageInput);
      }
      pageInput.value = window.location.href;
    });
  }

  function initLeadGoals() {
    const COUNTER_ID = 108200710;
    const GOAL_NAME = "lead";
    const SUBMIT_DELAY_MS = 300;
    const submitting = new WeakSet();

    document.querySelectorAll('form[action$="send.php"]').forEach((form) => {
      if (form.dataset.ymLeadBound === "1") return;
      form.dataset.ymLeadBound = "1";

      form.addEventListener("submit", (event) => {
        if (submitting.has(form)) return;

        event.preventDefault();
        submitting.add(form);

        let submitted = false;
        const submitNow = () => {
          if (submitted) return;
          submitted = true;
          form.submit();
        };

        try {
          if (typeof window.ym === "function") {
            window.ym(COUNTER_ID, "reachGoal", GOAL_NAME);
          }
        } catch (e) {
          // noop
        }

        setTimeout(submitNow, SUBMIT_DELAY_MS);
      });
    });
  }

  initApplicationForm();
  initLeadGoals();
});