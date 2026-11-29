# Plan — Ask AI on every tab = copy a request, paste the AI's JSON back, import
User: "ask ai ทุกหน้า ให้เปลี่ยนเป็น เอา json มาวางได้ ให้ไปคุยกับ ai ของคุณแล้วให้ตอบมาเป็น json แล้วมา import ลงได้".
- ai-coach.js: new sheet (same on Train / Eat / Stats):
  ① Copy the request (+ Show text) — "paste it into your own AI (ChatGPT, Claude, Gemini …), it answers with a JSON block"
  ② Paste the JSON reply (+ Paste from clipboard) → live check → "✓ n programs found" / "Meal plan found" + preview, or the error
  Bar: Close | ✓ Import (disabled until valid). Any tab accepts programs or a meal plan.
- Stats "AI check-up" request now ends with both JSON formats, so its advice can be imported too.
- Card subtitles: "Ask your AI, then paste its JSON reply here".
- CSS v=117. tests/ai-json.cjs (all 3 cards, programs import, meal import from Stats, error) in smoke. `npm test`.
