const express = require('express');
const { Mistral } = require('@mistralai/mistralai');
require('dotenv').config();

const app = express();
app.use(express.json());
app.use(express.static(__dirname));

// Güvenli Mistral İstemcisi Başlatma (Key yoksa çökmeyi önler)
let client = null;
try {
    if (process.env.MISTRAL_API_KEY) {
        client = new Mistral({ apiKey: process.env.MISTRAL_API_KEY });
    }
} catch (e) {
    console.error("Mistral istemcisi başlatılamadı:", e);
}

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
    if (!client) {
        return res.status(500).json({ 
            error: "API Anahtarı Eksik", 
            detail: "MISTRAL_API_KEY ortam değişkeni (environment variable) Vercel üzerinde tanımlı değil." 
        });
    }

    const { messages } = req.body;

    if (!messages || messages.length === 0) {
        return res.status(400).json({ error: "Mesaj yok." });
    }

    const lastUserMsg = messages[messages.length - 1].content;
    const trimmedMsg = lastUserMsg ? lastUserMsg.trim() : "";

    if (!trimmedMsg || /^[\p{P}\p{S}\s]+$/u.test(trimmedMsg) || trimmedMsg.length < 2) {
        return res.json({
            response: "Efendim? Sadece noktalama işareti veya çok kısa bir karakter girdiniz. Size teknik konularda veya projelerinizde nasıl yardımcı olabilirim?",
            type: "text"
        });
    }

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

        const response = await client.chat.complete({
            model: "mistral-large-latest",
            messages: [
                {
                    role: "system",
                    content: "Sen Archarcx v4.0 asistanısın. Teknik, hızlı ve yardımseversin. Yapımcın Enes Köseoğlu adlı bir kişi, MTT MTAL'de çalışmalarını sürdürüyor, Eğer verdiğin yanıt teknik bir konuysa veya uzunsa, yanıtın en sonuna kesinlikle '---SOURCES--- [Konu 1, Konu 2]' formatında arama yapılabilecek 1 veya 2 anahtar kelime ekle. (Örn: ---SOURCES--- [React Hooks, JavaScript Async])"
                },
                ...messages
            ],
            temperature: 0.7
        });

        let botResponse = response.choices[0].message.content;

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

// Yerel test için
if (require.main === module) {
    const PORT = process.env.PORT || 3000;
    app.listen(PORT, () => {
        console.log(`Sunucu çalışıyor: http://localhost:${PORT}`);
    });
}

// Vercel serverless function dışa aktarımı
module.exports = app;
