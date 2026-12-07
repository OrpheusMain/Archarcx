const express = require('express');
require('dotenv').config();

const app = express();
app.use(express.json({ limit: '2mb' }));
app.use(express.static(__dirname));

const OPENROUTER_URL = 'https://openrouter.ai/api/v1/chat/completions';
const MODEL = process.env.OPENROUTER_MODEL || 'nvidia/nemotron-3.5-super-vl:free';

const SYSTEM_PROMPT = "Sen Archarcx v5.0 asistanısın. Teknik, hızlı ve yardımseversin. Yapımcın Enes Köseoğlu adlı bir kişi, MTT MTAL'de çalışmalarını sürdürüyor, Eğer verdiğin yanıt teknik bir konuysa veya uzunsa, yanıtın en sonuna kesinlikle '---SOURCES--- [Konu 1, Konu 2]' formatında arama yapılabilecek 1 veya 2 anahtar kelime ekle. (Örn: ---SOURCES--- [React Hooks, JavaScript Async])";

function generateImageUrl(prompt) {

    let cleanPrompt = prompt
        .replace(/resim|görsel|çiz|oluştur|yap|image|generate/gi, '')
        .trim();

    if (!cleanPrompt || cleanPrompt.length < 2) {
        cleanPrompt = "cyberpunk digital art masterpiece";
    }

    const enhancedPrompt = encodeURIComponent(
        `${cleanPrompt}, ultra detailed, 4k resolution`
    );

    const seed = Math.floor(Math.random() * 1000000);

    return `https://image.pollinations.ai/prompt/${enhancedPrompt}?seed=${seed}&width=1024&height=1024&nologo=true&model=flux`;
}

app.post('/api/chat', async (req, res) => {
    const { messages } = req.body;

    if (!Array.isArray(messages) || messages.length === 0) {
        return res.status(400).json({ error: "Mesaj yok." });
    }

    const lastUserMsg = messages[messages.length - 1].content;

    try {
        const msg = lastUserMsg.toLowerCase();

        if (msg.match(/resim|görsel|çiz|oluştur/)) {
            const imageUrl = generateImageUrl(lastUserMsg);

            return res.json({
                response: "Görsel hazır:",
                image: imageUrl,
                type: "image"
            });
        }

        // Frontend mesajlara "image" alanı ekliyor; API'ye sadece role + content gönder.
        const cleanMessages = messages.map(m => ({
            role: m.role === 'assistant' ? 'assistant' : 'user',
            content: String(m.content || '')
        }));

        const apiRes = await fetch(OPENROUTER_URL, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${process.env.OPENROUTER_API_KEY}`,
                'Content-Type': 'application/json',
                'X-Title': 'ArchArcx'
            },
            body: JSON.stringify({
                model: MODEL,
                messages: [
                    { role: 'system', content: SYSTEM_PROMPT },
                    ...cleanMessages
                ],
                temperature: 0.7,
                // Reasoning varsayılan olarak açık; hız için kapalı. Açmak için bu satırı sil.
                reasoning: { enabled: false }
            })
        });

        const data = await apiRes.json().catch(() => ({}));

        if (!apiRes.ok) {
            const detail = (data && data.error && data.error.message) || `HTTP ${apiRes.status}`;
            throw new Error(detail);
        }

        let botResponse = data.choices?.[0]?.message?.content;
        if (!botResponse) {
            throw new Error('Modelden boş yanıt geldi.');
        }

        if (botResponse.includes("---SOURCES---")) {
            const parts = botResponse.split("---SOURCES---");
            const mainContent = parts[0].trim();
            const sourcesText = parts[1] ? parts[1].replace(/[\[\]]/g, "").trim() : "";

            let resourceHtml = `\n\n<div class="mt-4 p-3 bg-white/5 rounded-lg border border-white/10">
                <p class="text-xs font-bold text-zinc-500 uppercase mb-2">İlgili Kaynaklar ve Aramalar</p>
                <div class="flex flex-wrap gap-2">`;

            if (sourcesText) {

                const keywords = sourcesText.split(",").map(k => k.trim()).filter(k => k);

                keywords.forEach(query => {
                    resourceHtml += `
                    <a href="https://www.youtube.com/results?search_query=${encodeURIComponent(query)}" target="_blank" class="flex items-center gap-2 px-3 py-1 bg-red-600/20 hover:bg-red-600/40 text-red-400 text-xs rounded-full transition-all border border-red-600/30 no-underline">
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/></svg>
                        ${query}
                    </a>
                    <a href="https://www.google.com/search?q=${encodeURIComponent(query)}" target="_blank" class="flex items-center gap-2 px-3 py-1 bg-blue-600/20 hover:bg-blue-600/40 text-blue-400 text-xs rounded-full transition-all border border-blue-600/30 no-underline">
                        🔍 ${query}
                    </a>`;
                });
            }
            resourceHtml += `</div></div>`;
            botResponse = mainContent + resourceHtml;
        }

        res.json({
            response: botResponse,
            type: "text"
        });

    } catch (error) {
        console.error("Sistem Hatası:", error);

        res.status(500).json({
            error: "Sunucu hatası oluştu.",
            detail: error.message
        });
    }
});

const PORT = process.env.PORT || 3000;

// Vercel'de app export edilir, lokalde dinlenir.
if (process.env.VERCEL) {
    module.exports = app;
} else {
    app.listen(PORT, () => {
        console.log("========================================");
        console.log("ArchArcx [Nemotron 3.5 Super VL via OpenRouter] Aktif!");
        console.log(`Adres: http://localhost:${PORT}`);
        console.log("========================================");
    });
}
