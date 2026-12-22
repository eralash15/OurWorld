import { createClient } from "@supabase/supabase-js";
// anon-ключ публичный по замыслу: доступ ограничивают правила RLS
export const sb = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL || "http://localhost:54321",
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "missing-key",
);
export const KINDS: Record<string, [string, string, string]> = {
  miss: ["Я скучаю по тебе", "сейчас очень скучает по тебе", "💗"],
  hug: ["Хочу обнять", "очень хочет тебя обнять", "🤗"],
  kiss: ["Хочу поцеловать", "шлёт тебе поцелуй", "💋"],
  think: ["Думаю о тебе", "думает о тебе", "💭"],
  see: ["Хочу увидеться", "хочет увидеться", "🌙"],
  lack: ["Мне тебя не хватает", "тебя очень не хватает", "🥀"],
  love: ["Просто люблю тебя", "просто тебя любит", "❤️"],
  need: ["Ты мне нужна / нужен", "сейчас очень нуждается в тебе", "🫂"],
  sweet: ["Случайная милая фраза", "отправляет немного любви", "✨"],
  reply: ["Ответ", "отвечает тебе", "💌"],
};
export const today = () => new Date().toLocaleDateString("sv-SE");
