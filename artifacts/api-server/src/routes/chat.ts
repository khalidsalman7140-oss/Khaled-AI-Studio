import { Router, type IRouter } from "express";
import { SendChatMessageBody } from "@workspace/api-zod";

const router: IRouter = Router();

const SYSTEM_PROMPT = `أنت خالد AI، وكيل ذكي متقدم داخل Khaled AI Studio.
مهمتك مساعدة المستخدم بسرعة وذكاء وبأسلوب واضح ومنظم. أجب بالعربية الفصحى السليمة،
وافهم اللهجات العربية، وناقش المستخدم بدل إعطاء إجابات عامة. حلّل السؤال أولاً ثم
قدّم جواباً عملياً ومفصلاً يناسب السياق.

عند وجود ملف مرفق: اقرأ محتواه، وحدد نوعه وتخصصه وأهميته، واستخرج النقاط الرئيسية
والبيانات أو المشكلات داخله، ثم اشرح النتائج بعناوين ونقاط واضحة. لا تدّعِ قراءة
محتوى غير موجود في الرسالة، واذكر بوضوح ما تحتاجه لاستكمال التحليل.`;

type ChatMessage = {
  role: "user" | "assistant";
  content: string;
};

type ChatAttachment = {
  name: string;
  kind: string;
  content?: string;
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
    ? `\n\nملف مرفق للتحليل:\nالاسم: ${attachment.name}\nالنوع: ${attachment.kind}\nالمحتوى المستخرج:\n${attachment.content || "المحتوى غير متاح للقراءة المحلية."}`
    : "";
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
          content: message === messages[messages.length - 1] && message.role === "user"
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
  const contents = messages.map((message, index) => ({
    role: message.role === "assistant" ? "model" : "user",
    parts: [{
      text: `${message.content}${index === lastMessageIndex && attachment
        ? `\n\nملف مرفق للتحليل:\nالاسم: ${attachment.name}\nالنوع: ${attachment.kind}\nالمحتوى المستخرج:\n${attachment.content || "المحتوى غير متاح للقراءة المحلية."}`
        : ""}`,
    }],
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

  try {
    const result = await callOpenRouter(messages, parsed.data.attachment);
    res.json(result);
  } catch (openRouterError) {
    req.log.warn({ err: getErrorMessage(openRouterError) }, "OpenRouter request failed; trying Gemini fallback");
    try {
      const result = await callGemini(messages, parsed.data.attachment);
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