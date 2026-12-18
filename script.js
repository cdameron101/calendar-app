"use strict";

const STORAGE_KEY = "daymark-calendar-events";
const THEME_KEY = "daymark-calendar-theme";
const monthTitle = document.querySelector("#month-title");
const calendarGrid = document.querySelector("#calendar-grid");
const selectedDateHeading = document.querySelector("#selected-date");
const eventForm = document.querySelector("#event-form");
const eventTitleInput = document.querySelector("#event-title");
const eventTimeInput = document.querySelector("#event-time");
const eventList = document.querySelector("#event-list");
const eventCount = document.querySelector("#event-count");
const emptyState = document.querySelector("#empty-state");
const storageNotice = document.querySelector("#storage-notice");
const themeToggle = document.querySelector("#theme-toggle");
const themeToggleLabel = themeToggle.querySelector(".theme-toggle-label");
const today = new Date();
let displayedMonth = new Date(today.getFullYear(), today.getMonth(), 1);
let selectedDate = dateKey(today);
let eventsByDate = loadEvents();

function dateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function parseDateKey(key) {
  const [year, month, day] = key.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function loadEvents() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) {
      return {};
    }

    const parsed = JSON.parse(stored);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new Error("Saved calendar data has an unexpected format.");
    }
    return parsed;
  } catch (error) {
    storageNotice.hidden = false;
    storageNotice.textContent = `Saved events could not be loaded: ${error.message}`;
    return {};
  }
}

function saveEvents() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(eventsByDate));
    storageNotice.hidden = true;
    storageNotice.textContent = "";
    return true;
  } catch (error) {
    storageNotice.hidden = false;
    storageNotice.textContent = `Events could not be saved in this browser: ${error.message}`;
    return false;
  }
}

function renderCalendar() {
  monthTitle.textContent = displayedMonth.toLocaleDateString(undefined, {
    month: "long",
    year: "numeric"
  });

  calendarGrid.querySelectorAll(".day-cell").forEach((cell) => cell.remove());

  const firstOfMonth = new Date(displayedMonth.getFullYear(), displayedMonth.getMonth(), 1);
  const firstGridDate = new Date(firstOfMonth);
  const mondayOffset = (firstOfMonth.getDay() + 6) % 7;
  firstGridDate.setDate(firstGridDate.getDate() - mondayOffset);

  for (let index = 0; index < 42; index += 1) {
    const day = new Date(firstGridDate);
    day.setDate(firstGridDate.getDate() + index);
    const key = dateKey(day);
    const cell = document.createElement("button");
    cell.type = "button";
    cell.className = "day-cell";
    cell.setAttribute("role", "gridcell");
    cell.setAttribute("aria-label", day.toLocaleDateString(undefined, {
      weekday: "long",
      month: "long",
      day: "numeric",
      year: "numeric"
    }));
    cell.setAttribute("aria-pressed", String(key === selectedDate));

    if (day.getMonth() !== displayedMonth.getMonth()) {
      cell.classList.add("outside-month");
    }
    if (key === dateKey(today)) {
      cell.classList.add("is-today");
    }
    if (key === selectedDate) {
      cell.classList.add("is-selected");
    }

    const number = document.createElement("span");
    number.className = "day-number";
    number.textContent = String(day.getDate());
    cell.append(number);

    const dayEvents = eventsByDate[key] || [];
    if (dayEvents.length > 0) {
      const eventContainer = document.createElement("span");
      eventContainer.className = "day-events";
      eventContainer.setAttribute("aria-hidden", "true");
      dayEvents.slice(0, 2).forEach((event) => {
        const eventLabel = document.createElement("span");
        eventLabel.className = "day-event";
        if (event.time) {
          const time = document.createElement("span");
          time.className = "day-event-time";
          time.textContent = formatTime(event.time);
          eventLabel.append(time);
        }
        eventLabel.append(document.createTextNode(event.title));
        eventContainer.append(eventLabel);
      });
      if (dayEvents.length > 2) {
        const more = document.createElement("span");
        more.className = "day-event";
        more.textContent = `+${dayEvents.length - 2} more`;
        eventContainer.append(more);
      }
      cell.append(eventContainer);
    }

    cell.addEventListener("click", () => {
      selectedDate = key;
      displayedMonth = new Date(day.getFullYear(), day.getMonth(), 1);
      render();
    });
    calendarGrid.append(cell);
  }
}

function formatTime(value) {
  const [hours, minutes] = value.split(":").map(Number);
  const time = new Date();
  time.setHours(hours, minutes, 0, 0);
  return time.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}

function renderAgenda() {
  const date = parseDateKey(selectedDate);
  selectedDateHeading.textContent = date.toLocaleDateString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric"
  });

  const dayEvents = eventsByDate[selectedDate] || [];
  eventCount.textContent = String(dayEvents.length);
  emptyState.hidden = dayEvents.length > 0;
  eventList.replaceChildren();

  dayEvents.forEach((event) => {
    const item = document.createElement("li");
    item.className = "event-item";

    const marker = document.createElement("span");
    marker.className = "event-marker";
    marker.setAttribute("aria-hidden", "true");

    const details = document.createElement("div");
    details.className = "event-details";
    const title = document.createElement("p");
    title.className = "event-title";
    title.textContent = event.title;
    details.append(title);
    if (event.time) {
      const time = document.createElement("p");
      time.className = "event-time";
      time.textContent = formatTime(event.time);
      details.append(time);
    }

    const deleteButton = document.createElement("button");
    deleteButton.className = "delete-event";
    deleteButton.type = "button";
    deleteButton.setAttribute("aria-label", `Delete ${event.title}`);
    deleteButton.textContent = "×";
    deleteButton.addEventListener("click", () => deleteEvent(event.id));

    item.append(marker, details, deleteButton);
    eventList.append(item);
  });
}

function render() {
  renderCalendar();
  renderAgenda();
}

function addEvent(event) {
  const dateEvents = eventsByDate[selectedDate] || [];
  dateEvents.push(event);
  eventsByDate[selectedDate] = dateEvents;
  saveEvents();
  render();
}

function deleteEvent(eventId) {
  eventsByDate[selectedDate] = (eventsByDate[selectedDate] || [])
    .filter((event) => event.id !== eventId);
  if (eventsByDate[selectedDate].length === 0) {
    delete eventsByDate[selectedDate];
  }
  saveEvents();
  render();
}

function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  const darkMode = theme === "dark";
  themeToggle.setAttribute("aria-label", `Switch to ${darkMode ? "light" : "dark"} mode`);
  themeToggleLabel.textContent = darkMode ? "Light mode" : "Dark mode";
}

document.querySelector("#previous-month").addEventListener("click", () => {
  displayedMonth = new Date(displayedMonth.getFullYear(), displayedMonth.getMonth() - 1, 1);
  renderCalendar();
});

document.querySelector("#next-month").addEventListener("click", () => {
  displayedMonth = new Date(displayedMonth.getFullYear(), displayedMonth.getMonth() + 1, 1);
  renderCalendar();
});

document.querySelector("#today-button").addEventListener("click", () => {
  selectedDate = dateKey(today);
  displayedMonth = new Date(today.getFullYear(), today.getMonth(), 1);
  render();
});

eventForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const title = eventTitleInput.value.trim();
  if (!title) {
    eventTitleInput.focus();
    return;
  }

  addEvent({
    id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
    title,
    time: eventTimeInput.value
  });
  eventForm.reset();
  eventTitleInput.focus();
});

themeToggle.addEventListener("click", () => {
  const nextTheme = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  applyTheme(nextTheme);
  try {
    localStorage.setItem(THEME_KEY, nextTheme);
  } catch (error) {
    storageNotice.hidden = false;
    storageNotice.textContent = `Theme preference could not be saved: ${error.message}`;
  }
});

let savedTheme = null;
try {
  savedTheme = localStorage.getItem(THEME_KEY);
} catch (error) {
  storageNotice.hidden = false;
  storageNotice.textContent = `Theme preference could not be loaded: ${error.message}`;
}
applyTheme(savedTheme || (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"));
render();
