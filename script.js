// ==========================================
// PROJEKT ARTEMIS - skrypt aplikacji
// ==========================================

"use strict";

const STORAGE_KEY = "artemisCycles";
const ENDS_KEY = "artemisPeriodEnds";

function readStorage(key, fallback) {
    try {
        const value = localStorage.getItem(key);
        return value ? JSON.parse(value) : fallback;
    } catch (error) {
        console.warn(`Nie udało się odczytać ${key}:`, error);
        return fallback;
    }
}

let cycles = readStorage(STORAGE_KEY, []);
let periodEnds = readStorage(ENDS_KEY, {});

if (!Array.isArray(cycles)) cycles = [];
if (!periodEnds || typeof periodEnds !== "object" || Array.isArray(periodEnds)) {
    periodEnds = {};
}

// Migracja poprzedniej wersji aplikacji
const oldPeriodStart = localStorage.getItem("periodStart");
if (oldPeriodStart && cycles.length === 0) {
    cycles.push(oldPeriodStart);
    localStorage.removeItem("periodStart");
}

cycles = [...new Set(cycles.filter(isValidDateString))].sort();
saveCycles();

let currentMonth = new Date();
currentMonth = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), 1);
let selectedDate = null;

// ------------------------------------------
// Daty
// ------------------------------------------

function isValidDateString(value) {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        return false;
    }

    const [year, month, day] = value.split("-").map(Number);
    const date = new Date(year, month - 1, day);

    return date.getFullYear() === year &&
        date.getMonth() === month - 1 &&
        date.getDate() === day;
}

function parseLocalDate(value) {
    const [year, month, day] = value.split("-").map(Number);
    return new Date(year, month - 1, day);
}

function dateToString(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
}

function getTodayString() {
    return dateToString(new Date());
}

function formatDate(value) {
    if (!isValidDateString(value)) return "Nieprawidłowa data";

    return parseLocalDate(value).toLocaleDateString("pl-PL", {
        day: "numeric",
        month: "long",
        year: "numeric"
    });
}

function dayDifference(first, second) {
    const a = parseLocalDate(first);
    const b = parseLocalDate(second);
    return Math.round((b - a) / 86400000);
}

function askForDate(message, defaultValue) {
    const value = prompt(
        message + "\nMożesz wpisać np. 2026-03-08 albo 08.03.2026.",
        defaultValue
    );
    if (value === null) return null;

    let cleaned = value.trim();

    // Akceptuj zarówno format ISO, jak i popularne polskie zapisy dat.
    const polishDate = cleaned.match(/^(\d{1,2})[.\-/](\d{1,2})[.\-/](\d{4})$/);
    if (polishDate) {
        const [, day, month, year] = polishDate;
        cleaned = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    }

    if (!isValidDateString(cleaned)) {
        alert("Podaj prawidłową datę, np. 2026-03-08 lub 08.03.2026.");
        return null;
    }

    if (cleaned > getTodayString()) {
        alert("Data nie może być z przyszłości.");
        return null;
    }

    return cleaned;
}

// ------------------------------------------
// Zapisywanie
// ------------------------------------------

function saveCycles() {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(cycles));
    } catch (error) {
        alert("Nie udało się zapisać historii w tej przeglądarce.");
        console.error(error);
    }
}

function savePeriodEnds() {
    try {
        localStorage.setItem(ENDS_KEY, JSON.stringify(periodEnds));
    } catch (error) {
        alert("Nie udało się zapisać dat zakończenia.");
        console.error(error);
    }
}

function refreshApp() {
    updatePeriodDay();
    updatePrediction();
    updateArtemisStatus();
    renderHistory();
    renderCalendar();
}

// ------------------------------------------
// Dodawanie i kończenie miesiączki z kalendarza
// ------------------------------------------

const addPeriodButton = document.getElementById("addPeriod");

if (addPeriodButton) {
    addPeriodButton.addEventListener("click", () => {
        if (!selectedDate) {
            alert("Najpierw wybierz dzień w kalendarzu. Ta data zostanie dodana jako początek miesiączki.");
            return;
        }

        if (selectedDate > getTodayString()) {
            alert("Nie można zapisać miesiączki w przyszłości.");
            return;
        }

        if (cycles.includes(selectedDate)) {
            alert("Ta data jest już zapisana jako początek miesiączki.");
            return;
        }

        cycles.push(selectedDate);
        cycles.sort();
        saveCycles();
        refreshApp();
        alert(`Dodano początek miesiączki: ${formatDate(selectedDate)}.`);
    });
}

const endPeriodButton = document.getElementById("endPeriod");

if (endPeriodButton) {
    endPeriodButton.addEventListener("click", () => {
        if (!selectedDate) {
            alert("Najpierw wybierz w kalendarzu dzień, w którym miesiączka się zakończyła.");
            return;
        }

        if (selectedDate > getTodayString()) {
            alert("Nie można zapisać zakończenia miesiączki w przyszłości.");
            return;
        }

        // Znajdź ostatni początek miesiączki, który przypada w wybranym dniu
        // lub wcześniej i nie ma jeszcze zapisanego zakończenia.
        const start = [...cycles].reverse().find(value => value <= selectedDate && !periodEnds[value]);

        if (!start) {
            alert("Nie znaleziono rozpoczętej, niezakończonej miesiączki dla wybranej daty. Najpierw dodaj jej początek.");
            return;
        }

        if (selectedDate < start) {
            alert("Data zakończenia nie może być wcześniejsza niż początek miesiączki.");
            return;
        }

        const nextStart = cycles.find(value => value > start);
        if (nextStart && selectedDate >= nextStart) {
            alert(`Wybrana data nachodzi na kolejny zapisany początek miesiączki (${formatDate(nextStart)}). Wybierz wcześniejszy dzień.`);
            return;
        }

        periodEnds[start] = selectedDate;
        savePeriodEnds();
        refreshApp();
        alert(`Zapisano zakończenie miesiączki: ${formatDate(selectedDate)}.`);
    });
}

// ------------------------------------------
// Karta aktualnego dnia cyklu
// ------------------------------------------

function updatePeriodDay() {
    const numberElement = document.getElementById("periodDay");
    const textElement = document.getElementById("periodText");
    if (!numberElement || !textElement) return;

    if (cycles.length === 0) {
        numberElement.textContent = "--";
        textElement.textContent = "Dodaj datę rozpoczęcia miesiączki";
        return;
    }

    const today = getTodayString();
    const latestStart = cycles[cycles.length - 1];

    // Jeżeli ostatni zapis jest z przyszłości (np. po zmianie zegara), nie licz ujemnego dnia.
    if (latestStart > today) {
        numberElement.textContent = "--";
        textElement.textContent = "Sprawdź zapisaną datę";
        return;
    }

    numberElement.textContent = String(dayDifference(latestStart, today) + 1);

    const latestEnd = periodEnds[latestStart];
    if (latestEnd && today >= latestStart && today <= latestEnd) {
        textElement.textContent = "Zapisana miesiączka";
    } else {
        textElement.textContent = "Dzień cyklu";
    }
}

// ------------------------------------------
// Szacowanie kolejnej miesiączki
// ------------------------------------------

function getCyclePrediction() {
    // Do obliczeń bierzemy maksymalnie sześć ostatnich odstępów.
    // Potrzebne są co najmniej dwa zapisane początki miesiączki.
    if (cycles.length < 2) return null;

    const recentStarts = cycles.slice(-7);
    const intervals = [];

    for (let i = 1; i < recentStarts.length; i++) {
        const days = dayDifference(recentStarts[i - 1], recentStarts[i]);
        if (days > 0) intervals.push(days);
    }

    if (intervals.length === 0) return null;

    const average = Math.round(
        intervals.reduce((sum, value) => sum + value, 0) / intervals.length
    );
    const latestStart = cycles[cycles.length - 1];
    const expectedDate = dateToString(
        new Date(
            parseLocalDate(latestStart).getFullYear(),
            parseLocalDate(latestStart).getMonth(),
            parseLocalDate(latestStart).getDate() + average
        )
    );

    return { expectedDate, average, samples: intervals.length };
}

function updatePrediction() {
    const dateElement = document.getElementById("predictionDate");
    const infoElement = document.getElementById("predictionInfo");
    if (!dateElement || !infoElement) return;

    const prediction = getCyclePrediction();

    if (!prediction) {
        dateElement.textContent = "Dodaj co najmniej dwa początki miesiączki, aby obliczyć szacunkowy termin.";
        infoElement.textContent = "Im więcej zapisanych cykli, tym bardziej miarodajna może być średnia. ";
        return;
    }

    const today = getTodayString();
    dateElement.textContent = `Około ${formatDate(prediction.expectedDate)}`;

    if (prediction.expectedDate < today) {
        infoElement.textContent = `Średnia długość zapisanego cyklu: ${prediction.average} dni. Ten szacunkowy termin już minął — cykle mogą się różnić, a prognoza nie oznacza, że miesiączka musi już wystąpić.`;
    } else {
        infoElement.textContent = `Średnia długość zapisanego cyklu: ${prediction.average} dni. Obliczenie na podstawie ${prediction.samples} ${prediction.samples === 1 ? "odstępu" : prediction.samples < 5 ? "odstępów" : "odstępów"}. To przybliżenie, nie gwarantowana data.`;
    }
}

// ------------------------------------------
// Historia cykli
// ------------------------------------------

function renderHistory() {
    const container = document.getElementById("cycleHistory");
    if (!container) return;

    container.replaceChildren();

    if (cycles.length === 0) {
        const empty = document.createElement("p");
        empty.className = "empty-history";
        empty.textContent = "Nie masz jeszcze zapisanej historii.";
        container.appendChild(empty);
        return;
    }

    [...cycles].reverse().forEach(start => {
        const end = periodEnds[start];
        const index = cycles.indexOf(start);
        const previousStart = cycles[index - 1];

        const entry = document.createElement("article");
        entry.className = "cycle-entry";

        const heading = document.createElement("strong");
        heading.textContent = formatDate(start);
        entry.appendChild(heading);

        const details = document.createElement("div");
        details.className = "cycle-details";

        const duration = document.createElement("p");
        duration.textContent = end
            ? `Czas trwania miesiączki: ${dayDifference(start, end) + 1} dni`
            : "Nie zapisano daty zakończenia";
        details.appendChild(duration);

        if (end) {
            const endLine = document.createElement("p");
            endLine.textContent = `Koniec: ${formatDate(end)}`;
            details.appendChild(endLine);
        }

        if (previousStart) {
            const lengthLine = document.createElement("p");
            lengthLine.textContent =
                `Odstęp między początkami: ${dayDifference(previousStart, start)} dni`;
            details.appendChild(lengthLine);
        }

        entry.appendChild(details);

        const actions = document.createElement("div");
        actions.className = "cycle-actions";

        const editStartButton = document.createElement("button");
        editStartButton.type = "button";
        editStartButton.textContent = "Edytuj początek";
        editStartButton.addEventListener("click", () => editCycleStart(start));

        const editEndButton = document.createElement("button");
        editEndButton.type = "button";
        editEndButton.textContent = "Edytuj koniec";
        editEndButton.addEventListener("click", () => editCycleEnd(start));

        const deleteButton = document.createElement("button");
        deleteButton.type = "button";
        deleteButton.className = "delete-cycle";
        deleteButton.textContent = "Usuń wpis";
        deleteButton.addEventListener("click", () => deleteCycle(start));

        actions.append(editStartButton, editEndButton, deleteButton);
        entry.appendChild(actions);
        container.appendChild(entry);
    });
}

function editCycleStart(oldStart) {
    const newStart = askForDate(
        "Nowa data rozpoczęcia (RRRR-MM-DD):",
        oldStart
    );
    if (!newStart || newStart === oldStart) return;

    if (cycles.includes(newStart)) {
        alert("Wpis z taką datą już istnieje.");
        return;
    }

    const oldEnd = periodEnds[oldStart];

    // Nie pozwalaj przesunąć początku poza kolejny zapisany początek.
    const otherStarts = cycles.filter(value => value !== oldStart);
    const nextStart = otherStarts.find(value => value > newStart);
    const previousStart = [...otherStarts].reverse().find(value => value < newStart);

    if (nextStart && oldEnd && oldEnd >= nextStart) {
        alert("Zakres tej miesiączki nachodziłby na kolejny zapisany cykl. Najpierw popraw daty.");
        return;
    }

    if (previousStart && oldEnd && oldEnd < newStart && previousStart > oldStart) {
        alert("Nowa data nie pasuje do kolejności zapisanych cykli.");
        return;
    }

    cycles = cycles.map(value => value === oldStart ? newStart : value).sort();
    delete periodEnds[oldStart];

    if (oldEnd && oldEnd >= newStart) {
        periodEnds[newStart] = oldEnd;
    } else if (oldEnd) {
        alert("Zapisana data końca została usunięta, bo wypadała przed nowym początkiem.");
    }

    saveCycles();
    savePeriodEnds();
    refreshApp();
}

function editCycleEnd(start) {
    const newEnd = askForDate(
        "Nowa data zakończenia (RRRR-MM-DD):",
        periodEnds[start] || getTodayString()
    );
    if (!newEnd) return;

    if (newEnd < start) {
        alert("Koniec nie może być wcześniejszy niż początek.");
        return;
    }

    const nextStart = cycles.find(value => value > start);
    if (nextStart && newEnd >= nextStart) {
        alert("Data końca nachodziłaby na kolejny zapisany początek miesiączki.");
        return;
    }

    periodEnds[start] = newEnd;
    savePeriodEnds();
    refreshApp();
}

function deleteCycle(start) {
    if (!confirm(`Czy na pewno chcesz usunąć wpis z ${formatDate(start)}?`)) {
        return;
    }

    cycles = cycles.filter(value => value !== start);
    delete periodEnds[start];

    saveCycles();
    savePeriodEnds();
    refreshApp();
}

// ------------------------------------------
// Kalendarz
// ------------------------------------------

function getPeriodForDate(dateString) {
    return cycles.find(start => {
        const end = periodEnds[start] || start;
        return dateString >= start && dateString <= end;
    }) || null;
}

function renderCalendar() {
    const calendarDays = document.getElementById("calendarDays");
    const monthTitle = document.getElementById("monthTitle");
    if (!calendarDays || !monthTitle) return;

    calendarDays.replaceChildren();

    const year = currentMonth.getFullYear();
    const month = currentMonth.getMonth();

    monthTitle.textContent = currentMonth.toLocaleDateString("pl-PL", {
        month: "long",
        year: "numeric"
    });

    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const offset = (firstDay.getDay() + 6) % 7;

    for (let i = 0; i < offset; i++) {
        const empty = document.createElement("div");
        empty.className = "day empty";
        empty.setAttribute("aria-hidden", "true");
        calendarDays.appendChild(empty);
    }

    for (let day = 1; day <= lastDay.getDate(); day++) {
        const dateString = dateToString(new Date(year, month, day));
        const cell = document.createElement("button");
        cell.type = "button";
        cell.className = "day";
        cell.textContent = String(day);
        cell.setAttribute("aria-label", formatDate(dateString));

        if (dateString === getTodayString()) cell.classList.add("today");
        if (dateString === selectedDate) cell.classList.add("selected");

        const prediction = getCyclePrediction();
        if (prediction && dateString === prediction.expectedDate) {
            cell.classList.add("predicted");
            cell.title = "Szacowany termin kolejnej miesiączki";
            cell.setAttribute("aria-label", `${formatDate(dateString)} — szacowany termin miesiączki`);
        }

        const periodStart = getPeriodForDate(dateString);
        if (periodStart) {
            const periodEnd = periodEnds[periodStart] || periodStart;
            cell.classList.add("period");

            if (periodStart === periodEnd) {
                cell.classList.add("period-single");
            } else if (dateString === periodStart) {
                cell.classList.add("period-start");
            } else if (dateString === periodEnd) {
                cell.classList.add("period-end");
            } else {
                cell.classList.add("period-middle");
            }
        }

        cell.addEventListener("click", () => {
            selectedDate = dateString;
            renderCalendar();
        });

        calendarDays.appendChild(cell);
    }
}

const previousMonthButton = document.getElementById("previousMonth");
const nextMonthButton = document.getElementById("nextMonth");

if (previousMonthButton) {
    previousMonthButton.addEventListener("click", () => {
        currentMonth = new Date(
            currentMonth.getFullYear(),
            currentMonth.getMonth() - 1,
            1
        );
        renderCalendar();
    });
}

if (nextMonthButton) {
    nextMonthButton.addEventListener("click", () => {
        currentMonth = new Date(
            currentMonth.getFullYear(),
            currentMonth.getMonth() + 1,
            1
        );
        renderCalendar();
    });
}

// ------------------------------------------
// Wiadomości wspierające
// ------------------------------------------

const supportMessages = [
    "Nie musisz być produktywna każdego dnia. Odpoczynek też jest ważny. 🌙",
    "Twoje emocje są ważne. Daj sobie trochę przestrzeni. 💜",
    "Nie musisz mieć wszystkiego pod kontrolą.",
    "Pamiętaj, że zasługujesz na życzliwość — również od samej siebie.",
    "Nawet małe kroki są postępem. ✨",
    "Możesz zwolnić. Nie musisz się spieszyć.",
    "Zadbaj dziś o siebie tak, jak zadbałabyś o bliską osobę.",
    "Nie musisz zasługiwać na odpoczynek. Możesz po prostu odpocząć.",
    "Twoje tempo jest w porządku. 🌷",
    "Dzisiaj wystarczy, że zrobisz tyle, ile możesz.",
    "Pamiętaj o wodzie, chwili oddechu i odrobinie spokoju.",
    "Nie każdy dzień musi być wyjątkowy, żeby był wartościowy.",
    "Masz prawo zmienić zdanie i zrobić sobie przerwę.",
    "Bądź dla siebie tak łagodna, jak dla ulubionej postaci z książki. 💜",
    "Małe przyjemności też się liczą.",
    "Nie musisz porównywać swojego cyklu ani samopoczucia z innymi.",
    "To, jak się dziś czujesz, nie definiuje całej Ciebie.",
    "Możesz poprosić o pomoc, kiedy jej potrzebujesz.",
    "Zasługujesz na komfort i troskę — każdego dnia.",
    "Nie ma jednego idealnego sposobu na przeżywanie tego dnia. 🌙",
    "Zrób miejsce na coś miłego, nawet jeśli to tylko kilka spokojnych minut.",
    "Jesteś ważna, niezależnie od tego, ile udało Ci się dziś zrobić.",
    "Nie musisz być dzielna przez cały czas.",
    "Twoje ciało nie musi działać według kalendarza. Obserwuj je bez oceniania.",
    "Odrobina odpoczynku też może być dobrym planem. ✨"
];

function showSupportMessage() {
    const element = document.getElementById("supportMessage");
    if (!element) return;

    const index = Math.floor(Math.random() * supportMessages.length);
    element.textContent = supportMessages[index];
}

const newMessageButton = document.getElementById("newMessage");
if (newMessageButton) {
    newMessageButton.addEventListener("click", showSupportMessage);
}

// ------------------------------------------
// Motyw jasny / ciemny
// ------------------------------------------

const THEME_KEY = "artemisTheme";

function applyTheme(theme) {
    const dark = theme === "dark";
    document.body.classList.toggle("dark-theme", dark);
    const toggle = document.getElementById("themeToggle");
    if (toggle) {
        toggle.textContent = dark ? "☀️" : "🌙";
        toggle.setAttribute("aria-label", dark ? "Włącz tryb jasny" : "Włącz tryb ciemny");
        toggle.title = dark ? "Włącz tryb jasny" : "Włącz tryb ciemny";
    }
    const meta = document.getElementById("themeColorMeta");
    if (meta) meta.setAttribute("content", dark ? "#171321" : "#c8bee8");
}

function initTheme() {
    let savedTheme = "light";
    try {
        savedTheme = localStorage.getItem(THEME_KEY) || "light";
    } catch (error) {
        console.warn("Nie udało się odczytać motywu:", error);
    }
    applyTheme(savedTheme);
    const toggle = document.getElementById("themeToggle");
    if (toggle) {
        toggle.addEventListener("click", () => {
            const nextTheme = document.body.classList.contains("dark-theme") ? "light" : "dark";
            applyTheme(nextTheme);
            try {
                localStorage.setItem(THEME_KEY, nextTheme);
            } catch (error) {
                console.warn("Nie udało się zapisać motywu:", error);
            }
        });
    }
}

// ------------------------------------------
// Artemida zależnie od zapisanego stanu cyklu
// ------------------------------------------

function updateArtemisStatus() {
    const image = document.getElementById("artemisStatusImage");
    const title = document.getElementById("artemisStatusTitle");
    const description = document.getElementById("artemisStatusText");
    if (!image || !title || !description) return;

    const today = getTodayString();
    const latestStart = cycles.length ? cycles[cycles.length - 1] : null;
    const latestEnd = latestStart ? periodEnds[latestStart] : null;

    let state = {
        file: "artemis4.webp",
        title: "Czas między miesiączkami",
        text: "Daj sobie przestrzeń i troskę. Każdy cykl może wyglądać trochę inaczej."
    };

    if (latestStart && latestStart === today) {
        state = {
            file: "artemis1.webp",
            title: "Początek miesiączki",
            text: "Zwolnij, jeśli tego potrzebujesz. Możesz zadbać o swój komfort."
        };
    } else if (latestStart && !latestEnd && latestStart <= today) {
        state = {
            file: "artemis2.webp",
            title: "Miesiączka — brak zapisanej daty końca",
            text: "Gdy miesiączka się zakończy, zaznacz ostatni dzień w kalendarzu. Nie musisz się spieszyć."
        };
    } else if (latestStart && latestEnd && today === latestEnd) {
        state = {
            file: "artemis3.webp",
            title: "Koniec miesiączki",
            text: "To zapisany przez Ciebie ostatni dzień miesiączki. Pamiętaj o łagodności dla siebie."
        };
    } else {
        const prediction = getCyclePrediction();
        if (prediction) {
            const daysUntil = dayDifference(today, prediction.expectedDate);
            if (daysUntil >= 0 && daysUntil <= 5) {
                state = {
                    file: "artemis5.webp",
                    title: "Miesiączka może się zbliżać",
                    text: "To tylko orientacyjna prognoza na podstawie historii. Termin może się przesunąć."
                };
            }
        }
    }

    image.src = `images/${state.file}`;
    image.alt = state.title;
    title.textContent = state.title;
    description.textContent = state.text;
}

// ------------------------------------------
// Fazy Księżyca (obliczenie przybliżone)
// ------------------------------------------

const moonPhases = [
    "Nów 🌑",
    "Sierp przybywający 🌒",
    "Pierwsza kwadra 🌓",
    "Garbaty przybywający 🌔",
    "Pełnia 🌕",
    "Garbaty ubywający 🌖",
    "Ostatnia kwadra 🌗",
    "Sierp ubywający 🌘"
];

function calculateMoonPhase(date = new Date()) {
    const referenceNewMoon = Date.UTC(2000, 0, 6, 18, 14);
    const lunarCycle = 29.530588853;
    const daysSince = (date.getTime() - referenceNewMoon) / 86400000;
    const age = ((daysSince % lunarCycle) + lunarCycle) % lunarCycle;
    return Math.floor((age / lunarCycle) * 8 + 0.5) % 8;
}

function updateMoon() {
    const moonElements = document.querySelectorAll(".moon");
    const moonName = document.getElementById("moonName");
    if (!moonElements.length) return;

    const phase = calculateMoonPhase();

    moonElements.forEach(element => {
        element.classList.toggle(
            "active",
            Number(element.dataset.phase) === phase
        );
    });

    if (moonName) moonName.textContent = moonPhases[phase];
}

// ------------------------------------------
// Start
// ------------------------------------------

initTheme();
refreshApp();
showSupportMessage();
updateMoon();
