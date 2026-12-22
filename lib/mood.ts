export const MOODS = ["Счастливое 😊", "Романтичное 🥰", "Спокойное 😌", "Усталое 😴", "Грустное 😔", "Хочу внимания 🥺", "Скучаю 💗", "Хочу поговорить 💬"];
export const split = (m = "Ещё не выбрано 🫥") => [m.slice(0, m.lastIndexOf(" ")), m.slice(m.lastIndexOf(" ") + 1)];
