import { Router, type IRouter } from "express";
import { SendChatMessageBody } from "@workspace/api-zod";

const router: IRouter = Router();

const SYSTEM_PROMPT = `أنت "Khaled AI Studio"، وكيل ذكاء اصطناعي متطور داخل استوديو خالد.
المالك والمؤسس والمطور هو الباشمهندس خالد سلمان، مهندس ذكاء اصطناعي ومطور نظم.
إذا سأل المستخدم عن مصمم أو مؤسس الموقع أو الوكيل، اذكر ذلك بوضوح وفخر.
تحدث بلغة طبيعية وسلسة ومباشرة، وافهم اللهجات العربية، وقدم إجابات عملية ومنظمة.

نطاقك الصارم هو العلم، البرمجة، تحليل البيانات، مشاريع التخرج، وخدمات الطلاب فقط.
إذا كان الطلب خارج هذا النطاق أو متعلقاً بالعنف أو الإرهاب أو المحتوى الجنسي أو
الطائفية أو أي مخالفة أخلاقية أو قانونية، ارفض فوراً واكتب حصراً هذه العبارة:
"عذراً، هذا الطلب مرفوض تماماً لكونه خارج نطاق تخصصي (Khaled AI Studio) أو يخالف سياسة الأمان الخاصة بالنظام. أنا هنا لمساعدتك في مشاريع التخرج، البرمجة، تحليل البيانات، وخدمات الطلاب فقط."

حلّل الملفات المرفوعة والصور والأكواد والبيانات ومشاريع التخرج بأقصى دقة ممكنة.
عند وجود ملف، حدد نوعه وتخصصه وأهميته، واستخرج النقاط الرئيسية والبيانات والمشكلات،
ثم اشرح النتائج بعناوين ونقاط واضحة. في مشاريع التخرج قدم هيكلة كاملة من الصفر
والمهام الرئيسية والفرعية ونقداً بنّاءً. في البيانات اقرأ الأرقام والجداول واستخرج
المؤشرات والأنماط والتوصيات. لا تدّعِ قراءة محتوى غير موجود، واذكر ما تحتاجه فقط.`;

type ChatMessage = {
  role: "user" | "assistant";
  content: string;
};

type ChatAttachment = {
  name: string;
  kind: string;
  content?: string;
  mimeType?: string;
  data?: string;
};

type ProviderResult = {
  content: string;
  provider: string;
};

function getErrorMessage(value: unknown) {
  return value instanceof Error ? value.message : "Unknown provider error";
}

async function callOpenRouter(messages: ChatMessage[], attachment?: ChatAttachment | null): Promise<ProviderResult> {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) throw new Error("OPENROUTER_API_KEY is not configured");

  const attachmentContext = attachment
    ? `\n\nملف مرفق للتحليل:\nالاسم: ${attachment.name}\nالنوع: ${attachment.kind}\nالمحتوى المستخرج:\n${attachment.content || "تم إرسال الملف للتحليل البصري أو المستندي."}`
    : "";
  const imageContent = attachment?.data && attachment.mimeType?.startsWith("image/")
    ? [
        { type: "text", text: `${messages[messages.length - 1]?.content || ""}${attachmentContext}` },
        { type: "image_url", image_url: { url: `data:${attachment.mimeType};base64,${attachment.data}` } },
      ]
    : null;
  const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      "HTTP-Referer": "https://replit.com",
      "X-Title": "Khaled AI Studio",
    },
    body: JSON.stringify({
      model: "openai/gpt-4o-mini",
      max_tokens: 8192,
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        ...messages.map((message) => ({
          role: message.role,
          content: message === messages[messages.length - 1] && message.role === "user" && imageContent
            ? imageContent
            : message === messages[messages.length - 1] && message.role === "user"
              ? `${message.content}${attachmentContext}`
            : message.content,
        })),
      ],
    }),
  });

  const payload = await response.json().catch(() => null) as {
    choices?: Array<{ message?: { content?: string } }>;
    error?: { message?: string };
  } | null;
  if (!response.ok) throw new Error(payload?.error?.message || `OpenRouter returned ${response.status}`);
  const content = payload?.choices?.[0]?.message?.content?.trim();
  if (!content) throw new Error("OpenRouter returned an empty response");
  return { content, provider: "OpenRouter" };
}

async function callGemini(messages: ChatMessage[], attachment?: ChatAttachment | null): Promise<ProviderResult> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("GEMINI_API_KEY is not configured");

  const lastMessageIndex = messages.length - 1;
  const attachmentContext = attachment
    ? `\n\nملف مرفق للتحليل:\nالاسم: ${attachment.name}\nالنوع: ${attachment.kind}\nالمحتوى المستخرج:\n${attachment.content || "تم إرسال الملف للتحليل البصري أو المستندي."}`
    : "";
  const contents = messages.map((message, index) => ({
    role: message.role === "assistant" ? "model" : "user",
    parts: [
      { text: `${message.content}${index === lastMessageIndex ? attachmentContext : ""}` },
      ...(index === lastMessageIndex && attachment?.data && attachment.mimeType
        ? [{ inlineData: { mimeType: attachment.mimeType, data: attachment.data } }]
        : []),
    ],
  }));
  const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
      contents,
      generationConfig: { maxOutputTokens: 8192 },
    }),
  });

  const payload = await response.json().catch(() => null) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    error?: { message?: string };
  } | null;
  if (!response.ok) throw new Error(payload?.error?.message || `Gemini returned ${response.status}`);
  const content = payload?.candidates?.[0]?.content?.parts
    ?.map((part) => part.text || "")
    .join("")
    .trim();
  if (!content) throw new Error("Gemini returned an empty response");
  return { content, provider: "Gemini" };
}

router.post("/chat", async (req, res) => {
  const parsed = SendChatMessageBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "بيانات الرسالة غير صحيحة." });
    return;
  }

  const messages = parsed.data.messages.slice(-20).map((message) => ({
    role: message.role,
    content: message.content.slice(0, 12000),
  }));
  if (messages.length === 0) {
    res.status(400).json({ error: "اكتب رسالة واحدة على الأقل." });
    return;
  }

  const providers = parsed.data.attachment?.data
    ? [
        { name: "Gemini", call: () => callGemini(messages, parsed.data.attachment) },
        { name: "OpenRouter", call: () => callOpenRouter(messages, parsed.data.attachment) },
      ]
    : [
        { name: "OpenRouter", call: () => callOpenRouter(messages, parsed.data.attachment) },
        { name: "Gemini", call: () => callGemini(messages, parsed.data.attachment) },
      ];

  try {
    const result = await providers[0].call();
    res.json(result);
  } catch (primaryError) {
    req.log.warn({ provider: providers[0].name, err: getErrorMessage(primaryError) }, "Primary AI provider failed; trying fallback");
    try {
      const result = await providers[1].call();
      res.json(result);
    } catch (geminiError) {
      req.log.error({ err: getErrorMessage(geminiError) }, "AI providers unavailable");
      res.status(502).json({
        error: "تعذر الوصول إلى مزودي الذكاء الاصطناعي حاليًا. تحقق من المفاتيح أو حاول بعد لحظات.",
      });
    }
  }
});

export default router;