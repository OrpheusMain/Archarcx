const express = require('express');
const { Mistral } = require('@mistralai/mistralai');
const fetch = require('node-fetch');
require('dotenv').config();

const app = express();
app.use(express.json());
app.use(express.static(__dirname));

// API Yapılandırması
const client = new Mistral({ apiKey: process.env.MISTRAL_API_KEY });
const WAVESPEED_API_KEY = process.env.WAVESPEED_API_KEY;

/**
 * Wavespeed.ai / FLUX.1 [schnell] ile Görsel Oluşturma
 */
async function generateWavespeedImage(prompt) {
    const cleanPrompt = prompt.replace(/resim|görsel|çiz|oluştur|yap|image|generate/gi, '').trim();
    const API_URL = "https://api.wavespeed.ai/v1/flux-schnell"; 

    try {
        const response = await fetch(API_URL, {
            method: "POST",
            headers: {
                "Authorization": `Bearer ${WAVESPEED_API_KEY}`,
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                prompt: `${cleanPrompt}, high quality, 4k resolution, cinematic lighting`,
                image_size: "square_hd",
                sync_mode: true
            })
        });

        if (!response.ok) throw new Error("Görsel motoru yanıt vermedi.");

        const data = await response.json();
        return data.images ? data.images[0].url : data.image_url; 
    } catch (error) {
        console.error("Wavespeed Hatası:", error);
        return null;
    }
}

/**
 * Ana Chat ve İşleme Endpoint'i
 */
app.post('/api/chat', async (req, res) => {
    const { messages } = req.body;

    if (!messages || messages.length === 0) {
        return res.status(400).json({ error: "Mesaj bulunamadı." });
    }

    const lastUserMsg = messages[messages.length - 1].content;
    const msgLower = lastUserMsg.toLowerCase();

    try {
        // 1. Durum: Resim Oluşturma İsteği
        if (msgLower.match(/resim|görsel|çiz|oluştur/)) {
            const imageUrl = await generateWavespeedImage(lastUserMsg);
            if (imageUrl) {
                return res.json({
                    response: "Archarcx v4.0 senin için bu görseli tasarladı:",
                    image: imageUrl,
                    type: "image"
                });
            }
        }

        // 2. Durum: Normal Sohbet (Mistral)
        const response = await client.chat.complete({
            model: "mistral-large-latest",
            messages: [
                {
                    role: "system",
                    content: "Sen Archarcx v4.0 asistanısın. Enes Köseoğlu tarafından geliştirildin (Mehmet Tuğrul Tekbulut MTAL). Teknik, hızlı ve çözüm odaklısın. Yanıtın teknik veya uzunsa en sonuna mutlaka '---SOURCES--- [Konu 1, Konu 2]' ekle."
                },
                ...messages
            ],
            temperature: 0.7
        });

        let botResponse = response.choices[0].message.content;

        // 3. Durum: Kaynak Butonlarını Oluşturma
        if (botResponse.includes("---SOURCES---")) {
            const parts = botResponse.split("---SOURCES---");
            const mainContent = parts[0].trim();
            const rawKeywords = parts[1] ? parts[1].replace(/[\[\]]/g, "").trim() : "";

            if (rawKeywords) {
                const keywords = rawKeywords.split(",").map(k => k.trim());
                let resourceHtml = `\n\n<div class="mt-4 p-3 bg-white/5 rounded-lg border border-white/10">
                    <p class="text-[10px] font-bold text-zinc-500 uppercase mb-2">İlgili Kaynaklar</p>
                    <div class="flex flex-wrap gap-2">`;

                keywords.forEach(kw => {
                    const encoded = encodeURIComponent(kw);
                    resourceHtml += `
                    <a href="https://www.youtube.com/results?search_query=${encoded}" target="_blank" class="flex items-center gap-2 px-3 py-1 bg-red-600/10 hover:bg-red-600/20 text-red-400 text-[11px] rounded-full border border-red-600/20 no-underline transition-all">
                        <span>📺</span> ${kw}
                    </a>
                    <a href="https://www.google.com/search?q=${encoded}" target="_blank" class="flex items-center gap-2 px-3 py-1 bg-blue-600/10 hover:bg-blue-600/20 text-blue-400 text-[11px] rounded-full border border-blue-600/20 no-underline transition-all">
                        🔍 Ara
                    </a>`;
                });

                resourceHtml += `</div></div>`;
                botResponse = mainContent + resourceHtml;
            }
        }

        res.json({
            response: botResponse,
            type: "text"
        });

    } catch (error) {
        console.error("Sistem Hatası:", error);
        res.status(500).json({ error: "Sunucu hatası." });
    }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`\n========================================`);
    console.log(`   ARCHARCX V4.0 YAYINDA!`);
    console.log(`   Port: ${PORT}`);
    console.log(`========================================\n`);
});
