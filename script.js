"use strict";

(() => {
  const storageKey = "privychki.habits.v1";
  const form = document.querySelector("#habit-form");
  const input = document.querySelector("#habit-name");
  const nameError = document.querySelector("#name-error");
  const storageError = document.querySelector("#storage-error");
  const list = document.querySelector("#habit-list");
  const summary = document.querySelector("#summary");
  const empty = document.querySelector("#empty");
  const todayLabel = document.querySelector("#today");
  let habits = [];
  let displayedDate = "";
  let midnightTimer;

  function localDate(date = new Date()) {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  }

  function showStorageError(message) {
    storageError.textContent = message;
    storageError.hidden = false;
  }

  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) || "[]");
    if (!Array.isArray(saved) || !saved.every(habit =>
      habit && typeof habit.id === "string" && typeof habit.name === "string" &&
      habit.name.trim() && Array.isArray(habit.dates) &&
      habit.dates.every(date => typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date))
    ) || new Set(saved.map(habit => habit.id)).size !== saved.length) {
      throw new Error("Invalid saved habits");
    }
    habits = saved;
  } catch {
    showStorageError("Не удалось прочитать привычки. Обновите страницу или проверьте доступ к хранилищу браузера.");
  }

  function save(nextHabits) {
    try {
      localStorage.setItem(storageKey, JSON.stringify(nextHabits));
      habits = nextHabits;
      storageError.hidden = true;
      return true;
    } catch {
      showStorageError("Не удалось сохранить изменения. Разрешите хранение данных в браузере и попробуйте ещё раз.");
      return false;
    }
  }

  function render() {
    const now = new Date();
    displayedDate = localDate(now);
    todayLabel.textContent = now.toLocaleDateString("ru-RU", { day: "numeric", month: "long", year: "numeric" });
    const completed = habits.filter(habit => habit.dates.includes(displayedDate)).length;
    summary.textContent = `Выполнено сегодня: ${completed} из ${habits.length}`;
    empty.hidden = habits.length > 0;
    list.replaceChildren();

    habits.forEach(habit => {
      const done = habit.dates.includes(displayedDate);
      const item = document.createElement("li");
      item.className = done ? "habit done" : "habit";
      const name = document.createElement("span");
      name.className = "habit-name";
      name.textContent = habit.name;
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = done ? "Выполнено сегодня" : "Выполнить";
      button.disabled = done;
      button.setAttribute("aria-label", `${button.textContent}: ${habit.name}`);
      button.addEventListener("click", () => {
        const date = localDate();
        const current = habits.find(entry => entry.id === habit.id);
        if (!current || current.dates.includes(date)) return;
        const next = habits.map(entry => entry.id === habit.id
          ? { ...entry, dates: [...entry.dates, date] }
          : entry);
        if (save(next)) {
          render();
          // Keep keyboard focus in the list after replacing its contents.
          const nextButton = [...list.querySelectorAll("button")].find(entry => !entry.disabled);
          if (nextButton) nextButton.focus();
          else { summary.tabIndex = -1; summary.focus(); }
        }
      });
      item.append(name, button);
      list.append(item);
    });
    scheduleMidnight();
  }

  function scheduleMidnight() {
    clearTimeout(midnightTimer);
    const now = new Date();
    const nextDay = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    midnightTimer = setTimeout(render, Math.max(1, nextDay - now));
  }

  function refreshDay() {
    if (localDate() !== displayedDate) render();
    else scheduleMidnight();
  }

  form.addEventListener("submit", event => {
    event.preventDefault();
    refreshDay();
    const name = input.value.trim();
    if (!name) {
      nameError.textContent = "Введите название привычки";
      nameError.hidden = false;
      input.setAttribute("aria-invalid", "true");
      input.focus();
      return;
    }
    let id;
    do { id = `${Date.now()}-${Math.random().toString(36).slice(2)}`; }
    while (habits.some(habit => habit.id === id));
    if (save([...habits, { id, name, dates: [] }])) {
      input.value = "";
      nameError.hidden = true;
      input.removeAttribute("aria-invalid");
      render();
      input.focus();
    }
  });

  input.addEventListener("input", () => {
    nameError.hidden = true;
    input.removeAttribute("aria-invalid");
  });
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) refreshDay();
  });
  window.addEventListener("focus", refreshDay);
  window.addEventListener("pageshow", refreshDay);
  render();
})();
