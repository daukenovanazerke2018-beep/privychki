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
  const periodButtons = [...document.querySelectorAll("[data-days]")];
  const dateInput = document.querySelector("#history-date");
  const dateError = document.querySelector("#date-error");
  const rangeLabel = document.querySelector("#date-range");
  const listTitle = document.querySelector("#list-title");
  const noRecords = document.querySelector("#no-records");
  const deleteDialog = document.querySelector("#delete-dialog");
  let days = 1;
  let selectedDate = "";
  let pendingDeleteId = null;
  let deleteOpenerId = null;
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

  function save(nextHabits, errorMessage = "Не удалось сохранить изменения. Разрешите хранение данных в браузере и попробуйте ещё раз.") {
    try {
      localStorage.setItem(storageKey, JSON.stringify(nextHabits));
      habits = nextHabits;
      storageError.hidden = true;
      return true;
    } catch {
      showStorageError(errorMessage);
      return false;
    }
  }

  function formatDate(key) {
    return key.split("-").reverse().join(".");
  }

  function validDate(key) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(key) || key < "0001-01-01") return false;
    const date = new Date(`${key}T12:00:00`);
    return !Number.isNaN(date.getTime()) && localDate(date) === key;
  }

  function focusAfterRender(id) {
    const item = [...list.children].find(entry => entry.dataset.id === id);
    const target = item?.querySelector(".delete-button") || list.querySelector(".delete-button") || input;
    target.focus();
  }

  function openDelete(habit) {
    if (deleteDialog.open) return;
    pendingDeleteId = habit.id;
    deleteOpenerId = habit.id;
    document.querySelector("#delete-name").textContent = habit.name;
    deleteDialog.showModal();
  }

  function cancelDelete() {
    pendingDeleteId = null;
    deleteDialog.close();
    focusAfterRender(deleteOpenerId);
  }

  document.querySelector("#cancel-delete").addEventListener("click", cancelDelete);
  deleteDialog.addEventListener("cancel", event => {
    event.preventDefault();
    cancelDelete();
  });
  deleteDialog.addEventListener("close", () => {
    if (deleteDialog.open) return;
    pendingDeleteId = null;
    focusAfterRender(deleteOpenerId);
  });
  document.querySelector("#confirm-delete").addEventListener("click", () => {
    if (!deleteDialog.open || pendingDeleteId === null) return;
    const id = pendingDeleteId;
    pendingDeleteId = null;
    if (habits.some(habit => habit.id === id)) {
      const next = habits.filter(habit => habit.id !== id);
      if (save(next, "Не удалось удалить привычку. Попробуйте ещё раз")) render();
    }
    deleteDialog.close();
    focusAfterRender(deleteOpenerId);
  });

  function render() {
    const now = new Date();
    displayedDate = localDate(now);
    todayLabel.textContent = now.toLocaleDateString("ru-RU", { day: "numeric", month: "long", year: "numeric" });
    dateInput.max = displayedDate;
    const isToday = days === 1 && !selectedDate;
    const isPeriod = days > 1 && !selectedDate;
    if (dateError.hidden) dateInput.value = selectedDate;
    const end = selectedDate || displayedDate;
    const startDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    startDay.setDate(startDay.getDate() - (days - 1));
    const start = selectedDate || localDate(startDay);
    const datesFor = habit => [...new Set(habit.dates)]
      .filter(date => date >= start && date <= end).sort().reverse();
    const completed = habits.reduce((total, habit) => total + datesFor(habit).length, 0);
    summary.textContent = isToday ? `Выполнено сегодня: ${completed} из ${habits.length}`
      : isPeriod ? `Выполнений за период: ${completed}`
        : `Выполнено за ${formatDate(end)}: ${completed} из ${habits.length}`;
    listTitle.textContent = isToday ? "Сегодня" : "История";
    rangeLabel.textContent = isPeriod ? `${formatDate(start)} — ${formatDate(end)}` : formatDate(end);
    periodButtons.forEach(button => {
      button.setAttribute("aria-pressed", String(!selectedDate && Number(button.dataset.days) === days));
    });
    empty.hidden = habits.length > 0;
    noRecords.hidden = isToday || habits.length === 0 || completed > 0;
    list.replaceChildren();

    habits.forEach(habit => {
      const dates = datesFor(habit);
      const done = !isPeriod && dates.length > 0;
      const item = document.createElement("li");
      item.className = done ? "habit done" : "habit";
      item.dataset.id = habit.id;
      const content = document.createElement("div");
      content.className = "habit-content";
      const name = document.createElement("span");
      name.className = "habit-name";
      name.textContent = habit.name;
      content.append(name);
      if (!isToday) {
        const status = document.createElement("p");
        status.className = "habit-status";
        status.textContent = isPeriod
          ? (dates.length ? `Выполнений: ${dates.length}` : "Нет отметок")
          : (done ? "Выполнено" : "Нет отметки");
        content.append(status);
        if (isPeriod && dates.length) {
          const dateList = document.createElement("ul");
          dateList.className = "history-dates";
          dateList.setAttribute("aria-label", "Даты выполнения");
          dates.forEach(date => {
            const entry = document.createElement("li");
            const time = document.createElement("time");
            time.dateTime = date;
            time.textContent = formatDate(date);
            entry.append(time);
            dateList.append(entry);
          });
          content.append(dateList);
        }
      }
      const actions = document.createElement("div");
      actions.className = "habit-actions";
      if (isToday) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "complete-button";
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
            const nextButton = list.querySelector(".complete-button:not(:disabled)");
            if (nextButton) nextButton.focus();
            else { summary.tabIndex = -1; summary.focus(); }
          }
        });
        actions.append(button);
      }
      const deleteButton = document.createElement("button");
      deleteButton.type = "button";
      deleteButton.className = "delete-button";
      deleteButton.textContent = "Удалить";
      deleteButton.setAttribute("aria-label", `Удалить: ${habit.name}`);
      deleteButton.addEventListener("click", () => openDelete(habit));
      actions.append(deleteButton);
      item.append(content, actions);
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

  periodButtons.forEach(button => button.addEventListener("click", () => {
    days = Number(button.dataset.days);
    selectedDate = "";
    dateInput.value = "";
    dateError.hidden = true;
    dateInput.removeAttribute("aria-invalid");
    render();
  }));

  dateInput.addEventListener("change", () => {
    const value = dateInput.value;
    refreshDay();
    if (!validDate(value) || value > localDate()) {
      dateError.textContent = "Выберите дату не позднее сегодня";
      dateError.hidden = false;
      dateInput.setAttribute("aria-invalid", "true");
      return;
    }
    selectedDate = value === localDate() ? "" : value;
    days = 1;
    dateError.hidden = true;
    dateInput.removeAttribute("aria-invalid");
    render();
  });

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
