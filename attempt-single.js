(function () {
  "use strict";

  const data = window.QUIZ_DATA;
  if (!data || !Array.isArray(data.questions) || data.questions.length === 0) {
    return;
  }

  let TIME_LIMIT_SECONDS = Number(data.timeLimitSeconds) > 0 ? Number(data.timeLimitSeconds) : 300;
  try {
    const savedMins = Number(localStorage.getItem("seo_timer_minutes"));
    if (Number.isFinite(savedMins) && savedMins >= 1) {
      TIME_LIMIT_SECONDS = Math.round(savedMins * 60);
    }
  } catch (_err) {
    // Ignore
  }

  try {
    localStorage.removeItem("seo_quiz_state_" + (data.cmid || "default"));
  } catch (_err) {
    // Ignore
  }

  const defaultState = () => ({
    answers: {},
    flags: {},
    currentIndex: 0,
    view: "attempt", // "attempt" | "summary" | "review"
    startedAt: Date.now(),
    timerHidden: false
  });

  function saveState() {
    // Попытка не сохраняется между перезагрузками страницы
  }

  let state = defaultState();

  const brandTextEl = document.getElementById("brandText");
  const courseTitleEl = document.getElementById("courseTitle");
  const quizTitleEl = document.getElementById("quizTitle");
  const quizMainEl = document.getElementById("quizMain");
  const navButtonsEl = document.getElementById("quizNavButtons");
  const finishNavBtn = document.getElementById("finishAttemptNavBtn");
  const timerWrapperEl = document.getElementById("quizTimerWrapper");
  const timerBoxEl = document.getElementById("quizTimerBox");
  const timeLeftEl = document.getElementById("quizTimeLeft");
  const timerToggleEl = document.getElementById("quizTimerToggle");

  const effectiveQuizTitle = (quizTitleEl && quizTitleEl.textContent.trim()) || data.quizTitle;
  document.title = `${effectiveQuizTitle} | ${data.brandText}`;
  if (brandTextEl) brandTextEl.textContent = data.brandText;
  if (courseTitleEl && !courseTitleEl.textContent.trim()) {
    courseTitleEl.textContent = data.courseTitle;
  }
  if (quizTitleEl && !quizTitleEl.textContent.trim()) {
    quizTitleEl.textContent = data.quizTitle;
  }

  function formatDuration(totalSeconds) {
    const clamped = Math.max(0, Math.floor(totalSeconds));
    const hours = Math.floor(clamped / 3600);
    const minutes = Math.floor((clamped % 3600) / 60);
    const seconds = clamped % 60;
    const mm = String(minutes).padStart(2, "0");
    const ss = String(seconds).padStart(2, "0");
    return `${hours}:${mm}:${ss}`;
  }

  function getRemainingSeconds() {
    const elapsed = Math.floor((Date.now() - state.startedAt) / 1000);
    return Math.max(0, TIME_LIMIT_SECONDS - elapsed);
  }

  function syncTimerUi() {
    if (!timerWrapperEl || !timerBoxEl || !timeLeftEl || !timerToggleEl) return;

    if (state.view === "review") {
      timerWrapperEl.hidden = true;
      return;
    }

    timerWrapperEl.hidden = false;
    timerBoxEl.hidden = state.timerHidden;
    timerToggleEl.textContent = state.timerHidden ? "Показать" : "Скрыть";

    const remaining = getRemainingSeconds();
    timeLeftEl.textContent = formatDuration(remaining);
    timerBoxEl.classList.toggle("timer-warning", remaining <= 60);

    if (remaining <= 0) {
      state.view = "review";
      saveState();
      render();
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  if (timerToggleEl) {
    timerToggleEl.addEventListener("click", () => {
      state.timerHidden = !state.timerHidden;
      saveState();
      syncTimerUi();
    });
  }

  setInterval(() => {
    if (state.view !== "review") {
      syncTimerUi();
    }
  }, 500);

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function flagSvg(flagged) {
    if (flagged) {
      return `<svg class="flag-icon" viewBox="0 0 16 16" aria-hidden="true">
        <path d="M2.5 1.5v13" stroke="#d90000" stroke-width="1.4" stroke-linecap="round"/>
        <path d="M3 2h9.5c-1.1 1.3-1.4 2.3-1.4 3.4 0 1.1.3 2.1 1.4 3.4H3V2z" fill="#d90000" stroke="#d90000" stroke-width="1.1" stroke-linejoin="round"/>
      </svg>`;
    }
    return `<svg class="flag-icon" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M2.5 1.5v13" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>
      <path d="M3 2h9.5c-1.1 1.3-1.4 2.3-1.4 3.4 0 1.1.3 2.1 1.4 3.4H3V2z" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/>
    </svg>`;
  }

  function renderSidebar() {
    navButtonsEl.innerHTML = "";

    data.questions.forEach((q, idx) => {
      const answered = state.answers[q.id] !== undefined && state.answers[q.id] !== null;
      const flagged = Boolean(state.flags[q.id]);

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "qnbutton";
      btn.dataset.qid = String(q.id);
      btn.title = `Вопрос ${idx + 1}`;

      if (state.view === "attempt" && idx === state.currentIndex) {
        btn.classList.add("thispage");
      }

      if (state.view === "review" && answered && typeof q.correctIndex === "number") {
        btn.classList.add(state.answers[q.id] === q.correctIndex ? "correct" : "incorrect");
      } else if (answered) {
        btn.classList.add("answered");
      }

      if (flagged) {
        btn.classList.add("flagged");
      }

      btn.innerHTML = `<span class="thispageholder">${idx + 1}</span>`;

      btn.addEventListener("click", () => {
        if (state.view === "review") {
          const target = document.getElementById(`question-${q.id}`);
          if (target) {
            target.scrollIntoView({ behavior: "smooth", block: "start" });
          }
          return;
        }
        state.currentIndex = idx;
        state.view = "attempt";
        saveState();
        render();
        window.scrollTo({ top: 0, behavior: "smooth" });
      });

      navButtonsEl.appendChild(btn);
    });

    if (state.view === "attempt") {
      finishNavBtn.textContent = "Закончить попытку...";
    } else if (state.view === "summary") {
      finishNavBtn.textContent = "Вернуться к попытке";
    } else {
      finishNavBtn.textContent = "Пройти заново";
    }
  }

  function buildQuestionCard(q, idx, isReview) {
    const selected = state.answers[q.id];
    const hasAnswer = selected !== undefined && selected !== null;
    const flagged = Boolean(state.flags[q.id]);
    const isCorrect = isReview && typeof q.correctIndex === "number" && selected === q.correctIndex;

    const queEl = document.createElement("article");
    queEl.className = "que multichoice";
    if (isReview) {
      queEl.classList.add(isCorrect ? "review-correct" : "review-incorrect");
    }
    queEl.id = `question-${q.id}`;

    let stateLabel = "Пока нет ответа";
    let gradeLabel = `Балл: ${escapeHtml(q.grade || "1,0")}`;
    if (isReview) {
      stateLabel = isCorrect ? "Верно" : "Неверно";
      gradeLabel = `Баллов: ${isCorrect ? "1,0" : "0,0"} из ${escapeHtml(q.grade || "1,0")}`;
    }

    const optionsHtml = q.options
      .map((optText, optIdx) => {
        const inputId = `q_${q.id}_opt_${optIdx}`;
        const checked = selected === optIdx ? "checked" : "";
        const disabled = isReview ? "disabled" : "";
        const rowClass = optIdx % 2 === 0 ? "r0" : "r1";
        return `
          <label class="${rowClass}" for="${inputId}">
            <input type="radio" name="q_${q.id}" id="${inputId}" value="${optIdx}" ${checked} ${disabled}>
            <span>${escapeHtml(optText)}</span>
          </label>
        `;
      })
      .join("");

    let reviewFeedbackHtml = "";
    if (isReview && typeof q.correctIndex === "number") {
      const correctText = q.options[q.correctIndex] || "";
      reviewFeedbackHtml = isCorrect
        ? `<div class="feedback-badge correct">Ваш ответ верный.</div>`
        : `<div class="feedback-badge incorrect">Ваш ответ неверный. Правильный ответ: <strong>${escapeHtml(correctText)}</strong></div>`;
    }

    queEl.innerHTML = `
      <div class="info">
        <h3 class="no">Вопрос <span class="qno">${idx + 1}</span></h3>
        <div class="state">${stateLabel}</div>
        <div class="grade">${gradeLabel}</div>
        <div class="questionflag">
          <button type="button" class="flag-btn ${flagged ? "flagged" : ""}" data-flag-qid="${q.id}" ${isReview ? "disabled" : ""}>
            ${flagSvg(flagged)}
            <span>${flagged ? "Снять отметку" : "Отметить вопрос"}</span>
          </button>
        </div>
      </div>
      <div class="content">
        <div class="formulation">
          <div class="qtext">${escapeHtml(q.text)}</div>
          <div class="answer" role="radiogroup" aria-label="Варианты ответа на вопрос ${idx + 1}">
            ${optionsHtml}
          </div>
          ${
            !isReview
              ? `<button type="button" class="clear-choice" data-clear-qid="${q.id}" ${hasAnswer ? "" : "hidden"}>Очистить мой выбор</button>`
              : ""
          }
          ${reviewFeedbackHtml}
        </div>
      </div>
    `;

    if (!isReview) {
      queEl.querySelectorAll(`input[name="q_${q.id}"]`).forEach((radio) => {
        radio.addEventListener("change", (e) => {
          state.answers[q.id] = Number(e.target.value);
          updateQuestionCard(queEl, q);
          renderSidebar();
        });
      });

      const clearBtn = queEl.querySelector(`[data-clear-qid="${q.id}"]`);
      if (clearBtn) {
        clearBtn.addEventListener("click", () => {
          delete state.answers[q.id];
          queEl.querySelectorAll(`input[name="q_${q.id}"]`).forEach((r) => {
            r.checked = false;
          });
          updateQuestionCard(queEl, q);
          renderSidebar();
        });
      }

      const flagBtn = queEl.querySelector(`[data-flag-qid="${q.id}"]`);
      if (flagBtn) {
        flagBtn.addEventListener("click", () => {
          state.flags[q.id] = !state.flags[q.id];
          updateQuestionCard(queEl, q);
          renderSidebar();
        });
      }
    }

    return queEl;
  }

  function renderQuestions(isReview) {
    quizMainEl.innerHTML = "";

    if (isReview) {
      let score = 0;
      const total = data.questions.length;
      data.questions.forEach((q) => {
        if (state.answers[q.id] === q.correctIndex) {
          score += 1;
        }
      });

      const banner = document.createElement("div");
      banner.className = "summary-box";
      banner.style.marginBottom = "20px";
      banner.innerHTML = `
        <h3 class="summary-title">Результат попытки</h3>
        <table class="generaltable" style="margin-bottom: 12px;">
          <tbody>
            <tr>
              <th style="width: 220px;">Состояние</th>
              <td>Завершено</td>
            </tr>
            <tr>
              <th>Баллы</th>
              <td>${score} из ${total} (${Math.round((score / total) * 100)}%)</td>
            </tr>
          </tbody>
        </table>
        <button type="button" class="btn-moodle btn-moodle-primary" id="restartQuizBtn">Начать новую попытку</button>
      `;
      quizMainEl.appendChild(banner);

      data.questions.forEach((q, idx) => {
        quizMainEl.appendChild(buildQuestionCard(q, idx, true));
      });

      const restartBtn = document.getElementById("restartQuizBtn");
      if (restartBtn) {
        restartBtn.addEventListener("click", resetAttempt);
      }
      return;
    }

    const idx = Math.max(0, Math.min(state.currentIndex, data.questions.length - 1));
    state.currentIndex = idx;
    const q = data.questions[idx];
    quizMainEl.appendChild(buildQuestionCard(q, idx, false));

    const hasPrev = idx > 0;
    const isLast = idx === data.questions.length - 1;

    const footerActions = document.createElement("div");
    footerActions.className = `submitbtns${hasPrev ? " single-nav-has-prev" : ""}`;

    if (hasPrev) {
      const prevBtn = document.createElement("button");
      prevBtn.type = "button";
      prevBtn.className = "btn-moodle btn-moodle-secondary";
      prevBtn.id = "prevPageBtn";
      prevBtn.textContent = "Предыдущая страница";
      prevBtn.addEventListener("click", () => {
        state.currentIndex = Math.max(0, state.currentIndex - 1);
        saveState();
        render();
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
      footerActions.appendChild(prevBtn);
    }

    const nextBtn = document.createElement("button");
    nextBtn.type = "button";
    nextBtn.className = "btn-moodle btn-moodle-primary";
    nextBtn.id = "nextPageBtn";
    nextBtn.textContent = isLast ? "Закончить попытку..." : "Следующая страница";
    nextBtn.addEventListener("click", () => {
      if (isLast) {
        state.view = "summary";
      } else {
        state.currentIndex = Math.min(data.questions.length - 1, state.currentIndex + 1);
      }
      saveState();
      render();
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
    footerActions.appendChild(nextBtn);

    quizMainEl.appendChild(footerActions);
  }

  function updateQuestionCard(queEl, q) {
    const hasAnswer = state.answers[q.id] !== undefined && state.answers[q.id] !== null;
    const flagged = Boolean(state.flags[q.id]);

    const clearBtn = queEl.querySelector(`[data-clear-qid="${q.id}"]`);
    if (clearBtn) {
      clearBtn.hidden = !hasAnswer;
    }

    const flagBtn = queEl.querySelector(`[data-flag-qid="${q.id}"]`);
    if (flagBtn) {
      flagBtn.classList.toggle("flagged", flagged);
      flagBtn.innerHTML = `
        ${flagSvg(flagged)}
        <span>${flagged ? "Снять отметку" : "Отметить вопрос"}</span>
      `;
    }
  }

  function renderSummary() {
    const rowsHtml = data.questions
      .map((q, idx) => {
        const answered = state.answers[q.id] !== undefined && state.answers[q.id] !== null;
        return `
          <tr>
            <td><a href="#question-${q.id}" class="summary-q-link" data-idx="${idx}">${idx + 1}</a></td>
            <td>${answered ? "Ответ сохранен" : "Пока нет ответа"}</td>
          </tr>
        `;
      })
      .join("");

    quizMainEl.innerHTML = `
      <div class="summary-box">
        <h3 class="summary-title">${escapeHtml(data.quizTitle)}: Итог попытки</h3>
        <table class="generaltable">
          <thead>
            <tr>
              <th style="width: 120px;">Вопрос</th>
              <th>Состояние</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml}
          </tbody>
        </table>
        <div class="summary-actions">
          <button type="button" class="btn-moodle btn-moodle-secondary" id="returnToAttemptBtn">Вернуться к попытке</button>
          <button type="button" class="btn-moodle btn-moodle-primary" id="submitAllBtn">Отправить все и завершить тест</button>
        </div>
      </div>
    `;

    quizMainEl.querySelectorAll(".summary-q-link").forEach((link) => {
      link.addEventListener("click", (e) => {
        e.preventDefault();
        const idx = Number(link.dataset.idx);
        state.view = "attempt";
        state.currentIndex = Number.isFinite(idx) ? idx : 0;
        saveState();
        render();
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
    });

    document.getElementById("returnToAttemptBtn").addEventListener("click", () => {
      state.view = "attempt";
      saveState();
      render();
    });

    document.getElementById("submitAllBtn").addEventListener("click", () => {
      state.view = "review";
      saveState();
      render();
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  }

  function resetAttempt() {
    state = defaultState();
    saveState();
    render();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function render() {
    syncTimerUi();
    renderSidebar();
    if (state.view === "summary") {
      renderSummary();
    } else if (state.view === "review") {
      renderQuestions(true);
    } else {
      renderQuestions(false);
    }
  }

  finishNavBtn.addEventListener("click", () => {
    if (state.view === "attempt") {
      state.view = "summary";
      saveState();
      render();
      window.scrollTo({ top: 0, behavior: "smooth" });
    } else if (state.view === "summary") {
      state.view = "attempt";
      saveState();
      render();
    } else {
      resetAttempt();
    }
  });

  render();
})();
