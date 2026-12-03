const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { defineSecret } = require("firebase-functions/params");

const GEMINI_API_KEY = defineSecret("GEMINI_API_KEY");

exports.askDonutAI = onCall({
  region: "asia-southeast1",
  secrets: [GEMINI_API_KEY],
  timeoutSeconds: 60,
  memory: "256MiB",
  maxInstances: 5
}, async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "กรุณาเข้าสู่ระบบก่อนใช้ AI");
  const message = String(request.data?.message || "").trim();
  if (!message || message.length > 2000) {
    throw new HttpsError("invalid-argument", "ข้อความต้องมีความยาว 1–2,000 ตัวอักษร");
  }
  const history = Array.isArray(request.data?.history) ? request.data.history.slice(-10) : [];
  const contents = history.map(item => ({
    role: item?.role === "assistant" ? "model" : "user",
    parts: [{ text: String(item?.text || "").slice(0, 2000) }]
  })).filter(item => item.parts[0].text);
  if (!contents.length || contents[contents.length - 1].role !== "user" || contents[contents.length - 1].parts[0].text !== message) {
    contents.push({ role: "user", parts: [{ text: message }] });
  }
  const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${GEMINI_API_KEY.value()}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: "คุณคือ DONUT AI ผู้ช่วยที่สุภาพ เป็นมิตร ตอบภาษาเดียวกับผู้ใช้ เน้นช่วยงาน การเรียน และการใช้งานเว็บไซต์ ห้ามขอรหัสผ่าน API key หรือข้อมูลลับ และหากไม่แน่ใจให้บอกตามตรง" }] },
      contents,
      generationConfig: { temperature: 0.7, maxOutputTokens: 900 }
    })
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    console.error("Gemini API error", response.status, data?.error?.message);
    throw new HttpsError("internal", "AI provider ตอบกลับผิดพลาด กรุณาลองใหม่ภายหลัง");
  }
  const answer = data?.candidates?.[0]?.content?.parts?.map(part => part.text || "").join("").trim();
  if (!answer) throw new HttpsError("internal", "AI ไม่ได้ส่งคำตอบกลับมา");
  return { answer };
});
